import { listen } from "@tauri-apps/api/event";
import {
  ArrowDownToLine,
  BookmarkPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Copy,
  Eraser,
  Languages,
  LocateFixed,
  Plus,
  Replace,
  RotateCcw,
  Save,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  aiPolishSegments,
  aiTranscribeAudio,
  aiTranslateSegments,
  isAiConfigured,
  loadAiSettings,
  supportsCloudWhisper,
} from "../lib/aiAssistant";
import { buildAiPolishPrompt, parseAiPolishJson } from "../lib/aiPolish";
import { formatDuration, formatTimestamp, parseTimestampInput } from "../lib/format";
import { isRangeCut } from "../lib/playback";
import {
  auditSubtitleQuality,
  buildChaptersText,
  extractAutoGlossary,
  fixSubtitleIssues,
  GLOSSARY_PRESETS,
  mergeAdjacentSegments,
  removeFillersFromSegments,
  shiftSegmentsTime,
  STT_LANGUAGES,
} from "../lib/transcriptHelpers";
import { mergeBilingualSegments } from "../lib/webSubtitles";
import { useEditorStore } from "../store/useEditorStore";
import { extractClipAudioForAi, isTauriRuntime, resolveAssetUrl } from "../lib/tauri";
import { ConfirmDialog } from "./ConfirmDialog";
import { FeatureHint } from "./FeatureHelp";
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
  onSeek,
  onSaveTranscript,
  onAutoSplit,
  onImportSrt,
  onTranscribeLocal,
}: TranscriptPaneProps) {
  const { t, i18n } = useTranslation();
  const inTauri = isTauriRuntime();
  const [rows, setRows] = useState<EditableSegment[]>([]);
  const [language, setLanguage] = useState(() =>
    i18n.language.startsWith("id") ? "id" : "auto",
  );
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
  const [aiBusy, setAiBusy] = useState(false);
  const [translateTarget, setTranslateTarget] = useState("English");
  const [bilingualMode, setBilingualMode] = useState(false);
  const [advancedContextOpen, setAdvancedContextOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const captionsDirty = useMemo(() => {
    if (rows.length !== clip.transcript_segments.length) return true;
    for (let i = 0; i < rows.length; i += 1) {
      const seg = clip.transcript_segments[i];
      if (
        rows[i].start !== formatTimestamp(seg.start_ms) ||
        rows[i].end !== formatTimestamp(seg.end_ms) ||
        rows[i].text !== seg.text
      ) {
        return true;
      }
    }
    return false;
  }, [clip.transcript_segments, rows]);

  const handleShiftAll = (offsetMs: number) => {
    const parsed: TranscriptSegment[] = rows.map((r) => ({
      start_ms: parseTimestampInput(r.start) ?? 0,
      end_ms: parseTimestampInput(r.end) ?? 0,
      text: r.text,
    }));
    const shifted = shiftSegmentsTime(parsed, offsetMs);
    setRows(
      shifted.map((s) => ({
        start: formatTimestamp(s.start_ms),
        end: formatTimestamp(s.end_ms),
        text: s.text,
      })),
    );
    toast.success(
      `Shifted all timestamps by ${offsetMs > 0 ? "+" : ""}${(offsetMs / 1000).toFixed(1)}s. Click Save Transcript.`,
    );
  };

  const handleMergeWithNext = (idx: number) => {
    const parsed: TranscriptSegment[] = rows.map((r) => ({
      start_ms: parseTimestampInput(r.start) ?? 0,
      end_ms: parseTimestampInput(r.end) ?? 0,
      text: r.text,
    }));
    const merged = mergeAdjacentSegments(parsed, idx);
    setRows(
      merged.map((s) => ({
        start: formatTimestamp(s.start_ms),
        end: formatTimestamp(s.end_ms),
        text: s.text,
      })),
    );
    toast.success("Merged with next caption.");
  };

  const handleDeleteAll = async () => {
    try {
      await onSaveTranscript([]);
      setRows([]);
      setPage(0);
      setConfirmClearOpen(false);
      setFeedback({ kind: "ok", message: "All captions deleted." });
      toast.success("All captions deleted.");
    } catch (err) {
      toast.error(String(err));
    }
  };

  const autoGlossary = useMemo(
    () => extractAutoGlossary(clip.title, clip.tags, clip.notes),
    [clip.title, clip.tags, clip.notes],
  );
  const autoGlossaryCount = autoGlossary ? autoGlossary.split(",").filter(Boolean).length : 0;

  const [followPlayhead, setFollowPlayhead] = useState(true);
  const [page, setPage] = useState(0);
  const keepRanges = useEditorStore((s) => s.edits.keep_ranges);
  const cutRange = useEditorStore((s) => s.cutRange);
  const restoreRange = useEditorStore((s) => s.restoreRange);
  const resetCuts = useEditorStore((s) => s.resetCuts);

  const cutCount = rows.reduce((acc, row) => {
    const s = parseTimestampInput(row.start);
    const e = parseTimestampInput(row.end);
    if (s !== null && e !== null && isRangeCut(s, e, keepRanges)) {
      return acc + 1;
    }
    return acc;
  }, 0);

  const qualityReport = useMemo(() => {
    const parsed: TranscriptSegment[] = rows
      .map((r) => ({
        start_ms: parseTimestampInput(r.start) ?? 0,
        end_ms: parseTimestampInput(r.end) ?? 0,
        text: r.text,
      }))
      .filter((s) => s.text.trim().length > 0);
    return auditSubtitleQuality(parsed, subtitleStyle.max_chars_per_line);
  }, [rows, subtitleStyle.max_chars_per_line]);

  const handleFixQuality = () => {
    const parsed: TranscriptSegment[] = rows
      .map((r) => ({
        start_ms: parseTimestampInput(r.start) ?? 0,
        end_ms: parseTimestampInput(r.end) ?? 0,
        text: r.text,
      }))
      .filter((s) => s.text.trim().length > 0);
    const fixed = fixSubtitleIssues(parsed, subtitleStyle.max_chars_per_line);
    setRows(
      fixed.map((s) => ({
        start: formatTimestamp(s.start_ms),
        end: formatTimestamp(s.end_ms),
        text: s.text,
      })),
    );
    setPage(0);
    toast.success("Fixed subtitle timing overlaps and long lines. Click Save Transcript.");
  };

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
      toast.info(t("transcript.noFillersFound"));
      return;
    }
    setRows(
      cleaned.map((seg) => ({
        start: formatTimestamp(seg.start_ms),
        end: formatTimestamp(seg.end_ms),
        text: seg.text,
      })),
    );
    toast.success(t("transcript.fillersRemoved", { count: removedCount }));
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
      toast.info(t("transcript.noChapters"));
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("transcript.chaptersCopied"));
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
      const mergedGlossary = [autoGlossary, glossary]
        .map((s) => s.trim())
        .filter(Boolean)
        .join(", ");
      await onTranscribeLocal(language, mergedGlossary);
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

  const handleAiCloudTranscribe = async () => {
    const aiCfg = loadAiSettings();
    if (!supportsCloudWhisper(aiCfg)) {
      toast.info(
        "Configure a Groq (free tier) or OpenAI API key in Settings → AI Assistant first.",
      );
      return;
    }
    setFeedback(null);
    setAiBusy(true);
    try {
      let audioBlob: Blob;
      let filename = "audio.mp3";
      if (inTauri) {
        const bytes = await extractClipAudioForAi(clip.id);
        audioBlob = new Blob([new Uint8Array(bytes)], { type: "audio/mpeg" });
      } else {
        const url = resolveAssetUrl(clip.file_path);
        if (!url || url.startsWith("web-demo://")) {
          throw new Error("Import a local video file (.mp4/.webm) to use AI Cloud Sub.");
        }
        const res = await fetch(url);
        audioBlob = await res.blob();
        filename = "video.webm";
      }
      const mergedGlossary = [autoGlossary, glossary]
        .map((s) => s.trim())
        .filter(Boolean)
        .join(", ");
      const segs = await aiTranscribeAudio(audioBlob, filename, language, mergedGlossary, aiCfg);
      if (segs.length === 0) {
        toast.info("AI returned no speech segments.");
        return;
      }
      setRows(
        segs.map((s) => ({
          start: formatTimestamp(s.start_ms),
          end: formatTimestamp(s.end_ms),
          text: s.text,
        })),
      );
      setPage(0);
      setFeedback({
        kind: "ok",
        message: `AI generated ${segs.length} captions. Review and click Save Transcript.`,
      });
      toast.success(`AI generated ${segs.length} captions!`);
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
      toast.error(String(err));
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiOneClickPolish = async () => {
    const aiCfg = loadAiSettings();
    if (!isAiConfigured(aiCfg)) {
      toast.info("Configure an AI provider in Settings → AI Assistant (or use Free Copy Prompt below).");
      return;
    }
    const current: TranscriptSegment[] = rows
      .map((r) => ({
        start_ms: parseTimestampInput(r.start) ?? 0,
        end_ms: parseTimestampInput(r.end) ?? 0,
        text: r.text.trim(),
      }))
      .filter((s) => s.text.length > 0);
    if (current.length === 0) {
      toast.info("Add or transcribe captions first.");
      return;
    }
    setAiBusy(true);
    try {
      const polished = await aiPolishSegments(clip.title, current, aiCfg);
      setRows(
        polished.map((s) => ({
          start: formatTimestamp(s.start_ms),
          end: formatTimestamp(s.end_ms),
          text: s.text,
        })),
      );
      setFeedback({
        kind: "ok",
        message: `AI polished ${polished.length} captions. Click Save Transcript to persist.`,
      });
      toast.success(`AI polished ${polished.length} captions!`);
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
      toast.error(String(err));
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiTranslate = async () => {
    const aiCfg = loadAiSettings();
    if (!isAiConfigured(aiCfg)) {
      toast.info("Configure an AI provider in Settings → AI Assistant first.");
      return;
    }
    const current: TranscriptSegment[] = rows
      .map((r) => ({
        start_ms: parseTimestampInput(r.start) ?? 0,
        end_ms: parseTimestampInput(r.end) ?? 0,
        text: r.text.trim(),
      }))
      .filter((s) => s.text.length > 0);
    if (current.length === 0) {
      toast.info("Add or transcribe captions first.");
      return;
    }
    setAiBusy(true);
    try {
      const translated = await aiTranslateSegments(current, translateTarget, aiCfg);
      const finalSegs = bilingualMode
        ? mergeBilingualSegments(current, translated)
        : translated;
      setRows(
        finalSegs.map((s) => ({
          start: formatTimestamp(s.start_ms),
          end: formatTimestamp(s.end_ms),
          text: s.text,
        })),
      );
      setFeedback({
        kind: "ok",
        message: `${bilingualMode ? "Bilingual" : "Translated"} ${finalSegs.length} captions (${translateTarget}). Click Save Transcript.`,
      });
      toast.success(
        bilingualMode
          ? `Added bilingual ${translateTarget} captions!`
          : `Translated to ${translateTarget}!`,
      );
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
      toast.error(String(err));
    } finally {
      setAiBusy(false);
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
            disabled={!inTauri || busy || transcribing || aiBusy}
            title={!inTauri ? t("playground.whisperDesktopHint") : undefined}
            className="btn-accent flex min-h-[36px] items-center gap-1.5 px-3 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {transcribing ? t("transcript.transcribing") : t("transcript.transcribe")}
          </button>

          <button
            type="button"
            onClick={() => void handleAiCloudTranscribe()}
            disabled={busy || transcribing || aiBusy}
            title="Fast cloud transcription using Groq (free tier) or OpenAI Whisper API"
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <Cloud className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
            {aiBusy ? "AI working..." : "AI Cloud Sub"}
          </button>
          <FeatureHint text="Local Whisper runs free & offline. AI Cloud Sub uses your Groq/OpenAI key in Settings for super-fast transcription on low-end laptops." />

          <button
            type="button"
            onClick={handleAutoSplit}
            disabled={busy || transcribing || rows.length === 0}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
            {t("transcript.autoSplit")}
          </button>

          <button
            type="button"
            onClick={handleImport}
            disabled={busy || transcribing}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {t("transcript.importSrt")}
          </button>

          <button
            type="button"
            onClick={() => {
              setAiPolishOpen((v) => !v);
              setFindOpen(false);
            }}
            aria-expanded={aiPolishOpen}
            disabled={rows.length === 0}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t("transcript.aiPolish")}
          </button>

          <button
            type="button"
            onClick={() => {
              setFindOpen((v) => !v);
              setAiPolishOpen(false);
            }}
            aria-expanded={findOpen}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <Replace className="h-3.5 w-3.5" aria-hidden="true" />
            {t("transcript.findReplace")}
          </button>

          <button
            type="button"
            onClick={handleRemoveFillers}
            disabled={busy || rows.length === 0}
            title={t("transcript.removeFillersTooltip")}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            {t("transcript.removeFillers")}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyChapters()}
            disabled={busy || rows.length === 0}
            title={t("transcript.ytChaptersTooltip")}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("transcript.ytChapters")}
          </button>

          <button
            type="button"
            onClick={handleAddRow}
            disabled={busy}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("transcript.add")}
          </button>

          <div className="ml-auto flex items-center gap-2">
            {captionsDirty && (
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                style={{
                  borderColor: "rgba(245, 158, 11, 0.45)",
                  backgroundColor: "rgba(245, 158, 11, 0.12)",
                  color: "#f59e0b",
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                Unsaved
              </span>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={busy}
              className={`flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-semibold ${
                captionsDirty ? "btn-accent" : "control-surface"
              }`}
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {t("transcript.save")}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setAdvancedContextOpen((v) => !v)}
            aria-expanded={advancedContextOpen}
            className="flex items-center gap-1.5 text-[11px] font-medium hover:underline"
            style={{ color: "var(--text-secondary)" }}
          >
            {advancedContextOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Advanced Context (Auto-detected: {autoGlossaryCount} terms)
          </button>

          {advancedContextOpen && (
            <div className="space-y-1.5 pt-1">
              {autoGlossary && (
                <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  Auto-glossary from title/tags/notes:{" "}
                  <span className="font-mono-readout">{autoGlossary}</span>
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="stt-glossary" className="block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  {t("transcript.glossaryLabel")}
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
                placeholder={t("transcript.glossaryPlaceholder")}
                className="field-input min-h-[36px] w-full px-3 text-xs"
              />
            </div>
          )}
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
              <div className="flex flex-wrap items-center gap-2 rounded-[7px] border p-2.5" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                <button
                  type="button"
                  disabled={aiBusy || rows.length === 0}
                  onClick={() => void handleAiOneClickPolish()}
                  className="btn-accent flex min-h-[32px] items-center gap-1.5 px-3 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {aiBusy ? "Working..." : "1-Click Fix & Punctuate"}
                </button>

                <select
                  aria-label="Target translation language"
                  value={translateTarget}
                  onChange={(e) => setTranslateTarget(e.target.value)}
                  className="field-input min-h-[32px] px-2 text-xs"
                >
                  <option value="English">English</option>
                  <option value="Indonesian">Bahasa Indonesia</option>
                  <option value="Japanese">Japanese</option>
                  <option value="Korean">Korean</option>
                  <option value="Spanish">Spanish</option>
                </select>

                <button
                  type="button"
                  disabled={aiBusy || rows.length === 0}
                  onClick={() => void handleAiTranslate()}
                  className="control-surface flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-medium"
                >
                  <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                  Translate Subtitles
                </button>

                <label className="flex cursor-pointer items-center gap-1.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  <input
                    type="checkbox"
                    checked={bilingualMode}
                    onChange={(e) => setBilingualMode(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  Bilingual (Keep Original)
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  Free (no API key): 1. Copy prompt → 2. Paste into ChatGPT/Claude/Gemini → 3. Paste
                  the returned JSON array below.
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

      <section aria-label="Caption segments" className="studio-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono-readout text-xs" style={{ color: "var(--text-secondary)" }}>
              {rows.length} caption{rows.length === 1 ? "" : "s"}
              {totalPages > 1 ? ` · page ${safePage + 1}/${totalPages}` : ""}
            </p>
            {cutCount > 0 && (
              <>
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    borderColor: "rgba(245, 158, 11, 0.45)",
                    backgroundColor: "rgba(245, 158, 11, 0.12)",
                    color: "#f59e0b",
                  }}
                >
                  {cutCount} cut
                </span>
                <button
                  type="button"
                  onClick={() => {
                    resetCuts(clip.duration_ms);
                    toast.success("All cuts restored.");
                  }}
                  className="control-surface min-h-[26px] px-2 text-[11px] font-medium"
                >
                  Restore All
                </button>
              </>
            )}
            {rows.length > 0 &&
              (qualityReport.issueCount > 0 ? (
                <button
                  type="button"
                  onClick={handleFixQuality}
                  title={`Long: ${qualityReport.tooLongCount}, Fast: ${qualityReport.tooFastCount}, Overlap: ${qualityReport.overlapCount}`}
                  className="flex min-h-[26px] items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    borderColor: "rgba(245, 158, 11, 0.45)",
                    backgroundColor: "rgba(245, 158, 11, 0.12)",
                    color: "#f59e0b",
                  }}
                >
                  {qualityReport.issueCount} issue{qualityReport.issueCount === 1 ? "" : "s"} · Fix All
                </button>
              ) : (
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    borderColor: "rgba(16, 185, 129, 0.4)",
                    color: "var(--success)",
                  }}
                >
                  Timing OK
                </span>
              ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {rows.length > 0 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleShiftAll(-500)}
                  title="Shift all caption timestamps -0.5s"
                  className="control-surface font-mono-readout min-h-[28px] px-2 text-[10px]"
                >
                  -0.5s
                </button>
                <button
                  type="button"
                  onClick={() => handleShiftAll(500)}
                  title="Shift all caption timestamps +0.5s"
                  className="control-surface font-mono-readout min-h-[28px] px-2 text-[10px]"
                >
                  +0.5s
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmClearOpen(true)}
                  title="Delete all captions"
                  className="control-surface flex min-h-[28px] items-center gap-1 px-2 text-[11px] font-medium"
                  style={{ color: "var(--danger)" }}
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  Delete All
                </button>
              </div>
            )}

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
              const segStartMs = parseTimestampInput(row.start);
              const segEndMs = parseTimestampInput(row.end);
              const rowIsCut =
                segStartMs !== null &&
                segEndMs !== null &&
                isRangeCut(segStartMs, segEndMs, keepRanges);
              return (
                <div
                  key={idx}
                  className={`grid grid-cols-1 gap-2 rounded-[7px] border p-2 transition-opacity sm:grid-cols-[84px_84px_1fr_auto] sm:items-center ${
                    rowIsCut ? "opacity-60" : ""
                  }`}
                  style={{
                    borderColor: isActive
                      ? "var(--accent)"
                      : rowIsCut
                        ? "rgba(245, 158, 11, 0.4)"
                        : "var(--border-subtle)",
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

                  <div className="flex min-w-0 items-center gap-1.5">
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
                      className={`field-input min-h-[34px] w-full px-2.5 text-sm ${
                        rowIsCut ? "line-through" : ""
                      }`}
                    />
                    {rowIsCut && (
                      <span
                        className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: "rgba(245, 158, 11, 0.16)",
                          color: "#f59e0b",
                        }}
                      >
                        Cut
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (segStartMs !== null) onSeek(segStartMs / 1000);
                      }}
                      className="control-surface min-h-[34px] px-2.5 text-xs"
                    >
                      Seek
                    </button>
                    <button
                      type="button"
                      disabled={segStartMs === null || segEndMs === null || segEndMs <= segStartMs}
                      onClick={() => {
                        if (segStartMs === null || segEndMs === null) return;
                        if (rowIsCut) {
                          restoreRange(segStartMs, segEndMs);
                          toast.success("Restored segment to video.");
                        } else if (cutRange(segStartMs, segEndMs, clip.duration_ms)) {
                          toast.info("Cut segment from video timeline.");
                        } else {
                          toast.info("Cannot cut the last remaining part of the video.");
                        }
                      }}
                      title={
                        rowIsCut
                          ? "Restore this segment in video"
                          : "Cut this segment from video"
                      }
                      aria-label={
                        rowIsCut
                          ? `Restore segment ${idx + 1} in video`
                          : `Cut segment ${idx + 1} from video`
                      }
                      className={`flex min-h-[34px] w-[34px] items-center justify-center ${
                        rowIsCut ? "btn-accent" : "control-surface"
                      }`}
                    >
                      {rowIsCut ? (
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    {idx < rows.length - 1 && (
                      <button
                        type="button"
                        onClick={() => handleMergeWithNext(idx)}
                        title="Merge with next caption"
                        aria-label={`Merge segment ${idx + 1} with next`}
                        className="control-surface flex min-h-[34px] w-[30px] items-center justify-center"
                      >
                        <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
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

      <ConfirmDialog
        open={confirmClearOpen}
        title="Delete all captions?"
        description={`This will remove all ${rows.length} caption segments from "${clip.title}" and update search/Markdown.`}
        confirmLabel="Delete All"
        busy={busy}
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={handleDeleteAll}
      />
    </div>
  );
}
