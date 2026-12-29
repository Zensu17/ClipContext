import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import {
  formatClipMarkdown,
  formatSubtitleFile,
  openReadOnlyDb,
  openReadWriteDb,
  parseSilencedetectToKeepRanges,
  queryGetClip,
  queryListClips,
  querySearchClips,
  updateClipEdits,
  updateClipMetadata,
  updateClipTranscript,
} from "../db.js";

function seedTempDb(): { dir: string; dbPath: string; mdPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clipcontext-mcp-test-"));
  const dbPath = path.join(dir, "clipcontext.db");
  const mdPath = path.join(dir, "clip-alpha.md");
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE clips (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '',
      file_path TEXT NOT NULL,
      thumb_path TEXT,
      markdown_path TEXT,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      transcript_text TEXT NOT NULL DEFAULT '',
      transcript_segments_json TEXT NOT NULL DEFAULT '[]',
      transcript_status TEXT NOT NULL DEFAULT 'none',
      edits_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE VIRTUAL TABLE clips_fts USING fts5(
      clip_id UNINDEXED,
      title,
      notes,
      tags,
      transcript_text
    );
  `);

  const segments = JSON.stringify([
    { start_ms: 1200, end_ms: 3400, text: "Submitting the form throws 500 error" },
  ]);
  db.prepare(
    `INSERT INTO clips VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, '{}', ?, ?)`,
  ).run(
    "clip-alpha",
    "Checkout Form Failure",
    "Repro on staging",
    "bug,checkout",
    "D:\\clips\\clip-alpha.mp4",
    mdPath,
    4500,
    2048,
    "Submitting the form throws 500 error",
    segments,
    "ready",
    "2026-12-29T10:00:00Z",
    "2026-12-29T10:00:00Z",
  );
  db.prepare(
    `INSERT INTO clips_fts (clip_id, title, notes, tags, transcript_text) VALUES (?, ?, ?, ?, ?)`,
  ).run(
    "clip-alpha",
    "Checkout Form Failure",
    "Repro on staging",
    "bug,checkout",
    "Submitting the form throws 500 error",
  );
  db.close();
  return { dir, dbPath, mdPath };
}

describe("ClipContext MCP v2 database & helpers", () => {
  it("lists, searches via FTS5, and formats markdown read-only", () => {
    const { dir, dbPath } = seedTempDb();
    try {
      const db = openReadOnlyDb(dbPath);
      try {
        const listed = queryListClips(db, 10);
        assert.equal(listed.length, 1);
        assert.equal(listed[0].id, "clip-alpha");

        const filteredTag = queryListClips(db, 10, "checkout");
        assert.equal(filteredTag.length, 1);

        const hits = querySearchClips(db, "throws 500");
        assert.equal(hits.length, 1);
        assert.equal(hits[0].title, "Checkout Form Failure");

        const record = queryGetClip(db, "clip-alpha");
        assert.ok(record);
        assert.equal(record.transcript_segments.length, 1);
        assert.equal(record.edits.aspect_ratio, "original");

        const md = formatClipMarkdown(record);
        assert.match(md, /title: "Checkout Form Failure"/);
        assert.match(md, /`\[00:01\.2\]` Submitting the form throws 500 error/);

        assert.equal(queryGetClip(db, "missing-id"), null);
      } finally {
        db.close();
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("updates metadata, transcript, and edits while syncing FTS5 and Markdown", () => {
    const { dir, dbPath, mdPath } = seedTempDb();
    try {
      const db = openReadWriteDb(dbPath);
      try {
        const meta = updateClipMetadata(db, "clip-alpha", {
          title: "Checkout Bug (Fixed)",
          tags: "bug,fixed",
        });
        assert.ok(meta);
        assert.equal(meta.title, "Checkout Bug (Fixed)");
        assert.equal(querySearchClips(db, "Fixed").length, 1);

        const tr = updateClipTranscript(db, "clip-alpha", [
          { start_ms: 0, end_ms: 2000, text: "PostgreSQL pool exhausted" },
        ]);
        assert.ok(tr);
        assert.equal(querySearchClips(db, "PostgreSQL").length, 1);
        assert.match(fs.readFileSync(mdPath, "utf8"), /PostgreSQL pool exhausted/);

        const edited = updateClipEdits(db, "clip-alpha", {
          aspect_ratio: "9:16",
          crop_mode: "crop_center",
          speed: 1.25,
          voice_enhance: true,
          blur_regions: [
            {
              id: "b1",
              x_pct: 10,
              y_pct: 20,
              w_pct: 30,
              h_pct: 15,
              start_ms: 0,
              end_ms: 2000,
              strength: 12,
            },
          ],
        });
        assert.ok(edited);
        assert.equal(edited.edits.aspect_ratio, "9:16");
        assert.equal(edited.edits.crop_mode, "crop_center");
        assert.equal(edited.edits.speed, 1.25);
        assert.equal(edited.edits.voice_enhance, true);
        assert.equal(edited.edits.blur_regions[0].w_pct, 30);

        const srt = formatSubtitleFile(edited.transcript_segments, "srt");
        assert.match(srt, /00:00:00,000 --> 00:00:02,000/);
        const vtt = formatSubtitleFile(edited.transcript_segments, "vtt");
        assert.match(vtt, /^WEBVTT/);
      } finally {
        db.close();
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("parses ffmpeg silencedetect output into speech keep_ranges", () => {
    const stderr = `
[silencedetect @ 000] silence_start: 2.0
[silencedetect @ 000] silence_end: 4.5 | silence_duration: 2.5
`;
    const ranges = parseSilencedetectToKeepRanges(stderr, 8000, 100);
    assert.deepEqual(ranges, [
      { start_ms: 0, end_ms: 2100 },
      { start_ms: 4400, end_ms: 8000 },
    ]);
  });
});
