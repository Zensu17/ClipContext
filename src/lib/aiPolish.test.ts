import { describe, expect, it } from "vitest";
import { buildAiPolishPrompt, parseAiPolishJson } from "./aiPolish";

describe("aiPolish", () => {
  it("builds a prompt containing title and transcript JSON", () => {
    const prompt = buildAiPolishPrompt("Demo Clip", [
      { start_ms: 0, end_ms: 1500, text: "hello world" },
    ]);
    expect(prompt).toContain("Demo Clip");
    expect(prompt).toContain('"start_ms": 0');
    expect(prompt).toContain('"text": "hello world"');
  });

  it("parses fenced JSON returned by an AI chat", () => {
    const result = parseAiPolishJson(
      "```json\n[{\"start_ms\": 100, \"end_ms\": 1200, \"text\": \"PostgreSQL\"}]\n```",
    );
    expect(result.error).toBeNull();
    expect(result.segments).toEqual([
      { start_ms: 100, end_ms: 1200, text: "PostgreSQL" },
    ]);
  });

  it("rejects invalid JSON and malformed items", () => {
    expect(parseAiPolishJson("not json").error).toMatch(/Invalid JSON/);
    expect(parseAiPolishJson("[]").error).toMatch(/non-empty/);
    expect(
      parseAiPolishJson('[{"start_ms": 500, "end_ms": 100, "text": "bad"}]').error,
    ).toMatch(/end_ms/);
  });
});
