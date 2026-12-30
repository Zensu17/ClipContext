import { describe, expect, it } from "vitest";
import {
  AI_PROVIDER_DEFAULTS,
  defaultAiSettings,
  isAiConfigured,
  supportsCloudWhisper,
} from "./aiAssistant";

describe("aiAssistant settings helpers", () => {
  it("provides sane defaults for all 4 providers", () => {
    expect(Object.keys(AI_PROVIDER_DEFAULTS)).toEqual(["groq", "openai", "gemini", "ollama"]);
    expect(defaultAiSettings("groq").model).toBe("llama-3.3-70b-versatile");
    expect(defaultAiSettings("ollama").baseUrl).toContain("11434");
  });

  it("checks API key requirements and cloud Whisper support", () => {
    const groqEmpty = defaultAiSettings("groq");
    expect(isAiConfigured(groqEmpty)).toBe(false);
    expect(supportsCloudWhisper(groqEmpty)).toBe(false);

    const groqReady = { ...groqEmpty, apiKey: "gsk_test" };
    expect(isAiConfigured(groqReady)).toBe(true);
    expect(supportsCloudWhisper(groqReady)).toBe(true);

    const geminiReady = { ...defaultAiSettings("gemini"), apiKey: "AIza_test" };
    expect(isAiConfigured(geminiReady)).toBe(true);
    expect(supportsCloudWhisper(geminiReady)).toBe(false);

    const ollama = defaultAiSettings("ollama");
    expect(isAiConfigured(ollama)).toBe(true);
    expect(supportsCloudWhisper(ollama)).toBe(false);
  });
});
