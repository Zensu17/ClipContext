import { Eye, EyeOff, RotateCcw, Scissors } from "lucide-react";
import { useMemo, useState } from "react";
import { formatDuration, formatTimestamp, wrapCaptionLines } from "../lib/format";
import type { SubtitleStyle, TranscriptSegment } from "../types/clip";

interface VideoStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoUrl: string | null;
  durationMs: number;
  currentTimeMs: number;
  segments: TranscriptSegment[];
  subtitleStyle: SubtitleStyle;
  startSec: number;
  endSec: number;
  onTimeUpdateMs: (ms: number) => void;
  onTrimChange: (startSec: number, endSec: number) => void;
}

export function VideoStage({
  videoRef,
  videoUrl,
  durationMs,
  currentTimeMs,
  segments,
  subtitleStyle,
  startSec,
  endSec,
  onTimeUpdateMs,
  onTrimChange,
}: VideoStageProps) {
  const [previewEnabled, setPreviewEnabled] = useState(true);
  const totalSec = Math.max(0.1, durationMs / 1000);

  const activeCaption = useMemo(() => {
    if (!previewEnabled || segments.length === 0) return null;
    const hit = segments.find(
      (s) => currentTimeMs >= s.start_ms && currentTimeMs <= s.end_ms && s.text.trim().length > 0,
    );
    if (!hit) return null;
    return wrapCaptionLines(hit.text, subtitleStyle.max_chars_per_line);
  }, [currentTimeMs, previewEnabled, segments, subtitleStyle.max_chars_per_line]);

  const overlayPositionStyle = useMemo<React.CSSProperties>(() => {
    // Convert 1080p PlayRes margin_v into percentage height so preview matches FFmpeg ASS placement.
    const rawMargin =
      subtitleStyle.position === "lower_third"
        ? subtitleStyle.margin_v + 56
        : subtitleStyle.margin_v;
    const pct = Math.max(3, Math.min(28, (rawMargin / 1080) * 100));
    if (subtitleStyle.position === "top") {
      return { top: `${pct}%` };
    }
    return { bottom: `${pct}%` };
  }, [subtitleStyle.margin_v, subtitleStyle.position]);

  const captionStyleClass = useMemo<React.CSSProperties>(() => {
    const fontScale =
      subtitleStyle.font_size === "sm"
        ? "clamp(11px, 1.55vw, 15px)"
        : subtitleStyle.font_size === "lg"
          ? "clamp(14px, 2.05vw, 21px)"
          : "clamp(12px, 1.8vw, 18px)";

    if (subtitleStyle.preset === "clean_outline") {
      return {
        fontSize: fontScale,
        fontWeight: 600,
        color: "#ffffff",
        background: "transparent",
        textShadow:
          "0 1px 3px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.85), 1px 1px 0 #111, -1px -1px 0 #111, 1px -1px 0 #111, -1px 1px 0 #111",
        padding: "2px 8px",
      };
    }

    if (subtitleStyle.preset === "minimal_cinema") {
      return {
        fontSize: fontScale,
        fontWeight: 400,
        color: "#f2efe9",
        background: "transparent",
        textShadow: "0 1px 4px rgba(0,0,0,0.92), 0 0 2px rgba(0,0,0,0.85)",
        padding: "2px 8px",
      };
    }

    return {
      fontSize: fontScale,
      fontWeight: 500,
      color: "#ffffff",
      background: "rgba(16, 16, 18, 0.78)",
      padding: "5px 12px",
      borderRadius: "6px",
      boxShadow: "0 2px 8px rgba(0,0,0,0.35)",
    };
  }, [subtitleStyle.font_size, subtitleStyle.preset]);

  const trimStartPct = Math.max(0, Math.min(100, (startSec / totalSec) * 100));
  const trimEndPct = Math.max(trimStartPct, Math.min(100, (endSec / totalSec) * 100));
  const playheadPct = Math.max(0, Math.min(100, (currentTimeMs / Math.max(100, durationMs)) * 100));

  const setInAtPlayhead = () => {
    const next = Math.min(currentTimeMs / 1000, Math.max(0, endSec - 0.5));
    onTrimChange(Number(next.toFixed(1)), endSec);
  };

  const setOutAtPlayhead = () => {
    const next = Math.max(currentTimeMs / 1000, Math.min(totalSec, startSec + 0.5));
    onTrimChange(startSec, Number(next.toFixed(1)));
  };

  return (
    <div className="space-y-3">
      <div
        className="relative aspect-video w-full overflow-hidden rounded-[12px] border"
        style={{
          backgroundColor: "var(--bg-stage)",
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
            onTimeUpdate={(e) => {
              const ms = Math.round(e.currentTarget.currentTime * 1000);
              onTimeUpdateMs(ms);
            }}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center p-4 text-sm"
            style={{ color: "var(--text-secondary)" }}
          >
            Video playback requires launching via desktop Tauri runtime.
          </div>
        )}

        {activeCaption && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 flex justify-center px-[7%]"
            style={overlayPositionStyle}
          >
            <span
              className="whitespace-pre-line text-center leading-snug"
              style={captionStyleClass}
            >
              {activeCaption}
            </span>
          </div>
        )}
      </div>

      <div className="studio-card space-y-2.5 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium">
            <Scissors className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <span>Trim Range</span>
            <span className="font-mono-readout" style={{ color: "var(--text-secondary)" }}>
              {formatTimestamp(startSec * 1000)} to {formatTimestamp(endSec * 1000)} (
              {formatDuration(Math.max(0, (endSec - startSec) * 1000))})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={setInAtPlayhead}
              className="control-surface min-h-[30px] px-2.5 text-xs"
            >
              Set In
            </button>
            <button
              type="button"
              onClick={setOutAtPlayhead}
              className="control-surface min-h-[30px] px-2.5 text-xs"
            >
              Set Out
            </button>
            <button
              type="button"
              onClick={() => onTrimChange(0, Number(totalSec.toFixed(1)))}
              className="control-surface flex min-h-[30px] items-center gap-1 px-2.5 text-xs"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => setPreviewEnabled((v) => !v)}
              aria-pressed={previewEnabled}
              className="control-surface flex min-h-[30px] items-center gap-1 px-2.5 text-xs"
            >
              {previewEnabled ? (
                <Eye className="h-3 w-3" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3 w-3" aria-hidden="true" />
              )}
              {previewEnabled ? "Hide Preview" : "Show Preview"}
            </button>
          </div>
        </div>

        <div
          className="relative h-2.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: "var(--bg-elevated)" }}
        >
          <div
            className="absolute inset-y-0 rounded-full"
            style={{
              left: `${trimStartPct}%`,
              width: `${Math.max(0.5, trimEndPct - trimStartPct)}%`,
              backgroundColor: "var(--accent-soft)",
              borderLeft: "2px solid var(--accent)",
              borderRight: "2px solid var(--accent)",
            }}
          />
          <div
            className="absolute inset-y-0 w-0.5"
            style={{
              left: `${playheadPct}%`,
              backgroundColor: "var(--text-primary)",
            }}
          />
        </div>
      </div>
    </div>
  );
}
