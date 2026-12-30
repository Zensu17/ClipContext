import type { ClipEditPlan, SubtitleStyle } from "../types/clip";
import { DEFAULT_SUBTITLE_STYLE } from "../types/clip";
import { applyPresetToStyle } from "./subtitlePresets";

export interface StudioRecipe {
  id: string;
  name: string;
  builtin?: boolean;
  editsPatch: Partial<ClipEditPlan>;
  subtitleStyle: SubtitleStyle;
}

const STORAGE_KEY = "clipcontext-studio-recipes";

export const BUILTIN_RECIPES: StudioRecipe[] = [
  {
    id: "builtin-tiktok-dev",
    name: "TikTok Dev Short",
    builtin: true,
    editsPatch: {
      aspect_ratio: "9:16",
      crop_mode: "blur_bg",
      backdrop_preset: "ocean_slate",
      backdrop_padding: 6,
      backdrop_radius: 16,
      filter_preset: "vivid",
      voice_enhance: true,
    },
    subtitleStyle: {
      ...applyPresetToStyle(DEFAULT_SUBTITLE_STYLE, "hormozi_pop"),
      animation: "word_highlight",
    },
  },
  {
    id: "builtin-screen-studio",
    name: "Screen Studio Demo",
    builtin: true,
    editsPatch: {
      aspect_ratio: "16:9",
      backdrop_preset: "midnight_carbon",
      backdrop_padding: 8,
      backdrop_radius: 18,
      voice_enhance: true,
      filter_preset: "none",
    },
    subtitleStyle: {
      ...applyPresetToStyle(DEFAULT_SUBTITLE_STYLE, "apple_minimal"),
      animation: "fade",
    },
  },
  {
    id: "builtin-youtube-tutorial",
    name: "Clean YouTube Tutorial",
    builtin: true,
    editsPatch: {
      aspect_ratio: "16:9",
      backdrop_preset: "none",
      filter_preset: "none",
      voice_enhance: true,
    },
    subtitleStyle: {
      ...applyPresetToStyle(DEFAULT_SUBTITLE_STYLE, "studio_box"),
      animation: "fade",
    },
  },
];

export function loadCustomRecipes(): StudioRecipe[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StudioRecipe =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as StudioRecipe).id === "string" &&
        typeof (item as StudioRecipe).name === "string",
    );
  } catch {
    return [];
  }
}

export function loadAllRecipes(): StudioRecipe[] {
  return [...BUILTIN_RECIPES, ...loadCustomRecipes()];
}

export function saveCustomRecipe(
  name: string,
  edits: ClipEditPlan,
  subtitleStyle: SubtitleStyle,
): StudioRecipe[] {
  const cleanName = name.trim().slice(0, 40);
  if (!cleanName) return loadAllRecipes();
  const next: StudioRecipe = {
    id: `recipe-${Date.now()}`,
    name: cleanName,
    builtin: false,
    editsPatch: {
      aspect_ratio: edits.aspect_ratio,
      crop_mode: edits.crop_mode,
      speed: edits.speed,
      voice_enhance: edits.voice_enhance,
      filter_preset: edits.filter_preset,
      brightness: edits.brightness,
      contrast: edits.contrast,
      saturation: edits.saturation,
      backdrop_preset: edits.backdrop_preset,
      backdrop_padding: edits.backdrop_padding,
      backdrop_radius: edits.backdrop_radius,
      watermark_text: edits.watermark_text,
      watermark_position: edits.watermark_position,
    },
    subtitleStyle: { ...subtitleStyle },
  };
  const custom = [next, ...loadCustomRecipes()].slice(0, 20);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
  } catch {
    // Ignore storage errors.
  }
  return [...BUILTIN_RECIPES, ...custom];
}

export function deleteCustomRecipe(id: string): StudioRecipe[] {
  const custom = loadCustomRecipes().filter((r) => r.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
  } catch {
    // Ignore storage errors.
  }
  return [...BUILTIN_RECIPES, ...custom];
}

export interface ExportPreflightSummary {
  finalDurationMs: number;
  estimatedSizeMb: number;
  aspectRatio: string;
  activeEffects: string[];
}

export function buildExportPreflight(
  durationMs: number,
  edits: ClipEditPlan,
  hasTranscript: boolean,
  burnSubtitles: boolean,
  tier = "balanced",
): ExportPreflightSummary {
  const keptMs =
    edits.keep_ranges.length > 0
      ? edits.keep_ranges.reduce((acc, r) => acc + Math.max(0, r.end_ms - r.start_ms), 0)
      : Math.max(0, durationMs);
  const speed = Math.max(0.5, Math.min(4, edits.speed || 1));
  const finalDurationMs = Math.round(keptMs / speed);
  const seconds = finalDurationMs / 1000;
  const mbps = tier === "eco" ? 2.5 : tier === "studio" ? 7.0 : 4.5;
  const estimatedSizeMb = Number(Math.max(0.1, (seconds * mbps) / 8).toFixed(1));

  const activeEffects: string[] = [];
  if ((edits.backdrop_preset ?? "none") !== "none") activeEffects.push("Backdrop");
  if ((edits.zoom_keyframes ?? []).length > 0) {
    activeEffects.push(`Auto-Zoom (${edits.zoom_keyframes!.length})`);
  }
  if (edits.blur_regions.length > 0) activeEffects.push(`Blur (${edits.blur_regions.length})`);
  if ((edits.filter_preset ?? "none") !== "none") activeEffects.push("Color Grade");
  if ((edits.watermark_text ?? "").trim()) activeEffects.push("Watermark");
  if (edits.voice_enhance) activeEffects.push("Voice Polish");
  if (burnSubtitles && hasTranscript) activeEffects.push("Burned Captions");

  return {
    finalDurationMs,
    estimatedSizeMb,
    aspectRatio: edits.aspect_ratio,
    activeEffects,
  };
}
