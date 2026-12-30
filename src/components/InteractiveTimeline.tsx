import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Redo2,
  RotateCcw,
  Scissors,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { memo, useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDuration, formatTimestamp } from "../lib/format";
import { useEditorStore } from "../store/useEditorStore";
import type {
  BlurRegion,
  KeepRange,
  TimelineMarker,
  TranscriptSegment,
  ZoomKeyframe,
} from "../types/clip";

interface InteractiveTimelineProps {
  durationMs: number;
  waveform: number[];
  keepRanges: KeepRange[];
  segments: TranscriptSegment[];
  blurRegions: BlurRegion[];
  markers: TimelineMarker[];
  zoomKeyframes?: ZoomKeyframe[];
  canUndo: boolean;
  canRedo: boolean;
  onSeekMs: (ms: number) => void;
  onSplitAtPlayhead: () => void;
  onTrimStartAtPlayhead?: () => void;
  onTrimEndAtPlayhead?: () => void;
  onAddMarker: () => void;
  onRemoveRange: (index: number) => void;
  onResetCuts: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

const KeepRangesTrack = memo(function KeepRangesTrack({
  keepRanges,
  safeDur,
  removeTooltip,
  onRemoveRange,
}: {
  keepRanges: KeepRange[];
  safeDur: number;
  removeTooltip: string;
  onRemoveRange: (index: number) => void;
}) {
  return (
    <div className="absolute inset-x-0 top-1 h-8">
      {keepRanges.map((r, idx) => {
        const left = (r.start_ms / safeDur) * 100;
        const width = Math.max(0.6, ((r.end_ms - r.start_ms) / safeDur) * 100);
        return (
          <div
            key={`${r.start_ms}-${r.end_ms}-${idx}`}
            className="group absolute inset-y-0 flex items-center justify-end overflow-hidden rounded-[5px] border"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              backgroundColor: "var(--accent-soft)",
              borderColor: "var(--accent)",
            }}
          >
            {keepRanges.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveRange(idx);
                }}
                aria-label={`Remove segment ${idx + 1}`}
                title={removeTooltip}
                className="mr-0.5 flex h-5 w-5 items-center justify-center rounded bg-black/70 text-white opacity-90 hover:bg-red-700"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
});

const WaveformSvg = memo(function WaveformSvg({ waveform }: { waveform: number[] }) {
  if (waveform.length === 0) return null;
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-10 h-6 w-full"
      viewBox={`0 0 ${waveform.length} 24`}
      preserveAspectRatio="none"
    >
      {waveform.map((peak, i) => {
        const h = Math.max(1, peak * 22);
        const y = (24 - h) / 2;
        return (
          <rect
            key={i}
            x={i}
            y={y}
            width={0.8}
            height={h}
            fill="var(--text-secondary)"
            opacity={0.65}
          />
        );
      })}
    </svg>
  );
});

const CaptionsTrack = memo(function CaptionsTrack({
  segments,
  safeDur,
}: {
  segments: TranscriptSegment[];
  safeDur: number;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 h-2.5">
      {segments.map((s, idx) => {
        const left = (s.start_ms / safeDur) * 100;
        const width = Math.max(0.35, ((s.end_ms - s.start_ms) / safeDur) * 100);
        return (
          <div
            key={`${s.start_ms}-${idx}`}
            className="absolute inset-y-0 rounded-sm"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              backgroundColor: "#60a5fa",
              opacity: 0.72,
            }}
          />
        );
      })}
    </div>
  );
});

const BlurTrack = memo(function BlurTrack({
  blurRegions,
  safeDur,
}: {
  blurRegions: BlurRegion[];
  safeDur: number;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-1 h-2">
      {blurRegions.map((b) => {
        const left = (b.start_ms / safeDur) * 100;
        const width = Math.max(0.5, ((b.end_ms - b.start_ms) / safeDur) * 100);
        return (
          <div
            key={b.id}
            className="absolute inset-y-0 rounded-sm"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              backgroundColor: "#fbbf24",
              opacity: 0.85,
            }}
          />
        );
      })}
    </div>
  );
});

const TimeRuler = memo(function TimeRuler({
  safeDur,
  zoom,
}: {
  safeDur: number;
  zoom: number;
}) {
  const ticksCount = Math.min(18, Math.max(4, Math.round(6 * zoom)));
  const ticks: number[] = [];
  for (let i = 0; i <= ticksCount; i += 1) {
    ticks.push((i / ticksCount) * safeDur);
  }
  return (
    <div
      aria-hidden="true"
      className="relative h-4 w-full border-b"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      {ticks.map((ms, i) => {
        const pct = (i / ticksCount) * 100;
        const alignClass =
          i === 0 ? "translate-x-0" : i === ticksCount ? "-translate-x-full" : "-translate-x-1/2";
        return (
          <div
            key={i}
            className={`font-mono-readout absolute top-0 flex flex-col text-[9px] leading-none ${alignClass}`}
            style={{ left: `${pct}%`, color: "var(--text-secondary)" }}
          >
            <span className="px-0.5 pt-0.5 whitespace-nowrap">{formatDuration(ms)}</span>
          </div>
        );
      })}
    </div>
  );
});

const ZoomTrack = memo(function ZoomTrack({
  zoomKeyframes,
  safeDur,
}: {
  zoomKeyframes: ZoomKeyframe[];
  safeDur: number;
}) {
  if (zoomKeyframes.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[26px] h-1.5">
      {zoomKeyframes.map((z) => {
        const left = (z.start_ms / safeDur) * 100;
        const width = Math.max(0.5, ((z.end_ms - z.start_ms) / safeDur) * 100);
        return (
          <div
            key={z.id}
            className="absolute inset-y-0 rounded-sm"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              backgroundColor: "#22d3ee",
              opacity: 0.85,
            }}
          />
        );
      })}
    </div>
  );
});

const MarkersTrack = memo(function MarkersTrack({
  markers,
  safeDur,
  onSeekMs,
}: {
  markers: TimelineMarker[];
  safeDur: number;
  onSeekMs: (ms: number) => void;
}) {
  if (markers.length === 0) return null;
  return (
    <>
      {markers.map((m) => {
        const left = Math.max(0, Math.min(100, (m.time_ms / safeDur) * 100));
        return (
          <button
            key={m.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSeekMs(m.time_ms);
            }}
            title={`${m.label} (${formatTimestamp(m.time_ms)})`}
            aria-label={`Jump to ${m.label}`}
            className="absolute top-0 z-10 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] border border-white/80 bg-purple-500 shadow"
            style={{ left: `${left}%` }}
          />
        );
      })}
    </>
  );
});

const PlayheadTimecode = memo(function PlayheadTimecode({ safeDur }: { safeDur: number }) {
  const playheadMs = useEditorStore((s) => s.playheadMs);
  return (
    <span className="font-mono-readout" style={{ color: "var(--text-secondary)" }}>
      {formatTimestamp(playheadMs)} / {formatDuration(safeDur)}
    </span>
  );
});

const PlayheadLine = memo(function PlayheadLine({ safeDur }: { safeDur: number }) {
  const playheadMs = useEditorStore((s) => s.playheadMs);
  const pct = Math.max(0, Math.min(100, (playheadMs / safeDur) * 100));
  return (
    <div
      className="pointer-events-none absolute inset-y-0 w-0.5"
      style={{
        left: `${pct}%`,
        backgroundColor: "var(--text-primary)",
      }}
    >
      <div
        className="h-2.5 w-2.5 -translate-x-[4px] rounded-b-sm"
        style={{ backgroundColor: "var(--text-primary)" }}
      />
    </div>
  );
});

export function InteractiveTimeline({
  durationMs,
  waveform,
  keepRanges,
  segments,
  blurRegions,
  markers,
  zoomKeyframes = [],
  canUndo,
  canRedo,
  onSeekMs,
  onSplitAtPlayhead,
  onTrimStartAtPlayhead,
  onTrimEndAtPlayhead,
  onAddMarker,
  onRemoveRange,
  onResetCuts,
  onUndo,
  onRedo,
}: InteractiveTimelineProps) {
  const { t } = useTranslation();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const hoverRef = useRef<HTMLDivElement | null>(null);
  const hoverLabelRef = useRef<HTMLSpanElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const scrubbingRef = useRef(false);

  const safeDur = Math.max(100, durationMs);
  const keptTotalMs = keepRanges.reduce(
    (sum, r) => sum + Math.max(0, r.end_ms - r.start_ms),
    0,
  );

  const seekFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      onSeekMs(Math.round(ratio * safeDur));
    },
    [onSeekMs, safeDur],
  );

  // Update hover ghost directly on DOM nodes so moving the mouse causes ZERO React re-renders.
  const updateHoverIndicator = useCallback(
    (clientX: number | null) => {
      const line = hoverRef.current;
      const label = hoverLabelRef.current;
      const el = trackRef.current;
      if (!line || !label || !el || clientX === null || scrubbingRef.current) {
        if (line) line.style.opacity = "0";
        return;
      }
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      line.style.left = `${ratio * 100}%`;
      line.style.opacity = "1";
      label.textContent = formatTimestamp(Math.round(ratio * safeDur));
    },
    [safeDur],
  );

  return (
    <section
      data-tour="timeline"
      aria-label="Interactive video timeline"
      className="studio-card shrink-0 space-y-2.5 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold">{t("timeline.title")}</span>
          <PlayheadTimecode safeDur={safeDur} />
          <span className="font-mono-readout" style={{ color: "var(--text-secondary)" }}>
            · {keepRanges.length}{" "}
            {keepRanges.length === 1 ? t("timeline.parts") : t("timeline.partsPlural")} (
            {formatDuration(keptTotalMs)})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title={t("timeline.splitTooltip")}
            className="control-surface flex min-h-[30px] items-center gap-1 px-2.5 text-xs font-medium"
          >
            <Scissors className="h-3 w-3" aria-hidden="true" />
            {t("timeline.split")}
          </button>

          {onTrimStartAtPlayhead && (
            <button
              type="button"
              onClick={onTrimStartAtPlayhead}
              title="Trim everything before playhead (I)"
              className="control-surface flex min-h-[30px] items-center px-2 text-[11px] font-medium"
            >
              Trim Start (I)
            </button>
          )}

          {onTrimEndAtPlayhead && (
            <button
              type="button"
              onClick={onTrimEndAtPlayhead}
              title="Trim everything after playhead (O)"
              className="control-surface flex min-h-[30px] items-center px-2 text-[11px] font-medium"
            >
              Trim End (O)
            </button>
          )}

          <button
            type="button"
            onClick={onAddMarker}
            title="Add bookmark marker at playhead (M)"
            className="control-surface flex min-h-[30px] items-center gap-1 px-2 text-xs font-medium"
          >
            <Bookmark className="h-3 w-3 text-purple-400" aria-hidden="true" />
            Mark (M)
          </button>

          {markers.length > 0 && (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Previous marker"
                title="Previous marker"
                onClick={() => {
                  const cur = useEditorStore.getState().playheadMs;
                  const prev = [...markers].reverse().find((m) => m.time_ms < cur - 100);
                  if (prev) onSeekMs(prev.time_ms);
                }}
                className="control-surface flex h-[30px] w-[26px] items-center justify-center"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next marker"
                title="Next marker"
                onClick={() => {
                  const cur = useEditorStore.getState().playheadMs;
                  const next = markers.find((m) => m.time_ms > cur + 100);
                  if (next) onSeekMs(next.time_ms);
                }}
                className="control-surface flex h-[30px] w-[26px] items-center justify-center"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo edit"
            title="Undo (Ctrl+Z)"
            className="control-surface flex h-[30px] w-[30px] items-center justify-center"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo edit"
            title="Redo (Ctrl+Y)"
            className="control-surface flex h-[30px] w-[30px] items-center justify-center"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onResetCuts}
            title={t("timeline.resetTooltip")}
            className="control-surface flex min-h-[30px] items-center gap-1 px-2.5 text-xs"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            {t("timeline.reset")}
          </button>

          <div className="flex items-center gap-1 pl-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
              disabled={zoom <= 1}
              aria-label="Zoom out timeline"
              className="control-surface flex h-[30px] w-[30px] items-center justify-center"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span
              className="font-mono-readout w-8 text-center text-[11px]"
              style={{ color: "var(--text-secondary)" }}
            >
              {zoom.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(6, z + 0.5))}
              disabled={zoom >= 6}
              aria-label="Zoom in timeline"
              className="control-surface flex h-[30px] w-[30px] items-center justify-center"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div
        className="overflow-x-auto pb-1"
        onWheel={(e) => {
          if (!e.ctrlKey && !e.metaKey) return;
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.5 : -0.5;
          setZoom((z) => Math.max(1, Math.min(6, z + delta)));
        }}
      >
        <div
          style={{
            width: `${zoom * 100}%`,
            minWidth: "100%",
          }}
        >
          <TimeRuler safeDur={safeDur} zoom={zoom} />
          <div
            ref={trackRef}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("button")) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              scrubbingRef.current = true;
              updateHoverIndicator(null);
              seekFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (scrubbingRef.current) {
                seekFromClientX(e.clientX);
              } else {
                updateHoverIndicator(e.clientX);
              }
            }}
            onPointerLeave={() => updateHoverIndicator(null)}
            onPointerUp={() => {
              scrubbingRef.current = false;
            }}
            onPointerCancel={() => {
              scrubbingRef.current = false;
            }}
            className="relative h-[86px] cursor-pointer select-none overflow-hidden rounded-b-[8px] border border-t-0"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <KeepRangesTrack
              keepRanges={keepRanges}
              safeDur={safeDur}
              removeTooltip={t("timeline.removeTooltip")}
              onRemoveRange={onRemoveRange}
            />
            <WaveformSvg waveform={waveform} />
            <ZoomTrack zoomKeyframes={zoomKeyframes} safeDur={safeDur} />
            <CaptionsTrack segments={segments} safeDur={safeDur} />
            <BlurTrack blurRegions={blurRegions} safeDur={safeDur} />
            <MarkersTrack markers={markers} safeDur={safeDur} onSeekMs={onSeekMs} />

            {/* Zero-rerender DOM hover indicator */}
            <div
              ref={hoverRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 z-10 w-px bg-white/40"
              style={{ left: "0%", opacity: 0 }}
            >
              <span
                ref={hoverLabelRef}
                className="font-mono-readout absolute top-0.5 left-1 rounded bg-black/80 px-1 py-0.5 text-[9px] whitespace-nowrap text-white"
              />
            </div>

            <PlayheadLine safeDur={safeDur} />
          </div>
        </div>
      </div>

      {/* Color-coded legend */}
      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]"
        style={{ color: "var(--text-secondary)" }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm border"
            style={{ backgroundColor: "var(--accent-soft)", borderColor: "var(--accent)" }}
          />
          {t("timeline.legendKept")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: "var(--text-secondary)", opacity: 0.65 }}
          />
          {t("timeline.legendAudio")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: "#60a5fa" }}
          />
          {t("timeline.legendCaptions")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: "#fbbf24" }}
          />
          {t("timeline.legendBlur")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: "#22d3ee" }}
          />
          Auto-Zoom
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rotate-45 rounded-[1px] bg-purple-500" />
          Markers
        </span>
      </div>
    </section>
  );
}
