import {
  Cpu,
  FolderUp,
  Menu,
  Moon,
  Square,
  Sun,
  Video,
} from "lucide-react";
import { formatDuration } from "../lib/format";
import type { EffectiveRuntimeConfig } from "../types/clip";
import { BrandMark } from "./BrandMark";

interface HeaderBarProps {
  theme: "dark" | "light";
  recording: boolean;
  elapsedMs: number;
  busyAction: boolean;
  recorderPanelOpen: boolean;
  sidebarOpen: boolean;
  effectiveConfig: EffectiveRuntimeConfig | null;
  onToggleSidebar: () => void;
  onToggleTheme: () => void;
  onOpenRecorderPanel: () => void;
  onStopRecording: () => void;
  onImportVideo: () => void;
  onOpenEnvironment: () => void;
}

export function HeaderBar({
  theme,
  recording,
  elapsedMs,
  busyAction,
  recorderPanelOpen,
  sidebarOpen,
  effectiveConfig,
  onToggleSidebar,
  onToggleTheme,
  onOpenRecorderPanel,
  onStopRecording,
  onImportVideo,
  onOpenEnvironment,
}: HeaderBarProps) {
  return (
    <header
      className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-expanded={sidebarOpen}
          aria-controls="clip-library-rail"
          className="control-surface flex min-h-[40px] items-center gap-1.5 px-3 text-sm font-medium lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
          Clips
        </button>

        <div className="flex items-center gap-2.5">
          <BrandMark />
          <h1 className="text-base font-semibold tracking-tight">ClipContext</h1>
        </div>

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
            <span>Recording</span>
            <span className="font-mono-readout">{formatDuration(elapsedMs)}</span>
          </div>
        )}
      </div>

      <nav aria-label="Primary actions" className="flex flex-wrap items-center gap-2">
        {recording ? (
          <button
            type="button"
            onClick={onStopRecording}
            disabled={busyAction}
            className="btn-accent flex min-h-[38px] items-center gap-1.5 px-4 text-sm"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {busyAction ? "Saving..." : "Stop Recording"}
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenRecorderPanel}
            disabled={busyAction}
            aria-expanded={recorderPanelOpen}
            className="btn-accent flex min-h-[38px] items-center gap-1.5 px-4 text-sm"
          >
            <Video className="h-4 w-4" aria-hidden="true" />
            Record Screen
          </button>
        )}

        <button
          type="button"
          onClick={onImportVideo}
          disabled={busyAction || recording}
          className="control-surface flex min-h-[38px] items-center gap-1.5 px-3.5 text-sm font-medium"
        >
          <FolderUp className="h-4 w-4" aria-hidden="true" />
          Import
        </button>

        <button
          type="button"
          onClick={onOpenEnvironment}
          className="control-surface flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs font-medium"
        >
          <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
          {effectiveConfig ? (
            <span className="font-mono-readout">
              {effectiveConfig.tier} · {effectiveConfig.encoder}
            </span>
          ) : (
            <span>Environment</span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-pressed={theme === "light"}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          className="control-surface flex h-[38px] w-[38px] items-center justify-center"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </nav>
    </header>
  );
}
