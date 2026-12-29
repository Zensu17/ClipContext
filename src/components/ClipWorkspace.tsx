import {
  Copy,
  FileCode2,
  FileText,
  FolderOpen,
  Film,
  Scissors,
  Subtitles,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { formatDuration, formatFileSize } from "../lib/format";
import { getClipWaveform, resolveAssetUrl } from "../lib/tauri";
import { useEditorStore } from "../store/useEditorStore";
import type {
  ClipEditPlan,
  ClipRecord,
  EffectiveRuntimeConfig,
  SttEngineStatus,
  SubtitleStyle,
  TranscriptSegment,
} from "../types/clip";
import { ConfirmDialog } from "./ConfirmDialog";
import { ExportPane } from "./ExportPane";
import { InteractiveTimeline } from "./InteractiveTimeline";
import { TranscriptPane } from "./TranscriptPane";
import { VideoEditPane } from "./VideoEditPane";
import { VideoStage } from "./VideoStage";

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
  onDetectSilence: (id: string, noiseDb: number, minSilenceSec: number) => Promise<import("../types/clip").KeepRange[]>;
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
  ) => Promise<string>;
  onCopyAiContext: (id: string) => Promise<void>;
  onOpenPath: (path: string) => Promise<void>;
  onDeleteClip: (id: string) => Promise<void>;
}

type StudioTab = "captions" | "edit" | "export" | "notes";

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
}: ClipWorkspaceProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>("captions");
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [replayNonce, setReplayNonce] = useState(0);

  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const {
    edits,
    past,
    future,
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
  } = useEditorStore();

  useEffect(() => {
    if (!clip) return;
    setTitle(clip.title);
    setTags(clip.tags);
    setNotes(clip.notes);
    setCurrentTimeMs(0);
    hydrate(clip.id, clip.edits, clip.duration_ms);

    let cancelled = false;
    void getClipWaveform(clip.id, 240)
      .then((peaks) => {
        if (!cancelled) setWaveform(peaks);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clip?.id, hydrate, setWaveform]);

  if (loading) {
    return (
      <main className="flex flex-1 items-center justify-center p-8 text-sm" style={{ color: "var(--text-secondary)" }}>
        Loading selected clip...
      </main>
    );
  }

  if (!clip) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <div className="max-w-md text-center">
          <h2 className="text-lg font-semibold">Select or capture a clip</h2>
          <p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>
            Choose a clip from the library or record a new screen walkthrough to preview styled
            captions, export trimmed MP4 video, and copy structured context for AI coding agents.
          </p>
        </div>
      </main>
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
    { id: "captions", label: "Captions & Style", icon: <Subtitles className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: "edit", label: "Edit Video", icon: <Scissors className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: "export", label: "Export Video & Subtitle", icon: <Film className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: "notes", label: "Notes & AI Context", icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" /> },
  ];

  const seekToMs = (ms: number) => {
    setCurrentTimeMs(ms);
    if (videoRef.current) {
      videoRef.current.currentTime = ms / 1000;
    }
  };

  const firstStartSec = (edits.keep_ranges[0]?.start_ms ?? 0) / 1000;
  const lastEndSec =
    (edits.keep_ranges[edits.keep_ranges.length - 1]?.end_ms ?? clip.duration_ms) / 1000;

  return (
    <main className="flex-1 overflow-y-auto p-4 lg:p-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold tracking-tight">{clip.title}</h2>
            <p className="font-mono-readout mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
              {formatDuration(clip.duration_ms)} · {formatFileSize(clip.file_size_bytes)} ·{" "}
              {clip.transcript_segments.length} captions
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={busy}
              className="btn-accent flex min-h-[36px] items-center gap-1.5 px-3.5 text-xs"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy for AI Agent
            </button>

            {clip.markdown_path && (
              <button
                type="button"
                onClick={() => void onOpenPath(clip.markdown_path!)}
                className="control-surface flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium"
              >
                <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                Markdown
              </button>
            )}

            <button
              type="button"
              onClick={() => void onOpenPath(clip.file_path)}
              className="control-surface flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium"
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Video File
            </button>

            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={busy}
              className="control-surface flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium"
              style={{ color: "var(--danger)" }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          </div>
        </div>

        <VideoStage
          videoRef={videoRef}
          videoUrl={videoUrl}
          durationMs={clip.duration_ms}
          currentTimeMs={currentTimeMs}
          segments={clip.transcript_segments}
          subtitleStyle={subtitleStyle}
          edits={edits}
          drawingBlur={drawingBlur}
          replayNonce={replayNonce}
          onTimeUpdateMs={setCurrentTimeMs}
          onMarginVChange={(margin_v) =>
            onSubtitleStyleChange({ ...subtitleStyle, margin_v })
          }
          onAddBlurRegion={(r) => {
            addBlurRegion(r);
            toast.success("Blur box added.");
          }}
          onFinishDrawingBlur={() => setDrawingBlur(false)}
        />

        <InteractiveTimeline
          durationMs={clip.duration_ms}
          currentTimeMs={currentTimeMs}
          waveform={waveform}
          keepRanges={edits.keep_ranges}
          segments={clip.transcript_segments}
          blurRegions={edits.blur_regions}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          onSeekMs={seekToMs}
          onSplitAtPlayhead={() => {
            if (splitAt(currentTimeMs, clip.duration_ms)) {
              toast.success("Clip split at playhead.");
            } else {
              toast.info("Move playhead away from an edge to split.");
            }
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

        <div
          role="tablist"
          aria-label="Workspace sections"
          className="flex flex-wrap gap-1.5 border-b pb-2"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs font-medium ${
                  active ? "btn-accent" : "control-surface"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
          >
            {activeTab === "captions" && (
              <TranscriptPane
                clip={clip}
                sttStatus={sttStatus}
                subtitleStyle={subtitleStyle}
                currentTimeMs={currentTimeMs}
                busy={busy}
                onSubtitleStyleChange={onSubtitleStyleChange}
                onReplayPreview={() => setReplayNonce((n) => n + 1)}
                onSeek={(sec) => {
                  if (videoRef.current) {
                    videoRef.current.currentTime = sec;
                    setCurrentTimeMs(Math.round(sec * 1000));
                    void videoRef.current.play().catch(() => undefined);
                  }
                }}
                onSaveTranscript={(segments) => onSaveTranscript(clip.id, segments)}
                onAutoSplit={(maxChars) => onAutoSplit(clip.id, maxChars)}
                onImportSrt={() => onImportSrt(clip.id)}
                onTranscribeLocal={(lang, prompt) => onTranscribeLocal(clip.id, lang, prompt)}
              />
            )}

            {activeTab === "edit" && (
              <VideoEditPane
                clipId={clip.id}
                durationMs={clip.duration_ms}
                edits={edits}
                drawingBlur={drawingBlur}
                busy={busy}
                onEditsChange={commitEdits}
                onToggleDrawingBlur={setDrawingBlur}
                onRemoveBlur={removeBlurRegion}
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
              />
            )}

            {activeTab === "notes" && (
              <form onSubmit={handleSaveMeta} className="studio-card space-y-4 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="meta-title" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                      Title
                    </label>
                    <input
                      id="meta-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="field-input min-h-[40px] w-full px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="meta-tags" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                      Tags (comma-separated)
                    </label>
                    <input
                      id="meta-tags"
                      type="text"
                      value={tags}
                      onChange={(e) => setTags(e.target.value)}
                      placeholder="bug, frontend"
                      className="field-input min-h-[40px] w-full px-3 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="meta-notes" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Context notes (synced to Markdown & MCP server)
                  </label>
                  <textarea
                    id="meta-notes"
                    rows={5}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Write reproduction steps, technical context, or summary for your AI coding agents."
                    className="field-input w-full px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-accent min-h-[38px] px-4 text-sm"
                  >
                    Save Metadata & Notes
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </AnimatePresence>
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
