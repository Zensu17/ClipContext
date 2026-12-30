import { describe, expect, it } from "vitest";
import { DEFAULT_SUBTITLE_STYLE, type ClipRecord } from "../types/clip";
import {
  autoSplitSegmentsClient,
  formatAiContextClient,
  formatAssClient,
  formatSrtClient,
  formatVttClient,
  mergeBilingualSegments,
  parseSrtText,
  remapSegmentsForEdits,
} from "./webSubtitles";

describe("webSubtitles client engine", () => {
  it("parses multiline SRT with CRLF and WebVTT headers", () => {
    const srt = "1\r\n00:00:01,250 --> 00:00:03,500\r\nHello world\r\nsecond line\r\n\r\n2\r\n00:00:04,000 --> 00:00:06,200\r\n<b>Done!</b>\r\n";
    const parsed = parseSrtText(srt);
    expect(parsed).toEqual([
      { start_ms: 1250, end_ms: 3500, text: "Hello world second line" },
      { start_ms: 4000, end_ms: 6200, text: "Done!" },
    ]);

    const vtt = "WEBVTT\n\n00:01.000 --> 00:03.250\nShort cue\n";
    expect(parseSrtText(vtt)).toEqual([
      { start_ms: 1000, end_ms: 3250, text: "Short cue" },
    ]);
  });

  it("remaps segments across cuts and 2.0x speed matching Rust backend", () => {
    const segs = [
      { start_ms: 0, end_ms: 2000, text: "First part" },
      { start_ms: 3000, end_ms: 5000, text: "Second kept part" },
    ];
    const keep = [
      { start_ms: 0, end_ms: 1000 },
      { start_ms: 3000, end_ms: 5000 },
    ];
    const mapped = remapSegmentsForEdits(segs, keep, 2.0);
    expect(mapped).toHaveLength(2);
    expect(mapped[0].start_ms).toBe(0);
    expect(mapped[0].end_ms).toBe(500);
    expect(mapped[1].start_ms).toBe(500);
    expect(mapped[1].end_ms).toBe(1500);
  });

  it("formats SRT, VTT, and ASS with aspect-ratio resolution", () => {
    const segs = [{ start_ms: 1000, end_ms: 3500, text: "Hello world welcome to ClipContext" }];
    const srt = formatSrtClient(segs, 42);
    expect(srt).toContain("00:00:01,000 --> 00:00:03,500");

    const vtt = formatVttClient(segs, 42);
    expect(vtt.startsWith("WEBVTT\n\n")).toBe(true);
    expect(vtt).toContain("00:00:01.000 --> 00:00:03.500");

    const assVert = formatAssClient(
      segs,
      { ...DEFAULT_SUBTITLE_STYLE, preset: "hormozi_pop", animation: "word_highlight" },
      "9:16",
    );
    expect(assVert).toContain("PlayResX: 1080");
    expect(assVert).toContain("PlayResY: 1920");
    expect(assVert).toContain("Dialogue:");
  });

  it("auto-splits long captions into balanced chunks preserving word timing", () => {
    const segs = [
      {
        start_ms: 0,
        end_ms: 10000,
        text: "One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
      },
    ];
    const split = autoSplitSegmentsClient(segs, 28);
    expect(split.length).toBeGreaterThanOrEqual(2);
    expect(split[0].words?.length).toBeGreaterThan(0);
    expect(split[split.length - 1].end_ms).toBeLessThanOrEqual(10500);
  });

  it("formats structured Markdown AI context", () => {
    const clip: ClipRecord = {
      id: "c1",
      title: "Checkout Bug",
      tags: "bug, ui",
      thumb_path: null,
      duration_ms: 65000,
      file_size_bytes: 1000,
      transcript_status: "ready",
      created_at: "2026-12-30T00:00:00Z",
      updated_at: "2026-12-30T00:00:00Z",
      notes: "Repro steps here.",
      file_path: "web-demo://studio",
      markdown_path: null,
      transcript_text: "Button fails to submit",
      transcript_segments: [{ start_ms: 12000, end_ms: 15000, text: "Button fails to submit" }],
    };
    const md = formatAiContextClient(clip);
    expect(md).toContain("# Checkout Bug");
    expect(md).toContain("## Context Notes");
    expect(md).toContain("## Transcript");
    expect(md).toContain("[00:12] Button fails to submit");
  });

  it("merges bilingual subtitles while preserving primary timestamps", () => {
    const merged = mergeBilingualSegments(
      [{ start_ms: 1000, end_ms: 3000, text: "Halo dunia" }],
      [{ start_ms: 1050, end_ms: 3100, text: "Hello world" }],
    );
    expect(merged).toEqual([
      { start_ms: 1000, end_ms: 3000, text: "Halo dunia | Hello world" },
    ]);
  });
});
