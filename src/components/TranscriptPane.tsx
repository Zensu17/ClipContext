import { useEffect, useState } from "react";
import { formatTimestamp, parseTimestampInput } from "../lib/format";
import type { ClipRecord, SttEngineStatus, TranscriptSegment } from "../types/clip";

interface TranscriptPaneProps {
  clip: ClipRecord;
  sttStatus: SttEngineStatus | null;
  busy: boolean;
  onSeek: (seconds: number) => void;
  onSaveTranscript: (segments: TranscriptSegment[]) => Promise<void>;
  onImportSrt: () => Promise<void>;
  onTranscribeLocal: (language: string) => Promise<void>;
}

interface EditableSegment {
  start: string;
  end: string;
  text: string;
}

export function TranscriptPane({
  clip,
  sttStatus,
  busy,
  onSeek,
  onSaveTranscript,
  onImportSrt,
  onTranscribeLocal,
}: TranscriptPaneProps) {
  const [rows, setRows] = useState<EditableSegment[]>([]);
  const [language, setLanguage] = useState("auto");
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; message: string } | null>(null);

  useEffect(() => {
    setRows(
      clip.transcript_segments.map((seg) => ({
        start: formatTimestamp(seg.start_ms),
        end: formatTimestamp(seg.end_ms),
        text: seg.text,
      })),
    );
    setFeedback(null);
  }, [clip.id, clip.transcript_segments]);

  const handleAddRow = () => {
    const lastEndMs =
      rows.length > 0 ? parseTimestampInput(rows[rows.length - 1].end) ?? 0 : 0;
    setRows((prev) => [
      ...prev,
      {
        start: formatTimestamp(lastEndMs),
        end: formatTimestamp(lastEndMs + 3000),
        text: "",
      },
    ]);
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
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
    }
  };

  const handleTranscribe = async () => {
    setFeedback(null);
    try {
      await onTranscribeLocal(language);
      setFeedback({ kind: "ok", message: "Local transcription finished." });
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
    }
  };

  const handleImport = async () => {
    setFeedback(null);
    try {
      await onImportSrt();
      setFeedback({ kind: "ok", message: "Subtitle file imported." });
    } catch (err) {
      setFeedback({ kind: "err", message: String(err) });
    }
  };

  return (
    <section aria-label="Transcript editor" className="border-t pt-5" style={{ borderColor: "var(--border-subtle)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Transcript</h3>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Click a timestamp to seek playback. Saving updates FTS5 search and the Markdown file.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="stt-lang" className="sr-only">
            Transcription language
          </label>
          <select
            id="stt-lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            disabled={busy}
            className="field-input min-h-[38px] px-2 text-xs"
          >
            <option value="auto">Auto detect</option>
            <option value="id">Indonesian</option>
            <option value="en">English</option>
          </select>

          <button
            type="button"
            onClick={handleTranscribe}
            disabled={busy}
            className="control-surface min-h-[38px] px-3 text-xs font-medium"
          >
            Transcribe Locally
          </button>

          <button
            type="button"
            onClick={handleImport}
            disabled={busy}
            className="control-surface min-h-[38px] px-3 text-xs font-medium"
          >
            Import .srt
          </button>

          <button
            type="button"
            onClick={handleAddRow}
            disabled={busy}
            className="control-surface min-h-[38px] px-3 text-xs font-medium"
          >
            Add Segment
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={busy}
            className="btn-accent min-h-[38px] px-3 text-xs"
          >
            Save Transcript
          </button>
        </div>
      </div>

      {sttStatus && !sttStatus.available && (
        <p className="mt-2 text-xs" style={{ color: "var(--text-secondary)" }}>
          Local STT engine not detected. {sttStatus.install_hint}
        </p>
      )}

      {feedback && (
        <p
          role={feedback.kind === "err" ? "alert" : "status"}
          className="mt-2 text-xs font-medium"
          style={{ color: feedback.kind === "err" ? "var(--danger)" : "var(--success)" }}
        >
          {feedback.message}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="mt-4 text-sm" style={{ color: "var(--text-secondary)" }}>
          No transcript segments yet. Run local transcription, import an .srt file, or click Add
          Segment to write timestamped notes.
        </p>
      ) : (
        <div className="mt-4 space-y-2">
          {rows.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[90px_90px_1fr_auto] sm:items-center">
              <div className="flex items-center gap-1">
                <label htmlFor={`seg-start-${idx}`} className="sr-only">
                  Segment {idx + 1} start time
                </label>
                <input
                  id={`seg-start-${idx}`}
                  type="text"
                  value={row.start}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, start: e.target.value } : item)),
                    )
                  }
                  onDoubleClick={() => {
                    const ms = parseTimestampInput(row.start);
                    if (ms !== null) onSeek(ms / 1000);
                  }}
                  title="Double-click to seek video"
                  className="field-input font-mono-readout min-h-[36px] w-full px-2 text-xs"
                />
              </div>

              <div className="flex items-center gap-1">
                <label htmlFor={`seg-end-${idx}`} className="sr-only">
                  Segment {idx + 1} end time
                </label>
                <input
                  id={`seg-end-${idx}`}
                  type="text"
                  value={row.end}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, end: e.target.value } : item)),
                    )
                  }
                  className="field-input font-mono-readout min-h-[36px] w-full px-2 text-xs"
                />
              </div>

              <div>
                <label htmlFor={`seg-text-${idx}`} className="sr-only">
                  Segment {idx + 1} text
                </label>
                <input
                  id={`seg-text-${idx}`}
                  type="text"
                  value={row.text}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item)),
                    )
                  }
                  placeholder="Transcript text..."
                  className="field-input min-h-[36px] w-full px-2.5 text-sm"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const ms = parseTimestampInput(row.start);
                    if (ms !== null) onSeek(ms / 1000);
                  }}
                  className="control-surface min-h-[36px] px-2.5 text-xs"
                >
                  Seek
                </button>
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Remove segment ${idx + 1}`}
                  className="control-surface min-h-[36px] px-2.5 text-xs"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
