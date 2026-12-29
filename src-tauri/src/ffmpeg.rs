use crate::hardware::EffectiveRuntimeConfig;
use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

fn command_hidden(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FfmpegStatus {
    pub available: bool,
    pub version: Option<String>,
    pub ffprobe_available: bool,
}

#[derive(Debug, Clone)]
pub struct MediaProbe {
    pub duration_ms: i64,
    pub file_size_bytes: i64,
}

pub struct RecordingSession {
    pub clip_id: String,
    pub title: String,
    pub tags: String,
    pub output_path: PathBuf,
    pub started_at_ms: i64,
    child: Child,
}

pub fn check_ffmpeg() -> FfmpegStatus {
    let ffmpeg_out = command_hidden("ffmpeg").arg("-version").output();
    let ffprobe_ok = command_hidden("ffprobe")
        .arg("-version")
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false);

    match ffmpeg_out {
        Ok(out) if out.status.success() => {
            let text = String::from_utf8_lossy(&out.stdout);
            let first_line = text.lines().next().map(|l| l.trim().to_string());
            FfmpegStatus {
                available: true,
                version: first_line,
                ffprobe_available: ffprobe_ok,
            }
        }
        _ => FfmpegStatus {
            available: false,
            version: None,
            ffprobe_available: ffprobe_ok,
        },
    }
}

pub fn list_audio_devices() -> Vec<String> {
    let output = command_hidden("ffmpeg")
        .args(["-hide_banner", "-list_devices", "true", "-f", "dshow", "-i", "dummy"])
        .output();

    let Ok(out) = output else {
        return Vec::new();
    };

    // FFmpeg prints DirectShow device listings to stderr even when dummy input exits non-zero.
    let stderr = String::from_utf8_lossy(&out.stderr);
    parse_dshow_audio_devices(&stderr)
}

pub fn parse_dshow_audio_devices(stderr: &str) -> Vec<String> {
    let mut devices = Vec::new();
    for line in stderr.lines() {
        if !line.contains("(audio)") {
            continue;
        }
        if let Some(first_quote) = line.find('"') {
            let rest = &line[first_quote + 1..];
            if let Some(end_quote) = rest.find('"') {
                let name = rest[..end_quote].trim();
                if !name.is_empty() && !devices.iter().any(|d: &String| d == name) {
                    devices.push(name.to_string());
                }
            }
        }
    }
    devices
}

pub fn push_video_encoder_args(
    cmd: &mut Command,
    encoder: &str,
    preset: &str,
    crf: u8,
    threads: usize,
    for_recording: bool,
) {
    match encoder {
        "h264_nvenc" => {
            let nv_preset = if for_recording { "p1" } else { "p4" };
            cmd.args([
                "-c:v",
                "h264_nvenc",
                "-preset",
                nv_preset,
                "-rc",
                "vbr",
                "-cq",
                &crf.to_string(),
                "-pix_fmt",
                "yuv420p",
            ]);
        }
        "h264_qsv" => {
            cmd.args([
                "-c:v",
                "h264_qsv",
                "-preset",
                "veryfast",
                "-global_quality",
                &crf.to_string(),
                "-pix_fmt",
                "yuv420p",
            ]);
        }
        "h264_amf" => {
            cmd.args([
                "-c:v",
                "h264_amf",
                "-quality",
                "speed",
                "-rc",
                "cqp",
                "-qp_i",
                &crf.to_string(),
                "-qp_p",
                &crf.to_string(),
                "-pix_fmt",
                "yuv420p",
            ]);
        }
        _ => {
            cmd.args([
                "-c:v",
                "libx264",
                "-preset",
                preset,
                "-crf",
                &crf.to_string(),
                "-pix_fmt",
                "yuv420p",
            ]);
            if threads > 0 {
                cmd.args(["-threads", &threads.to_string()]);
            }
        }
    }
}

pub fn start_recording(
    clip_id: String,
    title: String,
    tags: String,
    output_path: PathBuf,
    audio_device: Option<&str>,
    config: &EffectiveRuntimeConfig,
) -> Result<RecordingSession, String> {
    let mut cmd = command_hidden("ffmpeg");
    cmd.args([
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "gdigrab",
        "-framerate",
        &config.record_fps.to_string(),
        "-i",
        "desktop",
    ]);

    let clean_audio = audio_device.map(str::trim).filter(|s| !s.is_empty());
    if let Some(dev) = clean_audio {
        cmd.args(["-f", "dshow", "-i", &format!("audio={}", dev)]);
    }

    let scale_filter = match config.record_scale_height {
        Some(h) => format!(
            "scale=-2:'min(ih,{})':flags=fast_bilinear,scale=trunc(iw/2)*2:trunc(ih/2)*2",
            h
        ),
        None => "scale=trunc(iw/2)*2:trunc(ih/2)*2".to_string(),
    };
    cmd.args(["-vf", &scale_filter]);

    push_video_encoder_args(
        &mut cmd,
        &config.encoder,
        &config.x264_preset,
        config.quality_crf,
        config.ffmpeg_threads,
        true,
    );

    if clean_audio.is_some() {
        cmd.args(["-c:a", "aac", "-b:a", "128k"]);
    }

    cmd.args(["-movflags", "+faststart", "-y"])
        .arg(&output_path)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    let child = cmd
        .spawn()
        .map_err(|e| format!("Failed to start FFmpeg screen recording: {}", e))?;

    Ok(RecordingSession {
        clip_id,
        title,
        tags,
        output_path,
        started_at_ms: chrono::Utc::now().timestamp_millis(),
        child,
    })
}

pub fn stop_recording(mut session: RecordingSession) -> Result<PathBuf, String> {
    // Send 'q' on stdin so FFmpeg flushes the MP4 moov atom before exiting.
    if let Some(mut stdin) = session.child.stdin.take() {
        let _ = stdin.write_all(b"q\n");
        let _ = stdin.flush();
    }

    let deadline = Instant::now() + Duration::from_secs(8);
    loop {
        match session.child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if Instant::now() < deadline => {
                std::thread::sleep(Duration::from_millis(120));
            }
            Ok(None) => {
                let _ = session.child.kill();
                let _ = session.child.wait();
                break;
            }
            Err(e) => return Err(format!("Failed while waiting for FFmpeg exit: {}", e)),
        }
    }

    if !session.output_path.exists() {
        return Err("Recording stopped, but output video file was not created.".to_string());
    }
    Ok(session.output_path)
}

pub fn probe_media(path: &Path) -> Result<MediaProbe, String> {
    let file_size_bytes = std::fs::metadata(path)
        .map_err(|e| format!("Failed to stat media file {}: {}", path.display(), e))?
        .len() as i64;

    let out = command_hidden("ffprobe")
        .args(["-v", "quiet", "-print_format", "json", "-show_format"])
        .arg(path)
        .output()
        .map_err(|e| format!("Failed to run ffprobe: {}", e))?;

    if !out.status.success() {
        return Ok(MediaProbe {
            duration_ms: 0,
            file_size_bytes,
        });
    }

    let parsed: serde_json::Value = serde_json::from_slice(&out.stdout)
        .map_err(|e| format!("Failed to parse ffprobe output: {}", e))?;
    let duration_sec = parsed
        .get("format")
        .and_then(|f| f.get("duration"))
        .and_then(|d| d.as_str())
        .and_then(|s| s.parse::<f64>().ok())
        .unwrap_or(0.0);

    Ok(MediaProbe {
        duration_ms: (duration_sec * 1000.0).round() as i64,
        file_size_bytes,
    })
}

pub fn generate_thumbnail(video_path: &Path, thumb_path: &Path, duration_ms: i64) -> Result<(), String> {
    let seek = if duration_ms >= 1500 { "00:00:01" } else { "00:00:00" };
    let out = command_hidden("ffmpeg")
        .args(["-hide_banner", "-loglevel", "error", "-ss", seek, "-i"])
        .arg(video_path)
        .args(["-vf", "scale=480:-2", "-frames:v", "1", "-q:v", "4", "-y"])
        .arg(thumb_path)
        .output()
        .map_err(|e| format!("Failed to run FFmpeg thumbnail extraction: {}", e))?;

    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("FFmpeg thumbnail failed: {}", stderr.trim()));
    }
    Ok(())
}

pub fn extract_wav_for_stt(video_path: &Path, wav_path: &Path) -> Result<(), String> {
    let out = command_hidden("ffmpeg")
        .args(["-hide_banner", "-loglevel", "error", "-i"])
        .arg(video_path)
        .args(["-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", "-y"])
        .arg(wav_path)
        .output()
        .map_err(|e| format!("Failed to extract audio with FFmpeg: {}", e))?;

    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("Audio extraction failed: {}", stderr.trim()));
    }
    Ok(())
}

#[derive(Debug, Clone)]
pub struct ExportProgressUpdate {
    pub current_ms: u64,
    pub total_ms: u64,
    pub percent: f32,
    pub speed: String,
    pub encoder: String,
}

pub fn export_clip_with_progress<F>(
    input_path: &Path,
    output_path: &Path,
    start_sec: f64,
    end_sec: Option<f64>,
    subtitle_path: Option<&Path>,
    total_duration_ms: u64,
    config: &EffectiveRuntimeConfig,
    cancel_flag: &Arc<AtomicBool>,
    mut on_progress: F,
) -> Result<String, String>
where
    F: FnMut(ExportProgressUpdate),
{
    let first_try = run_export_once_streaming(
        input_path,
        output_path,
        start_sec,
        end_sec,
        subtitle_path,
        total_duration_ms,
        config,
        &config.encoder,
        cancel_flag,
        &mut on_progress,
    );
    if first_try.is_ok() || cancel_flag.load(Ordering::Relaxed) || config.encoder == "libx264" {
        return first_try.map(|_| config.encoder.clone());
    }
    // Retry once with software libx264 if a hardware encoder fails at runtime.
    run_export_once_streaming(
        input_path,
        output_path,
        start_sec,
        end_sec,
        subtitle_path,
        total_duration_ms,
        config,
        "libx264",
        cancel_flag,
        &mut on_progress,
    )
    .map(|_| "libx264".to_string())
}

#[cfg(test)]
pub fn export_clip(
    input_path: &Path,
    output_path: &Path,
    start_sec: f64,
    end_sec: Option<f64>,
    subtitle_path: Option<&Path>,
    config: &EffectiveRuntimeConfig,
) -> Result<(), String> {
    let cancel = Arc::new(AtomicBool::new(false));
    export_clip_with_progress(
        input_path,
        output_path,
        start_sec,
        end_sec,
        subtitle_path,
        1000,
        config,
        &cancel,
        |_| {},
    )
    .map(|_| ())
}

#[allow(clippy::too_many_arguments)]
fn run_export_once_streaming<F>(
    input_path: &Path,
    output_path: &Path,
    start_sec: f64,
    end_sec: Option<f64>,
    subtitle_path: Option<&Path>,
    total_duration_ms: u64,
    config: &EffectiveRuntimeConfig,
    encoder: &str,
    cancel_flag: &Arc<AtomicBool>,
    on_progress: &mut F,
) -> Result<(), String>
where
    F: FnMut(ExportProgressUpdate),
{
    let mut cmd = command_hidden("ffmpeg");
    cmd.args(["-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats"]);

    if start_sec > 0.0 {
        cmd.args(["-ss", &format!("{:.3}", start_sec)]);
    }

    cmd.arg("-i").arg(input_path);

    if let Some(end) = end_sec {
        if end > start_sec {
            let duration = end - start_sec.max(0.0);
            cmd.args(["-t", &format!("{:.3}", duration)]);
        }
    }

    if let Some(sub) = subtitle_path {
        let parent = sub
            .parent()
            .ok_or_else(|| "Subtitle path has no parent directory.".to_string())?;
        let file_name = sub
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| "Subtitle filename is not valid UTF-8.".to_string())?;
        let is_ass = sub
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.eq_ignore_ascii_case("ass"))
            .unwrap_or(false);
        let filter = if is_ass {
            format!("ass='{}'", file_name)
        } else {
            format!("subtitles='{}'", file_name)
        };
        // Set cwd to subtitle parent so libass sees a plain filename without Windows drive-letter escaping.
        cmd.current_dir(parent);
        cmd.args(["-vf", &filter]);
    }

    push_video_encoder_args(
        &mut cmd,
        encoder,
        &config.x264_preset,
        config.quality_crf,
        config.ffmpeg_threads,
        false,
    );

    cmd.args(["-c:a", "aac", "-movflags", "+faststart", "-y"])
        .arg(output_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to run FFmpeg export: {}", e))?;

    let stderr_handle = child.stderr.take().map(|mut pipe| {
        std::thread::spawn(move || {
            let mut buf = String::new();
            let _ = pipe.read_to_string(&mut buf);
            buf
        })
    });

    let mut current_ms = 0u64;
    let mut speed = String::new();
    let mut last_emit = Instant::now() - Duration::from_secs(1);

    if let Some(stdout) = child.stdout.take() {
        for line in BufReader::new(stdout).lines() {
            if cancel_flag.load(Ordering::Relaxed) {
                let _ = child.kill();
                let _ = child.wait();
                let _ = std::fs::remove_file(output_path);
                return Err("Export cancelled.".to_string());
            }

            let Ok(line) = line else {
                continue;
            };
            let trimmed = line.trim();
            if let Some(val) = trimmed.strip_prefix("out_time_us=") {
                if let Ok(us) = val.parse::<u64>() {
                    current_ms = us / 1000;
                }
            } else if let Some(val) = trimmed.strip_prefix("out_time_ms=") {
                if let Ok(ms_or_us) = val.parse::<u64>() {
                    // FFmpeg prints microseconds for out_time_ms on most builds.
                    current_ms = ms_or_us / 1000;
                }
            } else if let Some(val) = trimmed.strip_prefix("speed=") {
                speed = val.trim().to_string();
            } else if trimmed == "progress=continue" || trimmed == "progress=end" {
                let is_end = trimmed == "progress=end";
                if is_end || last_emit.elapsed() >= Duration::from_millis(120) {
                    let pct = if is_end {
                        100.0
                    } else if total_duration_ms > 0 {
                        ((current_ms as f32 / total_duration_ms as f32) * 100.0).clamp(0.0, 99.5)
                    } else {
                        0.0
                    };
                    on_progress(ExportProgressUpdate {
                        current_ms: if is_end && total_duration_ms > 0 {
                            total_duration_ms
                        } else {
                            current_ms
                        },
                        total_ms: total_duration_ms,
                        percent: pct,
                        speed: speed.clone(),
                        encoder: encoder.to_string(),
                    });
                    last_emit = Instant::now();
                }
            }
        }
    }

    if cancel_flag.load(Ordering::Relaxed) {
        let _ = child.kill();
        let _ = child.wait();
        let _ = std::fs::remove_file(output_path);
        return Err("Export cancelled.".to_string());
    }

    let status = child
        .wait()
        .map_err(|e| format!("Failed while waiting for FFmpeg export: {}", e))?;
    let stderr_text = stderr_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();

    if !status.success() {
        let _ = std::fs::remove_file(output_path);
        return Err(format!("FFmpeg export failed: {}", stderr_text.trim()));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_dshow_audio_devices_only() {
        let sample = r#"
[in#0 @ 000] "Integrated Camera" (video)
[in#0 @ 000]   Alternative name "@device_pnp_..."
[in#0 @ 000] "Microphone Array (Realtek(R) Audio)" (audio)
[in#0 @ 000]   Alternative name "@device_cm_..."
"#;
        let devices = parse_dshow_audio_devices(sample);
        assert_eq!(devices, vec!["Microphone Array (Realtek(R) Audio)"]);
    }

    #[test]
    fn ffmpeg_synthetic_probe_thumb_and_subtitle_export() {
        if !check_ffmpeg().available {
            return;
        }
        let temp_dir = std::env::temp_dir().join(format!("clipcontext_fftest_{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&temp_dir).expect("create temp dir");

        let src_mp4 = temp_dir.join("src.mp4");
        let thumb_jpg = temp_dir.join("thumb.jpg");
        let srt_file = temp_dir.join("subs.srt");
        let out_mp4 = temp_dir.join("exported.mp4");

        let gen = command_hidden("ffmpeg")
            .args([
                "-hide_banner",
                "-loglevel",
                "error",
                "-f",
                "lavfi",
                "-i",
                "testsrc=duration=1.2:size=320x240:rate=10",
                "-f",
                "lavfi",
                "-i",
                "sine=frequency=440:duration=1.2",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-shortest",
                "-y",
            ])
            .arg(&src_mp4)
            .output()
            .expect("generate synthetic video");
        assert!(gen.status.success(), "synthetic generation failed");

        let probe = probe_media(&src_mp4).expect("probe synthetic");
        assert!(probe.duration_ms >= 900);
        assert!(probe.file_size_bytes > 0);

        generate_thumbnail(&src_mp4, &thumb_jpg, probe.duration_ms).expect("thumbnail");
        assert!(thumb_jpg.exists());

        std::fs::write(
            &srt_file,
            "1\n00:00:00,000 --> 00:00:01,000\nClipContext test subtitle\n\n",
        )
        .expect("write srt");

        let test_cfg = EffectiveRuntimeConfig {
            tier: "balanced".to_string(),
            encoder: "libx264".to_string(),
            record_fps: 30,
            record_scale_height: None,
            ffmpeg_threads: 2,
            x264_preset: "veryfast".to_string(),
            quality_crf: 23,
            whisper_model: "small".to_string(),
            whisper_device: "cpu".to_string(),
            whisper_cpu_threads: 2,
            whisper_beam_size: 2,
            reduced_effects: false,
        };
        export_clip(&src_mp4, &out_mp4, 0.0, Some(1.0), Some(&srt_file), &test_cfg)
            .expect("export with srt");
        assert!(out_mp4.exists());
        let out_probe = probe_media(&out_mp4).expect("probe exported");
        assert!(out_probe.duration_ms >= 700);

        let ass_file = temp_dir.join("subs.ass");
        let ass_out = temp_dir.join("exported_ass.mp4");
        let ass_content = crate::export::format_ass(
            &[crate::db::TranscriptSegment {
                start_ms: 0,
                end_ms: 1000,
                text: "ClipContext Studio Box subtitle test".to_string(),
                words: Vec::new(),
            }],
            &crate::export::SubtitleStyle {
                preset: "hormozi_pop".to_string(),
                animation: "word_highlight".to_string(),
                ..crate::export::SubtitleStyle::default()
            },
        );
        std::fs::write(&ass_file, ass_content).expect("write ass");

        let mut progress_hits = 0usize;
        let cancel = Arc::new(AtomicBool::new(false));
        export_clip_with_progress(
            &src_mp4,
            &ass_out,
            0.0,
            Some(1.0),
            Some(&ass_file),
            1000,
            &test_cfg,
            &cancel,
            |_| progress_hits += 1,
        )
        .expect("export with ass");
        assert!(ass_out.exists());
        assert!(progress_hits >= 1);

        let _ = std::fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn builds_expected_encoder_flags() {
        let mut nv = Command::new("ffmpeg");
        push_video_encoder_args(&mut nv, "h264_nvenc", "fast", 19, 0, false);
        let nv_args: Vec<String> = nv.get_args().map(|a| a.to_string_lossy().to_string()).collect();
        assert!(nv_args.contains(&"h264_nvenc".to_string()));
        assert!(nv_args.contains(&"p4".to_string()));

        let mut sw = Command::new("ffmpeg");
        push_video_encoder_args(&mut sw, "libx264", "ultrafast", 26, 2, true);
        let sw_args: Vec<String> = sw.get_args().map(|a| a.to_string_lossy().to_string()).collect();
        assert!(sw_args.contains(&"libx264".to_string()));
        assert!(sw_args.contains(&"-threads".to_string()));
        assert!(sw_args.contains(&"2".to_string()));
    }
}
