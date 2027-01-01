import { listen } from "@tauri-apps/api/event";
import { Copy, Download, FileText, Film, FolderOpen, Plus, Smartphone, Sparkles, Trash2, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formatDuration } from "../lib/format";
import {
  buildExportPreflight,
  deleteCustomRecipe,
  loadAllRecipes,
  saveCustomRecipe,
  type StudioRecipe,
} from "../lib/studioRecipes";
import { applyPresetToStyle, getPresetMeta, SUBTITLE_ANIMATIONS } from "../lib/subtitlePresets";
import { buildYouTubePack } from "../lib/transcriptHelpers";
import { isTauriRuntime, pickSubtitleSavePath } from "../lib/tauri";
import type {
  ClipEditPlan,
  ClipRecord,
  EffectiveRuntimeConfig,
  ExportProgressEvent,
  SubtitleExportProgressEvent,
  SubtitleStyle,
} from "../types/clip";
import { StudioSwitch } from "./StudioControls";

interface ExportPaneProps {
  clip: ClipRecord;
  effectiveConfig: EffectiveRuntimeConfig | null;
  subtitleStyle: SubtitleStyle;
  edits: ClipEditPlan;
  startSec: number;
  endSec: number;
  busy: boolean;
  onTrimChange: (startSec: number, endSec: number) => void;
  onExportVideo: (
    id: string,
    startSec: number,
    endSec: number | null,
    burnSubtitles: boolean,
    subtitleStyle: SubtitleStyle,
    edits: ClipEditPlan,
  ) => Promise<string>;
  onCancelExport: () => Promise<void>;
  onExportSubtitle: (
    id: string,
    format: "srt" | "ass" | "vtt",
    style: SubtitleStyle,
    destinationPath: string | null,
    edits?: ClipEditPlan,
  ) => Promise<string>;
  onOpenPath: (path: string) => Promise<void>;
  onApplyQuickPreset?: (edits: ClipEditPlan, style: SubtitleStyle) => void;
  onCopyAiContext?: (id: string) => Promise<void>;
}

export function ExportPane({
  clip,
  effectiveConfig,
  subtitleStyle,
  edits,
  startSec,
  endSec,
  busy,
  onTrimChange,
  onExportVideo,
  onCancelExport,
  onExportSubtitle,
  onOpenPath,
  onApplyQuickPreset,
  onCopyAiContext,
}: ExportPaneProps) {
  const { t } = useTranslation();
  const inTauri = isTauriRuntime();
  const hasTranscript = clip.transcript_segments.length > 0;
  const [burnSubtitles, setBurnSubtitles] = useState(hasTranscript);
  const [exportingVideo, setExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgressEvent | null>(null);
  const [exportOutput, setExportOutput] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [subFormat, setSubFormat] = useState<"ass" | "srt" | "vtt">("ass");
  const [exportingSub, setExportingSub] = useState(false);
  const [subProgress, setSubProgress] = useState<SubtitleExportProgressEvent | null>(null);
  const [subOutput, setSubOutput] = useState<string | null>(null);
  const [subError, setSubError] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<StudioRecipe[]>(loadAllRecipes);
  const [recipeName, setRecipeName] = useState("");

  const preflight = useMemo(
    () =>
      buildExportPreflight(
        clip.duration_ms,
        edits,
        hasTranscript,
        burnSubtitles,
        effectiveConfig?.tier ?? "balanced",
      ),
    [burnSubtitles, clip.duration_ms, edits, effectiveConfig?.tier, hasTranscript],
  );

  useEffect(() => {
    setBurnSubtitles(clip.transcript_segments.length > 0);
    setExportOutput(null);
    setExportError(null);
    setExportProgress(null);
    setSubOutput(null);
    setSubError(null);
    setSubProgress(null);
  }, [clip.id]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let disposed = false;
    let unVideo: (() => void) | undefined;
    let unSub: (() => void) | undefined;

    void listen<ExportProgressEvent>("export-progress", (evt) => {
      if (evt.payload.clip_id === clip.id) {
        setExportProgress(evt.payload);
      }
    }).then((fn) => {
      if (disposed) fn();
      else unVideo = fn;
    });

    void listen<SubtitleExportProgressEvent>("subtitle-export-progress", (evt) => {
      if (evt.payload.clip_id === clip.id) {
        setSubProgress(evt.payload);
      }
    }).then((fn) => {
      if (disposed) fn();
      else unSub = fn;
    });

    return () => {
      disposed = true;
      unVideo?.();
      unSub?.();
    };
  }, [clip.id]);

  const handleVideoExport = async () => {
    if (startSec < 0) {
      setExportError("Start time must be 0 or greater.");
      return;
    }
    if (endSec <= startSec) {
      setExportError("End time must be greater than start time.");
      return;
    }
    setExportError(null);
    setExportOutput(null);
    setExportingVideo(true);
    setExportProgress({
      clip_id: clip.id,
      stage: "starting",
      current_ms: 0,
      total_ms: Math.round((endSec - startSec) * 1000),
      percent: 0,
      speed: "",
      encoder: effectiveConfig?.encoder ?? "auto",
    });

    try {
      const outPath = await onExportVideo(
        clip.id,
        startSec,
        endSec,
        burnSubtitles,
        subtitleStyle,
        edits,
      );
      setExportOutput(outPath);
      toast.success("Video export completed.");
    } catch (err) {
      const msg = String(err);
      setExportError(msg);
      if (msg.toLowerCase().includes("cancel")) {
        toast.info("Video export cancelled.");
      } else {
        toast.error("Video export failed.");
      }
    } finally {
      setExportingVideo(false);
    }
  };

  const handleCancel = async () => {
    try {
      await onCancelExport();
    } catch (err) {
      toast.error(`Cancel failed: ${String(err)}`);
    }
  };

  const handleSubtitleExport = async (saveAs: boolean) => {
    setSubError(null);
    setSubOutput(null);
    let destination: string | null = null;
    if (saveAs) {
      const safeName =
        clip.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || "clip";
      destination = await pickSubtitleSavePath(`${safeName}.${subFormat}`, subFormat);
      if (!destination) return;
    }

    setExportingSub(true);
    try {
      const outPath = await onExportSubtitle(clip.id, subFormat, subtitleStyle, destination, edits);
      setSubOutput(outPath);
      toast.success(`Exported .${subFormat} subtitle file.`);
    } catch (err) {
      setSubError(String(err));
      toast.error("Subtitle export failed.");
    } finally {
      setExportingSub(false);
    }
  };

  const pct = Math.max(0, Math.min(100, exportProgress?.percent ?? 0));

  return (
    <div className="space-y-4">
      <section aria-label={t("export.presetsTitle")} className="studio-card space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
          <h3 className="text-sm font-semibold">{t("export.presetsTitle")}</h3>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              const nextStyle = {
                ...applyPresetToStyle(subtitleStyle, "hormozi_pop"),
                animation: "word_highlight" as const,
              };
              const nextEdits: ClipEditPlan = {
                ...edits,
                aspect_ratio: "9:16",
                crop_mode: "blur_bg",
              };
              onApplyQuickPreset?.(nextEdits, nextStyle);
              if (hasTranscript) setBurnSubtitles(true);
              toast.success(t("export.tiktokApplied"));
            }}
            className="control-surface flex flex-col items-start gap-1 rounded-[8px] p-3 text-left"
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold">
              <Smartphone className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
              {t("export.tiktokTitle")}
            </span>
            <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
              {t("export.tiktokDesc")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextStyle = {
                ...applyPresetToStyle(subtitleStyle, "studio_box"),
                animation: "fade" as const,
              };
              const nextEdits: ClipEditPlan = {
                ...edits,
                aspect_ratio: "16:9",
                crop_mode: "blur_bg",
              };
              onApplyQuickPreset?.(nextEdits, nextStyle);
              if (hasTranscript) setBurnSubtitles(true);
              toast.success(t("export.youtubeApplied"));
            }}
            className="control-surface flex flex-col items-start gap-1 rounded-[8px] p-3 text-left"
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold">
              <Film className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
              {t("export.youtubeTitle")}
            </span>
            <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
              {t("export.youtubeDesc")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              void onCopyAiContext?.(clip.id)
                .then(() => toast.success(t("export.aiCopied")))
                .catch((err) => toast.error(String(err)));
            }}
            className="control-surface flex flex-col items-start gap-1 rounded-[8px] p-3 text-left"
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold">
              <Copy className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
              {t("export.aiTitle")}
            </span>
            <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
              {t("export.aiDesc")}
            </span>
          </button>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              const pack = buildYouTubePack(
                clip.title,
                clip.notes,
                clip.tags,
                clip.transcript_segments,
              );
              void navigator.clipboard
                .writeText(pack)
                .then(() => toast.success("YouTube description pack copied (title, chapters, hashtags)!"))
                .catch((err) => toast.error(String(err)));
            }}
            className="control-surface flex min-h-[30px] items-center gap-1.5 px-3 text-[11px] font-medium"
          >
            <Copy className="h-3 w-3" style={{ color: "var(--accent)" }} aria-hidden="true" />
            Copy YouTube Pack (Chapters + Hashtags)
          </button>
        </div>
      </section>

      <section aria-label="Saved studio recipes" className="studio-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Saved Studio Recipes</h3>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={recipeName}
              onChange={(e) => setRecipeName(e.target.value)}
              placeholder="Recipe name..."
              className="field-input min-h-[28px] w-[140px] px-2 text-[11px]"
            />
            <button
              type="button"
              onClick={() => {
                if (!recipeName.trim()) {
                  toast.info("Enter a recipe name first.");
                  return;
                }
                setRecipes(saveCustomRecipe(recipeName, edits, subtitleStyle));
                setRecipeName("");
                toast.success("Studio recipe saved!");
              }}
              className="control-surface flex min-h-[28px] items-center gap-1 px-2 text-[11px] font-medium"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              Save Look
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {recipes.map((r) => (
            <div
              key={r.id}
              className="inline-flex items-center overflow-hidden rounded-[7px] border"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-elevated)" }}
            >
              <button
                type="button"
                onClick={() => {
                  onApplyQuickPreset?.({ ...edits, ...r.editsPatch }, r.subtitleStyle);
                  toast.success(`Applied recipe "${r.name}".`);
                }}
                className="min-h-[30px] px-2.5 text-xs font-medium hover:bg-[var(--accent-soft)]"
              >
                {r.name}
              </button>
              {!r.builtin && (
                <button
                  type="button"
                  aria-label={`Delete recipe ${r.name}`}
                  onClick={() => {
                    setRecipes(deleteCustomRecipe(r.id));
                    toast.info(`Deleted recipe "${r.name}".`);
                  }}
                  className="flex h-[30px] w-[26px] items-center justify-center border-l hover:text-rose-400"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Export MP4 video" className="studio-card space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <h3 className="text-sm font-semibold">Export Video (MP4)</h3>
          </div>
          {inTauri ? (
            effectiveConfig && (
              <span
                className="font-mono-readout rounded-[6px] border px-2 py-0.5 text-[11px]"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                }}
              >
                {effectiveConfig.encoder} · {effectiveConfig.tier}
              </span>
            )
          ) : (
            <span
              className="rounded-full border px-2.5 py-0.5 text-[10px] font-medium"
              style={{
                borderColor: "rgba(245, 158, 11, 0.45)",
                backgroundColor: "rgba(245, 158, 11, 0.12)",
                color: "#f59e0b",
              }}
            >
              {t("playground.desktopOnly")}
            </span>
          )}
        </div>

        {!inTauri && (
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {t("playground.mp4DesktopHint")}
          </p>
        )}

        <div className="flex flex-wrap gap-2 text-[11px] font-mono-readout" style={{ color: "var(--text-secondary)" }}>
          <span>Parts: {Math.max(1, edits.keep_ranges.length)}</span>
          <span>· Ratio: {edits.aspect_ratio}</span>
          <span>· Speed: {edits.speed}x</span>
          {edits.voice_enhance && <span>· Voice Polish ON</span>}
          {edits.blur_regions.length > 0 && <span>· Blurs: {edits.blur_regions.length}</span>}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="w-28">
            <label htmlFor="exp-start" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              Start (sec)
            </label>
            <input
              id="exp-start"
              type="number"
              step="0.1"
              min="0"
              value={startSec}
              onChange={(e) => onTrimChange(Math.max(0, Number(e.target.value) || 0), endSec)}
              className="field-input font-mono-readout min-h-[38px] w-full px-2.5 text-sm"
            />
          </div>

          <div className="w-28">
            <label htmlFor="exp-end" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              End (sec)
            </label>
            <input
              id="exp-end"
              type="number"
              step="0.1"
              min="0"
              value={endSec}
              onChange={(e) => onTrimChange(startSec, Math.max(startSec + 0.1, Number(e.target.value) || startSec + 0.1))}
              className="field-input font-mono-readout min-h-[38px] w-full px-2.5 text-sm"
            />
          </div>

          <div className="flex min-h-[38px] items-center gap-2.5 text-sm">
            <StudioSwitch
              id="exp-burn-switch"
              checked={burnSubtitles}
              disabled={!hasTranscript || exportingVideo}
              onCheckedChange={setBurnSubtitles}
            />
            <label htmlFor="exp-burn-switch">
              Burn styled subtitles (.ass · {getPresetMeta(subtitleStyle.preset).label} ·{" "}
              {SUBTITLE_ANIMATIONS.find((a) => a.id === subtitleStyle.animation)?.label ?? "Static"})
            </label>
          </div>
        </div>

        {!hasTranscript && (
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Add or transcribe captions in the Transcript tab to enable subtitle burn-in.
          </p>
        )}

        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[7px] border px-3 py-2 text-[11px]"
          style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}
        >
          <span className="font-mono-readout font-semibold">
            Final: {formatDuration(preflight.finalDurationMs)}
          </span>
          <span className="font-mono-readout" style={{ color: "var(--text-secondary)" }}>
            Est. ~{preflight.estimatedSizeMb} MB
          </span>
          <span className="font-mono-readout" style={{ color: "var(--text-secondary)" }}>
            {preflight.aspectRatio}
          </span>
          {preflight.activeEffects.map((fx) => (
            <span
              key={fx}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
            >
              {fx}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleVideoExport}
            disabled={!inTauri || busy || exportingVideo}
            className="btn-accent flex min-h-[40px] items-center gap-2 px-4 text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exportingVideo ? "Exporting MP4..." : "Export MP4"}
          </button>

          {exportingVideo && (
            <button
              type="button"
              onClick={handleCancel}
              className="control-surface flex min-h-[40px] items-center gap-1.5 px-3.5 text-sm font-medium"
              style={{ color: "var(--danger)" }}
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Cancel Export
            </button>
          )}
        </div>

        {exportingVideo && exportProgress && (
          <div className="space-y-1.5 pt-1" role="status" aria-live="polite">
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ transform: `scaleX(${Math.max(0.02, pct / 100)})` }}
              />
            </div>
            <div className="font-mono-readout flex flex-wrap justify-between gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
              <span>
                {Math.round(pct)}% · {formatDuration(exportProgress.current_ms)} /{" "}
                {formatDuration(exportProgress.total_ms)}
              </span>
              <span>
                {exportProgress.encoder}
                {exportProgress.speed ? ` · ${exportProgress.speed}` : ""}
              </span>
            </div>
          </div>
        )}

        {exportError && (
          <p role="alert" className="text-xs font-medium" style={{ color: "var(--danger)" }}>
            {exportError}
          </p>
        )}

        {exportOutput && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[7px] border p-3 text-xs" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-elevated)" }}>
            <div className="min-w-0 flex-1">
              <span className="font-medium" style={{ color: "var(--success)" }}>
                MP4 exported:
              </span>{" "}
              <span className="font-mono-readout break-all">{exportOutput}</span>
            </div>
            <button
              type="button"
              onClick={() => void onOpenPath(exportOutput)}
              className="control-surface flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-medium"
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Show File
            </button>
          </div>
        )}
      </section>

      <section aria-label="Export subtitle file" className="studio-card space-y-4 p-4">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
          <h3 className="text-sm font-semibold">Export Subtitle File</h3>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Subtitle format">
          {(
            [
              { id: "ass", label: ".ass (Styled Studio)" },
              { id: "srt", label: ".srt (2-Line Wrapped)" },
              { id: "vtt", label: ".vtt (WebVTT)" },
            ] as const
          ).map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              onClick={() => setSubFormat(fmt.id)}
              aria-pressed={subFormat === fmt.id}
              className={`min-h-[36px] px-3 text-xs font-medium ${
                subFormat === fmt.id ? "btn-accent" : "control-surface"
              }`}
            >
              {fmt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!hasTranscript || exportingSub || busy}
            onClick={() => void handleSubtitleExport(false)}
            className="btn-accent flex min-h-[38px] items-center gap-2 px-4 text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exportingSub
              ? "Exporting..."
              : inTauri
                ? `Quick Export .${subFormat}`
                : `Download .${subFormat}`}
          </button>

          {inTauri && (
            <button
              type="button"
              disabled={!hasTranscript || exportingSub || busy}
              onClick={() => void handleSubtitleExport(true)}
              className="control-surface min-h-[38px] px-4 text-sm font-medium"
            >
              Save As...
            </button>
          )}
        </div>

        {subProgress && exportingSub && (
          <p role="status" className="font-mono-readout text-xs" style={{ color: "var(--text-secondary)" }}>
            Formatting .{subProgress.format} subtitle file...
          </p>
        )}

        {subError && (
          <p role="alert" className="text-xs font-medium" style={{ color: "var(--danger)" }}>
            {subError}
          </p>
        )}

        {subOutput && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[7px] border p-3 text-xs" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-elevated)" }}>
            <div className="min-w-0 flex-1">
              <span className="font-medium" style={{ color: "var(--success)" }}>
                {inTauri ? "Subtitle exported:" : "Subtitle downloaded:"}
              </span>{" "}
              <span className="font-mono-readout break-all">{subOutput}</span>
            </div>
            {inTauri && (
              <button
                type="button"
                onClick={() => void onOpenPath(subOutput)}
                className="control-surface flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-medium"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Show File
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
