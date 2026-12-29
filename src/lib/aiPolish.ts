import type { TranscriptSegment } from "../types/clip";

export function buildAiPolishPrompt(
  clipTitle: string,
  segments: TranscriptSegment[],
): string {
  const payload = segments.map((s) => ({
    start_ms: s.start_ms,
    end_ms: s.end_ms,
    text: s.text,
  }));

  return [
    `You are fixing subtitle transcript errors for a video titled "${clipTitle}".`,
    "Rules:",
    "1. Fix spelling, punctuation, capitalization, and misheard technical terms.",
    "2. Keep the original language and meaning.",
    "3. Keep every start_ms and end_ms value EXACTLY unchanged.",
    "4. Return ONLY a valid JSON array with objects matching { \"start_ms\": number, \"end_ms\": number, \"text\": string }.",
    "",
    "Transcript JSON:",
    "```json",
    JSON.stringify(payload, null, 2),
    "```",
  ].join("\n");
}

export function parseAiPolishJson(raw: string): {
  segments: TranscriptSegment[];
  error: string | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { segments: [], error: "Paste the JSON array returned by your AI first." };
  }

  // Strip optional markdown code fences (```json ... ```)
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch (err) {
    return {
      segments: [],
      error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return {
      segments: [],
      error: "Expected a non-empty JSON array of { start_ms, end_ms, text } objects.",
    };
  }

  const segments: TranscriptSegment[] = [];
  for (let i = 0; i < parsed.length; i += 1) {
    const item = parsed[i];
    if (!item || typeof item !== "object") {
      return { segments: [], error: `Item ${i + 1} is not an object.` };
    }
    const obj = item as Record<string, unknown>;
    const startMs = Number(obj.start_ms);
    const endMs = Number(obj.end_ms);
    const text = typeof obj.text === "string" ? obj.text.trim() : "";

    if (!Number.isFinite(startMs) || startMs < 0) {
      return { segments: [], error: `Item ${i + 1} has an invalid start_ms.` };
    }
    if (!Number.isFinite(endMs) || endMs < startMs) {
      return { segments: [], error: `Item ${i + 1} has an invalid end_ms.` };
    }
    if (!text) continue;

    segments.push({
      start_ms: Math.round(startMs),
      end_ms: Math.max(Math.round(endMs), Math.round(startMs) + 100),
      text,
    });
  }

  if (segments.length === 0) {
    return { segments: [], error: "No non-empty caption text found in JSON." };
  }

  return { segments, error: null };
}
