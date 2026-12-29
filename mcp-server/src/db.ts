import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface TranscriptSegment {
  start_ms: number;
  end_ms: number;
  text: string;
}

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
}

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

export function openReadOnlyDb(dbPath: string): DatabaseSync {
  if (!fs.existsSync(dbPath)) {
    throw new Error(
      `ClipContext database not found at ${dbPath}. Launch ClipContext and save at least one clip first.`,
    );
  }
  return new DatabaseSync(dbPath, { readOnly: true });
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
  const row = db
    .prepare(
      `SELECT id, title, notes, tags, file_path, markdown_path,
              duration_ms, transcript_text, transcript_segments_json,
              transcript_status, created_at, updated_at
       FROM clips
       WHERE id = ?`,
    )
    .get(clipId) as
    | (Omit<ClipRecord, "transcript_segments"> & { transcript_segments_json: string })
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
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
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
