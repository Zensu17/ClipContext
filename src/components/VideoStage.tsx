import { Eye, EyeOff, GripHorizontal, RotateCcw, Scissors } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatDuration, formatTimestamp } from "../lib/format";
import {
  getPresetMeta,
  resolveSegmentWords,
  splitBalancedWordLines,
} from "../lib/subtitlePresets";
import type { SubtitleStyle, TranscriptSegment } from "../types/clip";

interface VideoStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoUrl: string | null;
  durationMs: number;
  currentTimeMs: number;
  segments: TranscriptSegment[];
  subtitleStyle: SubtitleStyle;
  replayNonce: number;
  startSec: number;
  endSec: number;
  onTimeUpdateMs: (ms: number) => void;
  onTrimChange: (startSec: number, endSec: number) => void;
  onMarginVChange: (marginV: number) => void;
}

const SAMPLE_PREVIEW_SEG: TranscriptSegment = {
  start_ms: 0,
  end_ms: 2400,
  text: "Halo dunia, ini contoh animasi subtitle di ClipContext",
};

export function VideoStage({
  videoRef,
  videoUrl,
  durationMs,
  currentTimeMs,
  segments,
  subtitleStyle,
  replayNonce,
  startSec,
  endSec,
  onTimeUpdateMs,
  onTrimChange,
  onMarginVChange,
}: VideoStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [previewEnabled, setPreviewEnabled] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [replayTimeMs, setReplayTimeMs] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ y: number; marginV: number } | null>(null);

  const totalSec = Math.max(0.1, durationMs / 1000);

  // Smooth 60fps playhead loop only while video is playing so idle low-end laptops stay cool.
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const el = videoRef.current;
      if (el) {
        onTimeUpdateMs(Math.round(el.currentTime * 1000));
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, onTimeUpdateMs, videoRef]);

  // Brief synthetic playback loop whenever the user clicks Replay Preview or changes preset/animation.
  useEffect(() => {
    if (replayNonce <= 0 || isPlaying) return;
    const targetSeg =
      segments.find((s) => currentTimeMs >= s.start_ms && currentTimeMs <= s.end_ms) ??
      segments[0] ??
      SAMPLE_PREVIEW_SEG;
    const segDur = Math.max(1200, Math.min(3200, targetSeg.end_ms - targetSeg.start_ms));
    const started = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = now - started;
      if (elapsed <= segDur) {
        setReplayTimeMs(targetSeg.start_ms + elapsed);
        rafId = window.requestAnimationFrame(step);
      } else {
        setReplayTimeMs(targetSeg.end_ms);
      }
    };
    setReplayTimeMs(targetSeg.start_ms);
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [replayNonce]);

  const effectiveTimeMs = replayTimeMs !== null && !isPlaying ? replayTimeMs : currentTimeMs;

  const activeSegment = useMemo(() => {
    if (!previewEnabled) return null;
    const hit = segments.find(
      (s) =>
        effectiveTimeMs >= s.start_ms &&
        effectiveTimeMs <= s.end_ms &&
        s.text.trim().length > 0,
    );
    if (hit) return hit;
    if (replayTimeMs !== null && !isPlaying) {
      return segments[0] ?? SAMPLE_PREVIEW_SEG;
    }
    return null;
  }, [effectiveTimeMs, isPlaying, previewEnabled, replayTimeMs, segments]);

  const wordLines = useMemo(() => {
    if (!activeSegment) return [];
    const words = resolveSegmentWords(activeSegment);
    return splitBalancedWordLines(words, subtitleStyle.max_chars_per_line);
  }, [activeSegment, subtitleStyle.max_chars_per_line]);

  const presetMeta = getPresetMeta(subtitleStyle.preset);

  const overlayPositionStyle = useMemo<React.CSSProperties>(() => {
    const rawMargin =
      subtitleStyle.position === "lower_third"
        ? subtitleStyle.margin_v + 56
        : subtitleStyle.margin_v;
    const pct = Math.max(3, Math.min(38, (rawMargin / 1080) * 100));
    if (subtitleStyle.position === "top") {
      return { top: `${pct}%` };
    }
    return { bottom: `${pct}%` };
  }, [subtitleStyle.margin_v, subtitleStyle.position]);

  const boxStyle = useMemo<React.CSSProperties>(() => {
    const fontScale =
      subtitleStyle.font_size === "sm"
        ? "clamp(11px, 1.55vw, 15px)"
        : subtitleStyle.font_size === "lg"
          ? "clamp(14px, 2.15vw, 22px)"
          : "clamp(12px, 1.85vw, 18px)";
    const isBox = presetMeta.backgroundCss !== "transparent";

    return {
      fontFamily: subtitleStyle.font_family || presetMeta.fontFamily,
      fontSize: fontScale,
      fontWeight: presetMeta.fontWeight,
      color: subtitleStyle.text_color || presetMeta.textColor,
      background: presetMeta.backgroundCss,
      textShadow: presetMeta.textShadow,
      textTransform: subtitleStyle.uppercase ? "uppercase" : "none",
      padding: isBox ? "5px 14px" : "2px 8px",
      borderRadius: isBox ? "7px" : "0px",
    };
  }, [presetMeta, subtitleStyle]);

  const motionProps = useMemo(() => {
    const ease: [number, number, number, number] = [0.23, 1, 0.32, 1];
    switch (subtitleStyle.animation) {
      case "fade":
        return {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          exit: { opacity: 0 },
          transition: { duration: 0.16, ease },
        };
      case "pop":
        return {
          initial: { opacity: 0, scale: 0.84 },
          animate: { opacity: 1, scale: 1 },
          exit: { opacity: 0, scale: 0.94 },
          transition: { type: "spring" as const, duration: 0.28, bounce: 0.28 },
        };
      case "slide_up":
        return {
          initial: { opacity: 0, y: subtitleStyle.position === "top" ? -14 : 14 },
          animate: { opacity: 1, y: 0 },
          exit: { opacity: 0, y: subtitleStyle.position === "top" ? -8 : 8 },
          transition: { duration: 0.2, ease },
        };
      default:
        return {
          initial: { opacity: 1 },
          animate: { opacity: 1 },
          exit: { opacity: 0 },
          transition: { duration: 0.08 },
        };
    }
  }, [subtitleStyle.animation, subtitleStyle.position]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = { y: e.clientY, marginV: subtitleStyle.margin_v };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current || !stageRef.current) return;
    const stageHeight = Math.max(120, stageRef.current.getBoundingClientRect().height);
    const deltaPx = e.clientY - dragStartRef.current.y;
    const delta1080 = (deltaPx / stageHeight) * 1080;
    const nextMargin =
      subtitleStyle.position === "top"
        ? dragStartRef.current.marginV + delta1080
        : dragStartRef.current.marginV - delta1080;
    onMarginVChange(Math.round(Math.max(24, Math.min(220, nextMargin))));
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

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

  const activeWordKey = (startMs: number, endMs: number) => {
    if (effectiveTimeMs < startMs) return "future";
    if (effectiveTimeMs <= endMs) return "active";
    return "past";
  };

  return (
    <div className="space-y-3">
      <div
        ref={stageRef}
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
            onPlay={() => {
              setReplayTimeMs(null);
              setIsPlaying(true);
            }}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onTimeUpdate={(e) => {
              if (!isPlaying) {
                onTimeUpdateMs(Math.round(e.currentTarget.currentTime * 1000));
              }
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

        <AnimatePresence mode="wait">
          {activeSegment && wordLines.length > 0 && (
            <motion.div
              key={`${activeSegment.start_ms}-${subtitleStyle.animation}-${replayNonce}`}
              {...motionProps}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              title="Drag vertically to reposition subtitle"
              className="absolute inset-x-0 flex cursor-grab justify-center px-[7%] select-none active:cursor-grabbing"
              style={overlayPositionStyle}
            >
              <div className="relative text-center leading-snug" style={boxStyle}>
                {dragging && (
                  <span
                    className="absolute -top-5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 font-mono-readout text-[10px] text-white"
                  >
                    <GripHorizontal className="h-3 w-3" aria-hidden="true" />
                    {subtitleStyle.margin_v}px
                  </span>
                )}
                {wordLines.map((line, lineIdx) => (
                  <div key={lineIdx} className="flex flex-wrap justify-center gap-x-[0.28em]">
                    {line.map((w, wordIdx) => {
                      const state = activeWordKey(w.start_ms, w.end_ms);
                      if (subtitleStyle.animation === "word_reveal" && state === "future") {
                        return null;
                      }
                      const isWordHighlight =
                        subtitleStyle.animation === "word_highlight" && state === "active";
                      const isKaraokeLit =
                        subtitleStyle.animation === "karaoke" &&
                        (state === "active" || state === "past");
                      const isRevealPop =
                        subtitleStyle.animation === "word_reveal" && state === "active";

                      return (
                        <span
                          key={`${w.start_ms}-${wordIdx}`}
                          className="inline-block transition-transform duration-100"
                          style={{
                            color:
                              isWordHighlight || isKaraokeLit || isRevealPop
                                ? subtitleStyle.highlight_color
                                : undefined,
                            transform: isWordHighlight
                              ? "scale(1.13)"
                              : isRevealPop
                                ? "scale(1.06)"
                                : "scale(1)",
                          }}
                        >
                          {w.word}
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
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
