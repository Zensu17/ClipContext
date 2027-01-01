import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  FlipHorizontal2,
  Gauge,
  Mic,
  Palette,
  Ratio,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  Wand2,
  ZoomIn,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { formatTimestamp } from "../lib/format";
import { isTauriRuntime } from "../lib/tauri";
import { BACKDROP_PRESETS, VIDEO_FILTER_PRESETS } from "../lib/videoFilters";
import { useEditorStore } from "../store/useEditorStore";
import type {
  AspectRatioId,
  BlurRegion,
  ClipEditPlan,
  WatermarkPosition,
  ZoomKeyframe,
} from "../types/clip";
import { StudioSlider, StudioSwitch } from "./StudioControls";

interface VideoEditPaneProps {
  clipId: string;
  durationMs: number;
  edits: ClipEditPlan;
  drawingBlur: boolean;
  dirty?: boolean;
  busy: boolean;
  onEditsChange: (next: ClipEditPlan) => void;
  onToggleDrawingBlur: (active: boolean) => void;
  onRemoveBlur: (id: string) => void;
  onSeekMs?: (ms: number) => void;
  onRemoveMarker?: (id: string) => void;
  onAddZoomKeyframe?: (kf: ZoomKeyframe) => void;
  onRemoveZoomKeyframe?: (id: string) => void;
  onDetectSilence: (noiseDb: number, minSilenceSec: number) => Promise<void>;
  onSaveEdits: (clipId: string, edits: ClipEditPlan) => Promise<void>;
}

const ASPECT_OPTIONS: Array<{ id: AspectRatioId; label: string; hint: string }> = [
  { id: "original", label: "Original", hint: "Keep source ratio" },
  { id: "16:9", label: "16:9", hint: "YouTube / Demo" },
  { id: "9:16", label: "9:16", hint: "Reels / TikTok / Shorts" },
  { id: "1:1", label: "1:1", hint: "Square Feed" },
  { id: "4:5", label: "4:5", hint: "Instagram Portrait" },
];

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

const WATERMARK_POSITIONS: Array<{ id: WatermarkPosition; label: string }> = [
  { id: "top_left", label: "Top Left" },
  { id: "top_right", label: "Top Right" },
  { id: "bottom_left", label: "Bottom Left" },
  { id: "bottom_right", label: "Bottom Right" },
];

export function VideoEditPane({
  clipId,
  durationMs,
  edits,
  drawingBlur,
  dirty = false,
  busy,
  onEditsChange,
  onToggleDrawingBlur,
  onRemoveBlur,
  onSeekMs,
  onRemoveMarker,
  onAddZoomKeyframe,
  onRemoveZoomKeyframe,
  onDetectSilence,
  onSaveEdits,
}: VideoEditPaneProps) {
  const [noiseDb, setNoiseDb] = useState(-32);
  const [minSilenceSec, setMinSilenceSec] = useState(0.8);
  const [detecting, setDetecting] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1.5);
  const [zoomFocus, setZoomFocus] = useState<{ label: string; x: number; y: number }>({
    label: "Center",
    x: 50,
    y: 50,
  });
  const inTauri = isTauriRuntime();
  const zoomKeyframes = edits.zoom_keyframes ?? [];

  const handleSilenceDetect = async () => {
    setDetecting(true);
    try {
      await onDetectSilence(noiseDb, minSilenceSec);
      toast.success("Silence segments removed from timeline.");
    } catch (err) {
      toast.error(String(err));
    } finally {
      setDetecting(false);
    }
  };

  const handleSave = async () => {
    try {
      await onSaveEdits(clipId, edits);
      toast.success("Video edits saved.");
    } catch (err) {
      toast.error(String(err));
    }
  };

  const rotateNext = () => {
    const next = ((edits.rotate_deg ?? 0) + 90) % 360;
    onEditsChange({ ...edits, rotate_deg: next });
  };

  const resetColor = () => {
    onEditsChange({
      ...edits,
      filter_preset: "none",
      brightness: 0,
      contrast: 1,
      saturation: 1,
    });
  };

  const activePolishCount =
    ((edits.filter_preset ?? "none") !== "none" ||
    Math.abs(edits.brightness ?? 0) >= 0.01 ||
    Math.abs((edits.contrast ?? 1) - 1) >= 0.01 ||
    Math.abs((edits.saturation ?? 1) - 1) >= 0.01
      ? 1
      : 0) +
    ((edits.fade_in_sec ?? 0) > 0.05 || (edits.fade_out_sec ?? 0) > 0.05 ? 1 : 0) +
    (edits.flip_h || (edits.rotate_deg ?? 0) !== 0 ? 1 : 0) +
    ((edits.watermark_text ?? "").trim().length > 0 ? 1 : 0) +
    (edits.mute_audio || Math.abs(edits.audio_gain_db ?? 0) >= 0.1 ? 1 : 0);

  const markers = edits.markers ?? [];

  return (
    <div className="space-y-4">
      {/* 1. Auto-Remove Silence */}
      <section aria-label="Auto-remove silence" className="studio-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold">Auto-Remove Silence</h3>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Detect pauses in speech and keep only active talking sections.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!inTauri || busy || detecting}
            onClick={() => void handleSilenceDetect()}
            title={!inTauri ? "Requires ClipContext Desktop (FFmpeg)" : undefined}
            className="btn-accent min-h-[34px] px-3.5 text-xs"
          >
            {detecting ? "Analyzing..." : inTauri ? "Detect & Trim" : "Desktop App Only"}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="silence-db" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
              <span>Noise threshold</span>
              <span className="font-mono-readout">{noiseDb} dB</span>
            </label>
            <StudioSlider
              id="silence-db"
              ariaLabel="Noise threshold"
              min={-50}
              max={-18}
              step={1}
              value={noiseDb}
              onValueChange={setNoiseDb}
            />
          </div>

          <div>
            <label htmlFor="silence-dur" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
              <span>Minimum pause length</span>
              <span className="font-mono-readout">{minSilenceSec.toFixed(1)}s</span>
            </label>
            <StudioSlider
              id="silence-dur"
              ariaLabel="Minimum pause length"
              min={0.4}
              max={2.5}
              step={0.1}
              value={minSilenceSec}
              onValueChange={setMinSilenceSec}
            />
          </div>
        </div>
      </section>

      {/* 2. Aspect Ratio & Framing */}
      <section aria-label="Framing and aspect ratio" className="studio-card space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Ratio className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
          <h3 className="text-sm font-semibold">Aspect Ratio &amp; Framing</h3>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Aspect ratio">
          {ASPECT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              title={opt.hint}
              onClick={() => onEditsChange({ ...edits, aspect_ratio: opt.id })}
              aria-pressed={edits.aspect_ratio === opt.id}
              className={`min-h-[32px] px-2.5 text-xs font-medium ${
                edits.aspect_ratio === opt.id ? "btn-accent" : "control-surface"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {edits.aspect_ratio !== "original" && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onEditsChange({ ...edits, crop_mode: "blur_bg" })}
              aria-pressed={edits.crop_mode === "blur_bg"}
              className={`min-h-[30px] px-2.5 text-xs font-medium ${
                edits.crop_mode === "blur_bg" ? "btn-accent" : "control-surface"
              }`}
            >
              Blurred Backdrop (Fit)
            </button>
            <button
              type="button"
              onClick={() => onEditsChange({ ...edits, crop_mode: "crop_center" })}
              aria-pressed={edits.crop_mode === "crop_center"}
              className={`min-h-[30px] px-2.5 text-xs font-medium ${
                edits.crop_mode === "crop_center" ? "btn-accent" : "control-surface"
              }`}
            >
              Center Crop (Fill)
            </button>
          </div>
        )}
      </section>

      {/* 2b. Screen Studio Backdrop */}
      <section aria-label="Screen Studio backdrop" className="studio-card space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold">Screen Studio Backdrop</h3>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Frame your video on a gradient canvas with rounded corners and soft shadow.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8" role="group" aria-label="Backdrop preset">
          {BACKDROP_PRESETS.map((preset) => {
            const active = (edits.backdrop_preset ?? "none") === preset.id;
            const swatch =
              preset.id === "solid"
                ? edits.backdrop_color || "#0f172a"
                : preset.swatchCss;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onEditsChange({ ...edits, backdrop_preset: preset.id })}
                className={`flex flex-col items-center gap-1 rounded-[7px] border p-1.5 text-[10px] font-medium transition-colors ${
                  active ? "border-[var(--accent)]" : "border-[var(--border-subtle)]"
                }`}
                style={{
                  backgroundColor: active ? "var(--accent-soft)" : "var(--bg-elevated)",
                }}
              >
                <span
                  aria-hidden="true"
                  className="h-6 w-full rounded-[4px] border border-white/15"
                  style={{ background: swatch }}
                />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        {edits.backdrop_preset === "solid" && (
          <div className="flex items-center gap-2 pt-0.5 text-xs">
            <label htmlFor="backdrop-solid-color" style={{ color: "var(--text-secondary)" }}>
              Custom brand color
            </label>
            <input
              id="backdrop-solid-color"
              type="color"
              value={edits.backdrop_color || "#0f172a"}
              onChange={(e) => onEditsChange({ ...edits, backdrop_color: e.target.value })}
              className="h-7 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
            />
            <span className="font-mono-readout text-[11px]" style={{ color: "var(--text-secondary)" }}>
              {edits.backdrop_color || "#0f172a"}
            </span>
          </div>
        )}

        {(edits.backdrop_preset ?? "none") !== "none" && (
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <div>
              <label htmlFor="backdrop-pad" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
                <span>Padding</span>
                <span className="font-mono-readout">{edits.backdrop_padding ?? 8}%</span>
              </label>
              <StudioSlider
                id="backdrop-pad"
                ariaLabel="Backdrop padding"
                min={2}
                max={18}
                step={1}
                value={edits.backdrop_padding ?? 8}
                onValueChange={(v) => onEditsChange({ ...edits, backdrop_padding: v })}
              />
            </div>

            <div>
              <label htmlFor="backdrop-radius" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
                <span>Corner Radius</span>
                <span className="font-mono-readout">{edits.backdrop_radius ?? 16}px</span>
              </label>
              <StudioSlider
                id="backdrop-radius"
                ariaLabel="Backdrop corner radius"
                min={0}
                max={32}
                step={2}
                value={edits.backdrop_radius ?? 16}
                onValueChange={(v) => onEditsChange({ ...edits, backdrop_radius: v })}
              />
            </div>
          </div>
        )}
      </section>

      {/* 2c. Auto-Zoom / Spotlight Keyframes */}
      <section aria-label="Auto-zoom spotlight keyframes" className="studio-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ZoomIn className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold">Auto-Zoom / Spotlight</h3>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Add smooth zoom-in moments at the current playhead to highlight code or UI.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const cur = useEditorStore.getState().playheadMs;
              const end = Math.min(Math.max(durationMs, cur + 500), cur + 3000);
              onAddZoomKeyframe?.({
                id: `zoom-${Date.now()}`,
                start_ms: Math.max(0, Math.round(cur)),
                end_ms: Math.round(end),
                scale: zoomScale,
                x_pct: zoomFocus.x,
                y_pct: zoomFocus.y,
              });
              toast.success(`Added ${zoomScale}x zoom at ${formatTimestamp(cur)}.`);
            }}
            className="btn-accent min-h-[32px] px-3 text-xs"
          >
            + Add 3s Zoom
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1" role="group" aria-label="Zoom scale">
            {[1.25, 1.5, 1.75, 2.0].map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={zoomScale === s}
                onClick={() => setZoomScale(s)}
                className={`font-mono-readout min-h-[28px] px-2 text-[11px] font-medium ${
                  zoomScale === s ? "btn-accent" : "control-surface"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Zoom focus">
            {[
              { label: "Center", x: 50, y: 50 },
              { label: "Top-Left", x: 25, y: 25 },
              { label: "Top-Right", x: 75, y: 25 },
              { label: "Bottom-Left", x: 25, y: 75 },
              { label: "Bottom-Right", x: 75, y: 75 },
            ].map((pos) => (
              <button
                key={pos.label}
                type="button"
                aria-pressed={zoomFocus.label === pos.label}
                onClick={() => setZoomFocus(pos)}
                className={`min-h-[28px] px-2 text-[10px] font-medium ${
                  zoomFocus.label === pos.label ? "btn-accent" : "control-surface"
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>
        </div>

        {zoomKeyframes.length > 0 && (
          <ul className="space-y-1.5">
            {zoomKeyframes.map((z) => (
              <li
                key={z.id}
                className="flex items-center justify-between gap-2 rounded-[7px] border px-3 py-1.5 text-xs"
                style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-elevated)" }}
              >
                <button
                  type="button"
                  onClick={() => onSeekMs?.(z.start_ms)}
                  className="font-mono-readout text-left hover:underline"
                >
                  {formatTimestamp(z.start_ms)}–{formatTimestamp(z.end_ms)} · {z.scale}x ({Math.round(z.x_pct)}%, {Math.round(z.y_pct)}%)
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveZoomKeyframe?.(z.id)}
                  aria-label="Remove zoom keyframe"
                  className="control-surface flex h-6 w-6 items-center justify-center"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. Speed & Studio Voice Polish */}
      <section aria-label="Speed and voice polish" className="studio-card grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <h3 className="text-sm font-semibold">Playback Speed</h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onEditsChange({ ...edits, speed: spd })}
                aria-pressed={edits.speed === spd}
                className={`font-mono-readout min-h-[30px] px-2.5 text-xs font-medium ${
                  edits.speed === spd ? "btn-accent" : "control-surface"
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Mic className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <h3 className="text-sm font-semibold">Studio Voice Polish</h3>
          </div>
          <div className="flex min-h-[30px] items-center gap-2.5 text-xs">
            <StudioSwitch
              id="voice-enhance-switch"
              checked={edits.voice_enhance}
              onCheckedChange={(checked) => onEditsChange({ ...edits, voice_enhance: checked })}
            />
            <label htmlFor="voice-enhance-switch">Reduce mic noise &amp; normalize volume</label>
          </div>
        </div>
      </section>

      {/* 4. Privacy Blur / Redact Boxes */}
      <section aria-label="Privacy blur boxes" className="studio-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold">Privacy Blur / Redact Boxes</h3>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Hide API keys, passwords, or popups directly on the video stage.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleDrawingBlur(!drawingBlur)}
            aria-pressed={drawingBlur}
            className={`min-h-[34px] px-3 text-xs font-medium ${
              drawingBlur ? "btn-accent" : "control-surface"
            }`}
          >
            {drawingBlur ? "Cancel Draw" : "Draw Blur Box"}
          </button>
        </div>

        {edits.blur_regions.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            No blur boxes added yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {edits.blur_regions.map((b: BlurRegion, idx) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[7px] border px-3 py-2 text-xs"
                style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-elevated)" }}
              >
                <span className="font-mono-readout">
                  Box #{idx + 1} · {formatTimestamp(b.start_ms)} to {formatTimestamp(b.end_ms)} ·{" "}
                  {Math.round(b.w_pct)}%×{Math.round(b.h_pct)}%
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveBlur(b.id)}
                  aria-label={`Remove blur box ${idx + 1}`}
                  className="control-surface flex h-7 w-7 items-center justify-center"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 5. Collapsible More Video Polish (keeps beginner UI clean & calm) */}
      <section aria-label="More video polish options" className="studio-card overflow-hidden">
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold transition-colors hover:bg-[var(--bg-elevated)]"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            More Video Polish (Color, Fades, Flip/Rotate, Watermark, Audio)
            {activePolishCount > 0 && (
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
              >
                {activePolishCount} active
              </span>
            )}
          </span>
          {moreOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {moreOpen && (
          <div className="space-y-5 border-t p-4" style={{ borderColor: "var(--border-subtle)" }}>
            {/* Orientation */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onEditsChange({ ...edits, flip_h: !edits.flip_h })}
                aria-pressed={Boolean(edits.flip_h)}
                className={`flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-medium ${
                  edits.flip_h ? "btn-accent" : "control-surface"
                }`}
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                Flip Horizontal
              </button>

              <button
                type="button"
                onClick={rotateNext}
                className="control-surface flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-medium"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                Rotate ({edits.rotate_deg ?? 0}°)
              </button>
            </div>

            {/* Color Grading */}
            <div className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Palette className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                  Color Grading &amp; Look
                </div>
                <button
                  type="button"
                  onClick={resetColor}
                  className="control-surface flex min-h-[26px] items-center gap-1 px-2 text-[11px]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {VIDEO_FILTER_PRESETS.map((f) => {
                  const active = (edits.filter_preset ?? "none") === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onEditsChange({ ...edits, filter_preset: f.id })}
                      aria-pressed={active}
                      className={`min-h-[28px] px-2.5 text-xs font-medium ${
                        active ? "btn-accent" : "control-surface"
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="cg-bright" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
                    <span>Brightness</span>
                    <span className="font-mono-readout">{Math.round((edits.brightness ?? 0) * 100)}</span>
                  </label>
                  <StudioSlider
                    id="cg-bright"
                    ariaLabel="Brightness"
                    min={-0.3}
                    max={0.3}
                    step={0.02}
                    value={edits.brightness ?? 0}
                    onValueChange={(v) => onEditsChange({ ...edits, brightness: v })}
                  />
                </div>
                <div>
                  <label htmlFor="cg-contrast" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
                    <span>Contrast</span>
                    <span className="font-mono-readout">{(edits.contrast ?? 1).toFixed(2)}x</span>
                  </label>
                  <StudioSlider
                    id="cg-contrast"
                    ariaLabel="Contrast"
                    min={0.7}
                    max={1.4}
                    step={0.02}
                    value={edits.contrast ?? 1}
                    onValueChange={(v) => onEditsChange({ ...edits, contrast: v })}
                  />
                </div>
                <div>
                  <label htmlFor="cg-sat" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
                    <span>Saturation</span>
                    <span className="font-mono-readout">{(edits.saturation ?? 1).toFixed(2)}x</span>
                  </label>
                  <StudioSlider
                    id="cg-sat"
                    ariaLabel="Saturation"
                    min={0}
                    max={1.8}
                    step={0.05}
                    value={edits.saturation ?? 1}
                    onValueChange={(v) => onEditsChange({ ...edits, saturation: v })}
                  />
                </div>
              </div>
            </div>

            {/* Audio Gain, Mute & Fades */}
            <div className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="audio-gain" className="mb-1 flex items-center justify-between text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      {edits.mute_audio ? (
                        <VolumeX className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                      )}
                      Audio Gain
                    </span>
                    <span className="font-mono-readout">
                      {(edits.audio_gain_db ?? 0) > 0 ? "+" : ""}
                      {(edits.audio_gain_db ?? 0).toFixed(1)} dB
                    </span>
                  </label>
                  <StudioSlider
                    id="audio-gain"
                    ariaLabel="Audio gain dB"
                    min={-12}
                    max={12}
                    step={0.5}
                    disabled={Boolean(edits.mute_audio)}
                    value={edits.audio_gain_db ?? 0}
                    onValueChange={(v) => onEditsChange({ ...edits, audio_gain_db: v })}
                  />
                </div>

                <div className="flex items-end pb-0.5">
                  <div className="flex items-center gap-2.5 text-xs">
                    <StudioSwitch
                      id="mute-audio-switch"
                      checked={Boolean(edits.mute_audio)}
                      onCheckedChange={(checked) => onEditsChange({ ...edits, mute_audio: checked })}
                    />
                    <label htmlFor="mute-audio-switch">Mute Original Audio</label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="fade-in" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Fade In
                    </span>
                    <span className="font-mono-readout">{(edits.fade_in_sec ?? 0).toFixed(1)}s</span>
                  </label>
                  <StudioSlider
                    id="fade-in"
                    ariaLabel="Fade in seconds"
                    min={0}
                    max={3}
                    step={0.1}
                    value={edits.fade_in_sec ?? 0}
                    onValueChange={(v) => onEditsChange({ ...edits, fade_in_sec: v })}
                  />
                </div>

                <div>
                  <label htmlFor="fade-out" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Fade Out
                    </span>
                    <span className="font-mono-readout">{(edits.fade_out_sec ?? 0).toFixed(1)}s</span>
                  </label>
                  <StudioSlider
                    id="fade-out"
                    ariaLabel="Fade out seconds"
                    min={0}
                    max={3}
                    step={0.1}
                    value={edits.fade_out_sec ?? 0}
                    onValueChange={(v) => onEditsChange({ ...edits, fade_out_sec: v })}
                  />
                </div>
              </div>
            </div>

            {/* Watermark */}
            <div className="space-y-2.5 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Type className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                Brand Watermark
              </div>
              <input
                type="text"
                aria-label="Watermark text"
                value={edits.watermark_text ?? ""}
                onChange={(e) => onEditsChange({ ...edits, watermark_text: e.target.value })}
                placeholder="Example: @clipcontext or Demo v1.0"
                className="field-input min-h-[34px] w-full px-3 text-xs"
              />
              <div className="flex flex-wrap gap-1.5">
                {WATERMARK_POSITIONS.map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => onEditsChange({ ...edits, watermark_position: pos.id })}
                    aria-pressed={(edits.watermark_position ?? "top_right") === pos.id}
                    className={`min-h-[28px] px-2.5 text-[11px] font-medium ${
                      (edits.watermark_position ?? "top_right") === pos.id
                        ? "btn-accent"
                        : "control-surface"
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Timeline Markers list (only shown when markers exist) */}
      {markers.length > 0 && (
        <section aria-label="Timeline markers" className="studio-card space-y-2.5 p-4">
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-purple-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold">Timeline Markers ({markers.length})</h3>
          </div>
          <ul className="space-y-1.5">
            {markers.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-[7px] border px-3 py-1.5 text-xs"
                style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-elevated)" }}
              >
                <button
                  type="button"
                  onClick={() => onSeekMs?.(m.time_ms)}
                  className="font-mono-readout text-left hover:underline"
                >
                  {formatTimestamp(m.time_ms)} · {m.label}
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveMarker?.(m.id)}
                  aria-label={`Delete ${m.label}`}
                  className="control-surface flex h-6 w-6 items-center justify-center"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex items-center justify-end gap-3">
        {dirty && (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
            style={{
              borderColor: "rgba(245, 158, 11, 0.45)",
              backgroundColor: "rgba(245, 158, 11, 0.12)",
              color: "#f59e0b",
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
            Unsaved changes
          </span>
        )}
        <button
          type="submit"
          onClick={() => void handleSave()}
          disabled={busy}
          className="btn-accent min-h-[38px] px-4 text-sm"
        >
          Save Edit Plan
        </button>
      </div>
    </div>
  );
}
