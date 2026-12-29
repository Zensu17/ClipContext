import { Eye, EyeOff, GripHorizontal, ShieldAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  getPresetMeta,
  resolveSegmentWords,
  splitBalancedWordLines,
} from "../lib/subtitlePresets";
import type {
  BlurRegion,
  ClipEditPlan,
  SubtitleStyle,
  TranscriptSegment,
} from "../types/clip";

interface VideoStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoUrl: string | null;
  durationMs: number;
  currentTimeMs: number;
  segments: TranscriptSegment[];
  subtitleStyle: SubtitleStyle;
  edits: ClipEditPlan;
  drawingBlur: boolean;
  replayNonce: number;
  onTimeUpdateMs: (ms: number) => void;
  onMarginVChange: (marginV: number) => void;
  onAddBlurRegion: (region: BlurRegion) => void;
  onFinishDrawingBlur: () => void;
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
  edits,
  drawingBlur,
  replayNonce,
  onTimeUpdateMs,
  onMarginVChange,
  onAddBlurRegion,
  onFinishDrawingBlur,
}: VideoStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [previewEnabled, setPreviewEnabled] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [replayTimeMs, setReplayTimeMs] = useState<number | null>(null);
  const [draggingSub, setDraggingSub] = useState(false);
  const dragSubRef = useRef<{ y: number; marginV: number } | null>(null);

  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawRect, setDrawRect] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  );

  // Sync preview video playback speed with edit plan.
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = Math.max(0.5, Math.min(4, edits.speed || 1));
    }
  }, [edits.speed, videoRef]);

  // Smooth 60fps playhead loop only while video is playing.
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

  const handleSubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawingBlur) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingSub(true);
    dragSubRef.current = { y: e.clientY, marginV: subtitleStyle.margin_v };
  };

  const handleSubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingSub || !dragSubRef.current || !stageRef.current) return;
    const stageHeight = Math.max(120, stageRef.current.getBoundingClientRect().height);
    const deltaPx = e.clientY - dragSubRef.current.y;
    const delta1080 = (deltaPx / stageHeight) * 1080;
    const nextMargin =
      subtitleStyle.position === "top"
        ? dragSubRef.current.marginV + delta1080
        : dragSubRef.current.marginV - delta1080;
    onMarginVChange(Math.round(Math.max(24, Math.min(220, nextMargin))));
  };

  const handleSubPointerUp = () => {
    setDraggingSub(false);
    dragSubRef.current = null;
  };

  const getPctPoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    };
  };

  const handleDrawDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingBlur) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = getPctPoint(e.clientX, e.clientY);
    setDrawStart(p);
    setDrawRect({ x: p.x, y: p.y, w: 0, h: 0 });
  };

  const handleDrawMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingBlur || !drawStart) return;
    const p = getPctPoint(e.clientX, e.clientY);
    setDrawRect({
      x: Math.min(drawStart.x, p.x),
      y: Math.min(drawStart.y, p.y),
      w: Math.abs(p.x - drawStart.x),
      h: Math.abs(p.y - drawStart.y),
    });
  };

  const handleDrawUp = () => {
    if (drawingBlur && drawRect && drawRect.w >= 3 && drawRect.h >= 3) {
      onAddBlurRegion({
        id: `blur-${Date.now()}`,
        x_pct: Number(drawRect.x.toFixed(1)),
        y_pct: Number(drawRect.y.toFixed(1)),
        w_pct: Number(drawRect.w.toFixed(1)),
        h_pct: Number(drawRect.h.toFixed(1)),
        start_ms: Math.max(0, currentTimeMs),
        end_ms: Math.max(currentTimeMs + 1000, durationMs),
        strength: 12,
      });
    }
    setDrawStart(null);
    setDrawRect(null);
    onFinishDrawingBlur();
  };

  const activeWordKey = (startMs: number, endMs: number) => {
    if (effectiveTimeMs < startMs) return "future";
    if (effectiveTimeMs <= endMs) return "active";
    return "past";
  };

  const activeBlurs = edits.blur_regions.filter(
    (b) => currentTimeMs >= b.start_ms && currentTimeMs <= b.end_ms,
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
          {edits.aspect_ratio !== "original" && (
            <span className="font-mono-readout rounded border px-1.5 py-0.5 text-[11px]" style={{ borderColor: "var(--border-subtle)" }}>
              Frame: {edits.aspect_ratio} ({edits.crop_mode === "crop_center" ? "crop" : "blur bg"})
            </span>
          )}
          {edits.speed !== 1 && (
            <span className="font-mono-readout rounded border px-1.5 py-0.5 text-[11px]" style={{ borderColor: "var(--border-subtle)" }}>
              {edits.speed}x
            </span>
          )}
          {drawingBlur && (
            <span className="flex items-center gap-1 font-medium" style={{ color: "var(--accent)" }}>
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Drag on video to draw a privacy blur box
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setPreviewEnabled((v) => !v)}
          aria-pressed={previewEnabled}
          className="control-surface flex min-h-[28px] items-center gap-1 px-2.5 text-xs"
        >
          {previewEnabled ? (
            <Eye className="h-3 w-3" aria-hidden="true" />
          ) : (
            <EyeOff className="h-3 w-3" aria-hidden="true" />
          )}
          {previewEnabled ? "Hide Captions" : "Show Captions"}
        </button>
      </div>

      <div
        ref={stageRef}
        className="relative aspect-video w-full overflow-hidden rounded-[12px] border"
        style={{
          backgroundColor: "var(--bg-stage)",
          borderColor: drawingBlur ? "var(--accent)" : "var(--border-subtle)",
        }}
      >
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            controls={!drawingBlur}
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

        {/* Active privacy blur previews */}
        {activeBlurs.map((b) => (
          <div
            key={b.id}
            aria-hidden="true"
            className="pointer-events-none absolute rounded border border-amber-400/80"
            style={{
              left: `${b.x_pct}%`,
              top: `${b.y_pct}%`,
              width: `${b.w_pct}%`,
              height: `${b.h_pct}%`,
              backdropFilter: "blur(10px)",
              backgroundColor: "rgba(20,20,20,0.22)",
            }}
          />
        ))}

        {/* Interactive draw overlay */}
        {drawingBlur && (
          <div
            onPointerDown={handleDrawDown}
            onPointerMove={handleDrawMove}
            onPointerUp={handleDrawUp}
            onPointerCancel={handleDrawUp}
            className="absolute inset-0 z-20 cursor-crosshair bg-black/15"
          >
            {drawRect && (
              <div
                className="pointer-events-none absolute rounded border-2 border-dashed"
                style={{
                  left: `${drawRect.x}%`,
                  top: `${drawRect.y}%`,
                  width: `${drawRect.w}%`,
                  height: `${drawRect.h}%`,
                  borderColor: "var(--accent)",
                  backgroundColor: "rgba(230,90,43,0.18)",
                }}
              />
            )}
          </div>
        )}

        <AnimatePresence mode="wait">
          {activeSegment && wordLines.length > 0 && !drawingBlur && (
            <motion.div
              key={`${activeSegment.start_ms}-${subtitleStyle.animation}-${replayNonce}`}
              {...motionProps}
              onPointerDown={handleSubPointerDown}
              onPointerMove={handleSubPointerMove}
              onPointerUp={handleSubPointerUp}
              onPointerCancel={handleSubPointerUp}
              title="Drag vertically to reposition subtitle"
              className="absolute inset-x-0 z-10 flex cursor-grab justify-center px-[7%] select-none active:cursor-grabbing"
              style={overlayPositionStyle}
            >
              <div className="relative text-center leading-snug" style={boxStyle}>
                {draggingSub && (
                  <span className="absolute -top-5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 font-mono-readout text-[10px] text-white">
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
    </div>
  );
}
