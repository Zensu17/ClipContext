#!/usr/bin/env node
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  formatClipMarkdown,
  formatSubtitleFile,
  openReadOnlyDb,
  openReadWriteDb,
  parseSilencedetectToKeepRanges,
  queryGetClip,
  queryListClips,
  querySearchClips,
  resolveDbPath,
  SUBTITLE_PRESETS,
  updateClipEdits,
  updateClipMetadata,
  updateClipTranscript,
} from "./db.js";

const execFileAsync = promisify(execFile);

const server = new McpServer({
  name: "clipcontext",
  version: "1.0.0",
});

function withReadDb<T>(fn: (db: ReturnType<typeof openReadOnlyDb>) => T): T {
  const db = openReadOnlyDb(resolveDbPath());
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

function withWriteDb<T>(fn: (db: ReturnType<typeof openReadWriteDb>) => T): T {
  const db = openReadWriteDb(resolveDbPath());
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

function okJson(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function errText(message: string) {
  return { isError: true as const, content: [{ type: "text" as const, text: message }] };
}

server.tool(
  "list_clips",
  "List saved ClipContext recordings with metadata, tags, durations, and transcript status.",
  {
    limit: z.number().int().min(1).max(200).optional(),
    tag: z.string().optional(),
  },
  async ({ limit, tag }) => {
    try {
      return okJson(withReadDb((db) => queryListClips(db, limit ?? 25, tag)));
    } catch (err) {
      return errText(String(err));
    }
  },
);

server.tool(
  "search_clips",
  "Search ClipContext recordings across titles, notes, tags, and transcripts using SQLite FTS5.",
  {
    query: z.string().min(1),
    limit: z.number().int().min(1).max(200).optional(),
  },
  async ({ query, limit }) => {
    try {
      return okJson(withReadDb((db) => querySearchClips(db, query, limit ?? 20)));
    } catch (err) {
      return errText(String(err));
    }
  },
);

server.tool(
  "get_clip_transcript",
  "Return metadata, notes, file path, and timestamped transcript segments for a ClipContext recording.",
  {
    clip_id: z.string().min(1),
  },
  async ({ clip_id }) => {
    try {
      const clip = withReadDb((db) => queryGetClip(db, clip_id));
      if (!clip) return errText(`Clip not found: ${clip_id}`);
      return okJson(clip);
    } catch (err) {
      return errText(String(err));
    }
  },
);

server.tool(
  "get_clip_markdown",
  "Return the Markdown context note (frontmatter, notes, and timestamped transcript) for a ClipContext recording.",
  {
    clip_id: z.string().min(1),
  },
  async ({ clip_id }) => {
    try {
      const clip = withReadDb((db) => queryGetClip(db, clip_id));
      if (!clip) return errText(`Clip not found: ${clip_id}`);
      return { content: [{ type: "text", text: formatClipMarkdown(clip) }] };
    } catch (err) {
      return errText(String(err));
    }
  },
);

server.tool(
  "get_clip_edit_state",
  "Return the current video edit plan (keep_ranges, aspect_ratio, crop_mode, speed, voice_enhance, blur_regions) for a clip.",
  {
    clip_id: z.string().min(1),
  },
  async ({ clip_id }) => {
    try {
      const clip = withReadDb((db) => queryGetClip(db, clip_id));
      if (!clip) return errText(`Clip not found: ${clip_id}`);
      return okJson({
        clip_id: clip.id,
        title: clip.title,
        duration_ms: clip.duration_ms,
        file_path: clip.file_path,
        transcript_count: clip.transcript_segments.length,
        edits: clip.edits,
      });
    } catch (err) {
      return errText(String(err));
    }
  },
);

server.tool(
  "update_clip_metadata",
  "Update a clip's title, notes, and/or comma-separated tags. Syncs SQLite FTS5 and Markdown automatically.",
  {
    clip_id: z.string().min(1),
    title: z.string().min(1).optional(),
    notes: z.string().optional(),
    tags: z.string().optional(),
  },
  async ({ clip_id, title, notes, tags }) => {
    try {
      const updated = withWriteDb((db) =>
        updateClipMetadata(db, clip_id, { title, notes, tags }),
      );
      if (!updated) return errText(`Clip not found: ${clip_id}`);
      return okJson({
        id: updated.id,
        title: updated.title,
        tags: updated.tags,
        notes: updated.notes,
        updated_at: updated.updated_at,
      });
    } catch (err) {
      return errText(String(err));
    }
  },
);

server.tool(
  "update_clip_transcript",
  "Replace a clip's timestamped transcript segments (e.g. after AI proofreading). Syncs SQLite FTS5 and Markdown automatically.",
  {
    clip_id: z.string().min(1),
    segments: z
      .array(
        z.object({
          start_ms: z.number().int().min(0),
          end_ms: z.number().int().min(0),
          text: z.string(),
        }),
      )
      .min(1),
  },
  async ({ clip_id, segments }) => {
    try {
      const updated = withWriteDb((db) => updateClipTranscript(db, clip_id, segments));
      if (!updated) return errText(`Clip not found: ${clip_id}`);
      return okJson({
        id: updated.id,
        transcript_status: updated.transcript_status,
        segments_count: updated.transcript_segments.length,
        updated_at: updated.updated_at,
      });
    } catch (err) {
      return errText(String(err));
    }
  },
);

const presetKeys = Object.keys(SUBTITLE_PRESETS) as [
  keyof typeof SUBTITLE_PRESETS,
  ...(keyof typeof SUBTITLE_PRESETS)[],
];

server.tool(
  "apply_subtitle_preset",
  "Save a studio subtitle style preset sidecar file for a clip and return its full SubtitleStyle configuration.",
  {
    clip_id: z.string().min(1),
    preset_id: z.enum(presetKeys),
  },
  async ({ clip_id, preset_id }) => {
    try {
      const clip = withReadDb((db) => queryGetClip(db, clip_id));
      if (!clip) return errText(`Clip not found: ${clip_id}`);
      const preset = SUBTITLE_PRESETS[preset_id];
      const sidecarDir = path.dirname(clip.markdown_path ?? clip.file_path);
      const sidecarPath = path.join(sidecarDir, `${clip.id}.subtitle-style.json`);
      fs.writeFileSync(sidecarPath, JSON.stringify(preset, null, 2), "utf8");
      return okJson({ clip_id: clip.id, preset_id, style_path: sidecarPath, style: preset });
    } catch (err) {
      return errText(String(err));
    }
  },
);

server.tool(
  "set_video_edits",
  "Update a clip's non-destructive video edit plan (multi-cut keep_ranges, aspect_ratio, crop_mode, speed, voice_enhance, blur_regions).",
  {
    clip_id: z.string().min(1),
    keep_ranges: z
      .array(
        z.object({
          start_ms: z.number().int().min(0),
          end_ms: z.number().int().min(100),
        }),
      )
      .optional(),
    aspect_ratio: z.enum(["original", "16:9", "9:16", "1:1", "4:5"]).optional(),
    crop_mode: z.enum(["blur_bg", "crop_center"]).optional(),
    speed: z.number().min(0.5).max(3.0).optional(),
    voice_enhance: z.boolean().optional(),
    blur_regions: z
      .array(
        z.object({
          id: z.string().min(1),
          x_pct: z.number().min(0).max(100),
          y_pct: z.number().min(0).max(100),
          w_pct: z.number().min(1).max(100),
          h_pct: z.number().min(1).max(100),
          start_ms: z.number().int().min(0),
          end_ms: z.number().int().min(100),
          strength: z.number().int().min(4).max(60),
        }),
      )
      .optional(),
    filter_preset: z
      .enum(["none", "vivid", "cinematic", "bw", "warm", "cool", "bright_boost"])
      .optional(),
    brightness: z.number().min(-0.3).max(0.3).optional(),
    contrast: z.number().min(0.5).max(1.8).optional(),
    saturation: z.number().min(0).max(2.2).optional(),
    fade_in_sec: z.number().min(0).max(3).optional(),
    fade_out_sec: z.number().min(0).max(3).optional(),
    flip_h: z.boolean().optional(),
    rotate_deg: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
    watermark_text: z.string().max(64).optional(),
    watermark_position: z
      .enum(["top_left", "top_right", "bottom_left", "bottom_right"])
      .optional(),
    audio_gain_db: z.number().min(-12).max(12).optional(),
    mute_audio: z.boolean().optional(),
    markers: z
      .array(
        z.object({
          id: z.string().min(1),
          time_ms: z.number().int().min(0),
          label: z.string().max(64),
        }),
      )
      .optional(),
    backdrop_preset: z
      .enum([
        "none",
        "solid",
        "sunset_amber",
        "ocean_slate",
        "midnight_carbon",
        "emerald_mint",
        "violet_aurora",
        "warm_paper",
      ])
      .optional(),
    backdrop_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    backdrop_padding: z.number().int().min(0).max(20).optional(),
    backdrop_radius: z.number().int().min(0).max(32).optional(),
    zoom_keyframes: z
      .array(
        z.object({
          id: z.string().min(1),
          start_ms: z.number().int().min(0),
          end_ms: z.number().int().min(100),
          scale: z.number().min(1.1).max(2.5),
          x_pct: z.number().min(0).max(100),
          y_pct: z.number().min(0).max(100),
        }),
      )
      .optional(),
  },
  async ({ clip_id, ...patch }) => {
    try {
      const updated = withWriteDb((db) => updateClipEdits(db, clip_id, patch));
      if (!updated) return errText(`Clip not found: ${clip_id}`);
      return okJson({ id: updated.id, edits: updated.edits, updated_at: updated.updated_at });
    } catch (err) {
      return errText(String(err));
    }
  },
);

server.tool(
  "detect_clip_silence",
  "Run FFmpeg silencedetect on a clip's audio and return speech keep_ranges that can be passed to set_video_edits.",
  {
    clip_id: z.string().min(1),
    noise_db: z.number().min(-60).max(-10).optional(),
    min_silence_sec: z.number().min(0.2).max(5).optional(),
  },
  async ({ clip_id, noise_db, min_silence_sec }) => {
    try {
      const clip = withReadDb((db) => queryGetClip(db, clip_id));
      if (!clip) return errText(`Clip not found: ${clip_id}`);
      const dbThreshold = noise_db ?? -32;
      const minDur = min_silence_sec ?? 0.8;
      const { stderr } = await execFileAsync(
        "ffmpeg",
        [
          "-hide_banner",
          "-nostats",
          "-i",
          clip.file_path,
          "-af",
          `silencedetect=noise=${dbThreshold}dB:d=${minDur}`,
          "-f",
          "null",
          "-",
        ],
        { maxBuffer: 10 * 1024 * 1024 },
      );
      const keepRanges = parseSilencedetectToKeepRanges(stderr, clip.duration_ms);
      return okJson({ clip_id: clip.id, noise_db: dbThreshold, min_silence_sec: minDur, keep_ranges: keepRanges });
    } catch (err) {
      return errText(String(err));
    }
  },
);

server.tool(
  "export_clip_media",
  "Export a clip's transcript as an .srt or .vtt subtitle file next to the clip (or to a specified destination path).",
  {
    clip_id: z.string().min(1),
    format: z.enum(["srt", "vtt"]),
    output_path: z.string().optional(),
  },
  async ({ clip_id, format, output_path }) => {
    try {
      const clip = withReadDb((db) => queryGetClip(db, clip_id));
      if (!clip) return errText(`Clip not found: ${clip_id}`);
      if (clip.transcript_segments.length === 0) {
        return errText(`Clip ${clip_id} has no transcript segments to export.`);
      }
      const content = formatSubtitleFile(clip.transcript_segments, format);
      const target =
        output_path?.trim() ||
        path.join(path.dirname(clip.file_path), `${clip.id}.${format}`);
      fs.writeFileSync(target, content, "utf8");
      return okJson({
        clip_id: clip.id,
        format,
        output_path: target,
        bytes: Buffer.byteLength(content, "utf8"),
      });
    } catch (err) {
      return errText(String(err));
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("ClipContext MCP server error:", err);
  process.exit(1);
});
