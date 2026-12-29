import {
  FolderUp,
  HelpCircle,
  Home,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Square,
  Sun,
  Video,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { setAppLanguage } from "../i18n";
import { formatDuration } from "../lib/format";
import type { EffectiveRuntimeConfig } from "../types/clip";
import { BrandMark } from "./BrandMark";
import { UiTooltip } from "./UiTooltip";

interface HeaderBarProps {
  theme: "dark" | "light";
  recording: boolean;
  elapsedMs: number;
  busyAction: boolean;
  recorderPanelOpen: boolean;
  sidebarOpen: boolean;
  desktopSidebarOpen: boolean;
  isHome: boolean;
  effectiveConfig: EffectiveRuntimeConfig | null;
  onToggleSidebar: () => void;
  onToggleDesktopSidebar: () => void;
  onGoHome: () => void;
  onToggleTheme: () => void;
  onOpenRecorderPanel: () => void;
  onStopRecording: () => void;
  onImportVideo: () => void;
  onOpenEnvironment: () => void;
  onOpenCommand: () => void;
  onStartTour: () => void;
}

export function HeaderBar({
  theme,
  recording,
  elapsedMs,
  busyAction,
  recorderPanelOpen,
  sidebarOpen,
  desktopSidebarOpen,
  isHome,
  effectiveConfig,
  onToggleSidebar,
  onToggleDesktopSidebar,
  onGoHome,
  onToggleTheme,
  onOpenRecorderPanel,
  onStopRecording,
  onImportVideo,
  onOpenEnvironment,
  onOpenCommand,
  onStartTour,
}: HeaderBarProps) {
  const { t, i18n } = useTranslation();
  const isId = i18n.language.startsWith("id");
  const isGpu = effectiveConfig?.whisper_device === "cuda" || (effectiveConfig && effectiveConfig.encoder !== "libx264");

  const settingsTooltipText = effectiveConfig
    ? `${t("header.settingsTooltip")} · ${effectiveConfig.tier.toUpperCase()} (${
        isGpu ? t("header.gpuReady") : t("header.cpuMode")
      })`
    : t("header.settingsTooltip");

  return (
    <header
      className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-2.5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-expanded={sidebarOpen}
          aria-controls="clip-library-rail"
          className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
          {t("header.clips")}
        </button>

        <UiTooltip label={t("header.toggleSidebar")}>
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            aria-label={t("header.toggleSidebar")}
            className="control-surface hidden h-[36px] w-[36px] items-center justify-center lg:flex"
          >
            {desktopSidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </UiTooltip>

        <UiTooltip label={t("header.homeTooltip")}>
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 rounded-[7px] px-1.5 py-1 transition-colors hover:bg-[var(--bg-elevated)]"
          >
            <BrandMark />
            <h1 className="text-base font-semibold tracking-tight">{t("app.title")}</h1>
          </button>
        </UiTooltip>

        <UiTooltip label={t("header.homeTooltip")}>
          <button
            type="button"
            onClick={onGoHome}
            aria-current={isHome ? "page" : undefined}
            className={`hidden min-h-[32px] items-center gap-1.5 px-2.5 text-xs font-medium sm:flex ${
              isHome ? "btn-accent" : "control-surface"
            }`}
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            {t("header.home")}
          </button>
        </UiTooltip>

        {recording && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-[6px] border px-2.5 py-1 text-xs font-medium"
            style={{
              borderColor: "var(--accent)",
              backgroundColor: "var(--bg-elevated)",
            }}
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--accent)" }}
              aria-hidden="true"
            />
            <span>{t("header.recording")}</span>
            <span className="font-mono-readout">{formatDuration(elapsedMs)}</span>
          </div>
        )}
      </div>

      <nav aria-label="Primary actions" className="flex flex-wrap items-center gap-1.5">
        {recording ? (
          <button
            type="button"
            onClick={onStopRecording}
            disabled={busyAction}
            className="btn-accent flex min-h-[36px] items-center gap-1.5 px-3.5 text-xs font-semibold"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {busyAction ? t("header.saving") : t("header.stopRecord")}
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenRecorderPanel}
            disabled={busyAction}
            aria-expanded={recorderPanelOpen}
            className="btn-accent flex min-h-[36px] items-center gap-1.5 px-3.5 text-xs font-semibold"
          >
            <Video className="h-3.5 w-3.5" aria-hidden="true" />
            {t("header.record")}
          </button>
        )}

        <button
          type="button"
          onClick={onImportVideo}
          disabled={busyAction || recording}
          className="control-surface flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium"
        >
          <FolderUp className="h-3.5 w-3.5" aria-hidden="true" />
          {t("header.import")}
        </button>

        <UiTooltip label={t("header.commandTooltip")} shortcut="Ctrl+K">
          <button
            type="button"
            onClick={onOpenCommand}
            aria-label={t("header.commandTooltip")}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-mono-readout hidden text-[10px] sm:inline" style={{ color: "var(--text-secondary)" }}>
              Ctrl+K
            </span>
          </button>
        </UiTooltip>

        <UiTooltip label={t("header.tourTooltip")}>
          <button
            type="button"
            onClick={onStartTour}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t("header.tour")}</span>
          </button>
        </UiTooltip>

        <UiTooltip label={settingsTooltipText}>
          <button
            data-tour="settings"
            type="button"
            onClick={onOpenEnvironment}
            className="control-surface flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("header.settings")}</span>
            {effectiveConfig && (
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: isGpu ? "var(--success)" : "#f59e0b" }}
              />
            )}
          </button>
        </UiTooltip>

        <UiTooltip label={isId ? "Switch to English" : "Ganti ke Bahasa Indonesia"}>
          <button
            type="button"
            onClick={() => setAppLanguage(isId ? "en" : "id")}
            className="control-surface font-mono-readout flex min-h-[36px] items-center px-2.5 text-[11px] font-semibold"
          >
            {isId ? "ID" : "EN"}
          </button>
        </UiTooltip>

        <UiTooltip label={theme === "dark" ? t("header.themeLight") : t("header.themeDark")}>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === "light"}
            aria-label={theme === "dark" ? t("header.themeLight") : t("header.themeDark")}
            className="control-surface flex h-[36px] w-[36px] items-center justify-center"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </UiTooltip>
      </nav>
    </header>
  );
}
