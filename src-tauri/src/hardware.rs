use serde::{Deserialize, Serialize};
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

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct HardwareProfile {
    pub logical_cores: usize,
    pub total_ram_gb: f64,
    #[serde(default)]
    pub cpu_arch: String,
    pub available_encoders: Vec<String>,
    pub preferred_encoder: String,
    pub recommended_tier: String,
    #[serde(default)]
    pub cuda_whisper_ready: bool,
    #[serde(default)]
    pub cached_whisper_models: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct PerformanceSettings {
    pub profile: String,
    pub video_encoder: String,
    pub whisper_model: String,
    pub whisper_device: String,
    pub reduced_effects: bool,
}

impl Default for PerformanceSettings {
    fn default() -> Self {
        Self {
            profile: "auto".to_string(),
            video_encoder: "auto".to_string(),
            whisper_model: "auto".to_string(),
            whisper_device: "auto".to_string(),
            reduced_effects: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct EffectiveRuntimeConfig {
    pub tier: String,
    pub encoder: String,
    pub record_fps: u32,
    pub record_scale_height: Option<u32>,
    pub ffmpeg_threads: usize,
    pub x264_preset: String,
    pub quality_crf: u8,
    pub whisper_model: String,
    pub whisper_device: String,
    pub whisper_cpu_threads: usize,
    pub whisper_beam_size: u8,
    pub reduced_effects: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PerformanceConfigBundle {
    pub hardware: HardwareProfile,
    pub settings: PerformanceSettings,
    pub effective: EffectiveRuntimeConfig,
}

fn find_python_cmd() -> &'static str {
    for bin in ["python", "python3"] {
        if command_hidden(bin)
            .args(["-c", "import sys"])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
        {
            return bin;
        }
    }
    "python"
}

pub fn detect_cuda_whisper_ready() -> bool {
    let script = r#"
import os, sys
try:
    import nvidia.cublas, nvidia.cudnn
    for m in (nvidia.cublas, nvidia.cudnn):
        for p in getattr(m, "__path__", []):
            d = os.path.join(p, "bin")
            if os.path.isdir(d) and hasattr(os, "add_dll_directory"):
                os.add_dll_directory(d)
                os.environ["PATH"] = d + os.pathsep + os.environ.get("PATH", "")
except Exception:
    pass
try:
    import ctranslate2
    count = ctranslate2.get_cuda_device_count()
    if count <= 0:
        sys.exit(1)
    import importlib.util
    if importlib.util.find_spec("nvidia.cublas") is None:
        import ctypes
        ctypes.CDLL("cublas64_12.dll")
    sys.exit(0)
except Exception:
    sys.exit(1)
"#;
    command_hidden(find_python_cmd())
        .args(["-c", script])
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WhisperModelInfo {
    pub id: String,
    pub label: String,
    pub approx_size_mb: u64,
    pub tier_hint: String,
    pub downloaded: bool,
    pub disk_size_mb: Option<u64>,
}

const WHISPER_MODEL_CATALOG: [(&str, &str, u64, &str); 5] = [
    ("tiny", "tiny", 75, "Low-End"),
    ("base", "base", 145, "Low-End"),
    ("small", "small", 480, "Balanced"),
    ("medium", "medium", 1500, "High"),
    ("large-v3-turbo", "large-v3-turbo", 1600, "Best"),
];

pub fn is_allowed_whisper_model(model_id: &str) -> bool {
    WHISPER_MODEL_CATALOG.iter().any(|(id, _, _, _)| *id == model_id)
}

fn huggingface_hub_dir() -> Option<std::path::PathBuf> {
    let home = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME"))?;
    Some(
        std::path::PathBuf::from(home)
            .join(".cache")
            .join("huggingface")
            .join("hub"),
    )
}

fn dir_size_bytes(path: &std::path::Path) -> u64 {
    let mut total = 0u64;
    let Ok(entries) = std::fs::read_dir(path) else {
        return 0;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if let Ok(meta) = entry.metadata() {
            if meta.is_file() {
                total = total.saturating_add(meta.len());
            } else if meta.is_dir() {
                total = total.saturating_add(dir_size_bytes(&p));
            }
        }
    }
    total
}

fn dir_matches_model(dir_name: &str, model_id: &str) -> bool {
    let lower = dir_name.to_ascii_lowercase();
    if !lower.starts_with("models--") || !lower.contains("whisper") {
        return false;
    }
    if model_id == "large-v3-turbo" {
        return lower.contains("large-v3-turbo") || lower.contains("turbo");
    }
    let needle = format!("-{}", model_id);
    lower.ends_with(&needle)
        || lower.contains(&format!("{}-", needle))
        || lower.contains(&format!("--{}", model_id))
}

fn find_cached_model_dirs(model_id: &str) -> Vec<std::path::PathBuf> {
    let Some(hub_dir) = huggingface_hub_dir() else {
        return Vec::new();
    };
    let Ok(entries) = std::fs::read_dir(&hub_dir) else {
        return Vec::new();
    };
    entries
        .flatten()
        .filter_map(|e| {
            let p = e.path();
            if !p.is_dir() {
                return None;
            }
            let name = e.file_name().to_string_lossy().to_string();
            if dir_matches_model(&name, model_id) {
                Some(p)
            } else {
                None
            }
        })
        .collect()
}

pub fn list_whisper_models_info() -> Vec<WhisperModelInfo> {
    WHISPER_MODEL_CATALOG
        .iter()
        .map(|(id, label, approx, hint)| {
            let dirs = find_cached_model_dirs(id);
            let total_bytes: u64 = dirs.iter().map(|d| dir_size_bytes(d)).sum();
            let downloaded = !dirs.is_empty();
            WhisperModelInfo {
                id: (*id).to_string(),
                label: (*label).to_string(),
                approx_size_mb: *approx,
                tier_hint: (*hint).to_string(),
                downloaded,
                disk_size_mb: if downloaded {
                    Some((total_bytes / (1024 * 1024)).max(1))
                } else {
                    None
                },
            }
        })
        .collect()
}

pub fn download_whisper_model_blocking(model_id: &str) -> Result<String, String> {
    if !is_allowed_whisper_model(model_id) {
        return Err(format!("Unsupported Whisper model: {}", model_id));
    }
    let script = format!(
        "from faster_whisper import download_model; print(download_model({:?}))",
        model_id
    );
    let out = command_hidden(find_python_cmd())
        .args(["-c", &script])
        .output()
        .map_err(|e| format!("Failed to invoke python for Whisper model download: {}", e))?;
    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("Model download failed: {}", stderr.trim()));
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

pub fn delete_whisper_model_files(model_id: &str) -> Result<u64, String> {
    if !is_allowed_whisper_model(model_id) {
        return Err(format!("Unsupported Whisper model: {}", model_id));
    }
    let Some(hub_dir) = huggingface_hub_dir() else {
        return Ok(0);
    };
    let canon_hub = std::fs::canonicalize(&hub_dir).unwrap_or(hub_dir);
    let mut reclaimed = 0u64;
    for dir in find_cached_model_dirs(model_id) {
        let Ok(canon_dir) = std::fs::canonicalize(&dir) else {
            continue;
        };
        if !canon_dir.starts_with(&canon_hub) || canon_dir == canon_hub {
            continue;
        }
        reclaimed = reclaimed.saturating_add(dir_size_bytes(&canon_dir));
        std::fs::remove_dir_all(&canon_dir)
            .map_err(|e| format!("Failed to delete model cache {}: {}", canon_dir.display(), e))?;
    }
    Ok(reclaimed)
}

pub fn detect_cached_whisper_models() -> Vec<String> {
    let mut found = Vec::new();
    let Some(home) = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")) else {
        return found;
    };
    let hub_dir = std::path::PathBuf::from(home)
        .join(".cache")
        .join("huggingface")
        .join("hub");
    let Ok(entries) = std::fs::read_dir(hub_dir) else {
        return found;
    };
    let known = [
        ("large-v3-turbo", "large-v3-turbo"),
        ("turbo", "large-v3-turbo"),
        ("medium", "medium"),
        ("small", "small"),
        ("base", "base"),
        ("tiny", "tiny"),
    ];
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
        if !name.starts_with("models--") || !name.contains("whisper") {
            continue;
        }
        for (needle, label) in known {
            if name.contains(needle) {
                if !found.iter().any(|m: &String| m == label) {
                    found.push(label.to_string());
                }
                break;
            }
        }
    }
    found.sort();
    found
}

pub fn detect_hardware_profile() -> HardwareProfile {
    let logical_cores = detect_logical_cores();
    let total_ram_gb = detect_total_ram_gb();
    let cpu_arch = std::env::consts::ARCH.to_string();
    let available_encoders = probe_video_encoders();
    let preferred_encoder = pick_preferred_encoder(&available_encoders);
    let has_hw_encoder = preferred_encoder != "libx264";
    let recommended_tier = recommend_tier(logical_cores, total_ram_gb, has_hw_encoder);
    let cuda_whisper_ready = detect_cuda_whisper_ready();
    let cached_whisper_models = detect_cached_whisper_models();

    HardwareProfile {
        logical_cores,
        total_ram_gb,
        cpu_arch,
        available_encoders,
        preferred_encoder,
        recommended_tier,
        cuda_whisper_ready,
        cached_whisper_models,
    }
}

pub fn detect_logical_cores() -> usize {
    std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(2)
}

#[cfg(target_os = "windows")]
pub fn detect_total_ram_gb() -> f64 {
    #[repr(C)]
    struct MemoryStatusEx {
        dw_length: u32,
        dw_memory_load: u32,
        ull_total_phys: u64,
        ull_avail_phys: u64,
        ull_total_page_file: u64,
        ull_avail_page_file: u64,
        ull_total_virtual: u64,
        ull_avail_virtual: u64,
        ull_avail_extended_virtual: u64,
    }

    extern "system" {
        fn GlobalMemoryStatusEx(lp_buffer: *mut MemoryStatusEx) -> i32;
    }

    let mut status = MemoryStatusEx {
        dw_length: std::mem::size_of::<MemoryStatusEx>() as u32,
        dw_memory_load: 0,
        ull_total_phys: 0,
        ull_avail_phys: 0,
        ull_total_page_file: 0,
        ull_avail_page_file: 0,
        ull_total_virtual: 0,
        ull_avail_virtual: 0,
        ull_avail_extended_virtual: 0,
    };

    // SAFETY: status is initialized with its exact byte length and exclusively owned here.
    let ok = unsafe { GlobalMemoryStatusEx(&mut status) };
    if ok == 0 || status.ull_total_phys == 0 {
        return 8.0;
    }
    let gb = status.ull_total_phys as f64 / (1024.0 * 1024.0 * 1024.0);
    (gb * 10.0).round() / 10.0
}

#[cfg(not(target_os = "windows"))]
pub fn detect_total_ram_gb() -> f64 {
    8.0
}

pub fn probe_video_encoders() -> Vec<String> {
    let candidates = ["h264_nvenc", "h264_qsv", "h264_amf", "h264_mf", "libx264"];
    let results: Vec<Option<String>> = std::thread::scope(|s| {
        let handles: Vec<_> = candidates
            .iter()
            .map(|&enc| {
                s.spawn(move || {
                    let status = command_hidden("ffmpeg")
                        .args([
                            "-hide_banner",
                            "-loglevel",
                            "error",
                            "-f",
                            "lavfi",
                            "-i",
                            "color=c=black:s=256x144:d=0.1",
                            "-frames:v",
                            "1",
                            "-pix_fmt",
                            "yuv420p",
                            "-c:v",
                            enc,
                            "-f",
                            "null",
                            "-",
                        ])
                        .output();
                    if matches!(status, Ok(out) if out.status.success()) {
                        Some(enc.to_string())
                    } else {
                        None
                    }
                })
            })
            .collect();

        handles
            .into_iter()
            .map(|h| h.join().ok().flatten())
            .collect()
    });

    let mut working: Vec<String> = results.into_iter().flatten().collect();
    if !working.iter().any(|e| e == "libx264") {
        working.push("libx264".to_string());
    }
    working
}

fn pick_preferred_encoder(available: &[String]) -> String {
    for candidate in ["h264_nvenc", "h264_qsv", "h264_amf", "h264_mf", "libx264"] {
        if available.iter().any(|e| e == candidate) {
            return candidate.to_string();
        }
    }
    "libx264".to_string()
}

pub fn recommend_tier(cores: usize, ram_gb: f64, has_hw_encoder: bool) -> String {
    if cores <= 4 || ram_gb < 7.5 {
        "eco".to_string()
    } else if (cores >= 10 && ram_gb >= 15.0) || (has_hw_encoder && cores >= 8 && ram_gb >= 15.0) {
        "studio".to_string()
    } else {
        "balanced".to_string()
    }
}

pub fn resolve_runtime_config(
    hw: &HardwareProfile,
    settings: &PerformanceSettings,
) -> EffectiveRuntimeConfig {
    let tier = match settings.profile.trim().to_ascii_lowercase().as_str() {
        "eco" => "eco".to_string(),
        "balanced" => "balanced".to_string(),
        "studio" => "studio".to_string(),
        _ => hw.recommended_tier.clone(),
    };

    let encoder = match settings.video_encoder.trim() {
        "" | "auto" => hw.preferred_encoder.clone(),
        requested if hw.available_encoders.iter().any(|e| e == requested) => requested.to_string(),
        _ => hw.preferred_encoder.clone(),
    };
    let has_hw = encoder != "libx264";
    let cores = hw.logical_cores.max(2);

    let (
        record_fps,
        record_scale_height,
        ffmpeg_threads,
        x264_preset,
        quality_crf,
        default_whisper_model,
        whisper_cpu_threads,
        whisper_beam_size,
        tier_reduced_effects,
    ) = match tier.as_str() {
        "eco" => (
            24,
            Some(720),
            (cores / 2).max(2),
            "ultrafast".to_string(),
            26,
            if hw.total_ram_gb <= 4.5 {
                "tiny".to_string()
            } else {
                "base".to_string()
            },
            (cores / 2).max(2),
            1,
            true,
        ),
        "studio" => (
            if has_hw { 60 } else { 30 },
            None,
            0,
            "fast".to_string(),
            19,
            if hw.cuda_whisper_ready {
                "large-v3-turbo".to_string()
            } else {
                "small".to_string()
            },
            cores.saturating_sub(1).max(4),
            5,
            false,
        ),
        _ => (
            30,
            None,
            ((cores * 3) / 4).max(2),
            "veryfast".to_string(),
            23,
            "small".to_string(),
            cores.saturating_sub(2).max(2),
            if hw.cuda_whisper_ready { 3 } else { 2 },
            false,
        ),
    };

    let whisper_model = match settings.whisper_model.trim() {
        "" | "auto" => default_whisper_model,
        m @ ("tiny" | "base" | "small" | "medium" | "large-v3-turbo") => m.to_string(),
        _ => default_whisper_model,
    };

    let whisper_device = match settings.whisper_device.trim().to_ascii_lowercase().as_str() {
        "cuda" => "cuda".to_string(),
        "cpu" => "cpu".to_string(),
        _ => {
            if hw.cuda_whisper_ready && tier != "eco" {
                "cuda".to_string()
            } else {
                "cpu".to_string()
            }
        }
    };

    EffectiveRuntimeConfig {
        tier,
        encoder,
        record_fps,
        record_scale_height,
        ffmpeg_threads,
        x264_preset,
        quality_crf,
        whisper_model,
        whisper_device,
        whisper_cpu_threads,
        whisper_beam_size,
        reduced_effects: settings.reduced_effects || tier_reduced_effects,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recommends_and_resolves_low_mid_high_tiers() {
        let low_hw = HardwareProfile {
            logical_cores: 4,
            total_ram_gb: 4.0,
            cpu_arch: std::env::consts::ARCH.to_string(),
            available_encoders: vec!["libx264".to_string()],
            preferred_encoder: "libx264".to_string(),
            recommended_tier: recommend_tier(4, 4.0, false),
            cuda_whisper_ready: false,
            cached_whisper_models: vec!["tiny".to_string()],
        };
        assert!(!low_hw.cpu_arch.is_empty());
        assert_eq!(low_hw.recommended_tier, "eco");
        let low_cfg = resolve_runtime_config(&low_hw, &PerformanceSettings::default());
        assert_eq!(low_cfg.tier, "eco");
        assert_eq!(low_cfg.record_fps, 24);
        assert_eq!(low_cfg.record_scale_height, Some(720));
        assert_eq!(low_cfg.whisper_model, "tiny");
        assert_eq!(low_cfg.whisper_device, "cpu");
        assert_eq!(low_cfg.whisper_beam_size, 1);
        assert!(low_cfg.reduced_effects);

        let mid_hw = HardwareProfile {
            logical_cores: 8,
            total_ram_gb: 12.0,
            cpu_arch: "x86_64".to_string(),
            available_encoders: vec!["h264_qsv".to_string(), "libx264".to_string()],
            preferred_encoder: "h264_qsv".to_string(),
            recommended_tier: recommend_tier(8, 12.0, true),
            cuda_whisper_ready: false,
            cached_whisper_models: vec!["small".to_string()],
        };
        assert_eq!(mid_hw.recommended_tier, "balanced");
        let mid_cfg = resolve_runtime_config(&mid_hw, &PerformanceSettings::default());
        assert_eq!(mid_cfg.tier, "balanced");
        assert_eq!(mid_cfg.encoder, "h264_qsv");
        assert_eq!(mid_cfg.record_fps, 30);
        assert_eq!(mid_cfg.record_scale_height, None);

        let high_hw = HardwareProfile {
            logical_cores: 12,
            total_ram_gb: 19.7,
            cpu_arch: "x86_64".to_string(),
            available_encoders: vec![
                "h264_nvenc".to_string(),
                "h264_qsv".to_string(),
                "libx264".to_string(),
            ],
            preferred_encoder: "h264_nvenc".to_string(),
            recommended_tier: recommend_tier(12, 19.7, true),
            cuda_whisper_ready: true,
            cached_whisper_models: vec!["large-v3-turbo".to_string()],
        };
        assert_eq!(high_hw.recommended_tier, "studio");
        let high_cfg = resolve_runtime_config(&high_hw, &PerformanceSettings::default());
        assert_eq!(high_cfg.tier, "studio");
        assert_eq!(high_cfg.encoder, "h264_nvenc");
        assert_eq!(high_cfg.record_fps, 60);
        assert_eq!(high_cfg.quality_crf, 19);
        assert_eq!(high_cfg.whisper_model, "large-v3-turbo");
        assert_eq!(high_cfg.whisper_device, "cuda");
        assert_eq!(high_cfg.whisper_beam_size, 5);
        assert!(!high_cfg.reduced_effects);
    }

    #[test]
    fn prefers_h264_mf_over_software_x264() {
        let available = vec!["h264_mf".to_string(), "libx264".to_string()];
        assert_eq!(pick_preferred_encoder(&available), "h264_mf");

        let arm_hw = HardwareProfile {
            logical_cores: 4,
            total_ram_gb: 6.0,
            cpu_arch: "aarch64".to_string(),
            available_encoders: available,
            preferred_encoder: "h264_mf".to_string(),
            recommended_tier: recommend_tier(4, 6.0, true),
            cuda_whisper_ready: false,
            cached_whisper_models: vec![],
        };
        let arm_cfg = resolve_runtime_config(&arm_hw, &PerformanceSettings::default());
        assert_eq!(arm_cfg.tier, "eco");
        assert_eq!(arm_cfg.whisper_model, "base");
        assert_eq!(arm_cfg.encoder, "h264_mf");
    }

    #[test]
    fn explicit_overrides_apply_safely() {
        let hw = HardwareProfile {
            logical_cores: 12,
            total_ram_gb: 20.0,
            cpu_arch: "x86_64".to_string(),
            available_encoders: vec!["h264_nvenc".to_string(), "libx264".to_string()],
            preferred_encoder: "h264_nvenc".to_string(),
            recommended_tier: "studio".to_string(),
            cuda_whisper_ready: true,
            cached_whisper_models: vec![],
        };
        let settings = PerformanceSettings {
            profile: "eco".to_string(),
            video_encoder: "libx264".to_string(),
            whisper_model: "tiny".to_string(),
            whisper_device: "cpu".to_string(),
            reduced_effects: true,
        };
        let cfg = resolve_runtime_config(&hw, &settings);
        assert_eq!(cfg.tier, "eco");
        assert_eq!(cfg.encoder, "libx264");
        assert_eq!(cfg.whisper_model, "tiny");
        assert_eq!(cfg.whisper_device, "cpu");
        assert!(cfg.reduced_effects);
    }

    #[test]
    fn whisper_model_manager_validates_allowlist() {
        let models = list_whisper_models_info();
        assert_eq!(models.len(), 5);
        assert!(models.iter().any(|m| m.id == "tiny"));
        assert!(models.iter().any(|m| m.id == "large-v3-turbo"));
        assert!(download_whisper_model_blocking("../evil").is_err());
        assert!(delete_whisper_model_files("not-a-model").is_err());
    }
}
