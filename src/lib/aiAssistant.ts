import type { TranscriptSegment } from "../types/clip";
import { buildAiPolishPrompt, parseAiPolishJson } from "./aiPolish";

export type AiProviderId = "groq" | "openai" | "gemini" | "ollama";

export interface AiProviderSettings {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export const AI_PROVIDER_DEFAULTS: Record<
  AiProviderId,
  { label: string; baseUrl: string; model: string; sttModel: string | null; requiresKey: boolean }
> = {
  groq: {
    label: "Groq (Free Tier · Fast Whisper + Llama)",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
    sttModel: "whisper-large-v3-turbo",
    requiresKey: true,
  },
  openai: {
    label: "OpenAI (Whisper + GPT)",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    sttModel: "whisper-1",
    requiresKey: true,
  },
  gemini: {
    label: "Google Gemini (Polish & Translate)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-2.5-flash",
    sttModel: null,
    requiresKey: true,
  },
  ollama: {
    label: "Local Ollama (Offline · No Key)",
    baseUrl: "http://localhost:11434/v1",
    model: "llama3.2",
    sttModel: null,
    requiresKey: false,
  },
};

const STORAGE_KEY = "clipcontext-ai-settings";

export function defaultAiSettings(provider: AiProviderId = "groq"): AiProviderSettings {
  const meta = AI_PROVIDER_DEFAULTS[provider];
  return {
    provider,
    apiKey: "",
    model: meta.model,
    baseUrl: meta.baseUrl,
  };
}

export function loadAiSettings(): AiProviderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultAiSettings("groq");
    const parsed = JSON.parse(raw) as Partial<AiProviderSettings>;
    const provider: AiProviderId =
      parsed.provider && parsed.provider in AI_PROVIDER_DEFAULTS ? parsed.provider : "groq";
    const meta = AI_PROVIDER_DEFAULTS[provider];
    return {
      provider,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      model: typeof parsed.model === "string" && parsed.model.trim() ? parsed.model.trim() : meta.model,
      baseUrl:
        typeof parsed.baseUrl === "string" && parsed.baseUrl.trim()
          ? parsed.baseUrl.trim().replace(/\/+$/, "")
          : meta.baseUrl,
    };
  } catch {
    return defaultAiSettings("groq");
  }
}

export function saveAiSettings(settings: AiProviderSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors inside restricted contexts.
  }
}

export function isAiConfigured(settings: AiProviderSettings): boolean {
  const meta = AI_PROVIDER_DEFAULTS[settings.provider];
  if (!meta.requiresKey) return true;
  return settings.apiKey.trim().length > 0;
}

export function supportsCloudWhisper(settings: AiProviderSettings): boolean {
  return AI_PROVIDER_DEFAULTS[settings.provider].sttModel !== null && settings.apiKey.trim().length > 0;
}

async function runChatCompletion(
  prompt: string,
  settings: AiProviderSettings,
): Promise<string> {
  if (!isAiConfigured(settings)) {
    throw new Error("Configure an AI provider API key in Settings → AI Assistant first.");
  }

  const base = (settings.baseUrl || AI_PROVIDER_DEFAULTS[settings.provider].baseUrl).replace(
    /\/+$/,
    "",
  );
  const model = settings.model.trim() || AI_PROVIDER_DEFAULTS[settings.provider].model;

  if (settings.provider === "gemini") {
    const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.apiKey.trim())}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini error (${res.status}): ${errText.slice(0, 220)}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (settings.apiKey.trim()) {
    headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  }

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content: "You are a precise subtitle editor. Follow output format instructions strictly.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${settings.provider.toUpperCase()} error (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

export async function aiTranscribeAudio(
  audioBlob: Blob,
  filename: string,
  language: string,
  prompt: string,
  settings: AiProviderSettings,
): Promise<TranscriptSegment[]> {
  const meta = AI_PROVIDER_DEFAULTS[settings.provider];
  if (!meta.sttModel) {
    throw new Error(
      "Cloud Whisper transcription requires Groq or OpenAI in Settings → AI Assistant.",
    );
  }
  if (!settings.apiKey.trim()) {
    throw new Error("Add your Groq or OpenAI API key in Settings → AI Assistant first.");
  }

  const base = (settings.baseUrl || meta.baseUrl).replace(/\/+$/, "");
  const form = new FormData();
  form.append("file", audioBlob, filename);
  form.append("model", meta.sttModel);
  form.append("response_format", "verbose_json");
  if (language && language !== "auto") {
    form.append("language", language);
  }
  if (prompt.trim()) {
    form.append("prompt", prompt.trim().slice(0, 600));
  }

  const res = await fetch(`${base}/audio/transcriptions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloud Whisper failed (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = (await res.json()) as {
    text?: string;
    segments?: Array<{ start: number; end: number; text: string }>;
  };

  if (Array.isArray(data.segments) && data.segments.length > 0) {
    return data.segments
      .map((s) => ({
        start_ms: Math.max(0, Math.round(s.start * 1000)),
        end_ms: Math.max(Math.round(s.start * 1000) + 250, Math.round(s.end * 1000)),
        text: (s.text ?? "").trim(),
      }))
      .filter((s) => s.text.length > 0);
  }

  const fallbackText = (data.text ?? "").trim();
  if (!fallbackText) return [];
  return [{ start_ms: 0, end_ms: 5000, text: fallbackText }];
}

export async function aiPolishSegments(
  title: string,
  segments: TranscriptSegment[],
  settings: AiProviderSettings,
): Promise<TranscriptSegment[]> {
  const prompt = buildAiPolishPrompt(title, segments);
  const raw = await runChatCompletion(prompt, settings);
  const parsed = parseAiPolishJson(raw);
  if (parsed.error) {
    throw new Error(parsed.error);
  }
  return parsed.segments;
}

export async function aiTranslateSegments(
  segments: TranscriptSegment[],
  targetLanguage: string,
  settings: AiProviderSettings,
): Promise<TranscriptSegment[]> {
  const compact = segments.map((s) => ({
    start_ms: s.start_ms,
    end_ms: s.end_ms,
    text: s.text,
  }));
  const prompt = `Translate every subtitle "text" value into ${targetLanguage}. Keep "start_ms" and "end_ms" EXACTLY unchanged. Keep each line concise for video subtitles. Return ONLY a valid JSON array with no markdown or explanation.\n\n${JSON.stringify(compact)}`;
  const raw = await runChatCompletion(prompt, settings);
  const parsed = parseAiPolishJson(raw);
  if (parsed.error) {
    throw new Error(parsed.error);
  }
  return parsed.segments;
}

export async function aiSummarizeClip(
  title: string,
  segments: TranscriptSegment[],
  settings: AiProviderSettings,
): Promise<{ title: string; tags: string; notes: string }> {
  const transcriptText = segments
    .map((s) => s.text)
    .join(" ")
    .slice(0, 6000);
  const prompt = `Analyze this video transcript titled "${title}" and return ONLY a JSON object with keys "title" (concise descriptive title), "tags" (3 to 5 comma-separated lowercase tags), and "notes" (3-5 short bullet points summarizing key takeaways). No markdown fences.\n\nTranscript:\n${transcriptText}`;
  const raw = await runChatCompletion(prompt, settings);
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const parsed = JSON.parse(cleaned) as Partial<{ title: string; tags: string; notes: string }>;
  return {
    title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : title,
    tags: typeof parsed.tags === "string" ? parsed.tags.trim() : "",
    notes: typeof parsed.notes === "string" ? parsed.notes.trim() : "",
  };
}
