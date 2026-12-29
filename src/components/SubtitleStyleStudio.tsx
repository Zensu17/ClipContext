import { ChevronDown, ChevronUp, Play, SlidersHorizontal } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import {
  applyPresetToStyle,
  SUBTITLE_ANIMATIONS,
  SUBTITLE_FONTS,
  SUBTITLE_PRESETS,
  type SubtitlePresetCategory,
} from "../lib/subtitlePresets";
import type { SubtitleStyle } from "../types/clip";
import { StudioSlider, StudioSwitch } from "./StudioControls";

interface SubtitleStyleStudioProps {
  style: SubtitleStyle;
  onChange: (next: SubtitleStyle) => void;
  onReplayPreview: () => void;
}

const TEXT_SWATCHES = ["#FFFFFF", "#F2EFE9", "#FFE600", "#1B1917"];
const HIGHLIGHT_SWATCHES = ["#FFD400", "#22D3EE", "#FF6B3D", "#34D399", "#FBBF24", "#FFFFFF"];

const CATEGORY_CHIPS: Array<{ id: SubtitlePresetCategory; label: string }> = [
  { id: "all", label: "All (18)" },
  { id: "viral", label: "Viral" },
  { id: "boxed", label: "Boxed" },
  { id: "minimal", label: "Minimal" },
  { id: "dev", label: "Dev" },
];

export function SubtitleStyleStudio({
  style,
  onChange,
  onReplayPreview,
}: SubtitleStyleStudioProps) {
  const [customizeOpen, setCustomizeOpen] = useState(true);
  const [category, setCategory] = useState<SubtitlePresetCategory>("all");

  const visiblePresets =
    category === "all"
      ? SUBTITLE_PRESETS
      : SUBTITLE_PRESETS.filter((p) => p.category === category);

  return (
    <section aria-label="Subtitle style and animation studio" className="studio-card space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Caption Style & Animation</h3>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Pick a preset and animation, or drag the caption directly on the video preview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReplayPreview}
            className="control-surface flex min-h-[34px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            Replay Preview
          </button>

          <button
            type="button"
            onClick={() => setCustomizeOpen((v) => !v)}
            aria-expanded={customizeOpen}
            className="control-surface flex min-h-[34px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            Customize
            {customizeOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preset categories">
        {CATEGORY_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setCategory(chip.id)}
            aria-pressed={category === chip.id}
            className={`min-h-[26px] rounded-full px-2.5 text-[11px] font-medium ${
              category === chip.id ? "btn-accent" : "control-surface"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div
        role="group"
        aria-label="Subtitle presets"
        className="grid grid-cols-2 gap-2"
      >
        {visiblePresets.map((preset) => {
          const active = style.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onChange(applyPresetToStyle(style, preset.id));
                onReplayPreview();
              }}
              aria-pressed={active}
              className="group overflow-hidden rounded-[8px] border text-left transition-colors"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                backgroundColor: active ? "var(--bg-elevated)" : "var(--bg-canvas)",
                boxShadow: active ? "0 0 0 1px var(--accent)" : "none",
              }}
            >
              <div
                className="flex h-12 items-center justify-center px-2"
                style={{
                  background: "linear-gradient(125deg, #252932 0%, #252932 50%, #e5e2db 50%, #e5e2db 100%)",
                }}
              >
                <span
                  className="max-w-full truncate rounded-[4px] px-1.5 py-0.5 text-[11px] leading-tight"
                  style={{
                    fontFamily: preset.fontFamily,
                    fontWeight: preset.fontWeight,
                    color: preset.textColor,
                    background: preset.backgroundCss,
                    textShadow: preset.textShadow,
                    textTransform: preset.uppercase ? "uppercase" : "none",
                  }}
                >
                  Halo{" "}
                  <span style={{ color: preset.highlightColor }}>
                    World
                  </span>
                </span>
              </div>
              <div className="px-2 py-1.5">
                <p className="truncate text-[11px] font-semibold">{preset.label}</p>
                <p className="truncate text-[10px]" style={{ color: "var(--text-secondary)" }}>
                  {preset.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
          Animation
        </span>
        <div role="group" aria-label="Subtitle animation" className="flex flex-wrap gap-1.5">
          {SUBTITLE_ANIMATIONS.map((anim) => {
            const active = style.animation === anim.id;
            return (
              <button
                key={anim.id}
                type="button"
                title={anim.hint}
                onClick={() => {
                  onChange({ ...style, animation: anim.id });
                  onReplayPreview();
                }}
                aria-pressed={active}
                className={`min-h-[32px] px-3 text-xs font-medium ${
                  active ? "btn-accent" : "control-surface"
                }`}
              >
                {anim.label}
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {customizeOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-4 border-t pt-4"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="sub-font" className="mb-1 block text-xs" style={{ color: "var(--text-secondary)" }}>
                  Font family
                </label>
                <select
                  id="sub-font"
                  value={style.font_family}
                  onChange={(e) => onChange({ ...style, font_family: e.target.value })}
                  className="field-input min-h-[36px] w-full px-2.5 text-xs"
                  style={{ fontFamily: style.font_family }}
                >
                  {SUBTITLE_FONTS.map((f) => (
                    <option key={f} value={f} style={{ fontFamily: f }}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="sub-pos" className="mb-1 block text-xs" style={{ color: "var(--text-secondary)" }}>
                  Position
                </label>
                <select
                  id="sub-pos"
                  value={style.position}
                  onChange={(e) =>
                    onChange({ ...style, position: e.target.value as SubtitleStyle["position"] })
                  }
                  className="field-input min-h-[36px] w-full px-2.5 text-xs"
                >
                  <option value="bottom">Bottom Safe</option>
                  <option value="lower_third">Lower-Third Raised</option>
                  <option value="top">Top</option>
                </select>
              </div>

              <div>
                <label htmlFor="sub-size" className="mb-1 block text-xs" style={{ color: "var(--text-secondary)" }}>
                  Size
                </label>
                <select
                  id="sub-size"
                  value={style.font_size}
                  onChange={(e) =>
                    onChange({ ...style, font_size: e.target.value as SubtitleStyle["font_size"] })
                  }
                  className="field-input min-h-[36px] w-full px-2.5 text-xs"
                >
                  <option value="sm">Small</option>
                  <option value="md">Medium</option>
                  <option value="lg">Large</option>
                </select>
              </div>

              <div className="flex min-h-[36px] items-center gap-2.5 self-end text-xs font-medium">
                <StudioSwitch
                  id="sub-uppercase"
                  checked={style.uppercase}
                  onCheckedChange={(checked) => onChange({ ...style, uppercase: checked })}
                />
                <label htmlFor="sub-uppercase">ALL CAPS</label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-xs" style={{ color: "var(--text-secondary)" }}>
                  Text color
                </span>
                <div className="flex items-center gap-1.5">
                  {TEXT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Text color ${hex}`}
                      onClick={() => onChange({ ...style, text_color: hex })}
                      className="h-6 w-6 rounded-full border"
                      style={{
                        backgroundColor: hex,
                        borderColor:
                          style.text_color.toUpperCase() === hex
                            ? "var(--accent)"
                            : "var(--border-control)",
                        boxShadow:
                          style.text_color.toUpperCase() === hex
                            ? "0 0 0 2px var(--accent)"
                            : "none",
                      }}
                    />
                  ))}
                  <input
                    aria-label="Custom text color"
                    type="color"
                    value={style.text_color}
                    onChange={(e) => onChange({ ...style, text_color: e.target.value.toUpperCase() })}
                    className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs" style={{ color: "var(--text-secondary)" }}>
                  Active word highlight
                </span>
                <div className="flex items-center gap-1.5">
                  {HIGHLIGHT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Highlight color ${hex}`}
                      onClick={() => onChange({ ...style, highlight_color: hex })}
                      className="h-6 w-6 rounded-full border"
                      style={{
                        backgroundColor: hex,
                        borderColor:
                          style.highlight_color.toUpperCase() === hex
                            ? "var(--accent)"
                            : "var(--border-control)",
                        boxShadow:
                          style.highlight_color.toUpperCase() === hex
                            ? "0 0 0 2px var(--accent)"
                            : "none",
                      }}
                    />
                  ))}
                  <input
                    aria-label="Custom highlight color"
                    type="color"
                    value={style.highlight_color}
                    onChange={(e) =>
                      onChange({ ...style, highlight_color: e.target.value.toUpperCase() })
                    }
                    className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sub-margin-v" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
                  <span>Vertical margin</span>
                  <span className="font-mono-readout">{style.margin_v}px</span>
                </label>
                <StudioSlider
                  id="sub-margin-v"
                  ariaLabel="Vertical margin"
                  min={24}
                  max={220}
                  step={2}
                  value={style.margin_v}
                  onValueChange={(val) => onChange({ ...style, margin_v: val })}
                  className="mt-1"
                />
              </div>

              <div>
                <label htmlFor="sub-chars" className="mb-1 flex justify-between text-xs" style={{ color: "var(--text-secondary)" }}>
                  <span>Max chars / line</span>
                  <span className="font-mono-readout">{style.max_chars_per_line}</span>
                </label>
                <StudioSlider
                  id="sub-chars"
                  ariaLabel="Max chars per line"
                  min={26}
                  max={56}
                  step={2}
                  value={style.max_chars_per_line}
                  onValueChange={(val) => onChange({ ...style, max_chars_per_line: val })}
                  className="mt-1"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
