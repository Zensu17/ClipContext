import type { ClipRecord, ClipSummary, TranscriptSegment } from "../types/clip";

export function formatDuration(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatTimestamp(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** idx;
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function splitTags(raw: string): string[] {
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

export function collectUniqueTags(clips: ClipSummary[]): string[] {
  const seen = new Map<string, string>();
  for (const clip of clips) {
    for (const tag of splitTags(clip.tags)) {
      const key = tag.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, tag);
      }
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}

export function formatAiContextLocal(clip: ClipRecord): string {
  const lines = [
    "## ClipContext Recording",
    `Title: ${clip.title}`,
    `Clip ID: ${clip.id}`,
    `Duration: ${formatTimestamp(clip.duration_ms)}`,
    `Source File: ${clip.file_path}`,
  ];
  if (clip.tags.trim()) {
    lines.push(`Tags: ${clip.tags.trim()}`);
  }
  if (clip.notes.trim()) {
    lines.push("", "### Notes", clip.notes.trim());
  }
  lines.push("", "### Transcript");
  if (clip.transcript_segments.length === 0) {
    lines.push("No transcript available.");
  } else {
    for (const seg of clip.transcript_segments) {
      lines.push(`[${formatTimestamp(seg.start_ms)}] ${seg.text.trim()}`);
    }
  }
  return lines.join("\n");
}

export function parseTimestampInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Math.round(Number(trimmed) * 1000);
  }
  const match = /^(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/.exec(trimmed);
  if (!match) return null;
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const fracRaw = match[3] ?? "0";
  const millis = Number(fracRaw.padEnd(3, "0").slice(0, 3));
  if (seconds >= 60) return null;
  return (minutes * 60 + seconds) * 1000 + millis;
}

export function wrapCaptionLines(text: string, maxCharsPerLine = 42): string {
  const clean = text.trim().replace(/\s+/g, " ");
  const maxLen = Math.max(22, Math.min(64, Math.round(maxCharsPerLine)));
  if (clean.length <= maxLen) {
    return clean;
  }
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
    if (left && right) {
      return `${left}\n${right}`;
    }
  }
  return clean;
}

export function formatSrtFromSegments(segments: TranscriptSegment[]): string {
  const toSrtTime = (ms: number): string => {
    const safe = Math.max(0, Math.round(ms));
    const h = Math.floor(safe / 3_600_000);
    const m = Math.floor((safe % 3_600_000) / 60_000);
    const s = Math.floor((safe % 60_000) / 1000);
    const milli = safe % 1000;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(milli).padStart(3, "0")}`;
  };
  return segments
    .filter((seg) => seg.text.trim().length > 0)
    .map(
      (seg, idx) =>
        `${idx + 1}\n${toSrtTime(seg.start_ms)} --> ${toSrtTime(Math.max(seg.end_ms, seg.start_ms + 200))}\n${seg.text.trim()}`,
    )
    .join("\n\n");
}
