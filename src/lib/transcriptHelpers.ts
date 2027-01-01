import type { TranscriptSegment } from "../types/clip";
import { autoSplitSegmentsClient } from "./webSubtitles";

export interface SttLanguageOption {
  code: string;
  label: string;
}

export const STT_LANGUAGES: SttLanguageOption[] = [
  { code: "auto", label: "Auto Detect" },
  { code: "id", label: "Bahasa Indonesia" },
  { code: "en", label: "English" },
  { code: "ms", label: "Bahasa Melayu" },
  { code: "jw", label: "Basa Jawa" },
  { code: "su", label: "Basa Sunda" },
  { code: "ja", label: "Japanese (日本語)" },
  { code: "ko", label: "Korean (한국어)" },
  { code: "zh", label: "Mandarin (中文)" },
  { code: "ar", label: "Arabic (العربية)" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "hi", label: "Hindi (हिन्दी)" },
  { code: "pt", label: "Português" },
];

export interface GlossaryPreset {
  id: string;
  label: string;
  terms: string;
}

export const GLOSSARY_PRESETS: GlossaryPreset[] = [
  {
    id: "web_dev",
    label: "Web / Dev",
    terms:
      "React, TypeScript, Next.js, Node.js, Spring Boot, Java, PostgreSQL, JDBC, API, REST, Docker, Git, GitHub, CI/CD, Jenkins, SonarQube, JaCoCo, Tailwind",
  },
  {
    id: "ai_data",
    label: "AI & Data",
    terms:
      "Python, PyTorch, TensorFlow, Whisper, CUDA, LLM, RAG, SQL, Pandas, FastAPI, Jupyter, Prompt, Token, Embedding, Vector DB, MCP",
  },
  {
    id: "kuliah",
    label: "Presentasi Kuliah",
    terms:
      "NIM, dosen, proyek akhir, arsitektur, clean architecture, database, migrasi, deployment, testing, coverage, registrasi, login, admin, operator, simulasi",
  },
];

const FILLER_REGEX =
  /\b(eh+|em+|um+|uh+|hmm+|hm+|anu|eee+)\b[,.]?\s*/gi;

export function stripFillerWords(text: string): { text: string; removed: number } {
  let removed = 0;
  const cleaned = text.replace(FILLER_REGEX, () => {
    removed += 1;
    return "";
  });
  return {
    text: cleaned.replace(/\s{2,}/g, " ").trim(),
    removed,
  };
}

export function removeFillersFromSegments(segments: TranscriptSegment[]): {
  segments: TranscriptSegment[];
  removedCount: number;
} {
  let removedCount = 0;
  const next: TranscriptSegment[] = [];
  for (const seg of segments) {
    const res = stripFillerWords(seg.text);
    removedCount += res.removed;
    if (res.text.length > 0) {
      next.push({ ...seg, text: res.text });
    }
  }
  return { segments: next, removedCount };
}

function formatChapterStamp(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function buildChaptersText(
  segments: TranscriptSegment[],
  intervalMs = 45000,
): string {
  if (segments.length === 0) return "";
  const chapters: string[] = [];
  let lastAdded = -intervalMs;

  for (const seg of segments) {
    const text = seg.text.trim();
    if (!text) continue;
    if (chapters.length === 0 || seg.start_ms - lastAdded >= intervalMs) {
      const snippet = text.length > 56 ? `${text.slice(0, 53).trim()}...` : text;
      chapters.push(`${formatChapterStamp(seg.start_ms)} ${snippet}`);
      lastAdded = seg.start_ms;
    }
  }
  return chapters.join("\n");
}

const GLOSSARY_STOPWORDS = new Set([
  "the", "and", "for", "with", "this", "that", "from", "into", "your", "our",
  "clip", "video", "demo", "recording", "screen", "test", "bug", "fix", "new",
  "how", "why", "what", "when", "where", "dan", "yang", "untuk", "dengan", "ini",
  "itu", "dari", "pada", "atau", "juga", "bisa", "akan", "dalam", "ada", "adalah",
  "rekaman", "layar", "cara", "tutorial", "part", "session", "steps", "notes",
]);

/**
 * Automatically extract domain/technical terms (acronyms, CamelCase, hyphenated
 * or dotted tech names, tags, and proper nouns) so users do not need to type a
 * manual glossary before transcribing.
 */
export function extractAutoGlossary(
  title: string,
  tags: string,
  notes: string,
  maxTerms = 24,
): string {
  const seen = new Set<string>();
  const terms: string[] = [];

  const pushTerm = (raw: string) => {
    const clean = raw.trim().replace(/^[("'\[`]+|[)"'\]`,.;:!?]+$/g, "");
    if (clean.length < 2 || clean.length > 32) return;
    const key = clean.toLowerCase();
    if (GLOSSARY_STOPWORDS.has(key) || seen.has(key)) return;
    if (/^\d+$/.test(clean)) return;
    seen.add(key);
    terms.push(clean);
  };

  for (const tag of tags.split(",")) {
    pushTerm(tag);
  }

  const combined = `${title} ${notes}`;
  const tokens = combined.split(/\s+/);
  for (const raw of tokens) {
    const clean = raw.trim().replace(/^[("'\[`]+|[)"'\]`,.;:!?]+$/g, "");
    if (clean.length < 2) continue;
    const isAcronym = /^[A-Z][A-Z0-9_-]{1,}$/.test(clean);
    const isCamelOrPascal = /[a-z][A-Z]/.test(clean);
    const isTechPunct = /[a-zA-Z][./-][a-zA-Z]/.test(clean);
    const isMixedDigits = /[a-zA-Z]+\d+[a-zA-Z0-9]*/.test(clean);
    const isProperNoun = /^[A-Z][a-z]{2,}$/.test(clean);

    if (isAcronym || isCamelOrPascal || isTechPunct || isMixedDigits || isProperNoun) {
      pushTerm(clean);
    }
    if (terms.length >= maxTerms) break;
  }

  return terms.slice(0, maxTerms).join(", ");
}

export interface SubtitleQualityReport {
  total: number;
  tooLongCount: number;
  tooFastCount: number;
  overlapCount: number;
  issueCount: number;
}

export function auditSubtitleQuality(
  segments: TranscriptSegment[],
  maxCharsPerLine = 42,
): SubtitleQualityReport {
  const maxTotalChars = Math.max(44, maxCharsPerLine * 2);
  let tooLongCount = 0;
  let tooFastCount = 0;
  let overlapCount = 0;

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const text = seg.text.trim();
    if (!text) continue;

    if (text.length > maxTotalChars) {
      tooLongCount += 1;
    }

    const durSec = Math.max(0.1, (seg.end_ms - seg.start_ms) / 1000);
    if (text.length / durSec > 24) {
      tooFastCount += 1;
    }

    if (i < segments.length - 1 && seg.end_ms > segments[i + 1].start_ms) {
      overlapCount += 1;
    }
  }

  return {
    total: segments.length,
    tooLongCount,
    tooFastCount,
    overlapCount,
    issueCount: tooLongCount + tooFastCount + overlapCount,
  };
}

export function fixSubtitleIssues(
  segments: TranscriptSegment[],
  maxCharsPerLine = 42,
): TranscriptSegment[] {
  const sorted = [...segments]
    .filter((s) => s.text.trim().length > 0)
    .sort((a, b) => a.start_ms - b.start_ms)
    .map((s) => ({
      ...s,
      start_ms: Math.max(0, Math.round(s.start_ms)),
      end_ms: Math.max(Math.round(s.start_ms) + 350, Math.round(s.end_ms)),
    }));

  const split = autoSplitSegmentsClient(sorted, maxCharsPerLine);

  for (let i = 0; i < split.length; i += 1) {
    if (i < split.length - 1 && split[i].end_ms > split[i + 1].start_ms) {
      const clampedEnd = Math.max(split[i].start_ms + 200, split[i + 1].start_ms - 40);
      split[i].end_ms = clampedEnd;
      if (split[i + 1].start_ms < clampedEnd) {
        split[i + 1].start_ms = clampedEnd + 40;
        split[i + 1].end_ms = Math.max(split[i + 1].end_ms, split[i + 1].start_ms + 300);
      }
    }
  }

  return split;
}

export function shiftSegmentsTime(
  segments: TranscriptSegment[],
  offsetMs: number,
): TranscriptSegment[] {
  const delta = Math.round(offsetMs);
  return segments.map((seg) => {
    const start_ms = Math.max(0, Math.round(seg.start_ms + delta));
    const end_ms = Math.max(start_ms + 200, Math.round(seg.end_ms + delta));
    const words = seg.words?.map((w) => {
      const ws = Math.max(0, Math.round(w.start_ms + delta));
      const we = Math.max(ws + 40, Math.round(w.end_ms + delta));
      return { ...w, start_ms: ws, end_ms: we };
    });
    return {
      ...seg,
      start_ms,
      end_ms,
      ...(words ? { words } : {}),
    };
  });
}

export function mergeAdjacentSegments(
  segments: TranscriptSegment[],
  index: number,
): TranscriptSegment[] {
  if (index < 0 || index >= segments.length - 1) return segments;
  const a = segments[index];
  const b = segments[index + 1];
  const mergedText = [a.text.trim(), b.text.trim()].filter(Boolean).join(" ");
  const merged: TranscriptSegment = {
    start_ms: a.start_ms,
    end_ms: Math.max(a.end_ms, b.end_ms, a.start_ms + 200),
    text: mergedText,
    ...(a.words && b.words ? { words: [...a.words, ...b.words] } : {}),
  };
  return [...segments.slice(0, index), merged, ...segments.slice(index + 2)];
}

/**
 * Format a ready-to-paste YouTube / LinkedIn description pack including title,
 * notes summary, chapter timestamps, and hashtags generated from tags.
 */
export function buildYouTubePack(
  title: string,
  notes: string,
  tags: string,
  segments: TranscriptSegment[],
): string {
  const parts: string[] = [title.trim() || "Untitled Video"];
  if (notes.trim()) {
    parts.push("", notes.trim());
  }
  const chapters = buildChaptersText(segments);
  if (chapters) {
    parts.push("", "Chapters:", chapters);
  }
  const hashtags = tags
    .split(",")
    .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9]+/g, ""))
    .filter(Boolean)
    .map((t) => `#${t}`);
  if (hashtags.length > 0) {
    parts.push("", hashtags.join(" "));
  }
  return `${parts.join("\n")}\n`;
}
