import type { BackdropPresetId, ClipEditPlan, VideoFilterPresetId } from "../types/clip";

export interface VideoFilterPresetMeta {
  id: VideoFilterPresetId;
  label: string;
  brightness: number;
  contrast: number;
  saturation: number;
}

export const VIDEO_FILTER_PRESETS: VideoFilterPresetMeta[] = [
  { id: "none", label: "Original", brightness: 0, contrast: 1, saturation: 1 },
  { id: "vivid", label: "Vivid", brightness: 0.03, contrast: 1.12, saturation: 1.32 },
  { id: "cinematic", label: "Cinematic", brightness: -0.04, contrast: 1.18, saturation: 0.85 },
  { id: "bw", label: "B&W", brightness: 0.02, contrast: 1.16, saturation: 0 },
  { id: "warm", label: "Warm", brightness: 0.04, contrast: 1.05, saturation: 1.2 },
  { id: "cool", label: "Cool", brightness: 0.01, contrast: 1.08, saturation: 0.9 },
  { id: "bright_boost", label: "Bright+", brightness: 0.1, contrast: 1.06, saturation: 1.08 },
];

export function getVideoFilterPreset(id: VideoFilterPresetId | undefined): VideoFilterPresetMeta {
  return VIDEO_FILTER_PRESETS.find((p) => p.id === id) ?? VIDEO_FILTER_PRESETS[0];
}

export function resolveEffectiveEq(edits: ClipEditPlan): {
  brightness: number;
  contrast: number;
  saturation: number;
} {
  const base = getVideoFilterPreset(edits.filter_preset);
  const b = Math.max(-0.3, Math.min(0.3, base.brightness + (edits.brightness ?? 0)));
  const c = Math.max(0.5, Math.min(1.8, base.contrast * (edits.contrast ?? 1)));
  const s = Math.max(0, Math.min(2.2, base.saturation * (edits.saturation ?? 1)));
  return {
    brightness: Number(b.toFixed(3)),
    contrast: Number(c.toFixed(3)),
    saturation: Number(s.toFixed(3)),
  };
}

export function buildCssVideoFilter(edits: ClipEditPlan): string {
  const eq = resolveEffectiveEq(edits);
  const parts: string[] = [];
  if (Math.abs(eq.brightness) >= 0.005) {
    parts.push(`brightness(${(1 + eq.brightness).toFixed(2)})`);
  }
  if (Math.abs(eq.contrast - 1) >= 0.01) {
    parts.push(`contrast(${eq.contrast.toFixed(2)})`);
  }
  if (Math.abs(eq.saturation - 1) >= 0.01) {
    parts.push(`saturate(${eq.saturation.toFixed(2)})`);
  }
  return parts.length > 0 ? parts.join(" ") : "none";
}

export function buildCssVideoTransform(edits: ClipEditPlan): string {
  const parts: string[] = [];
  if (edits.flip_h) parts.push("scaleX(-1)");
  const deg = edits.rotate_deg ?? 0;
  if (deg !== 0) parts.push(`rotate(${deg}deg)`);
  return parts.length > 0 ? parts.join(" ") : "none";
}

export interface BackdropPresetMeta {
  id: BackdropPresetId;
  label: string;
  cssGradient: string;
  swatchCss: string;
}

export const BACKDROP_PRESETS: BackdropPresetMeta[] = [
  {
    id: "none",
    label: "Off",
    cssGradient: "none",
    swatchCss: "linear-gradient(135deg, #1f2430 0%, #14171f 100%)",
  },
  {
    id: "solid",
    label: "Solid",
    cssGradient: "#0f172a",
    swatchCss: "linear-gradient(135deg, #e65a2b 0%, #0f172a 100%)",
  },
  {
    id: "sunset_amber",
    label: "Sunset",
    cssGradient: "linear-gradient(135deg, #f97316 0%, #be123c 100%)",
    swatchCss: "linear-gradient(135deg, #f97316 0%, #be123c 100%)",
  },
  {
    id: "ocean_slate",
    label: "Ocean",
    cssGradient: "linear-gradient(135deg, #0ea5e9 0%, #1e3a8a 100%)",
    swatchCss: "linear-gradient(135deg, #0ea5e9 0%, #1e3a8a 100%)",
  },
  {
    id: "midnight_carbon",
    label: "Carbon",
    cssGradient: "linear-gradient(135deg, #334155 0%, #090d16 100%)",
    swatchCss: "linear-gradient(135deg, #334155 0%, #090d16 100%)",
  },
  {
    id: "emerald_mint",
    label: "Emerald",
    cssGradient: "linear-gradient(135deg, #10b981 0%, #0f766e 100%)",
    swatchCss: "linear-gradient(135deg, #10b981 0%, #0f766e 100%)",
  },
  {
    id: "violet_aurora",
    label: "Aurora",
    cssGradient: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
    swatchCss: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
  },
  {
    id: "warm_paper",
    label: "Paper",
    cssGradient: "linear-gradient(135deg, #fef3c7 0%, #cbd5e1 100%)",
    swatchCss: "linear-gradient(135deg, #fef3c7 0%, #cbd5e1 100%)",
  },
];

export function getBackdropPreset(id: BackdropPresetId | undefined): BackdropPresetMeta {
  return BACKDROP_PRESETS.find((p) => p.id === id) ?? BACKDROP_PRESETS[0];
}

export function resolveBackdropBackground(
  preset: BackdropPresetId | undefined,
  customColor?: string,
): string {
  if (preset === "solid") {
    const clean = (customColor ?? "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean : "#0f172a";
  }
  return getBackdropPreset(preset).cssGradient;
}
