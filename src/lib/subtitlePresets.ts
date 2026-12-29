import type {
  SubtitleAnimationId,
  SubtitlePresetId,
  SubtitleStyle,
  TranscriptSegment,
  WordTimestamp,
} from "../types/clip";

export interface SubtitlePresetMeta {
  id: SubtitlePresetId;
  label: string;
  description: string;
  fontFamily: string;
  textColor: string;
  highlightColor: string;
  backgroundCss: string;
  textShadow: string;
  fontWeight: number;
  uppercase: boolean;
  recommendedAnimation: SubtitleAnimationId;
}

export const SUBTITLE_PRESETS: SubtitlePresetMeta[] = [
  {
    id: "studio_box",
    label: "Studio Box",
    description: "Clean translucent dark box",
    fontFamily: "Segoe UI",
    textColor: "#FFFFFF",
    highlightColor: "#FFD400",
    backgroundCss: "rgba(16, 16, 18, 0.78)",
    textShadow: "none",
    fontWeight: 500,
    uppercase: false,
    recommendedAnimation: "fade",
  },
  {
    id: "hormozi_pop",
    label: "Hormozi Bold",
    description: "High-energy bold pop",
    fontFamily: "Arial Black",
    textColor: "#FFFFFF",
    highlightColor: "#FFD400",
    backgroundCss: "transparent",
    textShadow: "0 2px 0 #0c0c0e, 2px 0 0 #0c0c0e, -2px 0 0 #0c0c0e, 0 -2px 0 #0c0c0e, 0 3px 8px rgba(0,0,0,0.85)",
    fontWeight: 900,
    uppercase: true,
    recommendedAnimation: "word_highlight",
  },
  {
    id: "tiktok_neon",
    label: "TikTok Neon",
    description: "Crisp white + cyan accent",
    fontFamily: "Arial Black",
    textColor: "#FFFFFF",
    highlightColor: "#22D3EE",
    backgroundCss: "transparent",
    textShadow: "0 2px 0 #0b1117, 1.5px 1.5px 0 #0b1117, -1.5px -1.5px 0 #0b1117, 0 3px 8px rgba(0,0,0,0.85)",
    fontWeight: 900,
    uppercase: true,
    recommendedAnimation: "pop",
  },
  {
    id: "clean_outline",
    label: "Clean Outline",
    description: "Classic readable outline",
    fontFamily: "Segoe UI",
    textColor: "#FFFFFF",
    highlightColor: "#FFD400",
    backgroundCss: "transparent",
    textShadow: "0 1px 3px rgba(0,0,0,0.95), 1px 1px 0 #121214, -1px -1px 0 #121214, 1px -1px 0 #121214, -1px 1px 0 #121214",
    fontWeight: 700,
    uppercase: false,
    recommendedAnimation: "fade",
  },
  {
    id: "minimal_cinema",
    label: "Minimal Cinema",
    description: "Serif film caption",
    fontFamily: "Georgia",
    textColor: "#F2EFE9",
    highlightColor: "#F5C469",
    backgroundCss: "transparent",
    textShadow: "0 1px 4px rgba(0,0,0,0.92), 0 0 2px rgba(0,0,0,0.85)",
    fontWeight: 400,
    uppercase: false,
    recommendedAnimation: "fade",
  },
  {
    id: "broadcast_ribbon",
    label: "Broadcast Ribbon",
    description: "Tutorial dark bar + coral",
    fontFamily: "Segoe UI",
    textColor: "#FFFFFF",
    highlightColor: "#FF6B3D",
    backgroundCss: "rgba(26, 22, 20, 0.88)",
    textShadow: "none",
    fontWeight: 600,
    uppercase: false,
    recommendedAnimation: "slide_up",
  },
  {
    id: "high_contrast_yellow",
    label: "High-Contrast",
    description: "Yellow on deep black",
    fontFamily: "Segoe UI",
    textColor: "#FFE600",
    highlightColor: "#FFFFFF",
    backgroundCss: "rgba(5, 5, 5, 0.92)",
    textShadow: "none",
    fontWeight: 700,
    uppercase: false,
    recommendedAnimation: "none",
  },
  {
    id: "paper_editorial",
    label: "Paper Editorial",
    description: "Dark ink on warm paper",
    fontFamily: "Segoe UI",
    textColor: "#1B1917",
    highlightColor: "#C23E14",
    backgroundCss: "rgba(236, 231, 221, 0.94)",
    textShadow: "none",
    fontWeight: 700,
    uppercase: false,
    recommendedAnimation: "slide_up",
  },
  {
    id: "emerald_dev",
    label: "Emerald Dev",
    description: "Mono coding walkthrough",
    fontFamily: "Consolas",
    textColor: "#F4F6F8",
    highlightColor: "#34D399",
    backgroundCss: "rgba(17, 24, 28, 0.84)",
    textShadow: "none",
    fontWeight: 700,
    uppercase: false,
    recommendedAnimation: "word_reveal",
  },
  {
    id: "warm_amber_pill",
    label: "Warm Amber",
    description: "Soft navy pill + amber",
    fontFamily: "Segoe UI",
    textColor: "#FFF8EB",
    highlightColor: "#FBBF24",
    backgroundCss: "rgba(22, 28, 36, 0.82)",
    textShadow: "none",
    fontWeight: 500,
    uppercase: false,
    recommendedAnimation: "karaoke",
  },
];

export const SUBTITLE_ANIMATIONS: Array<{
  id: SubtitleAnimationId;
  label: string;
  hint: string;
}> = [
  { id: "none", label: "Static", hint: "Instant clean cut" },
  { id: "fade", label: "Fade", hint: "Smooth fade in/out" },
  { id: "pop", label: "Pop Bounce", hint: "Elastic scale entrance" },
  { id: "slide_up", label: "Slide Up", hint: "Gentle vertical glide" },
  { id: "karaoke", label: "Karaoke", hint: "Smooth color sweep" },
  { id: "word_highlight", label: "Active Word", hint: "Bold pop on spoken word" },
  { id: "word_reveal", label: "Word Reveal", hint: "Builds word by word" },
];

export const SUBTITLE_FONTS = [
  "Segoe UI",
  "Arial Black",
  "Impact",
  "Consolas",
  "Georgia",
];

export function getPresetMeta(id: SubtitlePresetId): SubtitlePresetMeta {
  return SUBTITLE_PRESETS.find((p) => p.id === id) ?? SUBTITLE_PRESETS[0];
}

export function applyPresetToStyle(
  current: SubtitleStyle,
  presetId: SubtitlePresetId,
): SubtitleStyle {
  const meta = getPresetMeta(presetId);
  return {
    ...current,
    preset: meta.id,
    font_family: meta.fontFamily,
    text_color: meta.textColor,
    highlight_color: meta.highlightColor,
    uppercase: meta.uppercase,
    animation: meta.recommendedAnimation,
  };
}

export function resolveSegmentWords(seg: TranscriptSegment): WordTimestamp[] {
  if (seg.words && seg.words.length > 0) {
    return seg.words;
  }
  const raw = seg.text.trim().split(/\s+/).filter(Boolean);
  if (raw.length === 0) return [];

  const totalWeight = raw.reduce((acc, w) => acc + Math.max(1, w.length), 0);
  const totalDur = Math.max(seg.end_ms - seg.start_ms, raw.length * 120);
  let cursor = seg.start_ms;

  return raw.map((word, idx) => {
    const isLast = idx === raw.length - 1;
    const endMs = isLast
      ? Math.max(seg.end_ms, cursor + 80)
      : cursor + Math.max(80, Math.round(totalDur * (Math.max(1, word.length) / totalWeight)));
    const item: WordTimestamp = { start_ms: cursor, end_ms: endMs, word };
    cursor = endMs;
    return item;
  });
}

export function splitBalancedWordLines(
  words: WordTimestamp[],
  maxCharsPerLine = 42,
): WordTimestamp[][] {
  if (words.length === 0) return [];
  const maxLen = Math.max(22, Math.min(64, Math.round(maxCharsPerLine)));
  const joinedLen =
    words.reduce((acc, w) => acc + w.word.length, 0) + Math.max(0, words.length - 1);
  if (joinedLen <= maxLen || words.length < 2) {
    return [words];
  }

  const midpoint = Math.floor(joinedLen / 2);
  let acc = 0;
  let bestIdx = 1;
  let bestDist = Number.POSITIVE_INFINITY;

  for (let i = 0; i < words.length - 1; i += 1) {
    acc += words[i].word.length;
    const dist = Math.abs(acc - midpoint);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i + 1;
    }
    acc += 1;
  }

  return [words.slice(0, bestIdx), words.slice(bestIdx)];
}
