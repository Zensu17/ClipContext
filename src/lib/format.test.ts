import { describe, expect, it } from "vitest";
import {
  collectUniqueTags,
  formatAiContextLocal,
  formatDuration,
  formatFileSize,
  formatSrtFromSegments,
  formatTimestamp,
  parseTimestampInput,
  wrapCaptionLines,
} from "./format";
import {
  applyPresetToStyle,
  resolveSegmentWords,
  splitBalancedWordLines,
  SUBTITLE_PRESETS,
} from "./subtitlePresets";
import { DEFAULT_SUBTITLE_STYLE } from "../types/clip";

describe("format utilities", () => {
  it("formats durations and timestamps cleanly", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(65_000)).toBe("01:05");
    expect(formatTimestamp(12_400)).toBe("00:12.4");
    expect(formatFileSize(1536)).toBe("1.5 KB");
  });

  it("parses mm:ss.t and seconds inputs", () => {
    expect(parseTimestampInput("01:02.5")).toBe(62_500);
    expect(parseTimestampInput("4.2")).toBe(4_200);
    expect(parseTimestampInput("00:75")).toBeNull();
  });

  it("deduplicates tags case-insensitively", () => {
    const tags = collectUniqueTags([
      {
        id: "1",
        title: "One",
        tags: "bug, UI",
        thumb_path: null,
        duration_ms: 1000,
        file_size_bytes: 100,
        transcript_status: "none",
        created_at: "",
        updated_at: "",
      },
      {
        id: "2",
        title: "Two",
        tags: "ui, demo",
        thumb_path: null,
        duration_ms: 1000,
        file_size_bytes: 100,
        transcript_status: "none",
        created_at: "",
        updated_at: "",
      },
    ]);
    expect(tags).toEqual(["bug", "demo", "UI"]);
  });

  it("generates SRT and AI context text", () => {
    const srt = formatSrtFromSegments([
      { start_ms: 1000, end_ms: 3500, text: "Bug occurs on save" },
    ]);
    expect(srt).toContain("00:00:01,000 --> 00:00:03,500");

    const ctx = formatAiContextLocal({
      id: "clip-9",
      title: "Save Regression",
      tags: "bug",
      notes: "Reproduces on empty tag",
      file_path: "D:\\clips\\clip-9.mp4",
      thumb_path: null,
      markdown_path: null,
      duration_ms: 3500,
      file_size_bytes: 1024,
      transcript_status: "manual",
      transcript_text: "Bug occurs on save",
      transcript_segments: [{ start_ms: 1000, end_ms: 3500, text: "Bug occurs on save" }],
      created_at: "",
      updated_at: "",
    });
    expect(ctx).toContain("Title: Save Regression");
    expect(ctx).toContain("[00:01.0] Bug occurs on save");
  });

  it("wraps long captions into two balanced lines", () => {
    const wrapped = wrapCaptionLines(
      "Operator menugaskan unit medis dan logistik menuju lokasi bencana banjir",
      42,
    );
    const lines = wrapped.split("\n");
    expect(lines.length).toBe(2);
    expect(Math.abs(lines[0].length - lines[1].length)).toBeLessThan(12);
  });

  it("exposes 10 presets and resolves balanced word timestamps", () => {
    expect(SUBTITLE_PRESETS.length).toBe(10);
    const styled = applyPresetToStyle(DEFAULT_SUBTITLE_STYLE, "hormozi_pop");
    expect(styled.highlight_color).toBe("#FFD400");
    expect(styled.uppercase).toBe(true);

    const words = resolveSegmentWords({
      start_ms: 0,
      end_ms: 2000,
      text: "Halo dunia selamat datang kembali di ClipContext",
    });
    expect(words.length).toBe(7);
    expect(words[0].start_ms).toBe(0);
    expect(words[6].end_ms).toBe(2000);

    const lines = splitBalancedWordLines(words, 28);
    expect(lines.length).toBe(2);
  });
});
