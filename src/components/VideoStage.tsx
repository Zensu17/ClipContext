import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Frame,
  GripHorizontal,
  Maximize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Scissors,
  ShieldAlert,
  SplitSquareHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { motion } from "motion/react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formatDuration, formatTimestamp } from "../lib/format";
import { resolvePlaybackSkip, sortKeepRanges } from "../lib/playback";
import { WEB_DEMO_URL } from "../lib/webPlayground";
import {
  getPresetMeta,
  resolveSegmentWords,
  splitBalancedWordLines,
} from "../lib/subtitlePresets";
import {
  buildCssVideoFilter,
  buildCssVideoTransform,
  getBackdropPreset,
  resolveBackdropBackground,
} from "../lib/videoFilters";
import { useEditorStore } from "../store/useEditorStore";
import { StudioSlider } from "./StudioControls";
import type {
  BlurRegion,
  ClipEditPlan,
  SubtitleStyle,
  TranscriptSegment,
  ZoomKeyframe,
} from "../types/clip";

interface VideoStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoUrl: string | null;
  durationMs: number;
  segments: TranscriptSegment[];
  subtitleStyle: SubtitleStyle;
  edits: ClipEditPlan;
  drawingBlur: boolean;
  reducedEffects: boolean;
  forceShowSample?: boolean;
  replayNonce: number;
  onMarginVChange: (marginV: number) => void;
  onSpeedChange: (speed: number) => void;
  onAddBlurRegion: (region: BlurRegion) => void;
  onFinishDrawingBlur: () => void;
}

const SPEED_STEPS = [0.75, 1, 1.25, 1.5, 2];

function findActiveSegment(
  segments: TranscriptSegment[],
  ms: number,
): TranscriptSegment | null {
  for (let i = 0; i < segments.length; i += 1) {
    const s = segments[i];
    if (ms >= s.start_ms && ms <= s.end_ms && s.text.trim().length > 0) {
      return s;
    }
  }
  return null;
}

const TransportTimecode = memo(function TransportTimecode({
  durationMs,
}: {
  durationMs: number;
}) {
  const playheadMs = useEditorStore((s) => s.playheadMs);
  return (
    <span
      className="font-mono-readout ml-1.5 whitespace-nowrap text-xs"
      style={{ color: "var(--text-secondary)" }}
    >
      <span style={{ color: "var(--text-primary)" }}>{formatTimestamp(playheadMs)}</span>
      {" / "}
      {formatDuration(durationMs)}
    </span>
  );
});

const ZoomableMediaFrame = memo(function ZoomableMediaFrame({
  zoomKeyframes,
  children,
}: {
  zoomKeyframes: ZoomKeyframe[];
  children: React.ReactNode;
}) {
  const activeIdx = useEditorStore((s) =>
    zoomKeyframes.findIndex((z) => s.playheadMs >= z.start_ms && s.playheadMs <= z.end_ms),
  );
  const active = activeIdx >= 0 ? zoomKeyframes[activeIdx] : null;
  return (
    <div
      className="h-full w-full"
      style={{
        transform: active ? `scale(${active.scale})` : "scale(1)",
        transformOrigin: active ? `${active.x_pct}% ${active.y_pct}%` : "50% 50%",
        transition: "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      {children}
    </div>
  );
});

const ActiveBlurOverlays = memo(function ActiveBlurOverlays({
  blurRegions,
  reducedEffects,
}: {
  blurRegions: BlurRegion[];
  reducedEffects: boolean;
}) {
  const playheadMs = useEditorStore((s) => s.playheadMs);
  const activeBlurs = blurRegions.filter(
    (b) => playheadMs >= b.start_ms && playheadMs <= b.end_ms,
  );
  if (activeBlurs.length === 0) return null;

  return (
    <>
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
            backdropFilter: reducedEffects ? "none" : "blur(10px)",
            backgroundColor: reducedEffects
              ? "rgba(20,20,20,0.72)"
              : "rgba(20,20,20,0.22)",
          }}
        />
      ))}
    </>
  );
});

interface CaptionOverlayProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  segments: TranscriptSegment[];
  subtitleStyle: SubtitleStyle;
  stageHeight: number;
  previewEnabled: boolean;
  drawingBlur: boolean;
  forceShowSample: boolean;
  replayNonce: number;
  onMarginVChange: (marginV: number) => void;
}

const CaptionOverlay = memo(function CaptionOverlay({
  stageRef,
  segments,
  subtitleStyle,
  stageHeight,
  previewEnabled,
  drawingBlur,
  forceShowSample,
  replayNonce,
  onMarginVChange,
}: CaptionOverlayProps) {
  const { t } = useTranslation();
  const playheadMs = useEditorStore((s) => s.playheadMs);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const [replayTimeMs, setReplayTimeMs] = useState<number | null>(null);
  const [draggingSub, setDraggingSub] = useState(false);
  const dragSubRef = useRef<{ y: number; marginV: number } | null>(null);

  const sampleSeg = useMemo<TranscriptSegment>(
    () => ({
      start_ms: 0,
      end_ms: 2600,
      text: t("stage.sampleCaption"),
    }),
    [t],
  );

  useEffect(() => {
    if (isPlaying && replayTimeMs !== null) {
      setReplayTimeMs(null);
    }
  }, [isPlaying, replayTimeMs]);

  useEffect(() => {
    if (replayNonce <= 0 || isPlaying) return;
    const currentMs = useEditorStore.getState().playheadMs;
    const targetSeg =
      findActiveSegment(segments, currentMs) ?? segments[0] ?? sampleSeg;
    const segDur = Math.max(1400, Math.min(3200, targetSeg.end_ms - targetSeg.start_ms));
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
  }, [replayNonce, sampleSeg]);

  const effectiveTimeMs = replayTimeMs !== null && !isPlaying ? replayTimeMs : playheadMs;

  const activeSegment = useMemo(() => {
    if (!previewEnabled || drawingBlur) return null;
    const hit = findActiveSegment(segments, effectiveTimeMs);
    if (hit) return hit;
    if ((replayTimeMs !== null || forceShowSample) && !isPlaying) {
      return segments[0] ?? sampleSeg;
    }
    return null;
  }, [
    drawingBlur,
    effectiveTimeMs,
    forceShowSample,
    isPlaying,
    previewEnabled,
    replayTimeMs,
    sampleSeg,
    segments,
  ]);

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
    const baseAssPx =
      subtitleStyle.font_size === "sm"
        ? 36
        : subtitleStyle.font_size === "lg"
          ? 52
          : 44;
    const scale = Math.max(0.24, Math.min(1.0, stageHeight / 1080));
    const fontSizePx = Math.max(11, Math.round(baseAssPx * scale));
    const padY = Math.max(3, Math.round(10 * scale));
    const padX = Math.max(8, Math.round(22 * scale));
    const isBox = presetMeta.backgroundCss !== "transparent";

    return {
      fontFamily: subtitleStyle.font_family || presetMeta.fontFamily,
      fontSize: `${fontSizePx}px`,
      fontWeight: presetMeta.fontWeight,
      lineHeight: 1.28,
      color: subtitleStyle.text_color || presetMeta.textColor,
      background: presetMeta.backgroundCss,
      textShadow: presetMeta.textShadow,
      textTransform: subtitleStyle.uppercase ? "uppercase" : "none",
      padding: isBox ? `${padY}px ${padX}px` : "2px 6px",
      borderRadius: isBox ? `${Math.max(5, Math.round(12 * scale))}px` : "0px",
      maxWidth: "90%",
    };
  }, [presetMeta, stageHeight, subtitleStyle]);

  const motionProps = useMemo(() => {
    const ease: [number, number, number, number] = [0.23, 1, 0.32, 1];
    switch (subtitleStyle.animation) {
      case "fade":
        return {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          transition: { duration: 0.14, ease },
        };
      case "pop":
        return {
          initial: { opacity: 0, scale: 0.9 },
          animate: { opacity: 1, scale: 1 },
          transition: { type: "spring" as const, duration: 0.24, bounce: 0.22 },
        };
      case "bounce_pop":
        return {
          initial: { opacity: 0, scale: 0.78 },
          animate: { opacity: 1, scale: [0.78, 1.08, 1] },
          transition: { duration: 0.28, times: [0, 0.6, 1], ease },
        };
      case "slide_up":
        return {
          initial: { opacity: 0, y: subtitleStyle.position === "top" ? -10 : 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.16, ease },
        };
      case "glow_pulse":
        return {
          initial: { opacity: 0.35, scale: 0.97 },
          animate: { opacity: 1, scale: 1 },
          transition: { duration: 0.2, ease },
        };
      default:
        return {
          initial: { opacity: 1 },
          animate: { opacity: 1 },
          transition: { duration: 0.05 },
        };
    }
  }, [subtitleStyle.animation, subtitleStyle.position]);

  if (!activeSegment || wordLines.length === 0) return null;

  const activeWordKey = (startMs: number, endMs: number) => {
    if (effectiveTimeMs < startMs) return "future";
    if (effectiveTimeMs <= endMs) return "active";
    return "past";
  };

  return (
    <motion.div
      key={`${activeSegment.start_ms}-${subtitleStyle.animation}-${replayNonce}`}
      {...motionProps}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDraggingSub(true);
        dragSubRef.current = { y: e.clientY, marginV: subtitleStyle.margin_v };
      }}
      onPointerMove={(e) => {
        if (!draggingSub || !dragSubRef.current || !stageRef.current) return;
        const h = Math.max(120, stageRef.current.getBoundingClientRect().height);
        const deltaPx = e.clientY - dragSubRef.current.y;
        const delta1080 = (deltaPx / h) * 1080;
        const nextMargin =
          subtitleStyle.position === "top"
            ? dragSubRef.current.marginV + delta1080
            : dragSubRef.current.marginV - delta1080;
        onMarginVChange(Math.round(Math.max(24, Math.min(220, nextMargin))));
      }}
      onPointerUp={() => {
        setDraggingSub(false);
        dragSubRef.current = null;
      }}
      onPointerCancel={() => {
        setDraggingSub(false);
        dragSubRef.current = null;
      }}
      title={t("stage.dragSubHint")}
      className="absolute inset-x-0 z-10 flex cursor-grab justify-center px-[5%] select-none active:cursor-grabbing"
      style={overlayPositionStyle}
    >
      <div className="relative text-center" style={boxStyle}>
        {draggingSub && (
          <span className="font-mono-readout absolute -top-5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded bg-black/85 px-1.5 py-0.5 text-[10px] text-white">
            <GripHorizontal className="h-3 w-3" aria-hidden="true" />
            {subtitleStyle.margin_v}px
          </span>
        )}
        {wordLines.map((line, lineIdx) => (
          <div key={lineIdx} className="flex flex-wrap justify-center gap-x-[0.3em]">
            {line.map((w, wordIdx) => {
              const state = activeWordKey(w.start_ms, w.end_ms);
              const isRevealHidden =
                (subtitleStyle.animation === "word_reveal" ||
                  subtitleStyle.animation === "typewriter") &&
                state === "future";
              const isWordHighlight =
                subtitleStyle.animation === "word_highlight" && state === "active";
              const isKaraokeLit =
                subtitleStyle.animation === "karaoke" &&
                (state === "active" || state === "past");
              const isRevealPop =
                (subtitleStyle.animation === "word_reveal" ||
                  subtitleStyle.animation === "typewriter") &&
                state === "active";
              const isGlowActive =
                subtitleStyle.animation === "glow_pulse" && state === "active";

              return (
                <span
                  key={`${w.start_ms}-${wordIdx}`}
                  className="inline-block transition-[transform,opacity,color] duration-100"
                  style={{
                    opacity: isRevealHidden ? 0 : 1,
                    color:
                      isWordHighlight || isKaraokeLit || isRevealPop || isGlowActive
                        ? subtitleStyle.highlight_color
                        : undefined,
                    textShadow: isGlowActive
                      ? `0 0 12px ${subtitleStyle.highlight_color}, 0 0 22px ${subtitleStyle.highlight_color}66`
                      : undefined,
                    transformOrigin: "center bottom",
                    transform: isWordHighlight
                      ? "scale(1.07)"
                      : isRevealPop || isGlowActive
                        ? "scale(1.05)"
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
  );
});

const DemoStageCanvas = memo(function DemoStageCanvas({
  style,
}: {
  style?: React.CSSProperties;
}) {
  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden p-4 select-none"
      style={{
        background:
          "radial-gradient(circle at 20% 15%, rgba(234, 88, 12, 0.22), transparent 46%), radial-gradient(circle at 85% 85%, rgba(56, 189, 248, 0.16), transparent 45%), #0c0e14",
        ...style,
      }}
    >
      <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/45 px-3 py-1.5 backdrop-blur-sm">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          <span className="ml-2 font-mono text-[10px] text-white/65">
            clipcontext-studio — interactive-demo.ts
          </span>
        </div>
        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-medium text-white/75">
          WEB PLAYGROUND
        </span>
      </div>

      <div className="my-auto grid grid-cols-1 gap-2.5 py-3 sm:grid-cols-12">
        <div className="rounded-lg border border-white/10 bg-[#121622]/90 p-3 font-mono text-[10px] leading-relaxed text-slate-300 sm:col-span-8">
          <p className="text-sky-300">
            <span className="text-purple-300">const</span> clip ={" "}
            <span className="text-amber-200">loadDemoStudio</span>();
          </p>
          <p className="text-slate-400">
            // Try 18 animated subtitle presets, split (S), or draw blur boxes
          </p>
          <p className="mt-1">
            <span className="text-purple-300">export</span>{" "}
            <span className="text-emerald-300">formatAss</span>(clip,{" "}
            <span className="text-amber-200">&quot;9:16&quot;</span>);
          </p>
          <p className="text-slate-400">
            → API_KEY=<span className="rounded bg-white/15 px-1 text-white/60">sk-live-••••••</span>
          </p>
        </div>

        <div className="hidden flex-col justify-center gap-1.5 rounded-lg border border-white/10 bg-black/40 p-2.5 text-[10px] text-white/75 sm:col-span-4 sm:flex">
          <span className="font-semibold text-white">Live Controls</span>
          <span className="text-emerald-300">• 18 caption styles</span>
          <span className="text-sky-300">• Split &amp; skip cuts</span>
          <span className="text-amber-300">• Privacy blur boxes</span>
          <span className="text-purple-300">• .ass / .srt export</span>
        </div>
      </div>

      <div className="h-4" aria-hidden="true" />
    </div>
  );
});

export function VideoStage({
  videoRef,
  videoUrl,
  durationMs,
  segments,
  subtitleStyle,
  edits,
  drawingBlur,
  reducedEffects,
  forceShowSample = false,
  replayNonce,
  onMarginVChange,
  onSpeedChange,
  onAddBlurRegion,
  onFinishDrawingBlur,
}: VideoStageProps) {
  const { t } = useTranslation();
  const outerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const isVirtualDemo = videoUrl === WEB_DEMO_URL;

  // VideoStage root does NOT subscribe to playheadMs — zero 60fps re-renders on <video> & buttons!
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const previewCuts = useEditorStore((s) => s.previewCuts);
  const setPlayheadMs = useEditorStore((s) => s.setPlayheadMs);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const setPreviewCuts = useEditorStore((s) => s.setPreviewCuts);

  const [previewEnabled, setPreviewEnabled] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [stageHeight, setStageHeight] = useState(360);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [looping, setLooping] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const loopingRef = useRef(false);

  useEffect(() => {
    loopingRef.current = looping;
  }, [looping]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === outerRef.current);
    };
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        const el = outerRef.current;
        if (!el) return;
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => undefined);
        } else {
          void el.requestFullscreen().catch(() => undefined);
        }
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawRect, setDrawRect] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  );

  // Pre-sort keep_ranges outside rAF so playback loop does ZERO per-frame allocations.
  const sortedRangesRef = useRef(sortKeepRanges(edits.keep_ranges));
  useEffect(() => {
    sortedRangesRef.current = sortKeepRanges(edits.keep_ranges);
  }, [edits.keep_ranges]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 40) setStageHeight(h);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [edits.aspect_ratio]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.playbackRate = Math.max(0.5, Math.min(4, edits.speed || 1));
  }, [edits.speed, videoRef]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = muted || Boolean(edits.mute_audio);
    el.volume = Math.max(0, Math.min(1, volume));
  }, [edits.mute_audio, muted, volume, videoRef]);

  // Throttled (~16Hz / 60ms) rAF playback loop with live cut-skipping.
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastPushedMs = -1;
    let lastNow = performance.now();
    let virtualPosMs = useEditorStore.getState().playheadMs;

    const tick = (now: number) => {
      const state = useEditorStore.getState();

      if (isVirtualDemo) {
        if (lastPushedMs >= 0 && Math.abs(state.playheadMs - lastPushedMs) > 120) {
          virtualPosMs = state.playheadMs;
          lastPushedMs = state.playheadMs;
        }
        const dt = Math.max(0, Math.min(100, now - lastNow));
        lastNow = now;
        const speed = Math.max(0.5, Math.min(4, edits.speed || 1));
        virtualPosMs += dt * speed;

        if (state.previewCuts && sortedRangesRef.current.length > 0) {
          const decision = resolvePlaybackSkip(virtualPosMs, sortedRangesRef.current);
          if (decision.action === "jump") {
            virtualPosMs = decision.targetMs;
            lastPushedMs = decision.targetMs;
            setPlayheadMs(decision.targetMs);
            rafId = window.requestAnimationFrame(tick);
            return;
          }
          if (decision.action === "stop") {
            if (loopingRef.current) {
              const restartMs = sortedRangesRef.current[0]?.start_ms ?? 0;
              virtualPosMs = restartMs;
              lastPushedMs = restartMs;
              setPlayheadMs(restartMs);
              rafId = window.requestAnimationFrame(tick);
              return;
            }
            lastPushedMs = decision.targetMs;
            setPlayheadMs(decision.targetMs);
            setIsPlaying(false);
            return;
          }
        }

        if (virtualPosMs >= durationMs) {
          if (loopingRef.current) {
            const restartMs = sortedRangesRef.current[0]?.start_ms ?? 0;
            virtualPosMs = restartMs;
            lastPushedMs = restartMs;
            setPlayheadMs(restartMs);
            rafId = window.requestAnimationFrame(tick);
            return;
          }
          setPlayheadMs(durationMs);
          setIsPlaying(false);
          return;
        }

        const rounded = Math.round(virtualPosMs);
        if (lastPushedMs < 0 || Math.abs(rounded - lastPushedMs) >= 60) {
          lastPushedMs = rounded;
          setPlayheadMs(rounded);
        }
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const el = videoRef.current;
      if (el) {
        const ms = Math.round(el.currentTime * 1000);

        if (state.previewCuts && sortedRangesRef.current.length > 0) {
          const decision = resolvePlaybackSkip(ms, sortedRangesRef.current);
          if (decision.action === "jump") {
            el.currentTime = decision.targetMs / 1000;
            lastPushedMs = decision.targetMs;
            setPlayheadMs(decision.targetMs);
            rafId = window.requestAnimationFrame(tick);
            return;
          }
          if (decision.action === "stop") {
            if (loopingRef.current) {
              const restartMs = sortedRangesRef.current[0]?.start_ms ?? 0;
              el.currentTime = restartMs / 1000;
              lastPushedMs = restartMs;
              setPlayheadMs(restartMs);
              rafId = window.requestAnimationFrame(tick);
              return;
            }
            el.pause();
            el.currentTime = decision.targetMs / 1000;
            lastPushedMs = decision.targetMs;
            setPlayheadMs(decision.targetMs);
            setIsPlaying(false);
            return;
          }
        }

        if (lastPushedMs < 0 || Math.abs(ms - lastPushedMs) >= 60) {
          lastPushedMs = ms;
          setPlayheadMs(ms);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [durationMs, edits.speed, isPlaying, isVirtualDemo, setIsPlaying, setPlayheadMs, videoRef]);

  const aspectClassStyle = useMemo<React.CSSProperties>(() => {
    switch (edits.aspect_ratio) {
      case "9:16":
        return { aspectRatio: "9 / 16", height: "100%", width: "auto", maxWidth: "100%", maxHeight: "100%" };
      case "4:5":
        return { aspectRatio: "4 / 5", height: "100%", width: "auto", maxWidth: "100%", maxHeight: "100%" };
      case "1:1":
        return { aspectRatio: "1 / 1", height: "100%", width: "auto", maxWidth: "100%", maxHeight: "100%" };
      default:
        return { aspectRatio: "16 / 9", maxHeight: "100%", maxWidth: "100%", height: "100%", width: "auto" };
    }
  }, [edits.aspect_ratio]);

  const togglePlay = () => {
    if (drawingBlur) return;
    if (isVirtualDemo) {
      const state = useEditorStore.getState();
      if (!state.isPlaying && state.playheadMs >= durationMs - 80) {
        setPlayheadMs(0);
      }
      setIsPlaying(!state.isPlaying);
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => undefined);
    } else {
      el.pause();
    }
  };

  const seekByMs = (deltaMs: number) => {
    if (isVirtualDemo) {
      const cur = useEditorStore.getState().playheadMs;
      setPlayheadMs(Math.max(0, Math.min(durationMs, Math.round(cur + deltaMs))));
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    const nextMs = Math.max(0, Math.min(durationMs, Math.round(el.currentTime * 1000) + deltaMs));
    el.currentTime = nextMs / 1000;
    setPlayheadMs(nextMs);
  };

  const handleCaptureFrame = () => {
    if (isVirtualDemo) {
      toast.info("Frame snapshot works on imported local videos (.mp4/.webm).");
      return;
    }
    const el = videoRef.current;
    if (!el || el.videoWidth === 0 || el.videoHeight === 0) {
      toast.info("Video frame is not ready yet.");
      return;
    }
    try {
      const deg = ((edits.rotate_deg ?? 0) % 360 + 360) % 360;
      const swap = deg === 90 || deg === 270;
      const canvas = document.createElement("canvas");
      canvas.width = swap ? el.videoHeight : el.videoWidth;
      canvas.height = swap ? el.videoWidth : el.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.filter = buildCssVideoFilter(edits);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      if (deg !== 0) ctx.rotate((deg * Math.PI) / 180);
      if (edits.flip_h) ctx.scale(-1, 1);
      ctx.drawImage(el, -el.videoWidth / 2, -el.videoHeight / 2, el.videoWidth, el.videoHeight);
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `clipcontext-frame-${Math.round(el.currentTime * 1000)}ms.png`;
      a.click();
      toast.success("Frame snapshot saved as PNG!");
    } catch (err) {
      toast.error(`Snapshot failed: ${String(err)}`);
    }
  };

  const handleToggleFullscreen = () => {
    const target = outerRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void target.requestFullscreen().catch(() => undefined);
    }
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
      const currentMs = useEditorStore.getState().playheadMs;
      onAddBlurRegion({
        id: `blur-${Date.now()}`,
        x_pct: Number(drawRect.x.toFixed(1)),
        y_pct: Number(drawRect.y.toFixed(1)),
        w_pct: Number(drawRect.w.toFixed(1)),
        h_pct: Number(drawRect.h.toFixed(1)),
        start_ms: Math.max(0, currentMs),
        end_ms: Math.max(currentMs + 1000, durationMs),
        strength: 12,
      });
    }
    setDrawStart(null);
    setDrawRect(null);
    onFinishDrawingBlur();
  };

  const hasCuts =
    edits.keep_ranges.length > 1 ||
    (edits.keep_ranges.length === 1 &&
      durationMs > 0 &&
      (edits.keep_ranges[0].start_ms > 200 ||
        edits.keep_ranges[0].end_ms < durationMs - 200));

  const videoFitClass =
    edits.aspect_ratio !== "original" && edits.crop_mode === "crop_center"
      ? "object-cover"
      : "object-contain";

  const cssFilter = useMemo(() => buildCssVideoFilter(edits), [edits]);
  const cssTransform = useMemo(() => buildCssVideoTransform(edits), [edits]);
  const wmText = (edits.watermark_text ?? "").trim();
  const wmPosClass =
    edits.watermark_position === "top_left"
      ? "top-2.5 left-2.5"
      : edits.watermark_position === "bottom_left"
        ? "bottom-2.5 left-2.5"
        : edits.watermark_position === "bottom_right"
          ? "bottom-2.5 right-2.5"
          : "top-2.5 right-2.5";

  const backdropMeta = getBackdropPreset(edits.backdrop_preset);
  const backdropCssBg = resolveBackdropBackground(edits.backdrop_preset, edits.backdrop_color);
  const hasBackdrop = !compareOriginal && backdropMeta.id !== "none";
  const backdropPadPct = Math.max(0, Math.min(20, edits.backdrop_padding ?? 8));
  const backdropRadiusPx = Math.max(0, Math.min(32, edits.backdrop_radius ?? 16));
  const hasVisualEdits =
    backdropMeta.id !== "none" ||
    cssFilter !== "none" ||
    cssTransform !== "none" ||
    edits.blur_regions.length > 0 ||
    (edits.zoom_keyframes ?? []).length > 0 ||
    wmText.length > 0;

  const mediaStyle = compareOriginal
    ? undefined
    : {
        filter: cssFilter !== "none" ? cssFilter : undefined,
        transform: cssTransform !== "none" ? cssTransform : undefined,
      };

  const mediaElement = isVirtualDemo ? (
    <DemoStageCanvas style={mediaStyle} />
  ) : videoUrl ? (
    <video
      ref={videoRef}
      src={videoUrl}
      playsInline
      tabIndex={-1}
      preload="metadata"
      className={`h-full w-full ${videoFitClass}`}
      style={mediaStyle}
      width={1280}
      height={720}
      onPlay={() => setIsPlaying(true)}
      onPause={(e) => {
        setIsPlaying(false);
        setPlayheadMs(Math.round(e.currentTarget.currentTime * 1000));
      }}
      onEnded={(e) => {
        if (loopingRef.current) {
          const restartMs = sortedRangesRef.current[0]?.start_ms ?? 0;
          e.currentTarget.currentTime = restartMs / 1000;
          setPlayheadMs(restartMs);
          void e.currentTarget.play().catch(() => undefined);
          return;
        }
        setIsPlaying(false);
        setPlayheadMs(Math.round(e.currentTarget.currentTime * 1000));
      }}
      onSeeked={(e) => {
        setPlayheadMs(Math.round(e.currentTarget.currentTime * 1000));
      }}
    />
  ) : (
    <div
      className="flex h-full w-full items-center justify-center p-4 text-center text-sm"
      style={{ color: "var(--text-secondary)" }}
    >
      {t("stage.desktopOnlyPlayback")}
    </div>
  );

  return (
    <div
      ref={outerRef}
      data-tour="stage"
      className={`studio-card flex flex-col overflow-hidden ${
        isFullscreen ? "h-screen w-screen rounded-none border-0" : "shrink-0"
      }`}
    >
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 text-xs"
        style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface)" }}
      >
        <div className="flex flex-wrap items-center gap-2" style={{ color: "var(--text-secondary)" }}>
          {edits.aspect_ratio !== "original" ? (
            <span
              className="font-mono-readout rounded border px-1.5 py-0.5 text-[11px]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              {edits.aspect_ratio} · {edits.crop_mode === "crop_center" ? "crop" : "fit"}
            </span>
          ) : (
            <span className="text-[11px]">{t("stage.preview")}</span>
          )}

          {drawingBlur && (
            <span className="flex items-center gap-1 font-medium" style={{ color: "var(--accent)" }}>
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              {t("stage.dragBlurHint")}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasVisualEdits && (
            <button
              type="button"
              onClick={() => setCompareOriginal((v) => !v)}
              aria-pressed={compareOriginal}
              title="Toggle between raw original and edited preview"
              className={`flex min-h-[26px] items-center gap-1 px-2 text-[11px] font-medium ${
                compareOriginal ? "btn-accent" : "control-surface"
              }`}
            >
              <SplitSquareHorizontal className="h-3 w-3" aria-hidden="true" />
              {compareOriginal ? "Original" : "Compare"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSafeZone((v) => !v)}
            aria-pressed={showSafeZone}
            title="Show social media safe-zone guide (TikTok/Reels/Shorts)"
            className={`flex min-h-[26px] items-center gap-1 px-2 text-[11px] font-medium ${
              showSafeZone ? "btn-accent" : "control-surface"
            }`}
          >
            <Frame className="h-3 w-3" aria-hidden="true" />
            Safe Zone
          </button>

          <button
            type="button"
            onClick={() => setPreviewEnabled((v) => !v)}
            aria-pressed={previewEnabled}
            className="control-surface flex min-h-[26px] items-center gap-1 px-2 text-[11px] font-medium"
          >
            {previewEnabled ? (
              <Eye className="h-3 w-3" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3 w-3" aria-hidden="true" />
            )}
            {previewEnabled ? t("stage.captionsOn") : t("stage.captionsOff")}
          </button>
        </div>
      </div>

      <div
        className={`flex w-full items-center justify-center overflow-hidden ${
          isFullscreen
            ? "min-h-0 flex-1 p-3"
            : "h-[clamp(200px,36vh,360px)] shrink-0 p-2 xl:h-[clamp(220px,38vh,380px)]"
        }`}
        style={{ backgroundColor: "var(--bg-stage)" }}
      >
        <div
          ref={stageRef}
          onClick={togglePlay}
          onDoubleClick={() => {
            if (!drawingBlur) handleToggleFullscreen();
          }}
          className="relative flex cursor-pointer items-center justify-center overflow-hidden rounded-[8px] border"
          style={{
            ...aspectClassStyle,
            backgroundColor: "#060606",
            background: hasBackdrop ? backdropCssBg : "#060606",
            padding: hasBackdrop ? `${backdropPadPct}%` : 0,
            borderColor: drawingBlur ? "var(--accent)" : "rgba(255,255,255,0.08)",
          }}
        >
          {hasBackdrop ? (
            <div
              className="relative h-full w-full overflow-hidden"
              style={{
                borderRadius: `${backdropRadiusPx}px`,
                boxShadow: "0 18px 42px rgba(0, 0, 0, 0.48)",
              }}
            >
              <ZoomableMediaFrame zoomKeyframes={edits.zoom_keyframes ?? []}>
                {mediaElement}
              </ZoomableMediaFrame>
            </div>
          ) : compareOriginal ? (
            mediaElement
          ) : (
            <ZoomableMediaFrame zoomKeyframes={edits.zoom_keyframes ?? []}>
              {mediaElement}
            </ZoomableMediaFrame>
          )}

          {compareOriginal && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 left-2.5 z-[9] rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-amber-300"
            >
              ORIGINAL
            </span>
          )}

          {showSafeZone && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[8]">
              {edits.aspect_ratio === "9:16" ? (
                <>
                  <div className="absolute inset-x-0 top-0 h-[12%] border-b border-dashed border-cyan-400/70 bg-cyan-500/10" />
                  <div className="absolute inset-x-0 bottom-0 h-[22%] border-t border-dashed border-cyan-400/70 bg-cyan-500/10" />
                  <div className="absolute top-[30%] right-0 bottom-[22%] w-[16%] border-l border-dashed border-cyan-400/70 bg-cyan-500/10" />
                </>
              ) : (
                <div className="absolute inset-[10%] rounded border border-dashed border-cyan-400/70" />
              )}
            </div>
          )}

          {!compareOriginal && wmText && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute z-[6] rounded bg-black/50 px-2 py-0.5 text-[11px] font-medium text-white/90 ${wmPosClass}`}
            >
              {wmText}
            </div>
          )}

          {videoUrl && !isPlaying && !drawingBlur && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white shadow-lg ring-1 ring-white/20">
                <Play className="ml-0.5 h-5 w-5 fill-current" />
              </span>
            </div>
          )}

          {!compareOriginal && edits.blur_regions.length > 0 && (
            <ActiveBlurOverlays
              blurRegions={edits.blur_regions}
              reducedEffects={reducedEffects}
            />
          )}

          {drawingBlur && (
            <div
              onClick={(e) => e.stopPropagation()}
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

          <CaptionOverlay
            stageRef={stageRef}
            segments={segments}
            subtitleStyle={subtitleStyle}
            stageHeight={stageHeight}
            previewEnabled={previewEnabled}
            drawingBlur={drawingBlur}
            forceShowSample={forceShowSample}
            replayNonce={replayNonce}
            onMarginVChange={onMarginVChange}
          />
        </div>
      </div>

      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3 py-2"
        style={{
          borderColor: "var(--border-subtle)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!videoUrl}
            aria-label={isPlaying ? "Pause video" : "Play video"}
            title="Play / Pause (Space)"
            className="btn-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => seekByMs(-5000)}
            disabled={!videoUrl}
            aria-label="Back 5 seconds"
            title="-5s (J / Left)"
            className="control-surface flex h-7 w-7 shrink-0 items-center justify-center"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => seekByMs(5000)}
            disabled={!videoUrl}
            aria-label="Forward 5 seconds"
            title="+5s (L / Right)"
            className="control-surface flex h-7 w-7 shrink-0 items-center justify-center"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => seekByMs(-33)}
            disabled={!videoUrl}
            aria-label="Previous frame"
            title="-1 frame"
            className="control-surface flex h-7 w-7 shrink-0 items-center justify-center"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => seekByMs(33)}
            disabled={!videoUrl}
            aria-label="Next frame"
            title="+1 frame"
            className="control-surface flex h-7 w-7 shrink-0 items-center justify-center"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <TransportTimecode durationMs={durationMs} />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasCuts && (
            <button
              type="button"
              onClick={() => setPreviewCuts(!previewCuts)}
              aria-pressed={previewCuts}
              title={t("stage.skipCutsTooltip")}
              className={`flex min-h-[28px] shrink-0 items-center gap-1 px-2 text-[11px] font-medium ${
                previewCuts ? "btn-accent" : "control-surface"
              }`}
            >
              <Scissors className="h-3 w-3" aria-hidden="true" />
              {t("stage.skipCuts")}
            </button>
          )}

          <select
            aria-label="Playback speed"
            value={edits.speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="field-input font-mono-readout min-h-[28px] shrink-0 px-1.5 text-[11px]"
          >
            {SPEED_STEPS.map((spd) => (
              <option key={spd} value={spd}>
                {spd}x
              </option>
            ))}
          </select>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted || edits.mute_audio ? "Unmute" : "Mute"}
              className="control-surface flex h-7 w-7 shrink-0 items-center justify-center"
            >
              {muted || edits.mute_audio || volume === 0 ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <StudioSlider
              ariaLabel="Volume"
              min={0}
              max={1}
              step={0.05}
              value={muted || edits.mute_audio ? 0 : volume}
              onValueChange={(v) => {
                setVolume(v);
                if (v > 0 && muted) setMuted(false);
              }}
              className="hidden w-20 shrink-0 sm:flex"
            />
          </div>

          <button
            type="button"
            onClick={handleCaptureFrame}
            disabled={!videoUrl}
            aria-label="Save frame snapshot PNG"
            title="Snapshot current frame (PNG)"
            className="control-surface flex h-7 w-7 shrink-0 items-center justify-center"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setLooping((v) => !v)}
            aria-pressed={looping}
            aria-label="Loop playback"
            title="Loop playback"
            className={`flex h-7 w-7 shrink-0 items-center justify-center ${
              looping ? "btn-accent" : "control-surface"
            }`}
          >
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label="Fullscreen"
            title="Fullscreen (F or double-click)"
            className="control-surface flex h-7 w-7 shrink-0 items-center justify-center"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
