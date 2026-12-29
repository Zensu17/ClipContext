use crate::db::TranscriptSegment;
use crate::ffmpeg::extract_wav_for_stt;
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::process::Command;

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

pub fn transcribe_clip(
    video_path: &Path,
    language: &str,
    temp_dir: &Path,
) -> Result<Vec<TranscriptSegment>, String> {
    let status = detect_stt_engine();
    if !status.available {
        return Err(format!("No local transcription engine found. {}", INSTALL_HINT));
    }

    let wav_path = temp_dir.join(format!("stt_{}.wav", uuid::Uuid::new_v4()));
    extract_wav_for_stt(video_path, &wav_path)?;

    let result = match status.engine_name.as_deref() {
        Some("faster-whisper") => run_faster_whisper(&wav_path, language),
        Some(bin) => run_whisper_cli(bin, &wav_path, language, temp_dir),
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

fn run_faster_whisper(wav_path: &Path, language: &str) -> Result<Vec<TranscriptSegment>, String> {
    // Load FFmpeg's 16kHz mono pcm_s16le WAV directly so PyAV 19+ metadata_errors mismatch is bypassed.
    let script = r#"
import json, os, sys, wave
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
    print("[]")
    sys.exit(0)
device = os.environ.get("CLIPCONTEXT_WHISPER_DEVICE", "cpu").strip() or "cpu"
model_name = os.environ.get("CLIPCONTEXT_WHISPER_SIZE", "small").strip() or "small"
model = WhisperModel(model_name, device=device, compute_type="int8")
segments, _ = model.transcribe(audio, language=lang)
out = [
    {"start_ms": int(s.start * 1000), "end_ms": int(s.end * 1000), "text": s.text.strip()}
    for s in segments if s.text.strip()
]
print(json.dumps(out))
"#;
    let out = command_hidden("python")
        .args(["-c", script])
        .arg(wav_path)
        .arg(language.trim())
        .output()
        .map_err(|e| format!("Failed to execute faster-whisper via python: {}", e))?;

    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("faster-whisper failed: {}", stderr.trim()));
    }

    serde_json::from_slice(&out.stdout)
        .map_err(|e| format!("Failed to parse faster-whisper output: {}", e))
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
}
