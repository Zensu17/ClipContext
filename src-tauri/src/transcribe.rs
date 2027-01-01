use crate::db::{TranscriptSegment, WordTimestamp};
use crate::ffmpeg::extract_wav_for_stt;
use crate::hardware::EffectiveRuntimeConfig;
use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader, Read};
use std::path::Path;
use std::process::{Command, Stdio};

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

/// Keep local Whisper below normal priority so low-end desktops stay responsive.
fn command_background(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW | BELOW_NORMAL_PRIORITY_CLASS);
    cmd
}

fn find_python_cmd() -> &'static str {
    for bin in ["python", "python3"] {
        if command_hidden(bin)
            .args(["-c", "import faster_whisper"])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
        {
            return bin;
        }
    }
    "python"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SttEngineStatus {
    pub available: bool,
    pub engine_name: Option<String>,
    pub install_hint: String,
}

const INSTALL_HINT: &str =
    "Install faster-whisper (pip install faster-whisper) or add whisper-cli to PATH with CLIPCONTEXT_WHISPER_MODEL set. You can also import an .srt file or add transcript segments manually.";

pub fn detect_stt_engine() -> SttEngineStatus {
    for bin in ["whisper-cli", "whisper"] {
        if let Ok(out) = command_hidden(bin).arg("--help").output() {
            if out.status.success() {
                if std::env::var("CLIPCONTEXT_WHISPER_MODEL")
                    .map(|m| !m.trim().is_empty() && Path::new(m.trim()).exists())
                    .unwrap_or(false)
                {
                    return SttEngineStatus {
                        available: true,
                        engine_name: Some(bin.to_string()),
                        install_hint: String::new(),
                    };
                }
            }
        }
    }

    for py in ["python", "python3"] {
        if let Ok(out) = command_hidden(py)
            .args(["-c", "import faster_whisper"])
            .output()
        {
            if out.status.success() {
                return SttEngineStatus {
                    available: true,
                    engine_name: Some("faster-whisper".to_string()),
                    install_hint: String::new(),
                };
            }
        }
    }

    SttEngineStatus {
        available: false,
        engine_name: None,
        install_hint: INSTALL_HINT.to_string(),
    }
}

pub fn transcribe_clip_with_progress<F>(
    video_path: &Path,
    language: &str,
    temp_dir: &Path,
    config: &EffectiveRuntimeConfig,
    initial_prompt: Option<&str>,
    mut on_progress: F,
) -> Result<Vec<TranscriptSegment>, String>
where
    F: FnMut(&str, u64, usize),
{
    on_progress("checking_engine", 0, 0);
    let status = detect_stt_engine();
    if !status.available {
        return Err(format!("No local transcription engine found. {}", INSTALL_HINT));
    }

    on_progress("extracting_audio", 0, 0);
    let wav_path = temp_dir.join(format!("stt_{}.wav", uuid::Uuid::new_v4()));
    extract_wav_for_stt(video_path, &wav_path)?;

    let result = match status.engine_name.as_deref() {
        Some("faster-whisper") => {
            run_faster_whisper_streaming(&wav_path, language, config, initial_prompt, &mut on_progress)
        }
        Some(bin) => {
            on_progress("transcribing", 0, 0);
            run_whisper_cli(bin, &wav_path, language, temp_dir)
        }
        None => Err(format!("No local transcription engine found. {}", INSTALL_HINT)),
    };

    let _ = std::fs::remove_file(&wav_path);
    result
}

fn run_whisper_cli(
    bin: &str,
    wav_path: &Path,
    language: &str,
    temp_dir: &Path,
) -> Result<Vec<TranscriptSegment>, String> {
    let model = std::env::var("CLIPCONTEXT_WHISPER_MODEL")
        .map_err(|_| "CLIPCONTEXT_WHISPER_MODEL env var is not set.".to_string())?;
    let out_prefix = temp_dir.join(format!("whisper_{}", uuid::Uuid::new_v4()));
    let srt_path = out_prefix.with_extension("srt");

    let mut cmd = command_hidden(bin);
    cmd.args(["-m", model.trim(), "-f"])
        .arg(wav_path)
        .args(["-osrt", "-of"])
        .arg(&out_prefix);

    let lang = language.trim();
    if !lang.is_empty() && lang != "auto" {
        cmd.args(["-l", lang]);
    }

    let out = cmd
        .output()
        .map_err(|e| format!("Failed to run {}: {}", bin, e))?;
    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("{} failed: {}", bin, stderr.trim()));
    }

    let content = std::fs::read_to_string(&srt_path)
        .map_err(|e| format!("Failed to read generated SRT: {}", e))?;
    let _ = std::fs::remove_file(&srt_path);
    parse_srt(&content)
}

#[derive(Debug, PartialEq, Eq)]
pub enum FasterWhisperEvent {
    Stage(String),
    Segment(TranscriptSegment),
}

pub fn parse_faster_whisper_event_line(line: &str) -> Option<FasterWhisperEvent> {
    let trimmed = line.trim();
    if trimmed.is_empty() {
        return None;
    }
    let val: serde_json::Value = serde_json::from_str(trimmed).ok()?;
    match val.get("type").and_then(|v| v.as_str())? {
        "stage" => {
            let stage = val.get("stage")?.as_str()?;
            Some(FasterWhisperEvent::Stage(stage.to_string()))
        }
        "segment" => {
            let start_ms = val.get("start_ms")?.as_u64()?;
            let end_ms = val.get("end_ms")?.as_u64()?;
            let text = val.get("text")?.as_str()?.trim();
            if text.is_empty() {
                return None;
            }
            let words = val
                .get("words")
                .and_then(|w| w.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|item| {
                            let ws = item.get("start_ms")?.as_u64()?;
                            let we = item.get("end_ms")?.as_u64()?;
                            let word = item.get("word")?.as_str()?.trim();
                            if word.is_empty() {
                                return None;
                            }
                            Some(WordTimestamp {
                                start_ms: ws,
                                end_ms: we.max(ws + 40),
                                word: word.to_string(),
                            })
                        })
                        .collect()
                })
                .unwrap_or_default();
            Some(FasterWhisperEvent::Segment(TranscriptSegment {
                start_ms,
                end_ms,
                text: text.to_string(),
                words,
            }))
        }
        _ => None,
    }
}

fn run_faster_whisper_streaming<F>(
    wav_path: &Path,
    language: &str,
    config: &EffectiveRuntimeConfig,
    initial_prompt: Option<&str>,
    on_progress: &mut F,
) -> Result<Vec<TranscriptSegment>, String>
where
    F: FnMut(&str, u64, usize),
{
    // Load FFmpeg's 16kHz mono pcm_s16le WAV directly so PyAV 19+ metadata_errors mismatch is bypassed.
    let script = r#"
import json, os, sys, wave
# Register pip-installed NVIDIA CUDA 12 / cuDNN DLL directories on Windows (namespace packages have __path__, not __file__).
try:
    import nvidia.cublas, nvidia.cudnn
    for _m in (nvidia.cublas, nvidia.cudnn):
        for _p in getattr(_m, "__path__", []):
            _d = os.path.join(_p, "bin")
            if os.path.isdir(_d) and hasattr(os, "add_dll_directory"):
                os.add_dll_directory(_d)
                os.environ["PATH"] = _d + os.pathsep + os.environ.get("PATH", "")
except Exception:
    pass
import numpy as np
from faster_whisper import WhisperModel
wav = sys.argv[1]
lang = None if sys.argv[2] in ("", "auto") else sys.argv[2]
with wave.open(wav, "rb") as wf:
    if wf.getnchannels() != 1 or wf.getsampwidth() != 2:
        raise RuntimeError(f"Expected mono 16-bit PCM WAV, got {wf.getnchannels()}ch {wf.getsampwidth()*8}bit")
    pcm = wf.readframes(wf.getnframes())
audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
if audio.size == 0:
    sys.exit(0)
device = os.environ.get("CLIPCONTEXT_WHISPER_DEVICE", "cpu").strip() or "cpu"
model_name = os.environ.get("CLIPCONTEXT_WHISPER_SIZE", "small").strip() or "small"
cpu_threads = int(os.environ.get("CLIPCONTEXT_WHISPER_THREADS", "0") or "0")
beam_size = max(1, int(os.environ.get("CLIPCONTEXT_WHISPER_BEAM", "2") or "2"))
prompt = os.environ.get("CLIPCONTEXT_WHISPER_PROMPT", "").strip() or None

def emit_caption(start_s, end_s, text, word_items=None):
    clean = text.strip()
    if clean:
        payload = {
            "type": "segment",
            "start_ms": int(start_s * 1000),
            "end_ms": int(max(end_s, start_s + 0.35) * 1000),
            "text": clean,
        }
        if word_items:
            payload["words"] = [
                {
                    "start_ms": int(w["start"] * 1000),
                    "end_ms": int(max(w["end"], w["start"] + 0.04) * 1000),
                    "word": w["word"],
                }
                for w in word_items
            ]
        print(json.dumps(payload), flush=True)

def emit_chunks(seg, max_chars=82, max_dur=4.2):
    words = list(getattr(seg, "words", None) or [])
    if not words:
        emit_caption(seg.start, seg.end, seg.text)
        return
    buf = []
    buf_items = []
    buf_len = 0
    buf_start = None
    prev_end = None
    for w in words:
        wt = (w.word or "").strip()
        if not wt:
            continue
        gap = (w.start - prev_end) if prev_end is not None else 0.0
        next_len = buf_len + (1 if buf else 0) + len(wt)
        dur = (w.end - buf_start) if buf_start is not None else 0.0
        if buf and (next_len > max_chars or dur > max_dur or gap > 0.55):
            emit_caption(buf_start, prev_end, " ".join(buf), buf_items)
            buf, buf_items, buf_len, buf_start = [], [], 0, None
        if buf_start is None:
            buf_start = w.start
        buf.append(wt)
        buf_items.append({"start": w.start, "end": w.end, "word": wt})
        buf_len = buf_len + (1 if len(buf) > 1 else 0) + len(wt)
        prev_end = w.end
        if wt.endswith((".", "?", "!")) and buf_len >= 24:
            emit_caption(buf_start, prev_end, " ".join(buf), buf_items)
            buf, buf_items, buf_len, buf_start = [], [], 0, None
        elif wt.endswith((",", ";")) and buf_len >= 46:
            emit_caption(buf_start, prev_end, " ".join(buf), buf_items)
            buf, buf_items, buf_len, buf_start = [], [], 0, None
    if buf:
        emit_caption(buf_start, prev_end, " ".join(buf), buf_items)

print(json.dumps({"type": "stage", "stage": "loading_model"}), flush=True)
model = None
if device == "cuda":
    # Cascade compute types so older NVIDIA GTX/Pascal GPUs without FP16 Tensor Cores still accelerate.
    for _ct in ("int8_float16", "float16", "int8", "float32"):
        try:
            model = WhisperModel(model_name, device="cuda", compute_type=_ct)
            break
        except Exception:
            model = None
    if model is None:
        device = "cpu"
if model is None:
    model = WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=cpu_threads)
print(json.dumps({"type": "stage", "stage": "transcribing"}), flush=True)
segments, _ = model.transcribe(
    audio,
    language=lang,
    vad_filter=True,
    vad_parameters={"min_silence_duration_ms": 500, "speech_pad_ms": 250},
    condition_on_previous_text=False,
    temperature=[0.0, 0.2, 0.4],
    no_speech_threshold=0.6,
    beam_size=beam_size,
    initial_prompt=prompt,
    word_timestamps=True,
)
for s in segments:
    emit_chunks(s)
"#;
    let threads_str = config.whisper_cpu_threads.max(1).to_string();
    let mut cmd = command_background(find_python_cmd());
    cmd.args(["-u", "-c", script])
        .arg(wav_path)
        .arg(language.trim())
        .env("CLIPCONTEXT_WHISPER_SIZE", &config.whisper_model)
        .env("CLIPCONTEXT_WHISPER_DEVICE", &config.whisper_device)
        .env("CLIPCONTEXT_WHISPER_THREADS", &threads_str)
        .env("OMP_NUM_THREADS", &threads_str)
        .env("MKL_NUM_THREADS", &threads_str)
        .env("CLIPCONTEXT_WHISPER_BEAM", config.whisper_beam_size.to_string())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    if let Some(prompt) = initial_prompt.map(str::trim).filter(|p| !p.is_empty()) {
        cmd.env("CLIPCONTEXT_WHISPER_PROMPT", prompt);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to execute faster-whisper via python: {}", e))?;

    // Drain stderr on a separate thread so a full pipe buffer cannot deadlock stdout reading.
    let stderr_handle = child.stderr.take().map(|mut pipe| {
        std::thread::spawn(move || {
            let mut buf = String::new();
            let _ = pipe.read_to_string(&mut buf);
            buf
        })
    });

    let mut segments = Vec::new();
    let mut last_end_ms = 0u64;

    if let Some(stdout) = child.stdout.take() {
        for line in BufReader::new(stdout).lines() {
            let Ok(line) = line else {
                continue;
            };
            match parse_faster_whisper_event_line(&line) {
                Some(FasterWhisperEvent::Stage(stage)) => {
                    on_progress(&stage, last_end_ms, segments.len());
                }
                Some(FasterWhisperEvent::Segment(seg)) => {
                    last_end_ms = seg.end_ms;
                    segments.push(seg);
                    on_progress("transcribing", last_end_ms, segments.len());
                }
                None => {}
            }
        }
    }

    let status = child
        .wait()
        .map_err(|e| format!("Failed while waiting for faster-whisper exit: {}", e))?;
    let stderr_text = stderr_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();

    if !status.success() {
        return Err(format!("faster-whisper failed: {}", stderr_text.trim()));
    }

    Ok(segments)
}

pub fn parse_srt(content: &str) -> Result<Vec<TranscriptSegment>, String> {
    let normalized = content.replace("\r\n", "\n").replace('\r', "\n");
    let mut segments = Vec::new();

    for block in normalized.split("\n\n") {
        let lines: Vec<&str> = block.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
        if lines.is_empty() {
            continue;
        }

        let Some(time_idx) = lines.iter().position(|l| l.contains("-->")) else {
            continue;
        };

        let parts: Vec<&str> = lines[time_idx].split("-->").map(str::trim).collect();
        if parts.len() != 2 {
            return Err(format!("Invalid SRT timestamp line: {}", lines[time_idx]));
        }

        let start_ms = parse_srt_timestamp(parts[0])?;
        let end_ms = parse_srt_timestamp(parts[1])?;
        let text = lines[time_idx + 1..].join(" ").trim().to_string();

        if !text.is_empty() {
            segments.push(TranscriptSegment {
                start_ms,
                end_ms,
                text,
                words: Vec::new(),
            });
        }
    }

    Ok(segments)
}

fn parse_srt_timestamp(raw: &str) -> Result<u64, String> {
    let cleaned = raw.trim().replace(',', ".");
    let parts: Vec<&str> = cleaned.split(':').collect();
    if parts.len() != 3 {
        return Err(format!("Invalid SRT timestamp: {}", raw));
    }
    let hours: u64 = parts[0]
        .parse()
        .map_err(|_| format!("Invalid hours in timestamp: {}", raw))?;
    let minutes: u64 = parts[1]
        .parse()
        .map_err(|_| format!("Invalid minutes in timestamp: {}", raw))?;
    let sec_parts: Vec<&str> = parts[2].split('.').collect();
    let seconds: u64 = sec_parts[0]
        .parse()
        .map_err(|_| format!("Invalid seconds in timestamp: {}", raw))?;
    let millis: u64 = if sec_parts.len() > 1 {
        let mut ms_str = sec_parts[1].to_string();
        while ms_str.len() < 3 {
            ms_str.push('0');
        }
        ms_str[..3]
            .parse()
            .map_err(|_| format!("Invalid milliseconds in timestamp: {}", raw))?
    } else {
        0
    };

    Ok((((hours * 60) + minutes) * 60 + seconds) * 1000 + millis)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_standard_and_multiline_srt() {
        let sample = "1\r\n00:00:01,250 --> 00:00:03,500\r\nOpen the checkout page\r\n\r\n2\r\n00:00:04,000 --> 00:00:06,200\r\nClick submit and\r\nobserve the error\r\n";
        let segs = parse_srt(sample).expect("parse srt");
        assert_eq!(segs.len(), 2);
        assert_eq!(segs[0].start_ms, 1250);
        assert_eq!(segs[0].end_ms, 3500);
        assert_eq!(segs[1].text, "Click submit and observe the error");
    }

    #[test]
    fn parses_faster_whisper_ndjson_events() {
        let stage = parse_faster_whisper_event_line(r#"{"type":"stage","stage":"loading_model"}"#);
        assert_eq!(stage, Some(FasterWhisperEvent::Stage("loading_model".to_string())));

        let seg = parse_faster_whisper_event_line(
            r#"{"type":"segment","start_ms":1200,"end_ms":3400,"text":"Halo dunia","words":[{"start_ms":1200,"end_ms":2000,"word":"Halo"},{"start_ms":2000,"end_ms":3400,"word":"dunia"}]}"#,
        );
        assert_eq!(
            seg,
            Some(FasterWhisperEvent::Segment(TranscriptSegment {
                start_ms: 1200,
                end_ms: 3400,
                text: "Halo dunia".to_string(),
                words: vec![
                    WordTimestamp {
                        start_ms: 1200,
                        end_ms: 2000,
                        word: "Halo".to_string(),
                    },
                    WordTimestamp {
                        start_ms: 2000,
                        end_ms: 3400,
                        word: "dunia".to_string(),
                    },
                ],
            }))
        );

        assert_eq!(parse_faster_whisper_event_line("not json"), None);
    }
}
