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
