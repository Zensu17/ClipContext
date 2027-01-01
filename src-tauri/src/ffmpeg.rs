use crate::db::{ClipEditPlan, KeepRange};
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
#[cfg(target_os = "windows")]
const BELOW_NORMAL_PRIORITY_CLASS: u32 = 0x0000_4000;

fn command_hidden(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

/// Spawn background media work below normal priority so low-end CPUs stay responsive.
fn command_background(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW | BELOW_NORMAL_PRIORITY_CLASS);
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
    pub width: u32,
    pub height: u32,
    pub has_audio: bool,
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
        "h264_mf" => {
            let mf_quality = (100u8.saturating_sub(crf.saturating_mul(2)))
                .clamp(45, 90)
                .to_string();
            cmd.args([
                "-c:v",
                "h264_mf",
                "-rate_control",
                "quality",
                "-quality",
                &mf_quality,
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
        .args([
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
        ])
        .arg(path)
        .output()
        .map_err(|e| format!("Failed to run ffprobe: {}", e))?;

    if !out.status.success() {
        return Ok(MediaProbe {
            duration_ms: 0,
            file_size_bytes,
            width: 1920,
            height: 1080,
            has_audio: true,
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

    let mut width = 0u32;
    let mut height = 0u32;
    let mut has_audio = false;
    if let Some(streams) = parsed.get("streams").and_then(|s| s.as_array()) {
        for s in streams {
            match s.get("codec_type").and_then(|c| c.as_str()) {
                Some("video") if width == 0 => {
                    width = s.get("width").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
                    height = s.get("height").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
                }
                Some("audio") => has_audio = true,
                _ => {}
            }
        }
    }

    Ok(MediaProbe {
        duration_ms: (duration_sec * 1000.0).round() as i64,
        file_size_bytes,
        width: if width > 0 { width } else { 1920 },
        height: if height > 0 { height } else { 1080 },
        has_audio,
    })
}

pub fn target_dimensions(
    aspect_ratio: &str,
    src_w: u32,
    src_h: u32,
    eco_cap_720: bool,
) -> (u32, u32) {
    match aspect_ratio {
        "9:16" => {
            if eco_cap_720 {
                (720, 1280)
            } else {
                (1080, 1920)
            }
        }
        "1:1" => {
            if eco_cap_720 {
                (720, 720)
            } else {
                (1080, 1080)
            }
        }
        "4:5" => {
            if eco_cap_720 {
                (720, 900)
            } else {
                (1080, 1350)
            }
        }
        "16:9" => {
            if eco_cap_720 {
                (1280, 720)
            } else {
                (1920, 1080)
            }
        }
        _ => {
            let mut w = src_w.max(2);
            let mut h = src_h.max(2);
            if eco_cap_720 && h > 720 {
                w = ((w as f64 * 720.0) / h as f64).round() as u32;
                h = 720;
            }
            (w - (w % 2), h - (h % 2))
        }
    }
}

pub fn extract_audio_mp3_bytes(video_path: &Path, temp_dir: &Path) -> Result<Vec<u8>, String> {
    std::fs::create_dir_all(temp_dir)
        .map_err(|e| format!("Failed to create temp directory: {}", e))?;
    let temp_mp3 = temp_dir.join(format!("clipctx_ai_{}.mp3", uuid::Uuid::new_v4()));
    let _guard = TempAssetGuard(vec![temp_mp3.clone()]);

    let out = command_hidden("ffmpeg")
        .args(["-hide_banner", "-loglevel", "error", "-i"])
        .arg(video_path)
        .args(["-vn", "-ac", "1", "-ar", "16000", "-b:a", "32k", "-y"])
        .arg(&temp_mp3)
        .output()
        .map_err(|e| format!("Failed to run FFmpeg audio extraction: {}", e))?;

    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("Audio extraction failed: {}", stderr.trim()));
    }

    let meta = std::fs::metadata(&temp_mp3)
        .map_err(|e| format!("Failed to stat extracted audio: {}", e))?;
    if meta.len() > 24 * 1024 * 1024 {
        return Err("Extracted audio exceeds the 24 MB cloud transcription limit.".to_string());
    }

    std::fs::read(&temp_mp3).map_err(|e| format!("Failed to read extracted audio: {}", e))
}

pub fn extract_waveform_peaks(video_path: &Path, num_bins: usize) -> Result<Vec<f32>, String> {
    let bins = num_bins.clamp(40, 800);
    let out = command_hidden("ffmpeg")
        .args(["-hide_banner", "-loglevel", "error", "-i"])
        .arg(video_path)
        .args(["-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", "pipe:1"])
        .output()
        .map_err(|e| format!("Failed to extract waveform audio: {}", e))?;

    if !out.status.success() || out.stdout.len() < 2 {
        return Ok(vec![0.0; bins]);
    }

    let sample_count = out.stdout.len() / 2;
    let mut peaks = vec![0.0f32; bins];
    for (i, chunk) in out.stdout.chunks_exact(2).enumerate() {
        let sample = i16::from_le_bytes([chunk[0], chunk[1]]).unsigned_abs() as f32 / 32768.0;
        let bucket = (i * bins / sample_count).min(bins - 1);
        if sample > peaks[bucket] {
            peaks[bucket] = sample;
        }
    }

    let max_peak = peaks.iter().copied().fold(0.0f32, f32::max);
    if max_peak > 0.001 {
        for p in &mut peaks {
            *p = (*p / max_peak).clamp(0.0, 1.0);
        }
    }
    Ok(peaks)
}

pub fn detect_speech_keep_ranges(
    video_path: &Path,
    total_duration_ms: u64,
    noise_db: f64,
    min_silence_sec: f64,
) -> Result<Vec<KeepRange>, String> {
    let db = noise_db.clamp(-60.0, -10.0);
    let dur = min_silence_sec.clamp(0.25, 5.0);
    let filter = format!("silencedetect=noise={}dB:d={:.2}", db, dur);

    let out = command_hidden("ffmpeg")
        .args(["-hide_banner", "-i"])
        .arg(video_path)
        .args(["-af", &filter, "-f", "null", "-"])
        .output()
        .map_err(|e| format!("Failed to run FFmpeg silencedetect: {}", e))?;

    let stderr = String::from_utf8_lossy(&out.stderr);
    Ok(parse_silencedetect_to_keep_ranges(
        &stderr,
        total_duration_ms,
        120,
    ))
}

pub fn parse_silencedetect_to_keep_ranges(
    stderr: &str,
    total_duration_ms: u64,
    pad_ms: u64,
) -> Vec<KeepRange> {
    let mut silences: Vec<(u64, u64)> = Vec::new();
    let mut open_start: Option<u64> = None;

    for line in stderr.lines() {
        if let Some(pos) = line.find("silence_start:") {
            let val = line[pos + 14..].split_whitespace().next().unwrap_or("");
            if let Ok(sec) = val.parse::<f64>() {
                open_start = Some((sec.max(0.0) * 1000.0).round() as u64);
            }
        } else if let Some(pos) = line.find("silence_end:") {
            let val = line[pos + 12..].split_whitespace().next().unwrap_or("");
            if let Ok(sec) = val.parse::<f64>() {
                let end_ms = (sec.max(0.0) * 1000.0).round() as u64;
                if let Some(start_ms) = open_start.take() {
                    silences.push((start_ms, end_ms));
                }
            }
        }
    }
    if let Some(start_ms) = open_start.take() {
        silences.push((start_ms, total_duration_ms));
    }

    if silences.is_empty() {
        return vec![KeepRange {
            start_ms: 0,
            end_ms: total_duration_ms,
        }];
    }

    let mut keeps = Vec::new();
    let mut cursor = 0u64;
    for (s_start, s_end) in silences {
        let keep_end = s_start.saturating_add(pad_ms).min(total_duration_ms);
        if keep_end > cursor + 200 {
            keeps.push(KeepRange {
                start_ms: cursor,
                end_ms: keep_end,
            });
        }
        cursor = s_end.saturating_sub(pad_ms).max(cursor);
    }
    if total_duration_ms > cursor + 200 {
        keeps.push(KeepRange {
            start_ms: cursor,
            end_ms: total_duration_ms,
        });
    }

    if keeps.is_empty() {
        vec![KeepRange {
            start_ms: 0,
            end_ms: total_duration_ms,
        }]
    } else {
        keeps
    }
}

fn build_atempo_chain(speed: f64) -> String {
    let mut remaining = speed.clamp(0.5, 4.0);
    let mut parts = Vec::new();
    while remaining > 2.0 {
        parts.push("atempo=2.000".to_string());
        remaining /= 2.0;
    }
    while remaining < 0.5 {
        parts.push("atempo=0.500".to_string());
        remaining /= 0.5;
    }
    parts.push(format!("atempo={:.3}", remaining));
    parts.join(",")
}

#[allow(clippy::too_many_arguments)]
pub fn export_clip_with_edits<F>(
    input_path: &Path,
    output_path: &Path,
    edits: &ClipEditPlan,
    probe: &MediaProbe,
    subtitle_path: Option<&Path>,
    total_output_ms: u64,
    config: &EffectiveRuntimeConfig,
    cancel_flag: &Arc<AtomicBool>,
    mut on_progress: F,
) -> Result<String, String>
where
    F: FnMut(ExportProgressUpdate),
{
    let first_try = run_edited_export_once(
        input_path,
        output_path,
        edits,
        probe,
        subtitle_path,
        total_output_ms,
        config,
        &config.encoder,
        config.encoder != "libx264",
        cancel_flag,
        &mut on_progress,
    );
    if first_try.is_ok() || cancel_flag.load(Ordering::Relaxed) || config.encoder == "libx264" {
        return first_try.map(|_| config.encoder.clone());
    }
    run_edited_export_once(
        input_path,
        output_path,
        edits,
        probe,
        subtitle_path,
        total_output_ms,
        config,
        "libx264",
        false,
        cancel_flag,
        &mut on_progress,
    )
    .map(|_| "libx264".to_string())
}

#[allow(clippy::too_many_arguments)]
fn run_edited_export_once<F>(
    input_path: &Path,
    output_path: &Path,
    edits: &ClipEditPlan,
    probe: &MediaProbe,
    subtitle_path: Option<&Path>,
    total_output_ms: u64,
    config: &EffectiveRuntimeConfig,
    encoder: &str,
    use_hwaccel: bool,
    cancel_flag: &Arc<AtomicBool>,
    on_progress: &mut F,
) -> Result<(), String>
where
    F: FnMut(ExportProgressUpdate),
{
    let speed = edits.speed.clamp(0.5, 4.0);
    let ranges: Vec<KeepRange> = if edits.keep_ranges.is_empty() {
        vec![KeepRange {
            start_ms: 0,
            end_ms: probe.duration_ms.max(100) as u64,
        }]
    } else {
        edits
            .keep_ranges
            .iter()
            .filter(|r| r.end_ms > r.start_ms + 50)
            .cloned()
            .collect()
    };
    if ranges.is_empty() {
        return Err("No valid keep ranges left to export.".to_string());
    }

    let eco = config.tier == "eco";
    let (src_w, src_h) = if edits.rotate_deg == 90 || edits.rotate_deg == 270 {
        (probe.height, probe.width)
    } else {
        (probe.width, probe.height)
    };
    let (target_w, target_h) = target_dimensions(&edits.aspect_ratio, src_w, src_h, eco);

    let mut graph_parts: Vec<String> = Vec::new();
    let mut v_label: String;
    let mut a_label: Option<String> = None;
    let use_audio = probe.has_audio && !edits.mute_audio;

    if ranges.len() == 1 {
        let r = &ranges[0];
        let s = r.start_ms as f64 / 1000.0;
        let e = r.end_ms as f64 / 1000.0;
        graph_parts.push(format!(
            "[0:v]trim=start={:.3}:end={:.3},setpts=(PTS-STARTPTS)/{:.4}[vcut]",
            s, e, speed
        ));
        v_label = "[vcut]".to_string();
        if use_audio {
            let atempo = build_atempo_chain(speed);
            graph_parts.push(format!(
                "[0:a]atrim=start={:.3}:end={:.3},asetpts=PTS-STARTPTS,{}[acut]",
                s, e, atempo
            ));
            a_label = Some("[acut]".to_string());
        }
    } else {
        let mut concat_inputs = String::new();
        let atempo = build_atempo_chain(speed);
        for (idx, r) in ranges.iter().enumerate() {
            let s = r.start_ms as f64 / 1000.0;
            let e = r.end_ms as f64 / 1000.0;
            graph_parts.push(format!(
                "[0:v]trim=start={:.3}:end={:.3},setpts=(PTS-STARTPTS)/{:.4}[v{}]",
                s, e, speed, idx
            ));
            if use_audio {
                graph_parts.push(format!(
                    "[0:a]atrim=start={:.3}:end={:.3},asetpts=PTS-STARTPTS,{}[a{}]",
                    s, e, atempo, idx
                ));
                concat_inputs.push_str(&format!("[v{}][a{}]", idx, idx));
            } else {
                concat_inputs.push_str(&format!("[v{}]", idx));
            }
        }
        if use_audio {
            graph_parts.push(format!(
                "{}concat=n={}:v=1:a=1[vcut][acut]",
                concat_inputs,
                ranges.len()
            ));
            a_label = Some("[acut]".to_string());
        } else {
            graph_parts.push(format!(
                "{}concat=n={}:v=1:a=0[vcut]",
                concat_inputs,
                ranges.len()
            ));
        }
        v_label = "[vcut]".to_string();
    }

    // Apply privacy blur overlays in source normalized coordinates after remapping timestamps.
    for (idx, b) in edits.blur_regions.iter().enumerate() {
        let bw = (((b.w_pct / 100.0) * probe.width as f32).round() as i32).max(16);
        let bh = (((b.h_pct / 100.0) * probe.height as f32).round() as i32).max(16);
        let bx = (((b.x_pct / 100.0) * probe.width as f32).round() as i32)
            .clamp(0, (probe.width as i32 - bw).max(0));
        let by = (((b.y_pct / 100.0) * probe.height as f32).round() as i32)
            .clamp(0, (probe.height as i32 - bh).max(0));
        let strength = b.strength.clamp(4, 24);
        let s_out = crate::export::remap_time_ms(b.start_ms, &ranges, speed)
            .unwrap_or(0) as f64
            / 1000.0;
        let e_out = crate::export::remap_time_ms(b.end_ms, &ranges, speed)
            .unwrap_or(total_output_ms) as f64
            / 1000.0;
        if e_out <= s_out {
            continue;
        }
        let next_v = format!("[vb{}]", idx);
        graph_parts.push(format!(
            "{}split[vbm{idx}][vbc{idx}];[vbc{idx}]crop={bw}:{bh}:{bx}:{by},boxblur={strength}:1[vbb{idx}];[vbm{idx}][vbb{idx}]overlay={bx}:{by}:enable='between(t,{s_out:.3},{e_out:.3})'{next_v}",
            v_label
        ));
        v_label = next_v;
    }

    // Orientation (flip / rotate) before aspect-ratio framing.
    let mut orient_filters: Vec<String> = Vec::new();
    if edits.flip_h {
        orient_filters.push("hflip".to_string());
    }
    match edits.rotate_deg {
        90 => orient_filters.push("transpose=1".to_string()),
        180 => orient_filters.push("transpose=2,transpose=2".to_string()),
        270 => orient_filters.push("transpose=2".to_string()),
        _ => {}
    }
    if !orient_filters.is_empty() {
        graph_parts.push(format!("{}{}[vorient]", v_label, orient_filters.join(",")));
        v_label = "[vorient]".to_string();
    }

    // Aspect ratio framing + even dimension normalization.
    if edits.aspect_ratio != "original" {
        if edits.crop_mode == "crop_center" {
            graph_parts.push(format!(
                "{}scale={target_w}:{target_h}:force_original_aspect_ratio=increase,crop={target_w}:{target_h}[vframe]",
                v_label
            ));
        } else {
            graph_parts.push(format!(
                "{}split[vbg0][vfg0];[vbg0]scale={target_w}:{target_h}:force_original_aspect_ratio=increase,crop={target_w}:{target_h},boxblur=20:2[vbg];[vfg0]scale={target_w}:{target_h}:force_original_aspect_ratio=decrease[vfg];[vbg][vfg]overlay=(W-w)/2:(H-h)/2[vframe]",
                v_label
            ));
        }
        v_label = "[vframe]".to_string();
    } else {
        graph_parts.push(format!(
            "{}scale={target_w}:{target_h},setsar=1[vframe]",
            v_label
        ));
        v_label = "[vframe]".to_string();
    }

    // Auto-Zoom / Spotlight keyframes (crop + scale back inside active time windows).
    for (idx, z) in edits.zoom_keyframes.iter().enumerate() {
        let scale = z.scale.clamp(1.1, 2.5);
        let s_out = crate::export::remap_time_ms(z.start_ms, &ranges, speed)
            .unwrap_or(0) as f64
            / 1000.0;
        let e_out = crate::export::remap_time_ms(z.end_ms, &ranges, speed)
            .unwrap_or(total_output_ms) as f64
            / 1000.0;
        if e_out <= s_out {
            continue;
        }
        let cw = (((target_w as f32 / scale).round() as u32).clamp(64, target_w)) & !1;
        let ch = (((target_h as f32 / scale).round() as u32).clamp(64, target_h)) & !1;
        let max_cx = target_w.saturating_sub(cw) as f32;
        let max_cy = target_h.saturating_sub(ch) as f32;
        let cx = (((z.x_pct.clamp(0.0, 100.0) / 100.0) * target_w as f32) - (cw as f32 / 2.0))
            .round()
            .clamp(0.0, max_cx) as u32;
        let cy = (((z.y_pct.clamp(0.0, 100.0) / 100.0) * target_h as f32) - (ch as f32 / 2.0))
            .round()
            .clamp(0.0, max_cy) as u32;
        let next_v = format!("[vz{}]", idx);
        graph_parts.push(format!(
            "{v_label}split[vzm{idx}][vzc{idx}];[vzc{idx}]crop={cw}:{ch}:{cx}:{cy},scale={target_w}:{target_h}[vzs{idx}];[vzm{idx}][vzs{idx}]overlay=0:0:enable='between(t,{s_out:.3},{e_out:.3})'{next_v}"
        ));
        v_label = next_v;
    }

    // Color grading (preset + manual EQ adjustments).
    let (base_b, base_c, base_s): (f32, f32, f32) = match edits.filter_preset.as_str() {
        "vivid" => (0.03, 1.12, 1.32),
        "cinematic" => (-0.04, 1.18, 0.85),
        "bw" => (0.02, 1.16, 0.0),
        "warm" => (0.04, 1.05, 1.20),
        "cool" => (0.01, 1.08, 0.90),
        "bright_boost" => (0.10, 1.06, 1.08),
        _ => (0.0, 1.0, 1.0),
    };
    let eff_b = (base_b + edits.brightness).clamp(-0.3, 0.3);
    let eff_c = (base_c * edits.contrast).clamp(0.5, 1.8);
    let eff_s = (base_s * edits.saturation).clamp(0.0, 2.2);
    if eff_b.abs() >= 0.005 || (eff_c - 1.0).abs() >= 0.01 || (eff_s - 1.0).abs() >= 0.01 {
        graph_parts.push(format!(
            "{}eq=brightness={:.3}:contrast={:.3}:saturation={:.3}[veq]",
            v_label, eff_b, eff_c, eff_s
        ));
        v_label = "[veq]".to_string();
    }

    // Screen Studio backdrop (static gradient PPM + optional rounded-corner PGM mask).
    let mut temp_assets: Vec<std::path::PathBuf> = Vec::new();
    let mut extra_inputs: Vec<(std::path::PathBuf, bool)> = Vec::new();
    if let Some((c0, c1)) = backdrop_colors_for_edits(edits) {
        let pad_frac = (edits.backdrop_padding.clamp(0, 20) as f64) / 100.0;
        let inner_w = (((target_w as f64 * (1.0 - 2.0 * pad_frac)).round() as u32).max(64)) & !1;
        let inner_h = (((target_h as f64 * (1.0 - 2.0 * pad_frac)).round() as u32).max(64)) & !1;
        let inner_x = (target_w.saturating_sub(inner_w)) / 2;
        let inner_y = (target_h.saturating_sub(inner_h)) / 2;
        let temp_dir = output_path
            .parent()
            .filter(|p| p.exists())
            .map(|p| p.to_path_buf())
            .unwrap_or_else(std::env::temp_dir);
        let bg_path = temp_dir.join(format!("clipctx_bg_{}.ppm", uuid::Uuid::new_v4()));
        write_backdrop_ppm(
            &bg_path,
            target_w,
            target_h,
            c0,
            c1,
            inner_x,
            inner_y,
            inner_w,
            inner_h,
        )?;
        extra_inputs.push((bg_path.clone(), true));
        temp_assets.push(bg_path);

        graph_parts.push(format!("[1:v]scale={target_w}:{target_h}[vbgcanvas]"));
        if edits.backdrop_radius > 0 {
            let scaled_radius = ((edits.backdrop_radius.min(32) as f64)
                * (target_h as f64 / 720.0))
                .round() as u32;
            let mask_path = temp_dir.join(format!("clipctx_mask_{}.pgm", uuid::Uuid::new_v4()));
            write_rounded_mask_pgm(&mask_path, inner_w, inner_h, scaled_radius)?;
            extra_inputs.push((mask_path.clone(), true));
            temp_assets.push(mask_path);

            graph_parts.push(format!(
                "{v_label}scale={inner_w}:{inner_h},format=rgba[vfga];[2:v]format=gray[vmask];[vfga][vmask]alphamerge=shortest=1[vround];[vbgcanvas][vround]overlay=(W-w)/2:(H-h)/2:shortest=1,format=yuv420p[vstudio]"
            ));
        } else {
            graph_parts.push(format!(
                "{v_label}scale={inner_w}:{inner_h}[vfg];[vbgcanvas][vfg]overlay=(W-w)/2:(H-h)/2:shortest=1,format=yuv420p[vstudio]"
            ));
        }
        v_label = "[vstudio]".to_string();
    }
    let _temp_guard = TempAssetGuard(temp_assets);

    // Brand watermark (drawtext).
    let wm_raw = edits.watermark_text.trim();
    if !wm_raw.is_empty() {
        let wm_escaped = wm_raw
            .replace('\\', "\\\\")
            .replace(':', "\\:")
            .replace('\'', "\\'");
        let (wx, wy) = match edits.watermark_position.as_str() {
            "top_left" => ("24", "24"),
            "bottom_left" => ("24", "h-th-24"),
            "bottom_right" => ("w-tw-24", "h-th-24"),
            _ => ("w-tw-24", "24"),
        };
        let font_opt = if Path::new("C:\\Windows\\Fonts\\segoeui.ttf").exists() {
            "fontfile='C\\:/Windows/Fonts/segoeui.ttf':"
        } else {
            ""
        };
        let fsize = (target_h / 36).clamp(18, 42);
        graph_parts.push(format!(
            "{}drawtext={}text='{}':fontsize={}:fontcolor=white@0.92:box=1:boxcolor=black@0.48:boxborderw=8:x={}:y={}[vwm]",
            v_label, font_opt, wm_escaped, fsize, wx, wy
        ));
        v_label = "[vwm]".to_string();
    }

    // Video fade in / fade out.
    let total_sec = (total_output_ms as f64 / 1000.0).max(0.2);
    let mut vfade_parts: Vec<String> = Vec::new();
    if edits.fade_in_sec > 0.05 {
        let d = (edits.fade_in_sec as f64).min(total_sec / 2.0);
        vfade_parts.push(format!("fade=t=in:st=0:d={:.2}", d));
    }
    if edits.fade_out_sec > 0.05 {
        let d = (edits.fade_out_sec as f64).min(total_sec / 2.0);
        let st = (total_sec - d).max(0.0);
        vfade_parts.push(format!("fade=t=out:st={:.2}:d={:.2}", st, d));
    }
    if !vfade_parts.is_empty() {
        graph_parts.push(format!("{}{}[vfade]", v_label, vfade_parts.join(",")));
        v_label = "[vfade]".to_string();
    }

    let mut sub_cwd: Option<&Path> = None;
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
        sub_cwd = Some(parent);
        graph_parts.push(format!("{}{}[vout]", v_label, filter));
        v_label = "[vout]".to_string();
    }

    if let Some(cur_a) = a_label.as_ref() {
        let mut a_filters: Vec<String> = Vec::new();
        if edits.voice_enhance {
            a_filters.push("highpass=f=80,afftdn=nf=-25,loudnorm=I=-16:TP=-1.5:LRA=11".to_string());
        }
        if edits.audio_gain_db.abs() >= 0.1 {
            let db = edits.audio_gain_db.clamp(-12.0, 12.0);
            a_filters.push(format!("volume={:.1}dB", db));
        }
        if edits.fade_in_sec > 0.05 {
            let d = (edits.fade_in_sec as f64).min(total_sec / 2.0);
            a_filters.push(format!("afade=t=in:st=0:d={:.2}", d));
        }
        if edits.fade_out_sec > 0.05 {
            let d = (edits.fade_out_sec as f64).min(total_sec / 2.0);
            let st = (total_sec - d).max(0.0);
            a_filters.push(format!("afade=t=out:st={:.2}:d={:.2}", st, d));
        }
        if !a_filters.is_empty() {
            graph_parts.push(format!("{}{}[aout]", cur_a, a_filters.join(",")));
            a_label = Some("[aout]".to_string());
        }
    }

    let filter_complex = graph_parts.join(";");

    let mut cmd = command_background("ffmpeg");
    cmd.args(["-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats"]);
    if use_hwaccel {
        cmd.args(["-hwaccel", "auto"]);
    }
    cmd.arg("-i").arg(input_path);
    for (asset_path, loop_img) in &extra_inputs {
        if *loop_img {
            cmd.args(["-loop", "1", "-framerate", "1"]);
        }
        cmd.arg("-i").arg(asset_path);
    }
    cmd.args(["-filter_complex", &filter_complex])
        .args(["-map", &v_label]);

    if let Some(a_out) = a_label {
        cmd.args(["-map", &a_out, "-c:a", "aac", "-b:a", "128k"]);
    } else {
        cmd.arg("-an");
    }

    if let Some(cwd) = sub_cwd {
        cmd.current_dir(cwd);
    }

    push_video_encoder_args(
        &mut cmd,
        encoder,
        &config.x264_preset,
        config.quality_crf,
        config.ffmpeg_threads,
        false,
    );

    cmd.args(["-movflags", "+faststart", "-y"])
        .arg(output_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to start FFmpeg edited export: {}", e))?;

    let stderr_handle = child.stderr.take().map(|mut pipe| {
        std::thread::spawn(move || {
            let mut buf = String::new();
            let _ = pipe.read_to_string(&mut buf);
            buf
        })
    });

    let mut current_ms = 0u64;
    let mut speed_label = String::new();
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
                if let Ok(us) = val.parse::<u64>() {
                    current_ms = us / 1000;
                }
            } else if let Some(val) = trimmed.strip_prefix("speed=") {
                speed_label = val.trim().to_string();
            } else if trimmed == "progress=continue" || trimmed == "progress=end" {
                let is_end = trimmed == "progress=end";
                if is_end || last_emit.elapsed() >= Duration::from_millis(120) {
                    let pct = if is_end {
                        100.0
                    } else if total_output_ms > 0 {
                        ((current_ms as f32 / total_output_ms as f32) * 100.0).clamp(0.0, 99.5)
                    } else {
                        0.0
                    };
                    on_progress(ExportProgressUpdate {
                        current_ms: if is_end && total_output_ms > 0 {
                            total_output_ms
                        } else {
                            current_ms
                        },
                        total_ms: total_output_ms,
                        percent: pct,
                        speed: speed_label.clone(),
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
        .map_err(|e| format!("Failed waiting for FFmpeg edited export: {}", e))?;
    let stderr_text = stderr_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();

    if !status.success() {
        let _ = std::fs::remove_file(output_path);
        return Err(format!("FFmpeg edited export failed: {}", stderr_text.trim()));
    }
    Ok(())
}

struct TempAssetGuard(Vec<std::path::PathBuf>);

impl Drop for TempAssetGuard {
    fn drop(&mut self) {
        for p in &self.0 {
            let _ = std::fs::remove_file(p);
        }
    }
}

fn parse_hex_rgb(hex: &str) -> [u8; 3] {
    let clean = hex.trim().trim_start_matches('#');
    if clean.len() == 6 {
        if let (Ok(r), Ok(g), Ok(b)) = (
            u8::from_str_radix(&clean[0..2], 16),
            u8::from_str_radix(&clean[2..4], 16),
            u8::from_str_radix(&clean[4..6], 16),
        ) {
            return [r, g, b];
        }
    }
    [15, 23, 42]
}

fn backdrop_colors_for_edits(edits: &ClipEditPlan) -> Option<([u8; 3], [u8; 3])> {
    if edits.backdrop_preset == "solid" {
        let rgb = parse_hex_rgb(&edits.backdrop_color);
        return Some((rgb, rgb));
    }
    backdrop_colors(&edits.backdrop_preset)
}

fn backdrop_colors(preset: &str) -> Option<([u8; 3], [u8; 3])> {
    match preset {
        "sunset_amber" => Some(([249, 115, 22], [190, 18, 60])),
        "ocean_slate" => Some(([14, 165, 233], [30, 58, 138])),
        "midnight_carbon" => Some(([51, 65, 85], [9, 13, 22])),
        "emerald_mint" => Some(([16, 185, 129], [15, 118, 110])),
        "violet_aurora" => Some(([139, 92, 246], [236, 72, 153])),
        "warm_paper" => Some(([254, 243, 199], [203, 213, 225])),
        _ => None,
    }
}

#[allow(clippy::too_many_arguments)]
fn write_backdrop_ppm(
    path: &Path,
    target_w: u32,
    target_h: u32,
    c0: [u8; 3],
    c1: [u8; 3],
    inner_x: u32,
    inner_y: u32,
    inner_w: u32,
    inner_h: u32,
) -> Result<(), String> {
    // Generate at half-res (capped) for <2ms creation; FFmpeg scales cleanly to target size.
    let w = (target_w / 2).clamp(64, 960);
    let h = (target_h / 2).clamp(64, 960);
    let sx = w as f32 / target_w.max(1) as f32;
    let sy = h as f32 / target_h.max(1) as f32;
    let fx0 = inner_x as f32 * sx;
    let fy0 = (inner_y as f32 * sy) + (h as f32 * 0.015);
    let fx1 = fx0 + inner_w as f32 * sx;
    let fy1 = fy0 + inner_h as f32 * sy;
    let feather = (w.min(h) as f32 * 0.04).max(6.0);

    let mut data = Vec::with_capacity((w * h * 3) as usize + 32);
    data.extend_from_slice(format!("P6\n{} {}\n255\n", w, h).as_bytes());

    let denom = ((w + h).max(2) - 2) as f32;
    for y in 0..h {
        for x in 0..w {
            let t = ((x + y) as f32 / denom).clamp(0.0, 1.0);
            let mut r = c0[0] as f32 + (c1[0] as f32 - c0[0] as f32) * t;
            let mut g = c0[1] as f32 + (c1[1] as f32 - c0[1] as f32) * t;
            let mut b = c0[2] as f32 + (c1[2] as f32 - c0[2] as f32) * t;

            let dx = (fx0 - x as f32).max(0.0).max(x as f32 - fx1);
            let dy = (fy0 - y as f32).max(0.0).max(y as f32 - fy1);
            let dist = (dx * dx + dy * dy).sqrt();
            if dist < feather {
                let shadow = (1.0 - dist / feather) * 0.42;
                let mul = 1.0 - shadow;
                r *= mul;
                g *= mul;
                b *= mul;
            }

            data.push(r.round().clamp(0.0, 255.0) as u8);
            data.push(g.round().clamp(0.0, 255.0) as u8);
            data.push(b.round().clamp(0.0, 255.0) as u8);
        }
    }

    std::fs::write(path, data).map_err(|e| format!("Failed to write backdrop PPM: {}", e))
}

fn write_rounded_mask_pgm(path: &Path, w: u32, h: u32, radius: u32) -> Result<(), String> {
    let r = radius.min(w / 2).min(h / 2) as f32;
    let mut data = Vec::with_capacity((w * h) as usize + 32);
    data.extend_from_slice(format!("P5\n{} {}\n255\n", w, h).as_bytes());

    let wf = w as f32;
    let hf = h as f32;
    for y in 0..h {
        let yf = y as f32 + 0.5;
        let cy = if yf < r {
            r - yf
        } else if yf > hf - r {
            yf - (hf - r)
        } else {
            0.0
        };
        for x in 0..w {
            if cy <= 0.0 {
                data.push(255);
                continue;
            }
            let xf = x as f32 + 0.5;
            let cx = if xf < r {
                r - xf
            } else if xf > wf - r {
                xf - (wf - r)
            } else {
                0.0
            };
            if cx <= 0.0 {
                data.push(255);
            } else {
                let dist = (cx * cx + cy * cy).sqrt();
                let alpha = (r + 0.5 - dist).clamp(0.0, 1.0);
                data.push((alpha * 255.0).round() as u8);
            }
        }
    }

    std::fs::write(path, data).map_err(|e| format!("Failed to write rounded mask PGM: {}", e))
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
    // Pre-clean audio (cut sub-80Hz rumble + ultrasonic hiss + normalize speech volume) for Whisper accuracy.
    let cleaned = command_background("ffmpeg")
        .args(["-hide_banner", "-loglevel", "error", "-i"])
        .arg(video_path)
        .args([
            "-vn",
            "-af",
            "highpass=f=80,lowpass=f=7800,dynaudnorm=f=150:g=15",
            "-acodec",
            "pcm_s16le",
            "-ar",
            "16000",
            "-ac",
            "1",
            "-y",
        ])
        .arg(wav_path)
        .output()
        .map_err(|e| format!("Failed to extract audio with FFmpeg: {}", e))?;

    if cleaned.status.success() {
        return Ok(());
    }

    // Fallback without audio filter graph for unusual codecs/containers.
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

#[cfg(test)]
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

#[cfg(test)]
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
    use crate::db::BlurRegion;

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

        let edited_out = temp_dir.join("edited_vertical.mp4");
        let plan = ClipEditPlan {
            keep_ranges: vec![
                KeepRange {
                    start_ms: 0,
                    end_ms: 500,
                },
                KeepRange {
                    start_ms: 600,
                    end_ms: 1100,
                },
            ],
            aspect_ratio: "9:16".to_string(),
            crop_mode: "blur_bg".to_string(),
            speed: 1.25,
            voice_enhance: true,
            blur_regions: vec![BlurRegion {
                id: "blur1".to_string(),
                x_pct: 10.0,
                y_pct: 10.0,
                w_pct: 40.0,
                h_pct: 25.0,
                start_ms: 0,
                end_ms: 500,
                strength: 8,
            }],
            filter_preset: "vivid".to_string(),
            brightness: 0.02,
            contrast: 1.05,
            saturation: 1.1,
            fade_in_sec: 0.25,
            fade_out_sec: 0.2,
            flip_h: true,
            rotate_deg: 0,
            watermark_text: "ClipContext".to_string(),
            watermark_position: "top_right".to_string(),
            audio_gain_db: 3.0,
            mute_audio: false,
            markers: Vec::new(),
            backdrop_preset: "ocean_slate".to_string(),
            backdrop_color: "#0f172a".to_string(),
            backdrop_padding: 8,
            backdrop_radius: 16,
            zoom_keyframes: vec![crate::db::ZoomKeyframe {
                id: "z1".to_string(),
                start_ms: 100,
                end_ms: 700,
                scale: 1.5,
                x_pct: 50.0,
                y_pct: 50.0,
            }],
        };
        export_clip_with_edits(
            &src_mp4,
            &edited_out,
            &plan,
            &probe,
            Some(&ass_file),
            800,
            &test_cfg,
            &cancel,
            |_| {},
        )
        .expect("export with edits");
        assert!(edited_out.exists());

        let peaks = extract_waveform_peaks(&src_mp4, 40).expect("waveform");
        assert_eq!(peaks.len(), 40);

        let _ = std::fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn parses_silencedetect_into_keep_ranges() {
        let log = r#"
[silencedetect @ 0x0] silence_start: 1.5
[silencedetect @ 0x0] silence_end: 3.0 | silence_duration: 1.5
"#;
        let keeps = parse_silencedetect_to_keep_ranges(log, 6000, 100);
        assert_eq!(keeps.len(), 2);
        assert_eq!(keeps[0].start_ms, 0);
        assert_eq!(keeps[0].end_ms, 1600);
        assert_eq!(keeps[1].start_ms, 2900);
        assert_eq!(keeps[1].end_ms, 6000);
    }

    #[test]
    fn builds_expected_encoder_flags() {
        let mut nv = Command::new("ffmpeg");
        push_video_encoder_args(&mut nv, "h264_nvenc", "fast", 19, 0, false);
        let nv_args: Vec<String> = nv.get_args().map(|a| a.to_string_lossy().to_string()).collect();
        assert!(nv_args.contains(&"h264_nvenc".to_string()));
        assert!(nv_args.contains(&"p4".to_string()));

        let mut mf = Command::new("ffmpeg");
        push_video_encoder_args(&mut mf, "h264_mf", "fast", 23, 0, false);
        let mf_args: Vec<String> = mf.get_args().map(|a| a.to_string_lossy().to_string()).collect();
        assert!(mf_args.contains(&"h264_mf".to_string()));
        assert!(mf_args.contains(&"-rate_control".to_string()));
        assert!(mf_args.contains(&"quality".to_string()));

        let mut sw = Command::new("ffmpeg");
        push_video_encoder_args(&mut sw, "libx264", "ultrafast", 26, 2, true);
        let sw_args: Vec<String> = sw.get_args().map(|a| a.to_string_lossy().to_string()).collect();
        assert!(sw_args.contains(&"libx264".to_string()));
        assert!(sw_args.contains(&"-threads".to_string()));
        assert!(sw_args.contains(&"2".to_string()));
    }

    #[test]
    fn swaps_dimensions_for_rotated_original_aspect() {
        assert_eq!(target_dimensions("original", 1920, 1080, false), (1920, 1080));
        // 90° / 270° rotated caller swaps (probe.height, probe.width) before target_dimensions.
        assert_eq!(target_dimensions("original", 1080, 1920, false), (1080, 1920));
        assert_eq!(target_dimensions("original", 1080, 1920, true), (404, 720));
    }

    #[test]
    fn parses_solid_backdrop_hex_color() {
        assert_eq!(parse_hex_rgb("#1e293b"), [30, 41, 59]);
        assert_eq!(parse_hex_rgb("invalid"), [15, 23, 42]);
        let plan = ClipEditPlan {
            backdrop_preset: "solid".to_string(),
            backdrop_color: "#ff5500".to_string(),
            ..ClipEditPlan::default()
        };
        assert_eq!(backdrop_colors_for_edits(&plan), Some(([255, 85, 0], [255, 85, 0])));
    }
}
