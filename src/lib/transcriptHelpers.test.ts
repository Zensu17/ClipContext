import { describe, expect, it } from "vitest";
import {
  buildChaptersText,
  extractAutoGlossary,
  removeFillersFromSegments,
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
});
