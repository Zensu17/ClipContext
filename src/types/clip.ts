export interface WordTimestamp {
  start_ms: number;
  end_ms: number;
  word: string;
}

export interface TranscriptSegment {
  start_ms: number;
  end_ms: number;
  text: string;
  words?: WordTimestamp[];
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

export interface KeepRange {
  start_ms: number;
  end_ms: number;
}

export interface BlurRegion {
  id: string;
  x_pct: number;
  y_pct: number;
  w_pct: number;
  h_pct: number;
  start_ms: number;
  end_ms: number;
  strength: number;
}

export type AspectRatioId = "original" | "16:9" | "9:16" | "1:1" | "4:5";

export interface ClipEditPlan {
  keep_ranges: KeepRange[];
  aspect_ratio: AspectRatioId;
  crop_mode: "blur_bg" | "crop_center";
  speed: number;
  voice_enhance: boolean;
  blur_regions: BlurRegion[];
}

export const DEFAULT_EDIT_PLAN: ClipEditPlan = {
  keep_ranges: [],
  aspect_ratio: "original",
  crop_mode: "blur_bg",
  speed: 1.0,
  voice_enhance: false,
  blur_regions: [],
};

export interface ClipRecord extends ClipSummary {
  notes: string;
  file_path: string;
  markdown_path: string | null;
  transcript_text: string;
  transcript_segments: TranscriptSegment[];
  edits?: ClipEditPlan;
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

export interface HardwareProfile {
  logical_cores: number;
  total_ram_gb: number;
  available_encoders: string[];
  preferred_encoder: string;
  recommended_tier: "eco" | "balanced" | "studio" | string;
  cuda_whisper_ready?: boolean;
  cached_whisper_models?: string[];
}

export interface PerformanceSettings {
  profile: "auto" | "eco" | "balanced" | "studio" | string;
  video_encoder: string;
  whisper_model: string;
  whisper_device: string;
  reduced_effects: boolean;
}

export interface EffectiveRuntimeConfig {
  tier: "eco" | "balanced" | "studio" | string;
  encoder: string;
  record_fps: number;
  record_scale_height: number | null;
  ffmpeg_threads: number;
  x264_preset: string;
  quality_crf: number;
  whisper_model: string;
  whisper_device: string;
  whisper_cpu_threads: number;
  whisper_beam_size: number;
  reduced_effects: boolean;
}

export interface PerformanceConfigBundle {
  hardware: HardwareProfile;
  settings: PerformanceSettings;
  effective: EffectiveRuntimeConfig;
}

export interface EnvironmentStatus {
  data_dir: string;
  db_path: string;
  ffmpeg: FfmpegStatus;
  audio_devices: string[];
  stt: SttEngineStatus;
  hardware: HardwareProfile;
  settings: PerformanceSettings;
  effective: EffectiveRuntimeConfig;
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

export type SubtitlePresetId =
  | "studio_box"
  | "hormozi_pop"
  | "tiktok_neon"
  | "clean_outline"
  | "minimal_cinema"
  | "broadcast_ribbon"
  | "high_contrast_yellow"
  | "paper_editorial"
  | "emerald_dev"
  | "warm_amber_pill";

export type SubtitleAnimationId =
  | "none"
  | "fade"
  | "pop"
  | "slide_up"
  | "karaoke"
  | "word_highlight"
  | "word_reveal";

export interface SubtitleStyle {
  preset: SubtitlePresetId;
  animation: SubtitleAnimationId;
  position: "bottom" | "lower_third" | "top";
  font_size: "sm" | "md" | "lg";
  font_family: string;
  text_color: string;
  highlight_color: string;
  uppercase: boolean;
  margin_v: number;
  max_chars_per_line: number;
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  preset: "studio_box",
  animation: "fade",
  position: "bottom",
  font_size: "md",
  font_family: "Segoe UI",
  text_color: "#FFFFFF",
  highlight_color: "#FFD400",
  uppercase: false,
  margin_v: 54,
  max_chars_per_line: 42,
};

export interface ExportProgressEvent {
  clip_id: string;
  stage: "starting" | "encoding" | "done" | string;
  current_ms: number;
  total_ms: number;
  percent: number;
  speed: string;
  encoder: string;
}

export interface SubtitleExportProgressEvent {
  clip_id: string;
  format: "srt" | "ass" | "vtt" | string;
  stage: "formatting" | "done" | string;
  output_path: string | null;
}
