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

export interface TimelineMarker {
  id: string;
  time_ms: number;
  label: string;
}

export interface ZoomKeyframe {
  id: string;
  start_ms: number;
  end_ms: number;
  scale: number;
  x_pct: number;
  y_pct: number;
}

export type VideoFilterPresetId =
  | "none"
  | "vivid"
  | "cinematic"
  | "bw"
  | "warm"
  | "cool"
  | "bright_boost";

export type WatermarkPosition =
  | "top_left"
  | "top_right"
  | "bottom_left"
  | "bottom_right";

export type AspectRatioId = "original" | "16:9" | "9:16" | "1:1" | "4:5";

export type BackdropPresetId =
  | "none"
  | "solid"
  | "sunset_amber"
  | "ocean_slate"
  | "midnight_carbon"
  | "emerald_mint"
  | "violet_aurora"
  | "warm_paper";

export interface ClipEditPlan {
  keep_ranges: KeepRange[];
  aspect_ratio: AspectRatioId;
  crop_mode: "blur_bg" | "crop_center";
  speed: number;
  voice_enhance: boolean;
  blur_regions: BlurRegion[];
  filter_preset?: VideoFilterPresetId;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  fade_in_sec?: number;
  fade_out_sec?: number;
  flip_h?: boolean;
  rotate_deg?: number;
  watermark_text?: string;
  watermark_position?: WatermarkPosition;
  audio_gain_db?: number;
  mute_audio?: boolean;
  markers?: TimelineMarker[];
  backdrop_preset?: BackdropPresetId;
  backdrop_color?: string;
  backdrop_padding?: number;
  backdrop_radius?: number;
  zoom_keyframes?: ZoomKeyframe[];
}

export const DEFAULT_EDIT_PLAN: ClipEditPlan = {
  keep_ranges: [],
  aspect_ratio: "original",
  crop_mode: "blur_bg",
  speed: 1.0,
  voice_enhance: false,
  blur_regions: [],
  filter_preset: "none",
  brightness: 0,
  contrast: 1,
  saturation: 1,
  fade_in_sec: 0,
  fade_out_sec: 0,
  flip_h: false,
  rotate_deg: 0,
  watermark_text: "",
  watermark_position: "top_right",
  audio_gain_db: 0,
  mute_audio: false,
  markers: [],
  backdrop_preset: "none",
  backdrop_color: "#0f172a",
  backdrop_padding: 8,
  backdrop_radius: 16,
  zoom_keyframes: [],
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
  cpu_arch?: string;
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
  | "warm_amber_pill"
  | "mrbeast_impact"
  | "sunset_glow"
  | "cyber_magenta"
  | "podcast_clean"
  | "apple_minimal"
  | "comic_punch"
  | "ocean_wave"
  | "mono_terminal"
  | "kinetic_lime"
  | "glass_frost"
  | "netflix_crisp"
  | "gold_luxury"
  | "retro_arcade"
  | "rose_creator";

export type SubtitleAnimationId =
  | "none"
  | "fade"
  | "pop"
  | "bounce_pop"
  | "slide_up"
  | "karaoke"
  | "word_highlight"
  | "word_reveal"
  | "typewriter"
  | "glow_pulse";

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

export interface WhisperModelInfo {
  id: string;
  label: string;
  approx_size_mb: number;
  tier_hint: string;
  downloaded: boolean;
  disk_size_mb: number | null;
}

export interface LibrarySetupStatus {
  configured: boolean;
  current_dir: string;
  default_dir: string;
}
