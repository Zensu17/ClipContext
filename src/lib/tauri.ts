import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import type {
  ClipEditPlan,
  ClipRecord,
  ClipSummary,
  EnvironmentStatus,
  KeepRange,
  LibrarySetupStatus,
  PerformanceConfigBundle,
  PerformanceSettings,
  RecordingStatus,
  SubtitleStyle,
  TranscriptSegment,
  WhisperModelInfo,
} from "../types/clip";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function resolveAssetUrl(filePath: string | null): string | null {
  if (!filePath) return null;
  if (
    filePath.startsWith("blob:") ||
    filePath.startsWith("data:") ||
    filePath.startsWith("./") ||
    filePath.startsWith("http://") ||
    filePath.startsWith("https://") ||
    filePath.startsWith("web-demo://")
  ) {
    return filePath;
  }
  if (!isTauriRuntime()) return null;
  return convertFileSrc(filePath);
}

export async function getEnvironmentStatus(forceRefresh = false): Promise<EnvironmentStatus> {
  return invoke<EnvironmentStatus>("get_environment_status", { forceRefresh });
}

export async function getPerformanceConfig(): Promise<PerformanceConfigBundle> {
  return invoke<PerformanceConfigBundle>("get_performance_config");
}

export async function savePerformanceSettings(
  settings: PerformanceSettings,
): Promise<PerformanceConfigBundle> {
  return invoke<PerformanceConfigBundle>("save_performance_settings", { settings });
}

export async function listWhisperModels(): Promise<WhisperModelInfo[]> {
  return invoke<WhisperModelInfo[]>("list_whisper_models");
}

export async function downloadWhisperModel(modelId: string): Promise<WhisperModelInfo[]> {
  return invoke<WhisperModelInfo[]>("download_whisper_model", { modelId });
}

export async function deleteWhisperModel(modelId: string): Promise<WhisperModelInfo[]> {
  return invoke<WhisperModelInfo[]>("delete_whisper_model", { modelId });
}

export async function getLibrarySetupStatus(): Promise<LibrarySetupStatus> {
  return invoke<LibrarySetupStatus>("get_library_setup_status");
}

export async function setLibraryDirectory(newDir: string): Promise<LibrarySetupStatus> {
  return invoke<LibrarySetupStatus>("set_library_directory", { newDir });
}

export async function pickDirectory(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: true,
  });
  return typeof selected === "string" ? selected : null;
}

export async function extractClipAudioForAi(id: string): Promise<number[]> {
  return invoke<number[]>("extract_clip_audio_for_ai", { id });
}

export async function getRecordingStatus(): Promise<RecordingStatus> {
  return invoke<RecordingStatus>("get_recording_status");
}

export async function listClips(query?: string, tag?: string): Promise<ClipSummary[]> {
  return invoke<ClipSummary[]>("list_clips", {
    query: query?.trim() || null,
    tag: tag?.trim() || null,
  });
}

export async function getClip(id: string): Promise<ClipRecord | null> {
  return invoke<ClipRecord | null>("get_clip", { id });
}

export async function getClipSubtitleStyle(id: string): Promise<Partial<SubtitleStyle> | null> {
  return invoke<Partial<SubtitleStyle> | null>("get_clip_subtitle_style", { id });
}

export async function startRecording(
  title: string,
  tags: string,
  audioDevice: string | null,
): Promise<RecordingStatus> {
  return invoke<RecordingStatus>("start_recording", {
    title,
    tags,
    audioDevice,
  });
}

export async function stopRecording(): Promise<ClipRecord> {
  return invoke<ClipRecord>("stop_recording");
}

export async function pickVideoFile(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "Video", extensions: ["mp4", "mkv", "mov", "webm", "avi"] }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function pickSrtFile(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "Subtitles", extensions: ["srt"] }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function importVideo(
  sourcePath: string,
  title?: string,
  tags?: string,
): Promise<ClipRecord> {
  return invoke<ClipRecord>("import_video", {
    sourcePath,
    title: title ?? null,
    tags: tags ?? null,
  });
}

export async function updateClipMeta(
  id: string,
  title: string,
  notes: string,
  tags: string,
): Promise<ClipRecord> {
  return invoke<ClipRecord>("update_clip_meta", { id, title, notes, tags });
}

export async function saveTranscript(
  id: string,
  segments: TranscriptSegment[],
): Promise<ClipRecord> {
  return invoke<ClipRecord>("save_transcript", { id, segments });
}

export async function importSrt(id: string, srtPath: string): Promise<ClipRecord> {
  return invoke<ClipRecord>("import_srt", { id, srtPath });
}

export async function autoSplitTranscript(
  id: string,
  maxCharsPerLine = 42,
): Promise<ClipRecord> {
  return invoke<ClipRecord>("auto_split_transcript", { id, maxCharsPerLine });
}

export async function transcribeClipLocal(
  id: string,
  language: string,
  initialPrompt?: string,
): Promise<ClipRecord> {
  return invoke<ClipRecord>("transcribe_clip_local", {
    id,
    language,
    initialPrompt: initialPrompt?.trim() || null,
  });
}

export async function updateClipEdits(
  id: string,
  edits: ClipEditPlan,
): Promise<ClipRecord> {
  return invoke<ClipRecord>("update_clip_edits", { id, edits });
}

export async function getClipWaveform(id: string, numBins = 240): Promise<number[]> {
  return invoke<number[]>("get_clip_waveform", { id, numBins });
}

export async function detectClipSilence(
  id: string,
  noiseDb = -32,
  minSilenceSec = 0.8,
): Promise<KeepRange[]> {
  return invoke<KeepRange[]>("detect_clip_silence", { id, noiseDb, minSilenceSec });
}

export async function exportVideoClip(
  id: string,
  startSec: number,
  endSec: number | null,
  burnSubtitles: boolean,
  subtitleStyle?: SubtitleStyle,
  edits?: ClipEditPlan,
): Promise<string> {
  return invoke<string>("export_video_clip", {
    id,
    startSec,
    endSec,
    burnSubtitles,
    subtitleStyle: subtitleStyle ?? null,
    edits: edits ?? null,
  });
}

export async function cancelExport(): Promise<boolean> {
  return invoke<boolean>("cancel_export");
}

export async function pickSubtitleSavePath(
  defaultFileName: string,
  format: "srt" | "ass" | "vtt",
): Promise<string | null> {
  const selected = await save({
    defaultPath: defaultFileName,
    filters: [{ name: format.toUpperCase(), extensions: [format] }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function exportSubtitleFile(
  id: string,
  format: "srt" | "ass" | "vtt",
  style?: SubtitleStyle,
  destinationPath?: string | null,
  edits?: ClipEditPlan,
): Promise<string> {
  return invoke<string>("export_subtitle_file", {
    id,
    format,
    style: style ?? null,
    edits: edits ?? null,
    destinationPath: destinationPath ?? null,
  });
}

export async function getAiContextText(id: string): Promise<string> {
  return invoke<string>("get_ai_context_text", { id });
}

export async function deleteClip(id: string): Promise<void> {
  await invoke("delete_clip", { id });
}

export async function openPathInExplorer(path: string): Promise<void> {
  await invoke("open_path_in_explorer", { path });
}
