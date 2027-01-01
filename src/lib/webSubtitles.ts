import type {
  AspectRatioId,
  ClipRecord,
  KeepRange,
  SubtitleStyle,
  TranscriptSegment,
  WordTimestamp,
} from "../types/clip";
import { getPresetMeta, resolveSegmentWords } from "./subtitlePresets";

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function pad(n: number, width = 2): string {
  return String(Math.floor(Math.max(0, n))).padStart(width, "0");
}

function formatSrtTime(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const h = Math.floor(safe / 3_600_000);
  const m = Math.floor((safe % 3_600_000) / 60_000);
  const s = Math.floor((safe % 60_000) / 1000);
  const rem = safe % 1000;
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(rem, 3)}`;
}

function formatVttTime(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const h = Math.floor(safe / 3_600_000);
  const m = Math.floor((safe % 3_600_000) / 60_000);
  const s = Math.floor((safe % 60_000) / 1000);
  const rem = safe % 1000;
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(rem, 3)}`;
}

function formatAssTime(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const h = Math.floor(safe / 3_600_000);
  const m = Math.floor((safe % 3_600_000) / 60_000);
  const s = Math.floor((safe % 60_000) / 1000);
  const cs = Math.floor((safe % 1000) / 10);
  return `${h}:${pad(m)}:${pad(s)}.${pad(cs)}`;
}

function formatShortTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${pad(m)}:${pad(s)}`;
}

function parseTimecodeMs(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  const match = /^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/.exec(cleaned);
  if (!match) return null;
  const h = Number(match[1] ?? "0");
  const m = Number(match[2]);
  const s = Number(match[3]);
  const msRaw = (match[4] ?? "0").padEnd(3, "0").slice(0, 3);
  const ms = Number(msRaw);
  if ([h, m, s, ms].some((v) => Number.isNaN(v))) return null;
  return h * 3_600_000 + m * 60_000 + s * 1000 + ms;
}

export function parseSrtText(raw: string): TranscriptSegment[] {
  const normalized = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const withoutHeader = normalized.replace(/^WEBVTT[^\n]*\n+/, "");
  const blocks = withoutHeader.split(/\n{2,}/);
  const out: TranscriptSegment[] = [];

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) continue;

    const arrowIdx = lines.findIndex((l) => l.includes("-->"));
    if (arrowIdx < 0) continue;

    const [startRaw, endAndSettings] = lines[arrowIdx].split("-->");
    const endRaw = (endAndSettings ?? "").trim().split(/\s+/)[0] ?? "";
    const startMs = parseTimecodeMs(startRaw ?? "");
    const endMs = parseTimecodeMs(endRaw);
    if (startMs === null || endMs === null || endMs <= startMs) continue;

    const text = lines
      .slice(arrowIdx + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;

    out.push({ start_ms: startMs, end_ms: endMs, text });
  }

  return out;
}

export function wrapCaptionLinesClient(text: string, maxCharsPerLine: number): string {
  const clean = text.trim().split(/\s+/).filter(Boolean).join(" ");
  const maxLen = clamp(maxCharsPerLine, 22, 64);
  if (clean.length <= maxLen) return clean;

  const midpoint = Math.floor(clean.length / 2);
  let bestSplit = -1;
  let bestDist = Number.POSITIVE_INFINITY;

  for (let i = 0; i < clean.length; i += 1) {
    if (clean[i] === " ") {
      const dist = Math.abs(i - midpoint);
      if (dist < bestDist) {
        bestDist = dist;
        bestSplit = i;
      }
    }
  }

  if (bestSplit > 0) {
    const left = clean.slice(0, bestSplit).trim();
    const right = clean.slice(bestSplit + 1).trim();
    if (left && right) return `${left}\n${right}`;
  }
  return clean;
}

function pushWordChunk(out: TranscriptSegment[], chunk: WordTimestamp[]): void {
  if (chunk.length === 0) return;
  const start_ms = chunk[0].start_ms;
  const end_ms = Math.max(chunk[chunk.length - 1].end_ms, start_ms + 450);
  const text = chunk.map((w) => w.word).join(" ");
  out.push({ start_ms, end_ms, text, words: [...chunk] });
}

export function autoSplitSegmentsClient(
  segments: TranscriptSegment[],
  maxCharsPerLine = 42,
): TranscriptSegment[] {
  const maxLine = clamp(maxCharsPerLine, 22, 64);
  const maxChunkChars = clamp(maxLine * 2, 44, 128);
  const maxChunkWords = 14;
  const out: TranscriptSegment[] = [];

  for (const seg of segments) {
    const resolved = resolveSegmentWords(seg);
    if (resolved.length === 0) continue;

    const fullText = resolved.map((w) => w.word).join(" ");
    if (fullText.length <= maxChunkChars && resolved.length <= maxChunkWords) {
      out.push({
        start_ms: seg.start_ms,
        end_ms: Math.max(seg.end_ms, seg.start_ms + 350),
        text: fullText,
        words: resolved,
      });
      continue;
    }

    let current: WordTimestamp[] = [];
    let currentLen = 0;

    for (const word of resolved) {
      const nextLen = current.length === 0 ? word.word.length : currentLen + 1 + word.word.length;
      if (current.length > 0 && (nextLen > maxChunkChars || current.length >= maxChunkWords)) {
        pushWordChunk(out, current);
        current = [];
        currentLen = 0;
      }

      const endsSentence = /[.?!]$/.test(word.word);
      const endsClause = /[,;]$/.test(word.word);
      current.push(word);
      currentLen = current.length === 1 ? word.word.length : currentLen + 1 + word.word.length;

      if (
        (endsSentence && currentLen >= Math.floor(maxLine / 2)) ||
        (endsClause && currentLen >= maxLine)
      ) {
        pushWordChunk(out, current);
        current = [];
        currentLen = 0;
      }
    }

    if (current.length > 0) {
      pushWordChunk(out, current);
    }
  }

  return out;
}

export function remapSegmentsForEdits(
  segments: TranscriptSegment[],
  keepRanges: KeepRange[],
  speed = 1.0,
): TranscriptSegment[] {
  const safeSpeed = clamp(Number.isFinite(speed) ? speed : 1.0, 0.5, 4.0);

  if (keepRanges.length === 0) {
    if (Math.abs(safeSpeed - 1.0) < 0.01) return segments;
    return segments.map((seg) => ({
      ...seg,
      start_ms: Math.round(seg.start_ms / safeSpeed),
      end_ms: Math.round(seg.end_ms / safeSpeed),
      words: seg.words?.map((w) => ({
        ...w,
        start_ms: Math.round(w.start_ms / safeSpeed),
        end_ms: Math.round(w.end_ms / safeSpeed),
      })),
    }));
  }

  const sorted = [...keepRanges]
    .filter((r) => r.end_ms > r.start_ms)
    .sort((a, b) => a.start_ms - b.start_ms);

  const out: TranscriptSegment[] = [];
  let cursorMs = 0;

  for (const range of sorted) {
    const rangeDur = range.end_ms - range.start_ms;
    for (const seg of segments) {
      const ovStart = Math.max(seg.start_ms, range.start_ms);
      const ovEnd = Math.min(seg.end_ms, range.end_ms);
      if (ovEnd <= ovStart) continue;

      const mappedStart = Math.round((cursorMs + (ovStart - range.start_ms)) / safeSpeed);
      const mappedEnd = Math.max(
        mappedStart + 100,
        Math.round((cursorMs + (ovEnd - range.start_ms)) / safeSpeed),
      );

      const words = seg.words
        ?.filter((w) => w.end_ms > range.start_ms && w.start_ms < range.end_ms)
        .map((w) => {
          const ws = Math.max(w.start_ms, range.start_ms);
          const we = Math.min(w.end_ms, range.end_ms);
          const ms = Math.round((cursorMs + (ws - range.start_ms)) / safeSpeed);
          const me = Math.max(ms + 40, Math.round((cursorMs + (we - range.start_ms)) / safeSpeed));
          return { start_ms: ms, end_ms: me, word: w.word };
        });

      out.push({
        start_ms: mappedStart,
        end_ms: mappedEnd,
        text: seg.text,
        ...(words && words.length > 0 ? { words } : {}),
      });
    }
    cursorMs += rangeDur;
  }

  return out;
}

export function formatSrtClient(segments: TranscriptSegment[], maxCharsPerLine = 42): string {
  return segments
    .map((seg, idx) => {
      const body = wrapCaptionLinesClient(seg.text, maxCharsPerLine);
      return `${idx + 1}\n${formatSrtTime(seg.start_ms)} --> ${formatSrtTime(seg.end_ms)}\n${body}\n`;
    })
    .join("\n");
}

export function formatVttClient(segments: TranscriptSegment[], maxCharsPerLine = 42): string {
  const cues = segments
    .map((seg) => {
      const body = wrapCaptionLinesClient(seg.text, maxCharsPerLine);
      return `${formatVttTime(seg.start_ms)} --> ${formatVttTime(seg.end_ms)}\n${body}\n`;
    })
    .join("\n");
  return `WEBVTT\n\n${cues}`;
}

function hexToAssColor(hex: string, alphaHex = "00"): string {
  const clean = hex.trim().replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `&H${alphaHex}FFFFFF`;
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  return `&H${alphaHex}${b}${g}${r}`.toUpperCase();
}

function escapeAssText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\{/g, "(").replace(/\}/g, ")");
}

function aspectToAssResolution(aspectRatio: AspectRatioId | string): [number, number] {
  switch (aspectRatio) {
    case "9:16":
      return [1080, 1920];
    case "1:1":
      return [1080, 1080];
    case "4:5":
      return [1080, 1350];
    default:
      return [1920, 1080];
  }
}

export function formatAssClient(
  segments: TranscriptSegment[],
  style: SubtitleStyle,
  aspectRatio: AspectRatioId | string = "original",
): string {
  const [playResX, playResY] = aspectToAssResolution(aspectRatio);
  const preset = getPresetMeta(style.preset);
  const fontSize = style.font_size === "sm" ? 38 : style.font_size === "lg" ? 56 : 46;
  const fontFamily = style.font_family || preset.fontFamily;
  const primary = hexToAssColor(style.text_color || preset.textColor, "00");
  const secondary = hexToAssColor(style.highlight_color || preset.highlightColor, "00");
  const isBox = preset.backgroundCss !== "transparent";
  const borderStyle = isBox ? 3 : 1;
  const outline = isBox ? 10 : 3;
  const alignment = style.position === "top" ? 8 : 2;
  const marginV =
    style.position === "lower_third" ? style.margin_v + 56 : Math.max(20, style.margin_v);
  const bold = preset.fontWeight >= 700 ? -1 : 0;

  const header = [
    "[Script Info]",
    "Title: ClipContext Export",
    "ScriptType: v4.00+",
    "WrapStyle: 2",
    `PlayResX: ${playResX}`,
    `PlayResY: ${playResY}`,
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Default,${fontFamily},${fontSize},${primary},${secondary},&H00121214,&H88101012,${bold},0,0,0,100,100,0,0,${borderStyle},${outline},1,${alignment},64,64,${marginV},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  const lines: string[] = [];
  const centerX = Math.round(playResX / 2);
  const anchorY = style.position === "top" ? marginV + fontSize : playResY - marginV;

  for (const seg of segments) {
    const useUpper = style.uppercase || preset.uppercase;
    const rawText = useUpper ? seg.text.toUpperCase() : seg.text;
    const wrapped = escapeAssText(wrapCaptionLinesClient(rawText, style.max_chars_per_line)).replace(
      /\n/g,
      "\\N",
    );
    const words = resolveSegmentWords(seg);

    if (style.animation === "word_highlight" && words.length > 0) {
      for (let i = 0; i < words.length; i += 1) {
        const w = words[i];
        const rendered = words
          .map((item, idx) => {
            const label = escapeAssText(useUpper ? item.word.toUpperCase() : item.word);
            if (idx === i) {
              return `{\\c${secondary}\\fscx114\\fscy114}${label}{\\c${primary}\\fscx100\\fscy100}`;
            }
            return label;
          })
          .join(" ");
        lines.push(`Dialogue: 0,${formatAssTime(w.start_ms)},${formatAssTime(w.end_ms)},Default,,0,0,0,,${rendered}`);
      }
      continue;
    }

    if (style.animation === "word_reveal" && words.length > 0) {
      for (let i = 0; i < words.length; i += 1) {
        const w = words[i];
        const rendered = words
          .slice(0, i + 1)
          .map((item) => escapeAssText(useUpper ? item.word.toUpperCase() : item.word))
          .join(" ");
        lines.push(`Dialogue: 0,${formatAssTime(w.start_ms)},${formatAssTime(w.end_ms)},Default,,0,0,0,,${rendered}`);
      }
      continue;
    }

    if (style.animation === "karaoke" && words.length > 0) {
      const kBody = words
        .map((w) => {
          const cs = Math.max(1, Math.round((w.end_ms - w.start_ms) / 10));
          const label = escapeAssText(useUpper ? w.word.toUpperCase() : w.word);
          return `{\\kf${cs}}${label}`;
        })
        .join(" ");
      lines.push(`Dialogue: 0,${formatAssTime(seg.start_ms)},${formatAssTime(seg.end_ms)},Default,,0,0,0,,${kBody}`);
      continue;
    }

    let tag = "";
    if (style.animation === "fade") {
      tag = "{\\fad(160,130)}";
    } else if (style.animation === "pop") {
      tag = "{\\fscx82\\fscy82\\t(0,140,\\fscx104\\fscy104)\\t(140,220,\\fscx100\\fscy100)}";
    } else if (style.animation === "bounce_pop") {
      tag = "{\\fscx78\\fscy78\\t(0,110,\\fscx108\\fscy108)\\t(110,210,\\fscx100\\fscy100)}";
    } else if (style.animation === "slide_up") {
      tag = `{\\move(${centerX},${anchorY + 26},${centerX},${anchorY},0,180)\\fad(120,100)}`;
    } else if (style.animation === "glow_pulse") {
      tag = `{\\blur3\\t(0,180,\\blur0.8)\\1c${secondary}\\t(0,220,\\1c${primary})}`;
    } else if (style.animation === "typewriter" && words.length > 0) {
      const typed = words
        .map((w) => {
          const offset = Math.max(0, w.start_ms - seg.start_ms);
          const label = escapeAssText(useUpper ? w.word.toUpperCase() : w.word);
          return `{\\alpha&HFF&\\t(${offset},${offset + 30},\\alpha&H00&)}${label}`;
        })
        .join(" ");
      lines.push(
        `Dialogue: 0,${formatAssTime(seg.start_ms)},${formatAssTime(seg.end_ms)},Default,,0,0,0,,${typed}`,
      );
      continue;
    }

    lines.push(
      `Dialogue: 0,${formatAssTime(seg.start_ms)},${formatAssTime(seg.end_ms)},Default,,0,0,0,,${tag}${wrapped}`,
    );
  }

  return `${header.join("\n")}\n${lines.join("\n")}\n`;
}

export function formatAiContextClient(clip: ClipRecord): string {
  const tags = clip.tags.trim() || "none";
  const header = [
    `# ${clip.title}`,
    "",
    `- Duration: ${formatShortTime(clip.duration_ms)}`,
    `- Tags: ${tags}`,
    `- Transcript Status: ${clip.transcript_status}`,
    `- Created: ${clip.created_at}`,
    "",
    "## Context Notes",
    clip.notes.trim() || "(No context notes yet.)",
    "",
    "## Transcript",
  ];

  const transcriptLines =
    clip.transcript_segments.length > 0
      ? clip.transcript_segments.map((seg) => `[${formatShortTime(seg.start_ms)}] ${seg.text}`)
      : ["(No transcript segments yet.)"];

  return `${header.join("\n")}\n${transcriptLines.join("\n")}\n`;
}

export function triggerBrowserDownload(
  filename: string,
  content: string,
  mime = "text/plain;charset=utf-8",
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Merge primary and translated segments into dual-line bilingual captions while
 * keeping original segment timestamps intact.
 */
export function mergeBilingualSegments(
  primary: TranscriptSegment[],
  translated: TranscriptSegment[],
): TranscriptSegment[] {
  return primary.map((orig, idx) => {
    const tr = translated[idx]?.text?.trim() ?? "";
    const base = orig.text.trim();
    if (!tr || tr.toLowerCase() === base.toLowerCase()) {
      return { ...orig, text: base };
    }
    return {
      start_ms: orig.start_ms,
      end_ms: orig.end_ms,
      text: `${base} | ${tr}`,
    };
  });
}
