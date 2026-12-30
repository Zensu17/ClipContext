mod db;
mod export;
mod ffmpeg;
mod hardware;
mod paths;
mod transcribe;

use db::{ClipEditPlan, ClipRecord, ClipSummary, Database, KeepRange, NewClipInput, TranscriptSegment};
use export::{
    chunk_segments_for_captions, format_ai_context, format_ass_for_resolution,
    format_srt_wrapped, format_vtt, remap_segments_for_edits, write_markdown_file, SubtitleStyle,
};
use ffmpeg::{
    check_ffmpeg, detect_speech_keep_ranges, export_clip_with_edits, extract_audio_mp3_bytes,
    extract_waveform_peaks, generate_thumbnail, list_audio_devices, probe_media,
    start_recording as spawn_recording, stop_recording as finish_recording, target_dimensions,
    FfmpegStatus, RecordingSession,
};
use hardware::{
    delete_whisper_model_files, detect_cached_whisper_models, detect_hardware_profile,
    download_whisper_model_blocking, list_whisper_models_info, resolve_runtime_config,
    EffectiveRuntimeConfig, HardwareProfile, PerformanceConfigBundle, PerformanceSettings,
    WhisperModelInfo,
};
use paths::{default_library_dir, is_library_configured, save_library_config, AppPaths};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use tauri::{AppHandle, Emitter, Manager, State};
use transcribe::{detect_stt_engine, parse_srt, transcribe_clip_with_progress, SttEngineStatus};

#[derive(Debug, Clone, Serialize)]
pub struct TranscribeProgress {
    pub clip_id: String,
    pub stage: String,
    pub current_ms: u64,
    pub total_ms: u64,
    pub segments_count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct ExportProgressEvent {
    pub clip_id: String,
    pub stage: String,
    pub current_ms: u64,
    pub total_ms: u64,
    pub percent: f32,
    pub speed: String,
    pub encoder: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct SubtitleExportProgressEvent {
    pub clip_id: String,
    pub format: String,
    pub stage: String,
    pub output_path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct WhisperModelProgressEvent {
    pub model_id: String,
    pub stage: String,
    pub message: String,
}

pub struct AppState {
    pub db: Database,
    pub paths: RwLock<AppPaths>,
    pub active_recording: Mutex<Option<RecordingSession>>,
    pub hardware: Mutex<Option<HardwareProfile>>,
    pub active_export_cancel: Mutex<Option<Arc<AtomicBool>>>,
}

impl AppState {
    pub fn paths_snapshot(&self) -> AppPaths {
        self.paths
            .read()
            .map(|g| g.clone())
            .unwrap_or_else(|e| e.into_inner().clone())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LibrarySetupStatus {
    pub configured: bool,
    pub current_dir: String,
    pub default_dir: String,
}

#[tauri::command]
fn get_library_setup_status(state: State<'_, AppState>) -> Result<LibrarySetupStatus, String> {
    let paths = state.paths_snapshot();
    let default_dir = default_library_dir()?;
    Ok(LibrarySetupStatus {
        configured: is_library_configured(),
        current_dir: paths.root.to_string_lossy().to_string(),
        default_dir: default_dir.to_string_lossy().to_string(),
    })
}

#[tauri::command]
fn set_library_directory(
    new_dir: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<LibrarySetupStatus, String> {
    let trimmed = new_dir.trim();
    if trimmed.is_empty() {
        return Err("Library directory path cannot be empty.".to_string());
    }
    let next_paths = AppPaths::from_root(PathBuf::from(trimmed))?;
    save_library_config(&next_paths.root)?;
    state.db.reopen(&next_paths.db_path)?;
    {
        let mut guard = state
            .paths
            .write()
            .map_err(|_| "Paths lock poisoned".to_string())?;
        *guard = next_paths.clone();
    }
    if let Ok(mut hw_guard) = state.hardware.lock() {
        *hw_guard = None;
    }
    let _ = app
        .asset_protocol_scope()
        .allow_directory(&next_paths.root, true);

    let default_dir = default_library_dir()?;
    Ok(LibrarySetupStatus {
        configured: true,
        current_dir: next_paths.root.to_string_lossy().to_string(),
        default_dir: default_dir.to_string_lossy().to_string(),
    })
}

#[tauri::command]
async fn extract_clip_audio_for_ai(
    id: String,
    state: State<'_, AppState>,
) -> Result<Vec<u8>, String> {
    let clip = state
        .db
        .get_clip(&id)?
        .ok_or_else(|| format!("Clip not found: {}", id))?;
    let video_path = PathBuf::from(&clip.file_path);
    if !video_path.exists() {
        return Err(format!("Source video file missing: {}", clip.file_path));
    }
    let temp_dir = state.paths_snapshot().exports_dir;
    tauri::async_runtime::spawn_blocking(move || extract_audio_mp3_bytes(&video_path, &temp_dir))
        .await
        .map_err(|e| format!("Audio extraction task failed: {}", e))?
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EnvironmentStatus {
    pub data_dir: String,
    pub db_path: String,
    pub ffmpeg: FfmpegStatus,
    pub audio_devices: Vec<String>,
    pub stt: SttEngineStatus,
    pub hardware: HardwareProfile,
    pub settings: PerformanceSettings,
    pub effective: EffectiveRuntimeConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecordingStatus {
    pub recording: bool,
    pub clip_id: Option<String>,
    pub started_at_ms: Option<i64>,
}

async fn resolve_hardware_cached(
    state: &State<'_, AppState>,
    force_refresh: bool,
) -> Result<HardwareProfile, String> {
    if !force_refresh {
        if let Some(hw) = state
            .hardware
            .lock()
            .map_err(|_| "Hardware lock poisoned".to_string())?
            .clone()
        {
            return Ok(hw);
        }

        if let Some(cached) = state.db.load_cached_hardware_profile()? {
            let mut guard = state
                .hardware
                .lock()
                .map_err(|_| "Hardware lock poisoned".to_string())?;
            *guard = Some(cached.clone());
            return Ok(cached);
        }
    }

    let hw = tauri::async_runtime::spawn_blocking(detect_hardware_profile)
        .await
        .map_err(|e| format!("Hardware detection task failed: {}", e))?;

    let _ = state.db.save_cached_hardware_profile(&hw);
    let mut guard = state
        .hardware
        .lock()
        .map_err(|_| "Hardware lock poisoned".to_string())?;
    *guard = Some(hw.clone());
    Ok(hw)
}

async fn resolve_effective_config(state: &State<'_, AppState>) -> Result<PerformanceConfigBundle, String> {
    let hardware = resolve_hardware_cached(state, false).await?;
    let settings = state.db.load_performance_settings()?;
    let effective = resolve_runtime_config(&hardware, &settings);
    Ok(PerformanceConfigBundle {
        hardware,
        settings,
        effective,
    })
}

#[tauri::command]
async fn get_performance_config(state: State<'_, AppState>) -> Result<PerformanceConfigBundle, String> {
    resolve_effective_config(&state).await
}

#[tauri::command]
async fn save_performance_settings(
    settings: PerformanceSettings,
    state: State<'_, AppState>,
) -> Result<PerformanceConfigBundle, String> {
    state.db.save_performance_settings(&settings)?;
    resolve_effective_config(&state).await
}

#[tauri::command]
fn list_whisper_models() -> Result<Vec<WhisperModelInfo>, String> {
    Ok(list_whisper_models_info())
}

#[tauri::command]
async fn download_whisper_model(
    model_id: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Vec<WhisperModelInfo>, String> {
    let _ = app.emit(
        "whisper-model-progress",
        WhisperModelProgressEvent {
            model_id: model_id.clone(),
            stage: "downloading".to_string(),
            message: format!("Downloading {} model...", model_id),
        },
    );
    let mid = model_id.clone();
    tauri::async_runtime::spawn_blocking(move || download_whisper_model_blocking(&mid))
        .await
        .map_err(|e| format!("Whisper download task failed: {}", e))??;

    let cached = detect_cached_whisper_models();
    if let Ok(mut guard) = state.hardware.lock() {
        if let Some(hw) = guard.as_mut() {
            hw.cached_whisper_models = cached;
            let _ = state.db.save_cached_hardware_profile(hw);
        }
    }
    let _ = app.emit(
        "whisper-model-progress",
        WhisperModelProgressEvent {
            model_id: model_id.clone(),
            stage: "done".to_string(),
            message: format!("{} is ready.", model_id),
        },
    );
    Ok(list_whisper_models_info())
}

#[tauri::command]
async fn delete_whisper_model(
    model_id: String,
    state: State<'_, AppState>,
) -> Result<Vec<WhisperModelInfo>, String> {
    tauri::async_runtime::spawn_blocking(move || delete_whisper_model_files(&model_id))
        .await
        .map_err(|e| format!("Whisper delete task failed: {}", e))??;

    let cached = detect_cached_whisper_models();
    if let Ok(mut guard) = state.hardware.lock() {
        if let Some(hw) = guard.as_mut() {
            hw.cached_whisper_models = cached;
            let _ = state.db.save_cached_hardware_profile(hw);
        }
    }
    Ok(list_whisper_models_info())
}

#[tauri::command]
async fn get_environment_status(
    force_refresh: Option<bool>,
    state: State<'_, AppState>,
) -> Result<EnvironmentStatus, String> {
    let paths = state.paths_snapshot();
    let data_dir = paths.root.to_string_lossy().to_string();
    let db_path = paths.db_path.to_string_lossy().to_string();
    let mut hardware = resolve_hardware_cached(&state, force_refresh.unwrap_or(false)).await?;
    hardware.cached_whisper_models = detect_cached_whisper_models();
    let settings = state.db.load_performance_settings()?;
    let effective = resolve_runtime_config(&hardware, &settings);

    let (ffmpeg, audio_devices, stt) = tauri::async_runtime::spawn_blocking(move || {
        (check_ffmpeg(), list_audio_devices(), detect_stt_engine())
    })
    .await
    .map_err(|e| format!("Environment check task failed: {}", e))?;

    Ok(EnvironmentStatus {
        data_dir,
        db_path,
        ffmpeg,
        audio_devices,
        stt,
        hardware,
        settings,
        effective,
    })
}

#[tauri::command]
fn get_recording_status(state: State<'_, AppState>) -> Result<RecordingStatus, String> {
    let guard = state
        .active_recording
        .lock()
        .map_err(|_| "Recording lock poisoned".to_string())?;
    if let Some(session) = guard.as_ref() {
        Ok(RecordingStatus {
            recording: true,
            clip_id: Some(session.clip_id.clone()),
            started_at_ms: Some(session.started_at_ms),
        })
    } else {
        Ok(RecordingStatus {
            recording: false,
            clip_id: None,
            started_at_ms: None,
        })
    }
}

#[tauri::command]
fn list_clips(
    query: Option<String>,
    tag: Option<String>,
    state: State<'_, AppState>,
) -> Result<Vec<ClipSummary>, String> {
    state.db.list_clips(query.as_deref(), tag.as_deref())
}

#[tauri::command]
fn get_clip(id: String, state: State<'_, AppState>) -> Result<Option<ClipRecord>, String> {
    state.db.get_clip(&id)
}

#[tauri::command]
async fn start_recording(
    title: String,
    tags: String,
    audio_device: Option<String>,
    state: State<'_, AppState>,
) -> Result<RecordingStatus, String> {
    {
        let guard = state
            .active_recording
            .lock()
            .map_err(|_| "Recording lock poisoned".to_string())?;
        if guard.is_some() {
            return Err("A recording is already active.".to_string());
        }
    }

    let config = resolve_effective_config(&state).await?.effective;

    let mut guard = state
        .active_recording
        .lock()
        .map_err(|_| "Recording lock poisoned".to_string())?;
    if guard.is_some() {
        return Err("A recording is already active.".to_string());
    }

    let clip_id = uuid::Uuid::new_v4().to_string();
    let safe_title = if title.trim().is_empty() {
        format!("Screen Clip {}", chrono::Local::now().format("%Y-%m-%d %H:%M"))
    } else {
        title.trim().to_string()
    };
    let output_path = state.paths_snapshot().clips_dir.join(format!("{}.mp4", clip_id));

    let session = spawn_recording(
        clip_id.clone(),
        safe_title,
        tags.trim().to_string(),
        output_path,
        audio_device.as_deref(),
        &config,
    )?;
    let started_at_ms = session.started_at_ms;
    *guard = Some(session);

    Ok(RecordingStatus {
        recording: true,
        clip_id: Some(clip_id),
        started_at_ms: Some(started_at_ms),
    })
}

#[tauri::command]
async fn stop_recording(state: State<'_, AppState>) -> Result<ClipRecord, String> {
    let session = {
        let mut guard = state
            .active_recording
            .lock()
            .map_err(|_| "Recording lock poisoned".to_string())?;
        guard
            .take()
            .ok_or_else(|| "No active recording to stop.".to_string())?
    };

    let clip_id = session.clip_id.clone();
    let title = session.title.clone();
    let tags = session.tags.clone();
    let thumbs_dir = state.paths_snapshot().thumbs_dir;
    let id_for_thumb = clip_id.clone();

    let (output_path, probe, thumb_opt) = tauri::async_runtime::spawn_blocking(move || {
        let output_path = finish_recording(session)?;
        let probe = probe_media(&output_path)?;
        let thumb_path = thumbs_dir.join(format!("{}.jpg", id_for_thumb));
        let thumb_opt = match generate_thumbnail(&output_path, &thumb_path, probe.duration_ms) {
            Ok(()) => Some(thumb_path.to_string_lossy().to_string()),
            Err(_) => None,
        };
        Ok::<_, String>((output_path, probe, thumb_opt))
    })
    .await
    .map_err(|e| format!("Stop recording task failed: {}", e))??;

    insert_finalized_clip(&state, clip_id, title, tags, output_path, probe, thumb_opt)
}

#[tauri::command]
async fn import_video(
    source_path: String,
    title: Option<String>,
    tags: Option<String>,
    state: State<'_, AppState>,
) -> Result<ClipRecord, String> {
    let src = PathBuf::from(source_path.trim());
    if !src.exists() {
        return Err(format!("Source video file not found: {}", src.display()));
    }

    let ext = src
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("mp4")
        .to_lowercase();
    let clip_id = uuid::Uuid::new_v4().to_string();
    let dest = state.paths_snapshot().clips_dir.join(format!("{}.{}", clip_id, ext));

    let derived_title = title
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty())
        .unwrap_or_else(|| {
            src.file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("Imported Clip")
                .to_string()
        });

    let thumbs_dir = state.paths_snapshot().thumbs_dir;
    let id_for_thumb = clip_id.clone();

    let (dest, probe, thumb_opt) = tauri::async_runtime::spawn_blocking(move || {
        std::fs::copy(&src, &dest)
            .map_err(|e| format!("Failed to copy video into library: {}", e))?;
        let probe = probe_media(&dest)?;
        let thumb_path = thumbs_dir.join(format!("{}.jpg", id_for_thumb));
        let thumb_opt = match generate_thumbnail(&dest, &thumb_path, probe.duration_ms) {
            Ok(()) => Some(thumb_path.to_string_lossy().to_string()),
            Err(_) => None,
        };
        Ok::<_, String>((dest, probe, thumb_opt))
    })
    .await
    .map_err(|e| format!("Import video task failed: {}", e))??;

    insert_finalized_clip(
        &state,
        clip_id,
        derived_title,
        tags.unwrap_or_default().trim().to_string(),
        dest,
        probe,
        thumb_opt,
    )
}

fn insert_finalized_clip(
    state: &State<'_, AppState>,
    clip_id: String,
    title: String,
    tags: String,
    video_path: PathBuf,
    probe: ffmpeg::MediaProbe,
    thumb_opt: Option<String>,
) -> Result<ClipRecord, String> {
    let mut clip = state.db.insert_clip(NewClipInput {
        id: clip_id.clone(),
        title,
        notes: String::new(),
        tags,
        file_path: video_path.to_string_lossy().to_string(),
        thumb_path: thumb_opt,
        markdown_path: None,
        duration_ms: probe.duration_ms,
        file_size_bytes: probe.file_size_bytes,
    })?;

    let md_path = write_markdown_file(&clip, &state.paths_snapshot().markdown_dir)?;
    let md_str = md_path.to_string_lossy().to_string();
    state.db.set_markdown_path(&clip_id, &md_str)?;
    clip.markdown_path = Some(md_str);

    Ok(clip)
}

#[tauri::command]
fn update_clip_meta(
    id: String,
    title: String,
    notes: String,
    tags: String,
    state: State<'_, AppState>,
) -> Result<ClipRecord, String> {
    let clean_title = title.trim();
    if clean_title.is_empty() {
        return Err("Clip title cannot be empty.".to_string());
    }
    let clip = state
        .db
        .update_clip_meta(&id, clean_title, notes.trim(), tags.trim())?;
    let md_path = write_markdown_file(&clip, &state.paths_snapshot().markdown_dir)?;
    let md_str = md_path.to_string_lossy().to_string();
    state.db.set_markdown_path(&id, &md_str)?;
    let mut updated = clip;
    updated.markdown_path = Some(md_str);
    Ok(updated)
}

#[tauri::command]
fn save_transcript(
    id: String,
    segments: Vec<TranscriptSegment>,
    state: State<'_, AppState>,
) -> Result<ClipRecord, String> {
    let status = if segments.iter().any(|s| !s.text.trim().is_empty()) {
        "manual"
    } else {
        "none"
    };
    let mut clip = state.db.update_transcript(&id, &segments, status)?;
    let md_path = write_markdown_file(&clip, &state.paths_snapshot().markdown_dir)?;
    let md_str = md_path.to_string_lossy().to_string();
    state.db.set_markdown_path(&id, &md_str)?;
    clip.markdown_path = Some(md_str);
    Ok(clip)
}

#[tauri::command]
fn import_srt(
    id: String,
    srt_path: String,
    state: State<'_, AppState>,
) -> Result<ClipRecord, String> {
    let content = std::fs::read_to_string(srt_path.trim())
        .map_err(|e| format!("Failed to read SRT file: {}", e))?;
    let segments = parse_srt(&content)?;
    if segments.is_empty() {
        return Err("No valid subtitle segments found in the selected .srt file.".to_string());
    }
    let mut clip = state.db.update_transcript(&id, &segments, "manual")?;
    let md_path = write_markdown_file(&clip, &state.paths_snapshot().markdown_dir)?;
    let md_str = md_path.to_string_lossy().to_string();
    state.db.set_markdown_path(&id, &md_str)?;
    clip.markdown_path = Some(md_str);
    Ok(clip)
}

#[tauri::command]
async fn transcribe_clip_local(
    id: String,
    language: String,
    initial_prompt: Option<String>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ClipRecord, String> {
    let clip = state
        .db
        .get_clip(&id)?
        .ok_or_else(|| format!("Clip not found: {}", id))?;
    let video_path = PathBuf::from(&clip.file_path);
    if !video_path.exists() {
        return Err(format!("Source video file missing: {}", clip.file_path));
    }

    let temp_dir = state.paths_snapshot().exports_dir;
    let total_ms = clip.duration_ms.max(0) as u64;
    let clip_id_for_event = id.clone();
    let config = resolve_effective_config(&state).await?.effective;

    let segments = tauri::async_runtime::spawn_blocking(move || {
        transcribe_clip_with_progress(
            &video_path,
            &language,
            &temp_dir,
            &config,
            initial_prompt.as_deref(),
            |stage, current_ms, count| {
                let _ = app.emit(
                    "transcribe-progress",
                    TranscribeProgress {
                        clip_id: clip_id_for_event.clone(),
                        stage: stage.to_string(),
                        current_ms,
                        total_ms,
                        segments_count: count,
                    },
                );
            },
        )
    })
    .await
    .map_err(|e| format!("Transcription task failed: {}", e))??;

    let mut updated = state.db.update_transcript(&id, &segments, "ready")?;
    let md_path = write_markdown_file(&updated, &state.paths_snapshot().markdown_dir)?;
    let md_str = md_path.to_string_lossy().to_string();
    state.db.set_markdown_path(&id, &md_str)?;
    updated.markdown_path = Some(md_str);
    Ok(updated)
}

#[tauri::command]
fn auto_split_transcript(
    id: String,
    max_chars_per_line: Option<usize>,
    state: State<'_, AppState>,
) -> Result<ClipRecord, String> {
    let clip = state
        .db
        .get_clip(&id)?
        .ok_or_else(|| format!("Clip not found: {}", id))?;
    if clip.transcript_segments.is_empty() {
        return Err("Clip has no transcript segments to split.".to_string());
    }
    let chunked = chunk_segments_for_captions(
        &clip.transcript_segments,
        max_chars_per_line.unwrap_or(42),
    );
    let status = if clip.transcript_status == "ready" {
        "ready"
    } else {
        "manual"
    };
    let mut updated = state.db.update_transcript(&id, &chunked, status)?;
    let md_path = write_markdown_file(&updated, &state.paths_snapshot().markdown_dir)?;
    let md_str = md_path.to_string_lossy().to_string();
    state.db.set_markdown_path(&id, &md_str)?;
    updated.markdown_path = Some(md_str);
    Ok(updated)
}

#[tauri::command]
fn cancel_export(state: State<'_, AppState>) -> Result<bool, String> {
    let guard = state
        .active_export_cancel
        .lock()
        .map_err(|_| "Export cancel lock poisoned".to_string())?;
    if let Some(flag) = guard.as_ref() {
        flag.store(true, Ordering::Relaxed);
        Ok(true)
    } else {
        Ok(false)
    }
}

#[tauri::command]
async fn export_subtitle_file(
    id: String,
    format: String,
    style: Option<SubtitleStyle>,
    edits: Option<ClipEditPlan>,
    destination_path: Option<String>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<String, String> {
    let clip = state
        .db
        .get_clip(&id)?
        .ok_or_else(|| format!("Clip not found: {}", id))?;
    if clip.transcript_segments.is_empty() {
        return Err("Cannot export subtitles: clip has no transcript segments.".to_string());
    }

    let fmt = format.trim().to_ascii_lowercase();
    let ext = match fmt.as_str() {
        "ass" => "ass",
        "vtt" => "vtt",
        "srt" => "srt",
        other => return Err(format!("Unsupported subtitle format: {}", other)),
    };

    let _ = app.emit(
        "subtitle-export-progress",
        SubtitleExportProgressEvent {
            clip_id: id.clone(),
            format: ext.to_string(),
            stage: "formatting".to_string(),
            output_path: None,
        },
    );

    let sub_style = style.unwrap_or_default();
    let plan = edits.unwrap_or_else(|| clip.edits.clone());
    let video_path = PathBuf::from(&clip.file_path);
    let output_path = match destination_path
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty())
    {
        Some(custom) => PathBuf::from(custom),
        None => {
            let slug = make_clip_slug(&clip.title);
            let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S");
            state
                .paths_snapshot()
                .exports_dir
                .join(format!("{}-{}.{}", slug, stamp, ext))
        }
    };

    let raw_segments = clip.transcript_segments;
    let ext_owned = ext.to_string();
    let clip_id_evt = id.clone();
    let out_for_worker = output_path.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let speed = plan.speed.clamp(0.5, 4.0);
        let needs_remap = !plan.keep_ranges.is_empty() || (speed - 1.0).abs() >= 0.01;
        let segments = if needs_remap {
            remap_segments_for_edits(&raw_segments, &plan.keep_ranges, speed)
        } else {
            raw_segments
        };

        let content = match ext_owned.as_str() {
            "ass" => {
                let (base_w, base_h) = if plan.aspect_ratio == "original" && video_path.exists() {
                    probe_media(&video_path)
                        .map(|p| (p.width, p.height))
                        .unwrap_or((1920, 1080))
                } else {
                    (1920, 1080)
                };
                let (src_w, src_h) = if plan.rotate_deg == 90 || plan.rotate_deg == 270 {
                    (base_h, base_w)
                } else {
                    (base_w, base_h)
                };
                let (target_w, target_h) =
                    target_dimensions(&plan.aspect_ratio, src_w, src_h, false);
                format_ass_for_resolution(&segments, &sub_style, target_w, target_h)
            }
            "vtt" => format_vtt(&segments, sub_style.max_chars_per_line),
            _ => format_srt_wrapped(&segments, sub_style.max_chars_per_line),
        };
        if let Some(parent) = out_for_worker.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        std::fs::write(&out_for_worker, content)
            .map_err(|e| format!("Failed to write subtitle file: {}", e))
    })
    .await
    .map_err(|e| format!("Subtitle export task failed: {}", e))??;

    let out_str = output_path.to_string_lossy().to_string();
    let _ = app.emit(
        "subtitle-export-progress",
        SubtitleExportProgressEvent {
            clip_id: clip_id_evt,
            format: ext.to_string(),
            stage: "done".to_string(),
            output_path: Some(out_str.clone()),
        },
    );
    Ok(out_str)
}

fn make_clip_slug(title: &str) -> String {
    let safe_slug: String = title
        .chars()
        .map(|c| {
            if c.is_alphanumeric() {
                c.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect::<String>()
        .trim_matches('-')
        .chars()
        .take(40)
        .collect();
    if safe_slug.is_empty() {
        "clip".to_string()
    } else {
        safe_slug
    }
}

#[tauri::command]
fn get_clip_subtitle_style(
    id: String,
    state: State<'_, AppState>,
) -> Result<Option<serde_json::Value>, String> {
    let filename = format!("{}.subtitle-style.json", id);
    let paths = state.paths_snapshot();
    let candidates = [
        paths.markdown_dir.join(&filename),
        paths.clips_dir.join(&filename),
    ];
    for candidate in candidates {
        if candidate.is_file() {
            let raw = std::fs::read_to_string(&candidate)
                .map_err(|e| format!("Failed to read subtitle style sidecar: {}", e))?;
            let parsed: serde_json::Value = serde_json::from_str(&raw)
                .map_err(|e| format!("Failed to parse subtitle style sidecar: {}", e))?;
            return Ok(Some(parsed));
        }
    }
    Ok(None)
}

#[tauri::command]
fn update_clip_edits(
    id: String,
    edits: ClipEditPlan,
    state: State<'_, AppState>,
) -> Result<ClipRecord, String> {
    state.db.update_clip_edits(&id, &edits)
}

#[tauri::command]
async fn get_clip_waveform(
    id: String,
    num_bins: Option<usize>,
    state: State<'_, AppState>,
) -> Result<Vec<f32>, String> {
    let clip = state
        .db
        .get_clip(&id)?
        .ok_or_else(|| format!("Clip not found: {}", id))?;
    let video_path = PathBuf::from(&clip.file_path);
    if !video_path.exists() {
        return Err(format!("Source video file missing: {}", clip.file_path));
    }
    let bins = num_bins.unwrap_or(240);
    tauri::async_runtime::spawn_blocking(move || extract_waveform_peaks(&video_path, bins))
        .await
        .map_err(|e| format!("Waveform task failed: {}", e))?
}

#[tauri::command]
async fn detect_clip_silence(
    id: String,
    noise_db: Option<f64>,
    min_silence_sec: Option<f64>,
    state: State<'_, AppState>,
) -> Result<Vec<KeepRange>, String> {
    let clip = state
        .db
        .get_clip(&id)?
        .ok_or_else(|| format!("Clip not found: {}", id))?;
    let video_path = PathBuf::from(&clip.file_path);
    if !video_path.exists() {
        return Err(format!("Source video file missing: {}", clip.file_path));
    }
    let total_ms = clip.duration_ms.max(0) as u64;
    let db = noise_db.unwrap_or(-32.0);
    let min_sec = min_silence_sec.unwrap_or(0.8);
    tauri::async_runtime::spawn_blocking(move || {
        detect_speech_keep_ranges(&video_path, total_ms, db, min_sec)
    })
    .await
    .map_err(|e| format!("Silence detection task failed: {}", e))?
}

#[tauri::command]
async fn export_video_clip(
    id: String,
    start_sec: f64,
    end_sec: Option<f64>,
    burn_subtitles: bool,
    subtitle_style: Option<SubtitleStyle>,
    edits: Option<ClipEditPlan>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<String, String> {
    let clip = state
        .db
        .get_clip(&id)?
        .ok_or_else(|| format!("Clip not found: {}", id))?;
    let input = PathBuf::from(&clip.file_path);
    if !input.exists() {
        return Err(format!("Source video file missing: {}", clip.file_path));
    }

    let config = resolve_effective_config(&state).await?.effective;
    let input_for_probe = input.clone();
    let probe = tauri::async_runtime::spawn_blocking(move || probe_media(&input_for_probe))
        .await
        .map_err(|e| format!("Probe task failed: {}", e))??;

    let mut plan = edits.unwrap_or_else(|| clip.edits.clone());
    if plan.keep_ranges.is_empty() {
        let clip_dur_ms = probe.duration_ms.max(100) as u64;
        let s_ms = (start_sec.max(0.0) * 1000.0).round() as u64;
        let e_ms = match end_sec {
            Some(end) if end > start_sec => ((end * 1000.0).round() as u64).min(clip_dur_ms),
            _ => clip_dur_ms,
        };
        if e_ms > s_ms {
            plan.keep_ranges = vec![KeepRange {
                start_ms: s_ms,
                end_ms: e_ms,
            }];
        }
    }

    let speed = plan.speed.clamp(0.5, 4.0);
    let kept_ms: u64 = plan
        .keep_ranges
        .iter()
        .map(|r| r.end_ms.saturating_sub(r.start_ms))
        .sum();
    let total_ms = ((kept_ms as f64) / speed).round() as u64;

    let (src_w, src_h) = if plan.rotate_deg == 90 || plan.rotate_deg == 270 {
        (probe.height, probe.width)
    } else {
        (probe.width, probe.height)
    };
    let (target_w, target_h) = target_dimensions(
        &plan.aspect_ratio,
        src_w,
        src_h,
        config.tier == "eco",
    );

    let slug = make_clip_slug(&clip.title);
    let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S");
    let output_path = state
        .paths_snapshot()
        .exports_dir
        .join(format!("{}-{}.mp4", slug, stamp));

    let temp_ass = if burn_subtitles {
        if clip.transcript_segments.is_empty() {
            return Err("Cannot burn subtitles: clip has no transcript segments.".to_string());
        }
        let remapped = remap_segments_for_edits(&clip.transcript_segments, &plan.keep_ranges, speed);
        let ass_file = state
            .paths_snapshot()
            .exports_dir
            .join(format!("temp_{}.ass", uuid::Uuid::new_v4()));
        let style = subtitle_style.unwrap_or_default();
        std::fs::write(
            &ass_file,
            format_ass_for_resolution(&remapped, &style, target_w, target_h),
        )
        .map_err(|e| format!("Failed to write temporary ASS subtitle file: {}", e))?;
        Some(ass_file)
    } else {
        None
    };

    let cancel_flag = Arc::new(AtomicBool::new(false));
    {
        let mut guard = state
            .active_export_cancel
            .lock()
            .map_err(|_| "Export cancel lock poisoned".to_string())?;
        *guard = Some(cancel_flag.clone());
    }

    let _ = app.emit(
        "export-progress",
        ExportProgressEvent {
            clip_id: id.clone(),
            stage: "starting".to_string(),
            current_ms: 0,
            total_ms,
            percent: 0.0,
            speed: String::new(),
            encoder: config.encoder.clone(),
        },
    );

    let output_for_worker = output_path.clone();
    let clip_id_evt = id.clone();
    let app_for_worker = app.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        let res = export_clip_with_edits(
            &input,
            &output_for_worker,
            &plan,
            &probe,
            temp_ass.as_deref(),
            total_ms,
            &config,
            &cancel_flag,
            |upd| {
                let _ = app_for_worker.emit(
                    "export-progress",
                    ExportProgressEvent {
                        clip_id: clip_id_evt.clone(),
                        stage: "encoding".to_string(),
                        current_ms: upd.current_ms,
                        total_ms: upd.total_ms,
                        percent: upd.percent,
                        speed: upd.speed,
                        encoder: upd.encoder,
                    },
                );
            },
        );
        if let Some(ass_file) = temp_ass {
            let _ = std::fs::remove_file(ass_file);
        }
        res
    })
    .await
    .map_err(|e| format!("Export video task failed: {}", e))?;

    {
        if let Ok(mut guard) = state.active_export_cancel.lock() {
            *guard = None;
        }
    }

    let used_encoder = result?;
    let _ = app.emit(
        "export-progress",
        ExportProgressEvent {
            clip_id: id,
            stage: "done".to_string(),
            current_ms: total_ms,
            total_ms,
            percent: 100.0,
            speed: String::new(),
            encoder: used_encoder,
        },
    );

    Ok(output_path.to_string_lossy().to_string())
}

#[tauri::command]
fn get_ai_context_text(id: String, state: State<'_, AppState>) -> Result<String, String> {
    let clip = state
        .db
        .get_clip(&id)?
        .ok_or_else(|| format!("Clip not found: {}", id))?;
    Ok(format_ai_context(&clip))
}

#[tauri::command]
fn delete_clip(id: String, state: State<'_, AppState>) -> Result<(), String> {
    let paths = state.db.delete_clip(&id)?;
    let _ = std::fs::remove_file(&paths.file_path);
    if let Some(thumb) = paths.thumb_path {
        let _ = std::fs::remove_file(thumb);
    }
    if let Some(md) = paths.markdown_path {
        let _ = std::fs::remove_file(md);
    }
    Ok(())
}

#[tauri::command]
fn open_path_in_explorer(path: String) -> Result<(), String> {
    let target = Path::new(path.trim());
    if !target.exists() {
        return Err(format!("Path does not exist: {}", path));
    }

    #[cfg(target_os = "windows")]
    {
        let mut cmd = Command::new("explorer");
        if target.is_file() {
            cmd.arg(format!("/select,{}", target.display()));
        } else {
            cmd.arg(target);
        }
        cmd.spawn()
            .map_err(|e| format!("Failed to open Explorer: {}", e))?;
    }

    #[cfg(not(target_os = "windows"))]
    {
        let opener = if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
        Command::new(opener)
            .arg(target)
            .spawn()
            .map_err(|e| format!("Failed to open path: {}", e))?;
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let paths = AppPaths::resolve().expect("Failed to resolve ClipContext data directory");
    let root_dir = paths.root.clone();
    let db = Database::open(&paths.db_path).expect("Failed to open ClipContext SQLite database");

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(move |app| {
            let _ = app.asset_protocol_scope().allow_directory(&root_dir, true);
            Ok(())
        })
        .manage(AppState {
            db,
            paths: RwLock::new(paths),
            active_recording: Mutex::new(None),
            hardware: Mutex::new(None),
            active_export_cancel: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            get_library_setup_status,
            set_library_directory,
            extract_clip_audio_for_ai,
            get_environment_status,
            get_performance_config,
            save_performance_settings,
            list_whisper_models,
            download_whisper_model,
            delete_whisper_model,
            get_recording_status,
            list_clips,
            get_clip,
            get_clip_subtitle_style,
            start_recording,
            stop_recording,
            import_video,
            update_clip_meta,
            update_clip_edits,
            get_clip_waveform,
            detect_clip_silence,
            save_transcript,
            auto_split_transcript,
            import_srt,
            transcribe_clip_local,
            export_video_clip,
            cancel_export,
            export_subtitle_file,
            get_ai_context_text,
            delete_clip,
            open_path_in_explorer,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ClipContext");
}
