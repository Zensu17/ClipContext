import {
  Cpu,
  Film,
  HelpCircle,
  Keyboard,
  Scissors,
  Sparkles,
  Subtitles,
  Upload,
  Video,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatDuration } from "../lib/format";
import { resolveAssetUrl } from "../lib/tauri";
import type { ClipSummary, EffectiveRuntimeConfig } from "../types/clip";

interface HomeDashboardProps {
  recentClips: ClipSummary[];
  effectiveConfig: EffectiveRuntimeConfig | null;
  isWebPlayground?: boolean;
  onLaunchDemo?: () => void;
  onSelectClip: (id: string) => void;
  onStartRecord: () => void;
  onImportVideo: () => void;
  onStartTour: () => void;
  onOpenShortcuts: () => void;
}

export function HomeDashboard({
  recentClips,
  effectiveConfig,
  isWebPlayground = false,
  onLaunchDemo,
  onSelectClip,
  onStartRecord,
  onImportVideo,
  onStartTour,
  onOpenShortcuts,
}: HomeDashboardProps) {
  const { t } = useTranslation();
  const isGpu =
    effectiveConfig?.whisper_device === "cuda" ||
    (effectiveConfig && effectiveConfig.encoder !== "libx264");

  return (
    <main className="flex flex-1 flex-col overflow-y-auto p-6 lg:p-10">
      <div className="mx-auto w-full max-w-4xl space-y-8">
        {/* Hero Header */}
        <section className="studio-card flex flex-col gap-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {t("onboarding.title")}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {t("onboarding.subtitle")}
              </p>
            </div>

            {effectiveConfig && (
              <div
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-secondary)",
                }}
              >
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="capitalize">{effectiveConfig.tier}</span>
                <span>·</span>
                <span style={{ color: isGpu ? "var(--success)" : "#f59e0b" }}>
                  {isGpu ? t("header.gpuReady") : t("header.cpuMode")}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isWebPlayground && onLaunchDemo && (
              <button
                type="button"
                onClick={onLaunchDemo}
                className="btn-accent flex min-h-[40px] items-center gap-2 px-4 text-xs font-semibold"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {t("playground.tryDemo")}
              </button>
            )}
            <button
              type="button"
              onClick={onStartRecord}
              className={`flex min-h-[40px] items-center gap-2 px-4 text-xs font-semibold ${
                isWebPlayground && onLaunchDemo ? "control-surface" : "btn-accent"
              }`}
            >
              <Video className="h-4 w-4" aria-hidden="true" />
              {t("header.record")}
            </button>
            <button
              type="button"
              onClick={onImportVideo}
              className="control-surface flex min-h-[40px] items-center gap-2 px-4 text-xs font-semibold"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {t("header.import")} Video
            </button>
            <button
              type="button"
              onClick={onStartTour}
              className="control-surface flex min-h-[40px] items-center gap-2 px-3.5 text-xs font-medium"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              {t("onboarding.startTour")}
            </button>
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="control-surface flex min-h-[40px] items-center gap-2 px-3.5 text-xs font-medium"
            >
              <Keyboard className="h-4 w-4" aria-hidden="true" />
              {t("onboarding.shortcuts")}
            </button>
          </div>
        </section>

        {/* Recent Clips Grid */}
        {recentClips.length > 0 && (
          <section aria-label={t("home.recentClips")} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{t("home.recentClips")}</h3>
              <span className="font-mono-readout text-xs" style={{ color: "var(--text-secondary)" }}>
                {recentClips.length} {t("home.totalClips")}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recentClips.map((item) => {
                const thumbUrl = resolveAssetUrl(item.thumb_path);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectClip(item.id)}
                    className="studio-card group overflow-hidden text-left transition-colors hover:border-[var(--accent)]"
                  >
                    <div
                      className="relative aspect-video w-full overflow-hidden border-b"
                      style={{
                        backgroundColor: "var(--bg-stage)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt=""
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <Film className="h-7 w-7 opacity-40" aria-hidden="true" />
                        </div>
                      )}
                      <span
                        className="font-mono-readout absolute right-2 bottom-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-white"
                      >
                        {formatDuration(item.duration_ms)}
                      </span>
                    </div>
                    <div className="space-y-1 p-3">
                      <p className="truncate text-sm font-semibold">{item.title}</p>
                      <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                        <span className="inline-flex items-center gap-1">
                          <Subtitles className="h-3 w-3" aria-hidden="true" />
                          {item.transcript_status}
                        </span>
                        <span style={{ color: "var(--accent)" }}>{t("home.openClip")} →</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 3-Step Quick-Start Cards */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="studio-card space-y-2 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--accent)" }}>
              <Video className="h-4 w-4" aria-hidden="true" />
              {t("onboarding.step1Title")}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {t("onboarding.step1Desc")}
            </p>
          </div>
          <div className="studio-card space-y-2 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--accent)" }}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {t("onboarding.step2Title")}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {t("onboarding.step2Desc")}
            </p>
          </div>
          <div className="studio-card space-y-2 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--accent)" }}>
              <Scissors className="h-4 w-4" aria-hidden="true" />
              {t("onboarding.step3Title")}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {t("onboarding.step3Desc")}
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
