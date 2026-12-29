import { useEffect, useRef, useState } from "react";
import { formatDuration, formatFileSize } from "../lib/format";
import { resolveAssetUrl } from "../lib/tauri";
import type { ClipRecord, SttEngineStatus, TranscriptSegment } from "../types/clip";
import { ConfirmDialog } from "./ConfirmDialog";
import { TranscriptPane } from "./TranscriptPane";

interface ClipWorkspaceProps {
  clip: ClipRecord | null;
  loading: boolean;
  sttStatus: SttEngineStatus | null;
  busy: boolean;
  onSaveMeta: (id: string, title: string, notes: string, tags: string) => Promise<void>;
  onSaveTranscript: (id: string, segments: TranscriptSegment[]) => Promise<void>;
  onImportSrt: (id: string) => Promise<void>;
  onTranscribeLocal: (id: string, language: string) => Promise<void>;
  onExportVideo: (
    id: string,
    startSec: number,
    endSec: number | null,
    burnSubtitles: boolean,
  ) => Promise<string>;
  onCopyAiContext: (id: string) => Promise<void>;
  onOpenPath: (path: string) => Promise<void>;
  onDeleteClip: (id: string) => Promise<void>;
}

export function ClipWorkspace({
  clip,
  loading,
  sttStatus,
  busy,
  onSaveMeta,
  onSaveTranscript,
  onImportSrt,
  onTranscribeLocal,
  onExportVideo,
  onCopyAiContext,
  onOpenPath,
  onDeleteClip,
}: ClipWorkspaceProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [notes, setNotes] = useState("");
  const [metaStatus, setMetaStatus] = useState<{ kind: "ok" | "err"; message: string } | null>(null);

  const [startSec, setStartSec] = useState("0");
  const [endSec, setEndSec] = useState("");
  const [burnSubtitles, setBurnSubtitles] = useState(false);
  const [exportOutput, setExportOutput] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!clip) return;
    setTitle(clip.title);
    setTags(clip.tags);
    setNotes(clip.notes);
    setMetaStatus(null);
    setStartSec("0");
    setEndSec(clip.duration_ms > 0 ? (clip.duration_ms / 1000).toFixed(1) : "");
    setBurnSubtitles(false);
    setExportOutput(null);
    setExportError(null);
    setCopyStatus(null);
  }, [clip?.id]);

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
            Recorded and imported clips appear in the sidebar. Choose a clip to review playback,
            edit transcripts, export trimmed MP4 video, or copy structured context for an AI coding
            agent.
          </p>
        </div>
      </main>
    );
  }

  const videoUrl = resolveAssetUrl(clip.file_path);
  const hasTranscript = clip.transcript_segments.length > 0;

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setMetaStatus(null);
    if (!title.trim()) {
      setMetaStatus({ kind: "err", message: "Title cannot be empty." });
      return;
    }
    try {
      await onSaveMeta(clip.id, title.trim(), notes, tags);
      setMetaStatus({ kind: "ok", message: "Metadata and Markdown updated." });
    } catch (err) {
      setMetaStatus({ kind: "err", message: String(err) });
    }
  };

  const handleExport = async () => {
    setExportError(null);
    setExportOutput(null);
    const parsedStart = Number(startSec);
    const parsedEnd = endSec.trim() ? Number(endSec) : null;
    if (Number.isNaN(parsedStart) || parsedStart < 0) {
      setExportError("Start time must be 0 or greater.");
      return;
    }
    if (parsedEnd !== null && (Number.isNaN(parsedEnd) || parsedEnd <= parsedStart)) {
      setExportError("End time must be greater than start time.");
      return;
    }
    try {
      const outPath = await onExportVideo(clip.id, parsedStart, parsedEnd, burnSubtitles);
      setExportOutput(outPath);
    } catch (err) {
      setExportError(String(err));
    }
  };

  const handleCopy = async () => {
    setCopyStatus(null);
    try {
      await onCopyAiContext(clip.id);
      setCopyStatus("Copied AI context to clipboard.");
    } catch (err) {
      setCopyStatus(`Copy failed: ${String(err)}`);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto p-5 lg:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
          <h2 className="text-xl font-semibold tracking-tight">{clip.title}</h2>
          <p className="font-mono-readout text-xs" style={{ color: "var(--text-secondary)" }}>
            {formatDuration(clip.duration_ms)} · {formatFileSize(clip.file_size_bytes)}
          </p>
        </div>

        <div
          className="aspect-video w-full overflow-hidden rounded-[10px] border"
          style={{
            backgroundColor: "#0d0c0b",
            borderColor: "var(--border-subtle)",
          }}
        >
          {videoUrl ? (
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              className="h-full w-full"
              width={1280}
              height={720}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-4 text-sm" style={{ color: "var(--text-secondary)" }}>
              Video playback requires the desktop Tauri runtime.
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={busy}
            className="btn-accent min-h-[40px] px-4 text-sm"
          >
            Copy for AI Agent
          </button>

          {clip.markdown_path && (
            <button
              type="button"
              onClick={() => onOpenPath(clip.markdown_path!)}
              className="control-surface min-h-[40px] px-3.5 text-sm font-medium"
            >
              Show Markdown
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenPath(clip.file_path)}
            className="control-surface min-h-[40px] px-3.5 text-sm font-medium"
          >
            Show Video File
          </button>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={busy}
            className="control-surface ml-auto min-h-[40px] px-3.5 text-sm font-medium"
            style={{ color: "var(--danger)" }}
          >
            Delete Clip
          </button>
        </div>

        {copyStatus && (
          <p role="status" className="text-xs font-medium" style={{ color: "var(--success)" }}>
            {copyStatus}
          </p>
        )}

        <form onSubmit={handleSaveMeta} className="space-y-3 border-t pt-5" style={{ borderColor: "var(--border-subtle)" }}>
          <h3 className="text-sm font-semibold">Metadata & Notes</h3>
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
              Context notes
            </label>
            <textarea
              id="meta-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Write reproduction steps or context for your future self and AI agents."
              className="field-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy}
              className="control-surface min-h-[38px] px-4 text-sm font-medium"
            >
              Save Changes
            </button>
            {metaStatus && (
              <span
                role={metaStatus.kind === "err" ? "alert" : "status"}
                className="text-xs font-medium"
                style={{ color: metaStatus.kind === "err" ? "var(--danger)" : "var(--success)" }}
              >
                {metaStatus.message}
              </span>
            )}
          </div>
        </form>

        <section aria-label="Export MP4" className="space-y-3 border-t pt-5" style={{ borderColor: "var(--border-subtle)" }}>
          <h3 className="text-sm font-semibold">Export Trimmed MP4</h3>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-28">
              <label htmlFor="export-start" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                Start (sec)
              </label>
              <input
                id="export-start"
                type="number"
                step="0.1"
                min="0"
                value={startSec}
                onChange={(e) => setStartSec(e.target.value)}
                className="field-input font-mono-readout min-h-[38px] w-full px-2.5 text-sm"
              />
            </div>

            <div className="w-28">
              <label htmlFor="export-end" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                End (sec)
              </label>
              <input
                id="export-end"
                type="number"
                step="0.1"
                min="0"
                value={endSec}
                onChange={(e) => setEndSec(e.target.value)}
                placeholder="End"
                className="field-input font-mono-readout min-h-[38px] w-full px-2.5 text-sm"
              />
            </div>

            <label className="flex min-h-[38px] items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={burnSubtitles}
                disabled={!hasTranscript}
                onChange={(e) => setBurnSubtitles(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Burn subtitles into video</span>
            </label>

            <button
              type="button"
              onClick={handleExport}
              disabled={busy}
              className="btn-accent min-h-[38px] px-4 text-sm"
            >
              {busy ? "Exporting..." : "Export MP4"}
            </button>
          </div>

          {!hasTranscript && (
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Subtitle burn-in unlocks once this clip has at least one transcript segment.
            </p>
          )}

          {exportError && (
            <p role="alert" className="text-xs font-medium" style={{ color: "var(--danger)" }}>
              {exportError}
            </p>
          )}

          {exportOutput && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span style={{ color: "var(--success)" }}>Exported to:</span>
              <span className="font-mono-readout break-all">{exportOutput}</span>
              <button
                type="button"
                onClick={() => onOpenPath(exportOutput)}
                className="control-surface min-h-[32px] px-2.5 text-xs font-medium"
              >
                Show Export
              </button>
            </div>
          )}
        </section>

        <TranscriptPane
          clip={clip}
          sttStatus={sttStatus}
          busy={busy}
          onSeek={(sec) => {
            if (videoRef.current) {
              videoRef.current.currentTime = sec;
              void videoRef.current.play().catch(() => undefined);
            }
          }}
          onSaveTranscript={(segments) => onSaveTranscript(clip.id, segments)}
          onImportSrt={() => onImportSrt(clip.id)}
          onTranscribeLocal={(lang) => onTranscribeLocal(clip.id, lang)}
        />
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
