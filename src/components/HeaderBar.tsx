import { formatDuration } from "../lib/format";
import { BrandMark } from "./BrandMark";

interface HeaderBarProps {
  theme: "dark" | "light";
  recording: boolean;
  elapsedMs: number;
  busyAction: boolean;
  recorderPanelOpen: boolean;
  sidebarOpen: boolean;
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
          className="control-surface min-h-[44px] px-3 text-sm font-medium lg:hidden"
        >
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
              className="inline-block h-2.5 w-2.5 rounded-full"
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
            className="btn-accent min-h-[44px] px-4 text-sm sm:min-h-[38px]"
          >
            {busyAction ? "Saving..." : "Stop Recording"}
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenRecorderPanel}
            disabled={busyAction}
            aria-expanded={recorderPanelOpen}
            className="btn-accent min-h-[44px] px-4 text-sm sm:min-h-[38px]"
          >
            Record Screen
          </button>
        )}

        <button
          type="button"
          onClick={onImportVideo}
          disabled={busyAction || recording}
          className="control-surface min-h-[44px] px-3.5 text-sm font-medium sm:min-h-[38px]"
        >
          Import Video
        </button>

        <button
          type="button"
          onClick={onOpenEnvironment}
          className="control-surface min-h-[44px] px-3.5 text-sm font-medium sm:min-h-[38px]"
        >
          Environment
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-pressed={theme === "light"}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          className="control-surface min-h-[44px] px-3.5 text-sm font-medium sm:min-h-[38px]"
        >
          {theme === "dark" ? "Light Theme" : "Dark Theme"}
        </button>
      </nav>
    </header>
  );
}
