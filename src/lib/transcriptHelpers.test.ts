import { describe, expect, it } from "vitest";
import {
  auditSubtitleQuality,
  buildChaptersText,
  buildYouTubePack,
  extractAutoGlossary,
  fixSubtitleIssues,
  mergeAdjacentSegments,
  removeFillersFromSegments,
  shiftSegmentsTime,
  STT_LANGUAGES,
  stripFillerWords,
} from "./transcriptHelpers";

describe("transcriptHelpers", () => {
  it("provides 15+ transcription languages including Indonesian and English", () => {
    expect(STT_LANGUAGES.length).toBeGreaterThanOrEqual(15);
    expect(STT_LANGUAGES.some((l) => l.code === "id")).toBe(true);
    expect(STT_LANGUAGES.some((l) => l.code === "en")).toBe(true);
  });

  it("removes common Indonesian and English filler words cleanly", () => {
    const res = stripFillerWords("Ehh jadi umm kita anu buka database hmm sekarang");
    expect(res.removed).toBe(4);
    expect(res.text).toBe("jadi kita buka database sekarang");

    const batch = removeFillersFromSegments([
      { start_ms: 0, end_ms: 1000, text: "ehh emm" },
      { start_ms: 1000, end_ms: 2500, text: "Halo umm dunia" },
    ]);
    expect(batch.removedCount).toBe(3);
    expect(batch.segments).toHaveLength(1);
    expect(batch.segments[0].text).toBe("Halo dunia");
  });

  it("builds YouTube-ready chapter timestamps spaced by interval", () => {
    const out = buildChaptersText(
      [
        { start_ms: 0, end_ms: 2000, text: "Pembukaan demo aplikasi" },
        { start_ms: 10000, end_ms: 12000, text: "Penjelasan login" },
        { start_ms: 50000, end_ms: 53000, text: "Simulasi bencana" },
      ],
      45000,
    );
    expect(out).toContain("00:00 Pembukaan demo aplikasi");
    expect(out).not.toContain("00:10");
    expect(out).toContain("00:50 Simulasi bencana");
  });

  it("extracts technical glossary terms automatically from title, tags, and notes", () => {
    const out = extractAutoGlossary(
      "CrisisSim Spring Boot API Demo",
      "backend, PostgreSQL, demo",
      "Explain JDBC, SonarQube and CI/CD pipeline for the demo",
    );
    expect(out).toContain("backend");
    expect(out).toContain("PostgreSQL");
    expect(out).toContain("CrisisSim");
    expect(out).toContain("JDBC");
    expect(out).toContain("CI/CD");
    expect(out.toLowerCase()).not.toContain("demo");
    expect(out.toLowerCase()).not.toContain("the");
  });

  it("audits and fixes overlapping and overly long subtitles", () => {
    const bad = [
      {
        start_ms: 0,
        end_ms: 3000,
        text: "This is a very long caption line that goes on and on with way too many words for a comfortable two-line subtitle display on screen",
      },
      { start_ms: 2500, end_ms: 4000, text: "Overlapping cue" },
    ];
    const report = auditSubtitleQuality(bad, 42);
    expect(report.tooLongCount).toBe(1);
    expect(report.overlapCount).toBe(1);
    expect(report.issueCount).toBeGreaterThanOrEqual(2);

    const fixed = fixSubtitleIssues(bad, 42);
    expect(fixed.length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < fixed.length - 1; i += 1) {
      expect(fixed[i].end_ms).toBeLessThanOrEqual(fixed[i + 1].start_ms);
    }
  });

  it("shifts all segment timestamps with safe zero floor and merges adjacent rows", () => {
    const segs = [
      { start_ms: 300, end_ms: 1500, text: "First" },
      { start_ms: 1600, end_ms: 3000, text: "Second" },
    ];
    const shiftedBack = shiftSegmentsTime(segs, -500);
    expect(shiftedBack[0].start_ms).toBe(0);
    expect(shiftedBack[0].end_ms).toBe(1000);
    expect(shiftedBack[1].start_ms).toBe(1100);

    const shiftedFwd = shiftSegmentsTime(segs, 500);
    expect(shiftedFwd[0].start_ms).toBe(800);
    expect(shiftedFwd[1].end_ms).toBe(3500);

    const merged = mergeAdjacentSegments(segs, 0);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toEqual({ start_ms: 300, end_ms: 3000, text: "First Second" });
  });

  it("builds a ready-to-paste YouTube description pack with chapters and hashtags", () => {
    const pack = buildYouTubePack(
      "ClipContext Demo",
      "Local-first caption studio.",
      "devtools, open source, captions",
      [
        { start_ms: 0, end_ms: 2000, text: "Intro" },
        { start_ms: 50000, end_ms: 53000, text: "Export" },
      ],
    );
    expect(pack).toContain("ClipContext Demo");
    expect(pack).toContain("Chapters:");
    expect(pack).toContain("00:00 Intro");
    expect(pack).toContain("#devtools #opensource #captions");
  });
});
