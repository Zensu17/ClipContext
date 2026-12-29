import { listen } from "@tauri-apps/api/event";
import {
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  LocateFixed,
  Plus,
  Replace,
  Save,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { buildAiPolishPrompt, parseAiPolishJson } from "../lib/aiPolish";
import { formatDuration, formatTimestamp, parseTimestampInput } from "../lib/format";
import {
  buildChaptersText,
  GLOSSARY_PRESETS,
  removeFillersFromSegments,
  STT_LANGUAGES,
} from "../lib/transcriptHelpers";
import { useEditorStore } from "../store/useEditorStore";
import { SubtitleStyleStudio } from "./SubtitleStyleStudio";
import { isTauriRuntime } from "../lib/tauri";
import type {
  ClipRecord,
  SttEngineStatus,
  SubtitleStyle,
  TranscribeProgress,
  TranscriptSegment,
} from "../types/clip";

interface TranscriptPaneProps {
  clip: ClipRecord;
  sttStatus: SttEngineStatus | null;
  subtitleStyle: SubtitleStyle;
  busy: boolean;
  onSubtitleStyleChange: (next: SubtitleStyle) => void;
  onReplayPreview: () => void;
  onSeek: (seconds: number) => void;
  onSaveTranscript: (segments: TranscriptSegment[]) => Promise<void>;
  onAutoSplit: (maxCharsPerLine: number) => Promise<void>;
  onImportSrt: () => Promise<void>;
  onTranscribeLocal: (language: string, initialPrompt: string) => Promise<void>;
}

interface EditableSegment {
  start: string;
  end: string;
  text: string;
}

const PAGE_SIZE = 30;

function readInitialGlossary(): string {
  try {
    return localStorage.getItem("clipcontext-glossary") ?? "";
  } catch {
    return "";
  }
}

export function TranscriptPane({
  clip,
  sttStatus,
  subtitleStyle,
  busy,
  onSubtitleStyleChange,
  onReplayPreview,
  onSeek,
  onSaveTranscript,
  onAutoSplit,
  onImportSrt,
  onTranscribeLocal,
}: TranscriptPaneProps) {
  const [rows, setRows] = useState<EditableSegment[]>([]);
  const [language, setLanguage] = useState("id");
  const [glossary, setGlossary] = useState(readInitialGlossary);
  const [transcribing, setTranscribing] = useState(false);
  const [progress, setProgress] = useState<TranscribeProgress | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; message: string } | null>(null);

  const [findOpen, setFindOpen] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);

  const [aiPolishOpen, setAiPolishOpen] = useState(false);
  const [aiJsonInput, setAiJsonInput] = useState("");

  const [followPlayhead, setFollowPlayhead] = useState(true);
  const [page, setPage] = useState(0);

  useEffect(() => {
    setRows(
      clip.transcript_segments.map((seg) => ({
        start: formatTimestamp(seg.start_ms),
        end: formatTimestamp(seg.end_ms),
        text: seg.text,
      })),
    );
    setFeedback(null);
    setProgress(null);
    setPage(0);
  }, [clip.id, clip.transcript_segments]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;

    void listen<TranscribeProgress>("transcribe-progress", (event) => {
      if (event.payload.clip_id === clip.id) {
        setProgress(event.payload);
      }
    }).then((fn) => {
      if (disposed) fn();
      else unlisten = fn;
    });

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [clip.id]);

  // Subscribe only to derived active row index so TranscriptPane does NOT re-render 60x/sec.
  const activeRowIndex = useEditorStore((s) =>
    clip.transcript_segments.findIndex(
      (seg) => s.playheadMs >= seg.start_ms && s.playheadMs <= seg.end_ms,
    ),
  );

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    if (!followPlayhead || activeRowIndex < 0) return;
    const targetPage = Math.floor(activeRowIndex / PAGE_SIZE);
    if (targetPage !== page) {
      setPage(targetPage);
    }
  }, [activeRowIndex, followPlayhead, page]);

  const visibleRows = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const handleAddRow = () => {
    const lastEndMs =
      rows.length > 0 ? parseTimestampInput(rows[rows.length - 1].end) ?? 0 : 0;
    const nextRows = [
      ...rows,
      {
        start: formatTimestamp(lastEndMs),
        end: formatTimestamp(lastEndMs + 3000),
        text: "",
      },
    ];
    setRows(nextRows);
    setPage(Math.floor((nextRows.length - 1) / PAGE_SIZE));
  };

  const handleSave = async () => {
    const parsed: TranscriptSegment[] = [];
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      if (!row.text.trim()) continue;
      const startMs = parseTimestampInput(row.start);
      const endMs = parseTimestampInput(row.end);
      if (startMs === null || endMs === null) {
        setFeedback({
          kind: "err",
          message: `Invalid timestamp on segment ${i + 1}. Use mm:ss.t or seconds.`,
        });
        return;
      }
      parsed.push({
        start_ms: startMs,
        end_ms: Math.max(endMs, startMs + 200),
        text: row.text.trim(),
      });
    }

    try {
      await onSaveTranscript(parsed);
      setFeedback({ kind: "ok", message: "Transcript saved and indexed." });
      toast.success("Transcript saved.");
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
      toast.error("Failed to save transcript.");
    }
  };

  const handleAutoSplit = async () => {
    setFeedback(null);
    try {
      await onAutoSplit(subtitleStyle.max_chars_per_line);
      setFeedback({ kind: "ok", message: "Captions split into balanced 1 to 2 line segments." });
      toast.success("Captions auto-split to 2-line chunks.");
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
      toast.error("Auto-split failed.");
    }
  };

  const handleReplaceAll = () => {
    if (!findText) {
      toast.info("Enter text to find first.");
      return;
    }
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, caseSensitive ? "g" : "gi");
    let count = 0;
    const updated = rows.map((row) => {
      const matches = row.text.match(regex);
      if (!matches) return row;
      count += matches.length;
      return { ...row, text: row.text.replace(regex, replaceText) };
    });
    if (count === 0) {
      toast.info(`No matches found for "${findText}".`);
      return;
    }
    setRows(updated);
    setFeedback({
      kind: "ok",
      message: `Replaced ${count} occurrence${count === 1 ? "" : "s"}. Click Save Transcript to persist.`,
    });
    toast.success(`Replaced ${count} match${count === 1 ? "" : "es"}.`);
  };

  const handleCopyAiPolishPrompt = async () => {
    const currentSegments: TranscriptSegment[] = rows
      .map((row) => ({
        start_ms: parseTimestampInput(row.start) ?? 0,
        end_ms: parseTimestampInput(row.end) ?? 0,
        text: row.text.trim(),
      }))
      .filter((s) => s.text.length > 0);
    if (currentSegments.length === 0) {
      toast.info("Add or transcribe captions first.");
      return;
    }
    try {
      await navigator.clipboard.writeText(buildAiPolishPrompt(clip.title, currentSegments));
      toast.success("AI polish prompt copied. Paste it into any AI chat.");
    } catch (err) {
      toast.error(`Copy failed: ${String(err)}`);
    }
  };

  const handleApplyAiJson = () => {
    const result = parseAiPolishJson(aiJsonInput);
    if (result.error) {
      setFeedback({ kind: "err", message: result.error });
      toast.error(result.error);
      return;
    }
    setRows(
      result.segments.map((seg) => ({
        start: formatTimestamp(seg.start_ms),
        end: formatTimestamp(seg.end_ms),
        text: seg.text,
      })),
    );
    setAiJsonInput("");
    setAiPolishOpen(false);
    setPage(0);
    setFeedback({
      kind: "ok",
      message: `Applied ${result.segments.length} polished captions. Review and click Save Transcript to persist.`,
    });
    toast.success(`Applied ${result.segments.length} AI-polished captions.`);
  };

  const handleRemoveFillers = () => {
    const current: TranscriptSegment[] = rows
      .map((r) => ({
        start_ms: parseTimestampInput(r.start) ?? 0,
        end_ms: parseTimestampInput(r.end) ?? 0,
        text: r.text,
      }))
      .filter((s) => s.text.trim().length > 0);
    const { segments: cleaned, removedCount } = removeFillersFromSegments(current);
    if (removedCount === 0) {
      toast.info("Tidak ada kata pengisi (ehh/emm/umm/anu) yang ditemukan.");
      return;
    }
    setRows(
      cleaned.map((seg) => ({
        start: formatTimestamp(seg.start_ms),
        end: formatTimestamp(seg.end_ms),
        text: seg.text,
      })),
    );
    toast.success(`Menghapus ${removedCount} kata pengisi. Klik Simpan Transkrip untuk menyimpan.`);
  };

  const handleCopyChapters = async () => {
    const current: TranscriptSegment[] = rows
      .map((r) => ({
        start_ms: parseTimestampInput(r.start) ?? 0,
        end_ms: parseTimestampInput(r.end) ?? 0,
        text: r.text.trim(),
      }))
      .filter((s) => s.text.length > 0);
    const text = buildChaptersText(current);
    if (!text) {
      toast.info("Belum ada transkrip untuk dibuat chapter.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Daftar chapter YouTube disalin ke clipboard.");
    } catch (err) {
      toast.error(String(err));
    }
  };

  const handleAppendGlossary = (terms: string) => {
    const existing = glossary
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const existingLower = new Set(existing.map((s) => s.toLowerCase()));
    for (const t of terms.split(",").map((s) => s.trim())) {
      if (t && !existingLower.has(t.toLowerCase())) {
        existing.push(t);
        existingLower.add(t.toLowerCase());
      }
    }
    const next = existing.join(", ");
    setGlossary(next);
    try {
      localStorage.setItem("clipcontext-glossary", next);
    } catch {
      // ignore storage errors
    }
  };

  const handleTranscribe = async () => {
    setFeedback(null);
    setTranscribing(true);
    setProgress({
      clip_id: clip.id,
      stage: "checking_engine",
      current_ms: 0,
      total_ms: Math.max(0, clip.duration_ms),
      segments_count: 0,
    });
    try {
      await onTranscribeLocal(language, glossary);
      setFeedback({ kind: "ok", message: "Local transcription finished." });
      toast.success("Local transcription completed.");
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
      toast.error("Local transcription failed.");
    } finally {
      setTranscribing(false);
      setProgress(null);
    }
  };

  const handleImport = async () => {
    setFeedback(null);
    try {
      await onImportSrt();
      setFeedback({ kind: "ok", message: "Subtitle file imported." });
      toast.success("Subtitle file imported.");
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
      toast.error("Failed to import subtitle file.");
    }
  };

  const progressPct =
    progress && progress.total_ms > 0
      ? Math.max(3, Math.min(99, (progress.current_ms / progress.total_ms) * 100))
      : progress?.stage === "loading_model"
        ? 12
        : 4;

  const progressText = (() => {
    if (!progress) return null;
    switch (progress.stage) {
      case "checking_engine":
        return "Checking local transcription engine...";
      case "extracting_audio":
        return "Extracting audio track with FFmpeg...";
      case "loading_model":
        return "Loading local Whisper model...";
      case "transcribing":
        if (progress.total_ms > 0) {
          return `Transcribing ${formatDuration(progress.current_ms)} / ${formatDuration(progress.total_ms)} (${progress.segments_count} captions)`;
        }
        return `Transcribing (${progress.segments_count} captions)`;
      default:
        return "Transcribing...";
    }
  })();

  return (
    <div className="space-y-4">
      <section aria-label="Transcription controls" className="studio-card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="stt-lang" className="sr-only">
            Transcription language
          </label>
          <select
            id="stt-lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            disabled={busy || transcribing}
            className="field-input min-h-[38px] px-2.5 text-xs"
          >
            {STT_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleTranscribe}
            disabled={busy || transcribing}
            className="btn-accent flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {transcribing ? "Transcribing..." : "Transcribe Locally"}
          </button>

          <button
            type="button"
            onClick={handleAutoSplit}
            disabled={busy || transcribing || rows.length === 0}
            className="control-surface flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
            Auto-Split Captions
          </button>

          <button
            type="button"
            onClick={handleImport}
            disabled={busy || transcribing}
            className="control-surface flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import .srt
          </button>

          <button
            type="button"
            onClick={() => {
              setAiPolishOpen((v) => !v);
              setFindOpen(false);
            }}
            aria-expanded={aiPolishOpen}
            disabled={rows.length === 0}
            className="control-surface flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            AI Polish
          </button>

          <button
            type="button"
            onClick={() => {
              setFindOpen((v) => !v);
              setAiPolishOpen(false);
            }}
            aria-expanded={findOpen}
            className="control-surface flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <Replace className="h-3.5 w-3.5" aria-hidden="true" />
            Find & Replace
          </button>

          <button
            type="button"
            onClick={handleRemoveFillers}
            disabled={busy || rows.length === 0}
            title="Hapus kata pengisi seperti ehh, emm, umm, anu"
            className="control-surface flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Hapus Filler
          </button>

          <button
            type="button"
            onClick={() => void handleCopyChapters()}
            disabled={busy || rows.length === 0}
            title="Salin daftar chapter timestamp untuk YouTube / catatan"
            className="control-surface flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Chapter YT
          </button>

          <button
            type="button"
            onClick={handleAddRow}
            disabled={busy}
            className="control-surface flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={busy}
            className="control-surface ml-auto flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save Transcript
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="stt-glossary" className="block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              Kamus Istilah Teknis (membantu akurasi Whisper untuk istilah campur Inggris)
            </label>
            <div className="flex flex-wrap items-center gap-1">
              {GLOSSARY_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleAppendGlossary(preset.terms)}
                  className="control-surface min-h-[24px] px-2 text-[10px] font-medium"
                >
                  + {preset.label}
                </button>
              ))}
            </div>
          </div>
          <input
            id="stt-glossary"
            type="text"
            value={glossary}
            onChange={(e) => {
              setGlossary(e.target.value);
              try {
                localStorage.setItem("clipcontext-glossary", e.target.value);
              } catch {
                // ignore storage errors
              }
            }}
            placeholder="Contoh: CrisisSim, Spring Boot, PostgreSQL, JDBC, JaCoCo, SonarQube, Jenkins"
            className="field-input min-h-[36px] w-full px-3 text-xs"
          />
        </div>

        {sttStatus && !sttStatus.available && (
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Local STT engine not detected. {sttStatus.install_hint}
          </p>
        )}

        {transcribing && progressText && (
          <div className="space-y-1.5 pt-1" role="status" aria-live="polite">
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>
            <p className="font-mono-readout text-xs" style={{ color: "var(--text-secondary)" }}>
              {progressText}
            </p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {aiPolishOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-2.5 border-t pt-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  1. Copy prompt → 2. Paste into ChatGPT/Claude/Gemini → 3. Paste the returned JSON
                  array below.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyAiPolishPrompt()}
                  className="control-surface flex min-h-[32px] items-center gap-1.5 px-2.5 text-xs font-medium"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy AI Polish Prompt
                </button>
              </div>
              <textarea
                rows={4}
                value={aiJsonInput}
                onChange={(e) => setAiJsonInput(e.target.value)}
                placeholder='[{"start_ms": 0, "end_ms": 1800, "text": "Corrected subtitle text"}]'
                aria-label="Paste AI polished transcript JSON"
                className="field-input font-mono-readout w-full px-3 py-2 text-xs"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAiPolishOpen(false)}
                  className="control-surface min-h-[32px] px-3 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyAiJson}
                  className="btn-accent min-h-[32px] px-3 text-xs font-medium"
                >
                  Apply AI JSON
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {findOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="flex flex-wrap items-end gap-2 border-t pt-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="min-w-[160px] flex-1">
                <label htmlFor="find-term" className="mb-1 block text-xs" style={{ color: "var(--text-secondary)" }}>
                  Find
                </label>
                <input
                  id="find-term"
                  type="text"
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                  placeholder="Misspelled term"
                  className="field-input min-h-[34px] w-full px-2.5 text-xs"
                />
              </div>
              <div className="min-w-[160px] flex-1">
                <label htmlFor="replace-term" className="mb-1 block text-xs" style={{ color: "var(--text-secondary)" }}>
                  Replace with
                </label>
                <input
                  id="replace-term"
                  type="text"
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                  placeholder="Correct term"
                  className="field-input min-h-[34px] w-full px-2.5 text-xs"
                />
              </div>
              <label className="flex min-h-[34px] items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={caseSensitive}
                  onChange={(e) => setCaseSensitive(e.target.checked)}
                />
                Case sensitive
              </label>
              <button
                type="button"
                onClick={handleReplaceAll}
                className="btn-accent min-h-[34px] px-3 text-xs"
              >
                Replace All
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {feedback && (
          <p
            role={feedback.kind === "err" ? "alert" : "status"}
            className="text-xs font-medium"
            style={{ color: feedback.kind === "err" ? "var(--danger)" : "var(--success)" }}
          >
            {feedback.message}
          </p>
        )}
      </section>

      <SubtitleStyleStudio
        style={subtitleStyle}
        onChange={onSubtitleStyleChange}
        onReplayPreview={onReplayPreview}
      />

      <section aria-label="Caption segments" className="studio-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono-readout text-xs" style={{ color: "var(--text-secondary)" }}>
            {rows.length} caption{rows.length === 1 ? "" : "s"}
            {totalPages > 1 ? ` · page ${safePage + 1}/${totalPages}` : ""}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFollowPlayhead((v) => !v)}
              aria-pressed={followPlayhead}
              className={`flex min-h-[30px] items-center gap-1 px-2.5 text-xs font-medium ${
                followPlayhead ? "btn-accent" : "control-surface"
              }`}
            >
              <LocateFixed className="h-3 w-3" aria-hidden="true" />
              Follow Playhead
            </button>

            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  aria-label="Previous page"
                  className="control-surface flex h-[30px] w-[30px] items-center justify-center"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  aria-label="Next page"
                  className="control-surface flex h-[30px] w-[30px] items-center justify-center"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="py-4 text-sm" style={{ color: "var(--text-secondary)" }}>
            No captions yet. Run local transcription, import an .srt file, or click Add to create
            timestamped segments.
          </p>
        ) : (
          <div className="space-y-2">
            {visibleRows.map((row, localIdx) => {
              const idx = safePage * PAGE_SIZE + localIdx;
              const isActive = idx === activeRowIndex;
              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-[7px] border p-2 sm:grid-cols-[84px_84px_1fr_auto] sm:items-center"
                  style={{
                    borderColor: isActive ? "var(--accent)" : "var(--border-subtle)",
                    backgroundColor: isActive ? "var(--accent-soft)" : "transparent",
                  }}
                >
                  <input
                    aria-label={`Segment ${idx + 1} start time`}
                    type="text"
                    value={row.start}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, start: e.target.value } : item)),
                      )
                    }
                    className="field-input font-mono-readout min-h-[34px] w-full px-2 text-xs"
                  />

                  <input
                    aria-label={`Segment ${idx + 1} end time`}
                    type="text"
                    value={row.end}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, end: e.target.value } : item)),
                      )
                    }
                    className="field-input font-mono-readout min-h-[34px] w-full px-2 text-xs"
                  />

                  <input
                    aria-label={`Segment ${idx + 1} text`}
                    type="text"
                    value={row.text}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item)),
                      )
                    }
                    placeholder="Caption text..."
                    className="field-input min-h-[34px] w-full px-2.5 text-sm"
                  />

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const ms = parseTimestampInput(row.start);
                        if (ms !== null) onSeek(ms / 1000);
                      }}
                      className="control-surface min-h-[34px] px-2.5 text-xs"
                    >
                      Seek
                    </button>
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove segment ${idx + 1}`}
                      className="control-surface flex min-h-[34px] w-[34px] items-center justify-center"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
