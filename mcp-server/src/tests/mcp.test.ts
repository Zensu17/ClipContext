import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import {
  formatClipMarkdown,
  openReadOnlyDb,
  queryGetClip,
  queryListClips,
  querySearchClips,
} from "../db.js";

function seedTempDb(): { dir: string; dbPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clipcontext-mcp-test-"));
  const dbPath = path.join(dir, "clipcontext.db");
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
    `INSERT INTO clips VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    "clip-alpha",
    "Checkout Form Failure",
    "Repro on staging",
    "bug,checkout",
    "D:\\clips\\clip-alpha.mp4",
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
  return { dir, dbPath };
}

describe("ClipContext MCP database queries", () => {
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
});
