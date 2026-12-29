import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  ClipRecord,
  ClipSummary,
  EnvironmentStatus,
  PerformanceConfigBundle,
  PerformanceSettings,
  RecordingStatus,
  TranscriptSegment,
} from "../types/clip";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function resolveAssetUrl(filePath: string | null): string | null {
  if (!filePath || !isTauriRuntime()) return null;
  return convertFileSrc(filePath);
}

export async function getEnvironmentStatus(): Promise<EnvironmentStatus> {
  return invoke<EnvironmentStatus>("get_environment_status");
}

export async function getPerformanceConfig(): Promise<PerformanceConfigBundle> {
  return invoke<PerformanceConfigBundle>("get_performance_config");
}

export async function savePerformanceSettings(
  settings: PerformanceSettings,
): Promise<PerformanceConfigBundle> {
  return invoke<PerformanceConfigBundle>("save_performance_settings", { settings });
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

export async function transcribeClipLocal(
  id: string,
  language: string,
): Promise<ClipRecord> {
  return invoke<ClipRecord>("transcribe_clip_local", { id, language });
}

export async function exportVideoClip(
  id: string,
  startSec: number,
  endSec: number | null,
  burnSubtitles: boolean,
): Promise<string> {
  return invoke<string>("export_video_clip", {
    id,
    startSec,
    endSec,
    burnSubtitles,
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
