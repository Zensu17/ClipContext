import {
  CheckCircle2,
  ChevronLeft,
  Copy,
  FileCode2,
  FileText,
  Film,
  FolderOpen,
  Home,
  Keyboard,
  Scissors,
  Sparkles,
  Subtitles,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { aiSummarizeClip, isAiConfigured, loadAiSettings } from "../lib/aiAssistant";
import { formatDuration, formatFileSize } from "../lib/format";
import { getClipWaveform, isTauriRuntime, resolveAssetUrl } from "../lib/tauri";
import { getWebClipWaveform, WEB_DEMO_URL } from "../lib/webPlayground";
import { useEditorStore } from "../store/useEditorStore";
import type {
  ClipEditPlan,
  ClipRecord,
  ClipSummary,
  EffectiveRuntimeConfig,
  KeepRange,
  SttEngineStatus,
  SubtitleStyle,
  TranscriptSegment,
} from "../types/clip";
import { ConfirmDialog } from "./ConfirmDialog";
import { ExportPane } from "./ExportPane";
import { HomeDashboard } from "./HomeDashboard";
import { InteractiveTimeline } from "./InteractiveTimeline";
import { SubtitleStyleStudio } from "./SubtitleStyleStudio";
import { TranscriptPane } from "./TranscriptPane";
import { VideoEditPane } from "./VideoEditPane";
import { VideoStage } from "./VideoStage";

export type StudioTab = "transcript" | "style" | "edit" | "export" | "notes";

// Cache extracted waveform peaks in memory so switching clips skips spawning FFmpeg repeatedly.
const waveformCache = new Map<string, number[]>();
const MAX_WAVEFORM_CACHE = 30;

interface ClipWorkspaceProps {
  clip: ClipRecord | null;
  loading: boolean;
  sttStatus: SttEngineStatus | null;
  effectiveConfig: EffectiveRuntimeConfig | null;
  subtitleStyle: SubtitleStyle;
  busy: boolean;
  onSubtitleStyleChange: (next: SubtitleStyle) => void;
  onSaveMeta: (id: string, title: string, notes: string, tags: string) => Promise<void>;
  onSaveEdits: (id: string, edits: ClipEditPlan) => Promise<void>;
  onDetectSilence: (id: string, noiseDb: number, minSilenceSec: number) => Promise<KeepRange[]>;
  onSaveTranscript: (id: string, segments: TranscriptSegment[]) => Promise<void>;
  onAutoSplit: (id: string, maxCharsPerLine: number) => Promise<void>;
  onImportSrt: (id: string) => Promise<void>;
  onTranscribeLocal: (id: string, language: string, initialPrompt: string) => Promise<void>;
  onExportVideo: (
    id: string,
    startSec: number,
    endSec: number | null,
    burnSubtitles: boolean,
    subtitleStyle: SubtitleStyle,
    edits: ClipEditPlan,
  ) => Promise<string>;
  onCancelExport: () => Promise<void>;
  onExportSubtitle: (
    id: string,
    format: "srt" | "ass" | "vtt",
    style: SubtitleStyle,
    destinationPath: string | null,
    edits?: ClipEditPlan,
  ) => Promise<string>;
  onCopyAiContext: (id: string) => Promise<void>;
  onOpenPath: (path: string) => Promise<void>;
  onDeleteClip: (id: string) => Promise<void>;
  onStartRecord: () => void;
  onImportVideo: () => void;
  onOpenShortcuts: () => void;
  onStartTour: () => void;
  onGoHome: () => void;
  recentClips: ClipSummary[];
  onSelectClip: (id: string) => void;
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  isWebPlayground?: boolean;
  onLaunchDemo?: () => void;
}

export function ClipWorkspace({
  clip,
  loading,
  sttStatus,
  effectiveConfig,
  subtitleStyle,
  busy,
  onSubtitleStyleChange,
  onSaveMeta,
  onSaveEdits,
  onDetectSilence,
  onSaveTranscript,
  onAutoSplit,
  onImportSrt,
  onTranscribeLocal,
  onExportVideo,
  onCancelExport,
  onExportSubtitle,
  onCopyAiContext,
  onOpenPath,
  onDeleteClip,
  onStartRecord,
  onImportVideo,
  onOpenShortcuts,
  onStartTour,
  onGoHome,
  recentClips,
  onSelectClip,
  activeTab,
  onTabChange,
  isWebPlayground = false,
  onLaunchDemo,
}: ClipWorkspaceProps) {
  const { t, i18n } = useTranslation();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [replayNonce, setReplayNonce] = useState(0);

  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const {
    edits,
    past,
    future,
    dirty,
    waveform,
    drawingBlur,
    hydrate,
    setWaveform,
    setDrawingBlur,
    commitEdits,
    undo,
    redo,
    splitAt,
    removeRange,
    resetCuts,
    applyKeepRanges,
    addBlurRegion,
    removeBlurRegion,
    addMarker,
    removeMarker,
    addZoomKeyframe,
    removeZoomKeyframe,
    trimStartAt,
    trimEndAt,
  } = useEditorStore();

  useEffect(() => {
    if (!clip) return;
    setTitle(clip.title);
    setTags(clip.tags);
    setNotes(clip.notes);
    hydrate(clip.id, clip.edits, clip.duration_ms);

    if (!isTauriRuntime()) {
      setWaveform(getWebClipWaveform(clip.id));
      return;
    }

    const cached = waveformCache.get(clip.id);
    if (cached) {
      setWaveform(cached);
      return;
    }

    let cancelled = false;
    void getClipWaveform(clip.id, 240)
      .then((peaks) => {
        if (waveformCache.size >= MAX_WAVEFORM_CACHE) {
          const oldest = waveformCache.keys().next().value;
          if (oldest) waveformCache.delete(oldest);
        }
        waveformCache.set(clip.id, peaks);
        if (!cancelled) setWaveform(peaks);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clip?.id, hydrate, setWaveform]);

  useEffect(() => {
    if (!clip) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping) return;

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if ((mod && e.key.toLowerCase() === "y") || (mod && e.shiftKey && e.key.toLowerCase() === "z")) {
        e.preventDefault();
        redo();
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        const video = videoRef.current;
        if (!video) {
          if (clip.file_path === WEB_DEMO_URL) {
            const st = useEditorStore.getState();
            if (!st.isPlaying && st.playheadMs >= clip.duration_ms - 80) {
              st.setPlayheadMs(0);
            }
            st.setIsPlaying(!st.isPlaying);
          }
          return;
        }
        if (video.paused) void video.play().catch(() => undefined);
        else video.pause();
        return;
      }

      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "j") {
        e.preventDefault();
        const cur = useEditorStore.getState().playheadMs;
        const nextMs = Math.max(0, cur - 5000);
        useEditorStore.getState().setPlayheadMs(nextMs);
        if (videoRef.current) videoRef.current.currentTime = nextMs / 1000;
        return;
      }

      if (e.key === "ArrowRight" || e.key.toLowerCase() === "l") {
        e.preventDefault();
        const cur = useEditorStore.getState().playheadMs;
        const nextMs = Math.min(clip.duration_ms, cur + 5000);
        useEditorStore.getState().setPlayheadMs(nextMs);
        if (videoRef.current) videoRef.current.currentTime = nextMs / 1000;
        return;
      }

      if (!mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        const cur = useEditorStore.getState().playheadMs;
        if (splitAt(cur, clip.duration_ms)) {
          toast.success("Clip split at playhead.");
        }
        return;
      }

      if (!mod && e.key.toLowerCase() === "m") {
        e.preventDefault();
        const cur = useEditorStore.getState().playheadMs;
        addMarker(cur);
        toast.success("Bookmark marker added.");
        return;
      }

      if (!mod && e.key.toLowerCase() === "i") {
        e.preventDefault();
        const cur = useEditorStore.getState().playheadMs;
        if (trimStartAt(cur, clip.duration_ms)) {
          toast.success("Trimmed start before playhead.");
        }
        return;
      }

      if (!mod && e.key.toLowerCase() === "o") {
        e.preventDefault();
        const cur = useEditorStore.getState().playheadMs;
        if (trimEndAt(cur, clip.duration_ms)) {
          toast.success("Trimmed end after playhead.");
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addMarker, clip, redo, splitAt, trimEndAt, trimStartAt, undo]);

  if (loading) {
    return (
      <main className="flex flex-1 items-center justify-center p-8 text-sm" style={{ color: "var(--text-secondary)" }}>
        Loading selected clip...
      </main>
    );
  }

  if (!clip) {
    return (
      <HomeDashboard
        recentClips={recentClips}
        effectiveConfig={effectiveConfig}
        isWebPlayground={isWebPlayground}
        onLaunchDemo={onLaunchDemo}
        onSelectClip={onSelectClip}
        onStartRecord={onStartRecord}
        onImportVideo={onImportVideo}
        onStartTour={onStartTour}
        onOpenShortcuts={onOpenShortcuts}
      />
    );
  }

  const videoUrl = resolveAssetUrl(clip.file_path);

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Title cannot be empty.");
      return;
    }
    try {
      await onSaveMeta(clip.id, title.trim(), notes, tags);
      toast.success("Metadata and Markdown updated.");
    } catch (err) {
      toast.error(String(err));
    }
  };

  const handleCopy = async () => {
    try {
      await onCopyAiContext(clip.id);
      toast.success("Copied AI context to clipboard.");
    } catch (err) {
      toast.error(`Copy failed: ${String(err)}`);
    }
  };

  const tabs: Array<{ id: StudioTab; label: string; icon: React.ReactNode }> = [
    { id: "transcript", label: t("tabs.transcript"), icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: "style", label: t("tabs.style"), icon: <Subtitles className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: "edit", label: t("tabs.edit"), icon: <Scissors className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: "export", label: t("tabs.export"), icon: <Film className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: "notes", label: t("tabs.notes"), icon: <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" /> },
  ];

  const hasTranscript = clip.transcript_segments.length > 0;

  const seekToMs = (ms: number) => {
    useEditorStore.getState().setPlayheadMs(ms);
    if (videoRef.current) {
      videoRef.current.currentTime = ms / 1000;
    }
  };

  const firstStartSec = (edits.keep_ranges[0]?.start_ms ?? 0) / 1000;
  const lastEndSec =
    (edits.keep_ranges[edits.keep_ranges.length - 1]?.end_ms ?? clip.duration_ms) / 1000;

  return (
    <main className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      {/* Fixed compact top strip */}
      <div
        className="shrink-0 space-y-2 border-b px-4 py-2.5"
        style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onGoHome}
              className="control-surface flex min-h-[30px] shrink-0 items-center gap-1 px-2 text-[11px] font-medium"
              title={t("header.homeTooltip")}
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <Home className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">{t("home.backHome")}</span>
            </button>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold tracking-tight">{clip.title}</h2>
              <p className="font-mono-readout text-[11px]" style={{ color: "var(--text-secondary)" }}>
                {formatDuration(clip.duration_ms)} · {formatFileSize(clip.file_size_bytes)} ·{" "}
                {clip.transcript_segments.length} captions
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={busy}
              className="btn-accent flex min-h-[32px] items-center gap-1.5 px-3 text-xs"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy for AI
            </button>

            {clip.markdown_path && (
              <button
                type="button"
                onClick={() => void onOpenPath(clip.markdown_path!)}
                className="control-surface flex min-h-[32px] items-center gap-1.5 px-2.5 text-xs font-medium"
              >
                <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                Markdown
              </button>
            )}

            {isTauriRuntime() && (
              <button
                type="button"
                onClick={() => void onOpenPath(clip.file_path)}
                className="control-surface flex min-h-[32px] items-center gap-1.5 px-2.5 text-xs font-medium"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Video
              </button>
            )}

            <button
              type="button"
              onClick={onOpenShortcuts}
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
              className="control-surface flex min-h-[32px] items-center px-2 text-xs font-medium"
            >
              <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={busy}
              className="control-surface flex min-h-[32px] items-center gap-1 px-2.5 text-xs font-medium"
              style={{ color: "var(--danger)" }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]" aria-label="Workflow steps">
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium"
            style={{ borderColor: "var(--success)", color: "var(--success)" }}
          >
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            {t("stepper.video")}
          </span>
          <span style={{ color: "var(--text-secondary)" }}>→</span>
          {(
            [
              { id: "transcript", label: t("stepper.transcript"), done: hasTranscript },
              { id: "style", label: t("stepper.style"), done: false },
              { id: "edit", label: t("stepper.edit"), done: false },
              { id: "export", label: t("stepper.export"), done: false },
            ] as const
          ).map((step, idx) => (
            <span key={step.id} className="inline-flex items-center gap-1.5">
              {idx > 0 && <span style={{ color: "var(--text-secondary)" }}>→</span>}
              <button
                type="button"
                onClick={() => onTabChange(step.id)}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium"
                style={{
                  borderColor: step.done
                    ? "var(--success)"
                    : activeTab === step.id
                      ? "var(--accent)"
                      : "var(--border-subtle)",
                  color: step.done
                    ? "var(--success)"
                    : activeTab === step.id
                      ? "var(--accent)"
                      : "var(--text-secondary)",
                }}
              >
                {step.done && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                {step.label}
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Split studio body: pinned Stage+Timeline left, independently scrolling 5-tab Inspector right */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden xl:flex-row">
        <div
          className="flex min-h-0 flex-col gap-3 overflow-y-auto border-b p-3 xl:w-[54%] xl:shrink-0 xl:border-r xl:border-b-0"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <VideoStage
            videoRef={videoRef}
            videoUrl={videoUrl}
            durationMs={clip.duration_ms}
            segments={clip.transcript_segments}
            subtitleStyle={subtitleStyle}
            edits={edits}
            drawingBlur={drawingBlur}
            reducedEffects={Boolean(effectiveConfig?.reduced_effects)}
            forceShowSample={activeTab === "style"}
            replayNonce={replayNonce}
            onMarginVChange={(margin_v) =>
              onSubtitleStyleChange({ ...subtitleStyle, margin_v })
            }
            onSpeedChange={(speed) => commitEdits({ ...edits, speed })}
            onAddBlurRegion={(r) => {
              addBlurRegion(r);
              toast.success("Blur box added.");
            }}
            onFinishDrawingBlur={() => setDrawingBlur(false)}
          />

          <InteractiveTimeline
            durationMs={clip.duration_ms}
            waveform={waveform}
            keepRanges={edits.keep_ranges}
            segments={clip.transcript_segments}
            blurRegions={edits.blur_regions}
            markers={edits.markers ?? []}
            zoomKeyframes={edits.zoom_keyframes ?? []}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            onSeekMs={seekToMs}
            onSplitAtPlayhead={() => {
              const cur = useEditorStore.getState().playheadMs;
              if (splitAt(cur, clip.duration_ms)) {
                toast.success("Clip split at playhead.");
              } else {
                toast.info("Move playhead away from an edge to split.");
              }
            }}
            onTrimStartAtPlayhead={() => {
              const cur = useEditorStore.getState().playheadMs;
              if (trimStartAt(cur, clip.duration_ms)) {
                toast.success("Trimmed start before playhead.");
              } else {
                toast.info("Cannot trim start from this position.");
              }
            }}
            onTrimEndAtPlayhead={() => {
              const cur = useEditorStore.getState().playheadMs;
              if (trimEndAt(cur, clip.duration_ms)) {
                toast.success("Trimmed end after playhead.");
              } else {
                toast.info("Cannot trim end from this position.");
              }
            }}
            onAddMarker={() => {
              const cur = useEditorStore.getState().playheadMs;
              addMarker(cur);
              toast.success("Bookmark marker added.");
            }}
            onRemoveRange={(idx) => {
              if (removeRange(idx)) toast.info("Section removed from export.");
            }}
            onResetCuts={() => {
              resetCuts(clip.duration_ms);
              toast.info("Full clip restored.");
            }}
            onUndo={() => undo()}
            onRedo={() => redo()}
          />
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Sticky 5-tab bar */}
          <div
            data-tour="tabs"
            role="tablist"
            aria-label="Workspace sections"
            className="flex shrink-0 flex-wrap gap-1 border-b px-3 py-2"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onTabChange(tab.id)}
                  className={`flex min-h-[34px] items-center gap-1.5 px-2.5 text-xs font-medium ${
                    active ? "btn-accent" : "control-surface"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {tab.id === "edit" && dirty && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-amber-400"
                      title="Unsaved changes"
                      aria-label="Unsaved changes"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Independently scrollable inspector content */}
          <div className="min-h-0 flex-1 overflow-y-auto p-3 lg:p-4">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
            >
              {activeTab === "transcript" && (
                <TranscriptPane
                  clip={clip}
                  sttStatus={sttStatus}
                  subtitleStyle={subtitleStyle}
                  busy={busy}
                  onSeek={(sec) => {
                    useEditorStore.getState().setPlayheadMs(Math.round(sec * 1000));
                    if (videoRef.current) {
                      videoRef.current.currentTime = sec;
                      void videoRef.current.play().catch(() => undefined);
                    } else if (clip.file_path === WEB_DEMO_URL) {
                      useEditorStore.getState().setIsPlaying(true);
                    }
                  }}
                  onSaveTranscript={(segments) => onSaveTranscript(clip.id, segments)}
                  onAutoSplit={(maxChars) => onAutoSplit(clip.id, maxChars)}
                  onImportSrt={() => onImportSrt(clip.id)}
                  onTranscribeLocal={(lang, prompt) => onTranscribeLocal(clip.id, lang, prompt)}
                />
              )}

              {activeTab === "style" && (
                <SubtitleStyleStudio
                  style={subtitleStyle}
                  onChange={onSubtitleStyleChange}
                  onReplayPreview={() => setReplayNonce((n) => n + 1)}
                />
              )}

              {activeTab === "edit" && (
                <VideoEditPane
                  clipId={clip.id}
                  durationMs={clip.duration_ms}
                  edits={edits}
                  drawingBlur={drawingBlur}
                  dirty={dirty}
                  busy={busy}
                  onEditsChange={commitEdits}
                  onToggleDrawingBlur={setDrawingBlur}
                  onRemoveBlur={removeBlurRegion}
                  onSeekMs={seekToMs}
                  onRemoveMarker={removeMarker}
                  onAddZoomKeyframe={addZoomKeyframe}
                  onRemoveZoomKeyframe={removeZoomKeyframe}
                  onDetectSilence={async (noiseDb, minSilenceSec) => {
                    const ranges = await onDetectSilence(clip.id, noiseDb, minSilenceSec);
                    applyKeepRanges(ranges);
                  }}
                  onSaveEdits={onSaveEdits}
                />
              )}

              {activeTab === "export" && (
                <ExportPane
                  clip={clip}
                  effectiveConfig={effectiveConfig}
                  subtitleStyle={subtitleStyle}
                  edits={edits}
                  startSec={firstStartSec}
                  endSec={lastEndSec}
                  busy={busy}
                  onTrimChange={(s, e) => {
                    commitEdits({
                      ...edits,
                      keep_ranges: [
                        {
                          start_ms: Math.max(0, Math.round(s * 1000)),
                          end_ms: Math.max(Math.round(s * 1000) + 100, Math.round(e * 1000)),
                        },
                      ],
                    });
                  }}
                  onExportVideo={onExportVideo}
                  onCancelExport={onCancelExport}
                  onExportSubtitle={onExportSubtitle}
                  onOpenPath={onOpenPath}
                  onApplyQuickPreset={(nextEdits, nextStyle) => {
                    commitEdits(nextEdits);
                    onSubtitleStyleChange(nextStyle);
                  }}
                  onCopyAiContext={onCopyAiContext}
                />
              )}

              {activeTab === "notes" && (
                <form onSubmit={handleSaveMeta} className="studio-card space-y-4 p-4">
                  <div
                    className="space-y-2 rounded-[8px] border p-3.5"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <FileText className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
                      {i18n.language.startsWith("id")
                        ? "Apa guna tab Notes & AI?"
                        : "What is the Notes & AI tab for?"}
                    </div>
                    <ul
                      className="list-disc space-y-1 pl-5 text-xs leading-relaxed"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {i18n.language.startsWith("id") ? (
                        <>
                          <li>
                            Menyimpan <strong>judul, tag, langkah reproduksi bug, &amp; ringkasan teknis</strong> untuk klip ini.
                          </li>
                          <li>
                            Otomatis tersinkron ke file <strong>Markdown (.md)</strong> lokal dan terindeks di pencarian cepat <strong>Ctrl+K</strong> (SQLite FTS5).
                          </li>
                          <li>
                            Menjadi konteks utama saat Anda klik <strong>Copy for AI</strong> atau saat AI agent (Cursor, Claude, Antigravity) membaca klip via <strong>11 MCP Tools</strong>.
                          </li>
                          <li>
                            Gunakan <strong>AI Auto-Fill Notes &amp; Tags</strong> untuk menyusun draf catatan otomatis dari transkrip dalam 1 klik.
                          </li>
                        </>
                      ) : (
                        <>
                          <li>
                            Store <strong>title, tags, bug repro steps, and technical context</strong> for this recording.
                          </li>
                          <li>
                            Automatically syncs to a local <strong>Markdown (.md)</strong> file and indexes into instant <strong>Ctrl+K</strong> SQLite FTS5 search.
                          </li>
                          <li>
                            Powers <strong>Copy for AI</strong> and feeds AI coding agents (Cursor, Claude, Antigravity) through the <strong>11 MCP Tools</strong>.
                          </li>
                          <li>
                            Click <strong>AI Auto-Fill Notes &amp; Tags</strong> to draft a structured summary directly from your transcript.
                          </li>
                        </>
                      )}
                    </ul>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="meta-title" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                        {i18n.language.startsWith("id") ? "Judul Klip" : "Title"}
                      </label>
                      <input
                        id="meta-title"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="field-input min-h-[38px] w-full px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="meta-tags" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                        {i18n.language.startsWith("id") ? "Tag (pisahkan koma)" : "Tags (comma-separated)"}
                      </label>
                      <input
                        id="meta-tags"
                        type="text"
                        value={tags}
                        onChange={(e) => setTags(e.target.value)}
                        placeholder="bug, frontend"
                        className="field-input min-h-[38px] w-full px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="meta-notes" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                      {i18n.language.startsWith("id")
                        ? "Catatan konteks (tersinkron ke Markdown & MCP server)"
                        : "Context notes (synced to Markdown & MCP server)"}
                    </label>
                    <textarea
                      id="meta-notes"
                      rows={6}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={
                        i18n.language.startsWith("id")
                          ? "Tulis langkah reproduksi bug, konteks teknis, atau ringkasan untuk AI coding agent Anda."
                          : "Write reproduction steps, technical context, or summary for your AI coding agents."
                      }
                      className="field-input w-full px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={busy}
                      className="btn-accent min-h-[36px] px-4 text-xs font-semibold"
                    >
                      {i18n.language.startsWith("id") ? "Simpan Catatan & Tag" : "Save Metadata & Notes"}
                    </button>
                    <button
                      type="button"
                      disabled={busy || clip.transcript_segments.length === 0}
                      onClick={() => {
                        const cfg = loadAiSettings();
                        if (!isAiConfigured(cfg)) {
                          toast.info("Configure an AI provider in Settings → AI Assistant first.");
                          return;
                        }
                        void aiSummarizeClip(title || clip.title, clip.transcript_segments, cfg)
                          .then((res) => {
                            setTitle(res.title);
                            setTags(res.tags);
                            setNotes(res.notes);
                            toast.success("AI drafted title, tags, and summary notes. Click Save!");
                          })
                          .catch((err) => toast.error(String(err)));
                      }}
                      className="control-surface flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium"
                    >
                      <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                      AI Auto-Fill Notes &amp; Tags
                    </button>
                    <button
                      type="button"
                      onClick={() => void onCopyAiContext(clip.id)}
                      className="control-surface flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {i18n.language.startsWith("id") ? "Salin Konteks untuk AI" : "Copy for AI"}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete this clip?"
        description={`"${clip.title}" and its local video, thumbnail, and Markdown files will be removed from disk. This cannot be undone.`}
        confirmLabel="Delete Clip"
        busy={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={async () => {
          await onDeleteClip(clip.id);
          setConfirmOpen(false);
        }}
      />
    </main>
  );
}
