import type {
  SubtitleAnimationId,
  SubtitlePresetId,
  SubtitleStyle,
  TranscriptSegment,
  WordTimestamp,
} from "../types/clip";

export type SubtitlePresetCategory = "all" | "viral" | "boxed" | "minimal" | "dev";

export interface SubtitlePresetMeta {
  id: SubtitlePresetId;
  category: Exclude<SubtitlePresetCategory, "all">;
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
    category: "boxed",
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
    category: "viral",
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
    id: "mrbeast_impact",
    category: "viral",
    label: "MrBeast Impact",
    description: "Bold Impact + lime pop",
    fontFamily: "Impact",
    textColor: "#FFFFFF",
    highlightColor: "#4ADE80",
    backgroundCss: "transparent",
    textShadow: "0 2px 0 #050505, 2px 0 0 #050505, -2px 0 0 #050505, 0 -2px 0 #050505, 0 4px 10px rgba(0,0,0,0.9)",
    fontWeight: 900,
    uppercase: true,
    recommendedAnimation: "word_highlight",
  },
  {
    id: "tiktok_neon",
    category: "viral",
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
    id: "cyber_magenta",
    category: "viral",
    label: "Cyber Magenta",
    description: "Deep indigo + neon pink",
    fontFamily: "Arial Black",
    textColor: "#F8FAFC",
    highlightColor: "#F472B6",
    backgroundCss: "rgba(30, 17, 54, 0.86)",
    textShadow: "none",
    fontWeight: 900,
    uppercase: true,
    recommendedAnimation: "pop",
  },
  {
    id: "comic_punch",
    category: "viral",
    label: "Comic Punch",
    description: "Yellow Impact + black edge",
    fontFamily: "Impact",
    textColor: "#FDE047",
    highlightColor: "#FFFFFF",
    backgroundCss: "transparent",
    textShadow: "0 2px 0 #000000, 2px 0 0 #000000, -2px 0 0 #000000, 0 -2px 0 #000000, 0 3px 8px rgba(0,0,0,0.9)",
    fontWeight: 900,
    uppercase: true,
    recommendedAnimation: "pop",
  },
  {
    id: "clean_outline",
    category: "minimal",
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
    category: "minimal",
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
    id: "apple_minimal",
    category: "minimal",
    label: "Apple Minimal",
    description: "Dark glass + soft blue",
    fontFamily: "Segoe UI",
    textColor: "#FFFFFF",
    highlightColor: "#93C5FD",
    backgroundCss: "rgba(18, 18, 20, 0.68)",
    textShadow: "none",
    fontWeight: 500,
    uppercase: false,
    recommendedAnimation: "fade",
  },
  {
    id: "broadcast_ribbon",
    category: "boxed",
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
    id: "sunset_glow",
    category: "boxed",
    label: "Sunset Glow",
    description: "Warm coral box + gold",
    fontFamily: "Segoe UI",
    textColor: "#FFF7ED",
    highlightColor: "#FDE047",
    backgroundCss: "rgba(124, 45, 18, 0.86)",
    textShadow: "none",
    fontWeight: 700,
    uppercase: false,
    recommendedAnimation: "slide_up",
  },
  {
    id: "podcast_clean",
    category: "boxed",
    label: "Podcast Clean",
    description: "Charcoal card + sky sweep",
    fontFamily: "Segoe UI",
    textColor: "#F8FAFC",
    highlightColor: "#38BDF8",
    backgroundCss: "rgba(24, 24, 27, 0.88)",
    textShadow: "none",
    fontWeight: 600,
    uppercase: false,
    recommendedAnimation: "karaoke",
  },
  {
    id: "ocean_wave",
    category: "boxed",
    label: "Ocean Wave",
    description: "Deep navy + aqua accent",
    fontFamily: "Trebuchet MS",
    textColor: "#F0F9FF",
    highlightColor: "#2DD4BF",
    backgroundCss: "rgba(12, 34, 58, 0.88)",
    textShadow: "none",
    fontWeight: 700,
    uppercase: false,
    recommendedAnimation: "word_highlight",
  },
  {
    id: "high_contrast_yellow",
    category: "boxed",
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
    category: "boxed",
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
    id: "warm_amber_pill",
    category: "boxed",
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
  {
    id: "emerald_dev",
    category: "dev",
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
    id: "mono_terminal",
    category: "dev",
    label: "Mono Terminal",
    description: "Hacker green console box",
    fontFamily: "Consolas",
    textColor: "#86EFAC",
    highlightColor: "#22C55E",
    backgroundCss: "rgba(6, 12, 10, 0.92)",
    textShadow: "none",
    fontWeight: 700,
    uppercase: false,
    recommendedAnimation: "word_reveal",
  },
  {
    id: "kinetic_lime",
    category: "viral",
    label: "Kinetic Lime",
    description: "Sharp white + neon lime pop",
    fontFamily: "Montserrat",
    textColor: "#FFFFFF",
    highlightColor: "#A3E635",
    backgroundCss: "transparent",
    textShadow: "0 2px 0 #090d0b, 2px 0 0 #090d0b, -2px 0 0 #090d0b, 0 -2px 0 #090d0b, 0 4px 10px rgba(0,0,0,0.88)",
    fontWeight: 900,
    uppercase: true,
    recommendedAnimation: "bounce_pop",
  },
  {
    id: "glass_frost",
    category: "boxed",
    label: "Glass Frost",
    description: "Frosted slate + sky accent",
    fontFamily: "Outfit",
    textColor: "#F8FAFC",
    highlightColor: "#38BDF8",
    backgroundCss: "rgba(15, 23, 42, 0.72)",
    textShadow: "none",
    fontWeight: 600,
    uppercase: false,
    recommendedAnimation: "fade",
  },
  {
    id: "netflix_crisp",
    category: "minimal",
    label: "Cinema Crisp",
    description: "Clean film subtitle + warm gold",
    fontFamily: "Space Grotesk",
    textColor: "#FFFFFF",
    highlightColor: "#FDE68A",
    backgroundCss: "transparent",
    textShadow: "0 2px 6px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.95)",
    fontWeight: 600,
    uppercase: false,
    recommendedAnimation: "fade",
  },
  {
    id: "gold_luxury",
    category: "minimal",
    label: "Gold Editorial",
    description: "Serif cream + amber glow",
    fontFamily: "Playfair Display",
    textColor: "#FEF3C7",
    highlightColor: "#F59E0B",
    backgroundCss: "transparent",
    textShadow: "0 2px 8px rgba(0,0,0,0.92), 0 0 12px rgba(245,158,11,0.3)",
    fontWeight: 700,
    uppercase: false,
    recommendedAnimation: "glow_pulse",
  },
  {
    id: "retro_arcade",
    category: "dev",
    label: "Retro Arcade",
    description: "Deep purple mono + neon rose",
    fontFamily: "JetBrains Mono",
    textColor: "#FDE68A",
    highlightColor: "#F43F5E",
    backgroundCss: "rgba(24, 10, 42, 0.90)",
    textShadow: "none",
    fontWeight: 700,
    uppercase: true,
    recommendedAnimation: "typewriter",
  },
  {
    id: "rose_creator",
    category: "viral",
    label: "Rose Creator",
    description: "Modern Poppins + coral rose",
    fontFamily: "Poppins",
    textColor: "#FFFFFF",
    highlightColor: "#FB7185",
    backgroundCss: "transparent",
    textShadow: "0 2px 0 #18090e, 2px 0 0 #18090e, -2px 0 0 #18090e, 0 -2px 0 #18090e, 0 4px 10px rgba(0,0,0,0.85)",
    fontWeight: 800,
    uppercase: false,
    recommendedAnimation: "bounce_pop",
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
  { id: "bounce_pop", label: "Elastic Bounce", hint: "High-energy overshoot pop" },
  { id: "slide_up", label: "Slide Up", hint: "Gentle vertical glide" },
  { id: "karaoke", label: "Karaoke", hint: "Smooth color sweep" },
  { id: "word_highlight", label: "Active Word", hint: "Bold pop on spoken word" },
  { id: "word_reveal", label: "Word Reveal", hint: "Builds word by word" },
  { id: "typewriter", label: "Typewriter", hint: "Crisp step-by-step typing" },
  { id: "glow_pulse", label: "Glow Pulse", hint: "Soft luminous word highlight" },
];

export const SUBTITLE_FONTS = [
  "Segoe UI",
  "Montserrat",
  "Poppins",
  "Outfit",
  "Space Grotesk",
  "JetBrains Mono",
  "Playfair Display",
  "Arial",
  "Arial Black",
  "Impact",
  "Calibri",
  "Cambria",
  "Candara",
  "Consolas",
  "Courier New",
  "Franklin Gothic Medium",
  "Georgia",
  "Lucida Console",
  "Tahoma",
  "Trebuchet MS",
  "Verdana",
  "Comic Sans MS",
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
