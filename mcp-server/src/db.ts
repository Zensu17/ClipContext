import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface TranscriptSegment {
  start_ms: number;
  end_ms: number;
  text: string;
}

export interface KeepRange {
  start_ms: number;
  end_ms: number;
}

export interface BlurRegion {
  id: string;
  start_ms: number;
  end_ms: number;
  x: number;
  y: number;
  w: number;
  h: number;
  strength: number;
}

export interface ClipEditPlan {
  keep_ranges: KeepRange[];
  aspect_ratio: "original" | "16:9" | "9:16" | "1:1" | "4:5";
  fit_mode: "blur_bg" | "crop_center";
  speed: number;
  voice_enhance: boolean;
  blur_regions: BlurRegion[];
}

export const DEFAULT_EDIT_PLAN: ClipEditPlan = {
  keep_ranges: [],
  aspect_ratio: "original",
  fit_mode: "blur_bg",
  speed: 1.0,
  voice_enhance: false,
  blur_regions: [],
};

export interface ClipSummary {
  id: string;
  title: string;
  tags: string;
  duration_ms: number;
  transcript_status: string;
  created_at: string;
  updated_at: string;
}

export interface ClipRecord extends ClipSummary {
  notes: string;
  file_path: string;
  markdown_path: string | null;
  transcript_text: string;
  transcript_segments: TranscriptSegment[];
  edits: ClipEditPlan;
}

export const SUBTITLE_PRESETS = {
  tiktok_bounce: {
    preset_id: "tiktok_bounce",
    font_family: "Segoe UI",
    font_size: 64,
    primary_color: "#FFFFFF",
    outline_color: "#000000",
    outline_width: 4,
    position: "bottom",
    margin_v: 130,
    max_chars_per_line: 24,
    animation: "bounce",
    highlight_color: "#FACC15",
    bg_box: false,
    uppercase: true,
    letter_spacing: 0,
  },
  hormozi_bold: {
    preset_id: "hormozi_bold",
    font_family: "Segoe UI",
    font_size: 68,
    primary_color: "#FFFFFF",
    outline_color: "#000000",
    outline_width: 5,
    position: "bottom",
    margin_v: 140,
    max_chars_per_line: 22,
    animation: "word_pop",
    highlight_color: "#22C55E",
    bg_box: false,
    uppercase: true,
    letter_spacing: 1,
  },
  clean_studio: {
    preset_id: "clean_studio",
    font_family: "Segoe UI",
    font_size: 46,
    primary_color: "#F8FAFC",
    outline_color: "#0F172A",
    outline_width: 2,
    position: "bottom",
    margin_v: 56,
    max_chars_per_line: 42,
    animation: "fade_slide",
    highlight_color: "#38BDF8",
    bg_box: true,
    uppercase: false,
    letter_spacing: 0,
  },
  minimal_news: {
    preset_id: "minimal_news",
    font_family: "Segoe UI",
    font_size: 42,
    primary_color: "#FFFFFF",
    outline_color: "#000000",
    outline_width: 2,
    position: "bottom",
    margin_v: 48,
    max_chars_per_line: 44,
    animation: "fade",
    highlight_color: "#F59E0B",
    bg_box: true,
    uppercase: false,
    letter_spacing: 0,
  },
  karaoke_neon: {
    preset_id: "karaoke_neon",
    font_family: "Segoe UI",
    font_size: 54,
    primary_color: "#E2E8F0",
    outline_color: "#090D16",
    outline_width: 3,
    position: "bottom",
    margin_v: 72,
    max_chars_per_line: 32,
    animation: "karaoke",
    highlight_color: "#38BDF8",
    bg_box: false,
    uppercase: false,
    letter_spacing: 0,
  },
  typewriter_dev: {
    preset_id: "typewriter_dev",
    font_family: "Cascadia Code",
    font_size: 40,
    primary_color: "#E2E8F0",
    outline_color: "#0F172A",
    outline_width: 2,
    position: "bottom",
    margin_v: 52,
    max_chars_per_line: 40,
    animation: "typewriter",
    highlight_color: "#34D399",
    bg_box: true,
    uppercase: false,
    letter_spacing: 0,
  },
  pop_box_yellow: {
    preset_id: "pop_box_yellow",
    font_family: "Segoe UI",
    font_size: 52,
    primary_color: "#FACC15",
    outline_color: "#000000",
    outline_width: 3,
    position: "bottom",
    margin_v: 80,
    max_chars_per_line: 28,
    animation: "pop",
    highlight_color: "#FFFFFF",
    bg_box: true,
    uppercase: true,
    letter_spacing: 0,
  },
  cinematic_serif: {
    preset_id: "cinematic_serif",
    font_family: "Georgia",
    font_size: 44,
    primary_color: "#F8FAFC",
    outline_color: "#000000",
    outline_width: 2,
    position: "bottom",
    margin_v: 60,
    max_chars_per_line: 44,
    animation: "fade",
    highlight_color: "#FDE68A",
    bg_box: false,
    uppercase: false,
    letter_spacing: 1,
  },
  youtube_clean: {
    preset_id: "youtube_clean",
    font_family: "Segoe UI",
    font_size: 48,
    primary_color: "#FFFFFF",
    outline_color: "#09090B",
    outline_width: 3,
    position: "bottom",
    margin_v: 64,
    max_chars_per_line: 38,
    animation: "word_highlight",
    highlight_color: "#60A5FA",
    bg_box: true,
    uppercase: false,
    letter_spacing: 0,
  },
  gamer_energetic: {
    preset_id: "gamer_energetic",
    font_family: "Segoe UI",
    font_size: 60,
    primary_color: "#FFFFFF",
    outline_color: "#1E1B4B",
    outline_width: 4,
    position: "bottom",
    margin_v: 96,
    max_chars_per_line: 26,
    animation: "bounce",
    highlight_color: "#F472B6",
    bg_box: false,
    uppercase: true,
    letter_spacing: 1,
  },
} as const;

export function resolveDbPath(): string {
  const override = process.env.CLIPCONTEXT_DATA_DIR?.trim();
  if (override) {
    return path.join(override, "clipcontext.db");
  }
  const localAppData = process.env.LOCALAPPDATA?.trim();
  if (localAppData) {
    return path.join(localAppData, "ClipContext", "clipcontext.db");
  }
  const home = process.env.HOME?.trim() ?? ".";
  return path.join(home, ".local", "share", "ClipContext", "clipcontext.db");
}

function buildFtsQuery(raw: string): string {
  return raw
    .split(/\s+/)
    .map((token) => token.replace(/[^a-zA-Z0-9_-]/g, ""))
    .filter(Boolean)
    .map((token) => `"${token}"*`)
    .join(" AND ");
}

function formatShortTimestamp(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

function formatSrtTime(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const h = Math.floor(safe / 3600000);
  const m = Math.floor((safe % 3600000) / 60000);
  const s = Math.floor((safe % 60000) / 1000);
  const rem = safe % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(rem).padStart(3, "0")}`;
}

function formatVttTime(ms: number): string {
  return formatSrtTime(ms).replace(",", ".");
}

function hasEditsColumn(db: DatabaseSync): boolean {
  const cols = db.prepare("PRAGMA table_info(clips)").all() as Array<{ name: string }>;
  return cols.some((c) => c.name === "edits_json");
}

function parseEditPlan(raw: string | undefined): ClipEditPlan {
  if (!raw) return { ...DEFAULT_EDIT_PLAN };
  try {
    const parsed = JSON.parse(raw) as Partial<ClipEditPlan>;
    return {
      keep_ranges: Array.isArray(parsed.keep_ranges) ? parsed.keep_ranges : [],
      aspect_ratio: parsed.aspect_ratio ?? "original",
      fit_mode: parsed.fit_mode ?? "blur_bg",
      speed: typeof parsed.speed === "number" ? parsed.speed : 1.0,
      voice_enhance: Boolean(parsed.voice_enhance),
      blur_regions: Array.isArray(parsed.blur_regions) ? parsed.blur_regions : [],
    };
  } catch {
    return { ...DEFAULT_EDIT_PLAN };
  }
}

export function openReadOnlyDb(dbPath: string): DatabaseSync {
  if (!fs.existsSync(dbPath)) {
    throw new Error(
      `ClipContext database not found at ${dbPath}. Launch ClipContext and save at least one clip first.`,
    );
  }
  return new DatabaseSync(dbPath, { readOnly: true });
}

export function openReadWriteDb(dbPath: string): DatabaseSync {
  if (!fs.existsSync(dbPath)) {
    throw new Error(
      `ClipContext database not found at ${dbPath}. Launch ClipContext and save at least one clip first.`,
    );
  }
  const db = new DatabaseSync(dbPath);
  if (!hasEditsColumn(db)) {
    db.exec("ALTER TABLE clips ADD COLUMN edits_json TEXT NOT NULL DEFAULT '{}'");
  }
  return db;
}

export function queryListClips(
  db: DatabaseSync,
  limit = 25,
  tag?: string,
): ClipSummary[] {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const rows = db
    .prepare(
      `SELECT id, title, tags, duration_ms, transcript_status, created_at, updated_at
       FROM clips
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(safeLimit) as unknown as ClipSummary[];

  if (!tag?.trim()) {
    return rows;
  }
  const needle = tag.trim().toLowerCase();
  return rows.filter((row) =>
    row.tags
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .includes(needle),
  );
}

export function querySearchClips(
  db: DatabaseSync,
  query: string,
  limit = 20,
): ClipSummary[] {
  const fts = buildFtsQuery(query);
  if (!fts) {
    return queryListClips(db, limit);
  }
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  return db
    .prepare(
      `SELECT c.id, c.title, c.tags, c.duration_ms, c.transcript_status, c.created_at, c.updated_at
       FROM clips c
       INNER JOIN clips_fts f ON f.clip_id = c.id
       WHERE clips_fts MATCH ?
       ORDER BY c.created_at DESC
       LIMIT ?`,
    )
    .all(fts, safeLimit) as unknown as ClipSummary[];
}

export function queryGetClip(db: DatabaseSync, clipId: string): ClipRecord | null {
  const selectEdits = hasEditsColumn(db) ? ", edits_json" : ", '{}' AS edits_json";
  const row = db
    .prepare(
      `SELECT id, title, notes, tags, file_path, markdown_path,
              duration_ms, transcript_text, transcript_segments_json,
              transcript_status, created_at, updated_at${selectEdits}
       FROM clips
       WHERE id = ?`,
    )
    .get(clipId) as
    | (Omit<ClipRecord, "transcript_segments" | "edits"> & {
        transcript_segments_json: string;
        edits_json?: string;
      })
    | undefined;

  if (!row) return null;

  let segments: TranscriptSegment[] = [];
  try {
    segments = JSON.parse(row.transcript_segments_json) as TranscriptSegment[];
  } catch {
    segments = [];
  }

  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    tags: row.tags,
    file_path: row.file_path,
    markdown_path: row.markdown_path,
    duration_ms: row.duration_ms,
    transcript_text: row.transcript_text,
    transcript_segments: segments,
    transcript_status: row.transcript_status,
    edits: parseEditPlan(row.edits_json),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function syncFtsAndMarkdown(db: DatabaseSync, clipId: string): ClipRecord | null {
  const clip = queryGetClip(db, clipId);
  if (!clip) return null;

  db.prepare("DELETE FROM clips_fts WHERE clip_id = ?").run(clipId);
  db.prepare(
    "INSERT INTO clips_fts (clip_id, title, notes, tags, transcript_text) VALUES (?, ?, ?, ?, ?)",
  ).run(clip.id, clip.title, clip.notes, clip.tags, clip.transcript_text);

  if (clip.markdown_path && fs.existsSync(path.dirname(clip.markdown_path))) {
    fs.writeFileSync(clip.markdown_path, formatClipMarkdown(clip), "utf8");
  }
  return clip;
}

export function updateClipMetadata(
  db: DatabaseSync,
  clipId: string,
  patch: { title?: string; notes?: string; tags?: string },
): ClipRecord | null {
  const existing = queryGetClip(db, clipId);
  if (!existing) return null;

  const title = patch.title !== undefined ? patch.title.trim() || existing.title : existing.title;
  const notes = patch.notes !== undefined ? patch.notes : existing.notes;
  const tags = patch.tags !== undefined ? patch.tags.trim() : existing.tags;
  const now = new Date().toISOString();

  db.prepare("UPDATE clips SET title = ?, notes = ?, tags = ?, updated_at = ? WHERE id = ?").run(
    title,
    notes,
    tags,
    now,
    clipId,
  );
  return syncFtsAndMarkdown(db, clipId);
}

export function updateClipTranscript(
  db: DatabaseSync,
  clipId: string,
  segments: TranscriptSegment[],
): ClipRecord | null {
  const existing = queryGetClip(db, clipId);
  if (!existing) return null;

  const clean = segments
    .map((s) => ({
      start_ms: Math.max(0, Math.round(s.start_ms)),
      end_ms: Math.max(Math.round(s.end_ms), Math.round(s.start_ms) + 100),
      text: s.text.trim(),
    }))
    .filter((s) => s.text.length > 0);

  const transcriptText = clean.map((s) => s.text).join("\n");
  const status = clean.length > 0 ? "ready" : "none";
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE clips
     SET transcript_text = ?, transcript_segments_json = ?, transcript_status = ?, updated_at = ?
     WHERE id = ?`,
  ).run(transcriptText, JSON.stringify(clean), status, now, clipId);

  return syncFtsAndMarkdown(db, clipId);
}

export function updateClipEdits(
  db: DatabaseSync,
  clipId: string,
  patch: Partial<ClipEditPlan>,
): ClipRecord | null {
  const existing = queryGetClip(db, clipId);
  if (!existing) return null;

  const merged: ClipEditPlan = {
    keep_ranges: patch.keep_ranges ?? existing.edits.keep_ranges,
    aspect_ratio: patch.aspect_ratio ?? existing.edits.aspect_ratio,
    fit_mode: patch.fit_mode ?? existing.edits.fit_mode,
    speed: patch.speed ?? existing.edits.speed,
    voice_enhance: patch.voice_enhance ?? existing.edits.voice_enhance,
    blur_regions: patch.blur_regions ?? existing.edits.blur_regions,
  };
  const now = new Date().toISOString();

  db.prepare("UPDATE clips SET edits_json = ?, updated_at = ? WHERE id = ?").run(
    JSON.stringify(merged),
    now,
    clipId,
  );
  return queryGetClip(db, clipId);
}

export function parseSilencedetectToKeepRanges(
  stderr: string,
  totalDurationMs: number,
  padMs = 80,
): KeepRange[] {
  const starts: number[] = [];
  const ends: number[] = [];

  for (const line of stderr.split(/\r?\n/)) {
    const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (startMatch) {
      starts.push(Math.round(Number(startMatch[1]) * 1000));
      continue;
    }
    const endMatch = line.match(/silence_end:\s*([0-9.]+)/);
    if (endMatch) {
      ends.push(Math.round(Number(endMatch[1]) * 1000));
    }
  }

  if (starts.length === 0) {
    return [{ start_ms: 0, end_ms: Math.max(100, totalDurationMs) }];
  }

  const keep: KeepRange[] = [];
  let cursor = 0;

  for (let i = 0; i < starts.length; i += 1) {
    const silStart = starts[i];
    const silEnd = ends[i] ?? totalDurationMs;
    const segEnd = Math.min(totalDurationMs, silStart + padMs);
    if (segEnd - cursor >= 150) {
      keep.push({ start_ms: cursor, end_ms: segEnd });
    }
    cursor = Math.max(cursor, silEnd - padMs);
  }

  if (totalDurationMs - cursor >= 150) {
    keep.push({ start_ms: cursor, end_ms: totalDurationMs });
  }

  return keep.length > 0 ? keep : [{ start_ms: 0, end_ms: Math.max(100, totalDurationMs) }];
}

export function formatSubtitleFile(
  segments: TranscriptSegment[],
  format: "srt" | "vtt",
): string {
  if (format === "srt") {
    return segments
      .map(
        (s, idx) =>
          `${idx + 1}\n${formatSrtTime(s.start_ms)} --> ${formatSrtTime(s.end_ms)}\n${s.text.trim()}\n`,
      )
      .join("\n");
  }
  const body = segments
    .map(
      (s) => `${formatVttTime(s.start_ms)} --> ${formatVttTime(s.end_ms)}\n${s.text.trim()}\n`,
    )
    .join("\n");
  return `WEBVTT\n\n${body}`;
}

export function formatClipMarkdown(clip: ClipRecord): string {
  const tagsYaml = clip.tags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .join(", ");

  const lines = [
    "---",
    `id: ${clip.id}`,
    `title: "${clip.title.replace(/"/g, '\\"')}"`,
    `created_at: ${clip.created_at}`,
    `duration_ms: ${clip.duration_ms}`,
    `tags: [${tagsYaml}]`,
    `source_file: "${clip.file_path.replace(/"/g, '\\"')}"`,
    `transcript_status: ${clip.transcript_status}`,
    "---",
    "",
    `# ${clip.title}`,
    "",
  ];

  if (clip.notes.trim()) {
    lines.push("## Notes", "", clip.notes.trim(), "");
  }

  lines.push("## Transcript", "");
  if (clip.transcript_segments.length === 0) {
    lines.push("No transcript saved yet.");
  } else {
    for (const seg of clip.transcript_segments) {
      lines.push(`- \`[${formatShortTimestamp(seg.start_ms)}]\` ${seg.text.trim()}`);
    }
  }
  return lines.join("\n") + "\n";
}
