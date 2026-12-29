export interface TranscriptSegment {
  start_ms: number;
  end_ms: number;
  text: string;
}

export interface ClipSummary {
  id: string;
  title: string;
  tags: string;
  thumb_path: string | null;
  duration_ms: number;
  file_size_bytes: number;
  transcript_status: "none" | "ready" | "manual" | string;
  created_at: string;
  updated_at: string;
}

export interface ClipRecord extends ClipSummary {
  notes: string;
  file_path: string;
  markdown_path: string | null;
  transcript_text: string;
  transcript_segments: TranscriptSegment[];
}

export interface FfmpegStatus {
  available: boolean;
  version: string | null;
  ffprobe_available: boolean;
}

export interface SttEngineStatus {
  available: boolean;
  engine_name: string | null;
  install_hint: string;
}

export interface EnvironmentStatus {
  data_dir: string;
  db_path: string;
  ffmpeg: FfmpegStatus;
  audio_devices: string[];
  stt: SttEngineStatus;
}

export interface RecordingStatus {
  recording: boolean;
  clip_id: string | null;
  started_at_ms: number | null;
}

export interface TranscribeProgress {
  clip_id: string;
  stage: "checking_engine" | "extracting_audio" | "loading_model" | "transcribing" | string;
  current_ms: number;
  total_ms: number;
  segments_count: number;
}
