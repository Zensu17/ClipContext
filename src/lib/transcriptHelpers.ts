import type { TranscriptSegment } from "../types/clip";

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
