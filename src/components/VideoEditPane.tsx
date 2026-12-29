import {
  Gauge,
  Mic,
  Ratio,
  ShieldAlert,
  Trash2,
  Wand2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { formatTimestamp } from "../lib/format";
import type { AspectRatioId, BlurRegion, ClipEditPlan } from "../types/clip";
import { StudioSlider, StudioSwitch } from "./StudioControls";

interface VideoEditPaneProps {
  clipId: string;
  durationMs: number;
  edits: ClipEditPlan;
  drawingBlur: boolean;
  busy: boolean;
  onEditsChange: (next: ClipEditPlan) => void;
  onToggleDrawingBlur: (active: boolean) => void;
  onRemoveBlur: (id: string) => void;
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

export function VideoEditPane({
  clipId,
  edits,
  drawingBlur,
  busy,
  onEditsChange,
  onToggleDrawingBlur,
  onRemoveBlur,
  onDetectSilence,
  onSaveEdits,
}: VideoEditPaneProps) {
  const [noiseDb, setNoiseDb] = useState(-32);
  const [minSilenceSec, setMinSilenceSec] = useState(0.8);
  const [detecting, setDetecting] = useState(false);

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

  return (
    <div className="space-y-4">
      <section aria-label="Auto-remove silence" className="studio-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold">Auto-Remove Silence</h3>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Detect pauses in speech and automatically keep only active talking sections.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || detecting}
            onClick={() => void handleSilenceDetect()}
            className="btn-accent min-h-[36px] px-4 text-xs"
          >
            {detecting ? "Analyzing..." : "Detect & Trim Silence"}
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

      <section aria-label="Framing and aspect ratio" className="studio-card space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Ratio className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
          <h3 className="text-sm font-semibold">Aspect Ratio & Framing</h3>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Aspect ratio">
          {ASPECT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              title={opt.hint}
              onClick={() => onEditsChange({ ...edits, aspect_ratio: opt.id })}
              aria-pressed={edits.aspect_ratio === opt.id}
              className={`min-h-[34px] px-3 text-xs font-medium ${
                edits.aspect_ratio === opt.id ? "btn-accent" : "control-surface"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {edits.aspect_ratio !== "original" && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => onEditsChange({ ...edits, crop_mode: "blur_bg" })}
              aria-pressed={edits.crop_mode === "blur_bg"}
              className={`min-h-[32px] px-3 text-xs font-medium ${
                edits.crop_mode === "blur_bg" ? "btn-accent" : "control-surface"
              }`}
            >
              Blurred Backdrop (Fit)
            </button>
            <button
              type="button"
              onClick={() => onEditsChange({ ...edits, crop_mode: "crop_center" })}
              aria-pressed={edits.crop_mode === "crop_center"}
              className={`min-h-[32px] px-3 text-xs font-medium ${
                edits.crop_mode === "crop_center" ? "btn-accent" : "control-surface"
              }`}
            >
              Center Crop (Fill)
            </button>
          </div>
        )}
      </section>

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
                className={`font-mono-readout min-h-[32px] px-2.5 text-xs font-medium ${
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
          <div className="flex min-h-[32px] items-center gap-2.5 text-xs">
            <StudioSwitch
              id="voice-enhance-switch"
              checked={edits.voice_enhance}
              onCheckedChange={(checked) => onEditsChange({ ...edits, voice_enhance: checked })}
            />
            <label htmlFor="voice-enhance-switch">
              Reduce laptop mic noise &amp; normalize volume (highpass + afftdn + loudnorm)
            </label>
          </div>
        </div>
      </section>

      <section aria-label="Privacy blur boxes" className="studio-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold">Privacy Blur / Redact Boxes</h3>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Hide API keys, passwords, or Chrome popups by drawing directly on the video stage.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleDrawingBlur(!drawingBlur)}
            aria-pressed={drawingBlur}
            className={`min-h-[36px] px-3.5 text-xs font-medium ${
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

      <div className="flex justify-end">
        <button
          type="button"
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
