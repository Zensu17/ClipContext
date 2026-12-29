import { useCallback, useEffect, useState } from "react";
import { ClipSidebar } from "./components/ClipSidebar";
import { ClipWorkspace } from "./components/ClipWorkspace";
import { EnvironmentDrawer } from "./components/EnvironmentDrawer";
import { HeaderBar } from "./components/HeaderBar";
import { RecorderPanel } from "./components/RecorderPanel";
import {
  deleteClip,
  exportVideoClip,
  getAiContextText,
  getClip,
  getEnvironmentStatus,
  getRecordingStatus,
  importSrt,
  importVideo,
  isTauriRuntime,
  listClips,
  openPathInExplorer,
  pickSrtFile,
  pickVideoFile,
  savePerformanceSettings,
  saveTranscript,
  startRecording,
  stopRecording,
  transcribeClipLocal,
  updateClipMeta,
} from "./lib/tauri";
import type {
  ClipRecord,
  ClipSummary,
  EnvironmentStatus,
  PerformanceSettings,
  TranscriptSegment,
} from "./types/clip";

function readInitialTheme(): "dark" | "light" {
  try {
    const saved = localStorage.getItem("clipcontext-theme");
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function App() {
  const inTauri = isTauriRuntime();
  const [theme, setTheme] = useState<"dark" | "light">(readInitialTheme);
  const [clips, setClips] = useState<ClipSummary[]>([]);
  const [allClipsForTags, setAllClipsForTags] = useState<ClipSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedClip, setSelectedClip] = useState<ClipRecord | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(inTauri);
  const [listError, setListError] = useState<string | null>(null);
  const [clipLoading, setClipLoading] = useState(false);

  const [env, setEnv] = useState<EnvironmentStatus | null>(null);
  const [envLoading, setEnvLoading] = useState(false);
  const [envSaving, setEnvSaving] = useState(false);
  const [envError, setEnvError] = useState<string | null>(null);
  const [envOpen, setEnvOpen] = useState(false);

  const [recorderOpen, setRecorderOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingStartedMs, setRecordingStartedMs] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  const [busyAction, setBusyAction] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("clipcontext-theme", theme);
    } catch {
      // Ignore storage quota errors inside restricted webviews.
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-reduced-effects",
      env?.effective.reduced_effects ? "true" : "false",
    );
  }, [env?.effective.reduced_effects]);

  useEffect(() => {
    if (!recording || recordingStartedMs === null) {
      setElapsedMs(0);
      return;
    }
    const tick = () => setElapsedMs(Math.max(0, Date.now() - recordingStartedMs));
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [recording, recordingStartedMs]);

  useEffect(() => {
    if (!sidebarMobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarMobileOpen]);

  const refreshEnv = useCallback(async () => {
    if (!inTauri) return;
    setEnvLoading(true);
    setEnvError(null);
    try {
      const status = await getEnvironmentStatus();
      setEnv(status);
    } catch (err) {
      setEnvError(String(err));
    } finally {
      setEnvLoading(false);
    }
  }, [inTauri]);

  const refreshClips = useCallback(
    async (query: string, tag: string | null) => {
      if (!inTauri) {
        setListLoading(false);
        return;
      }
      setListLoading(true);
      setListError(null);
      try {
        const [filtered, full] = await Promise.all([
          listClips(query, tag ?? undefined),
          listClips(),
        ]);
        setClips(filtered);
        setAllClipsForTags(full);
      } catch (err) {
        setListError(String(err));
      } finally {
        setListLoading(false);
      }
    },
    [inTauri],
  );

  useEffect(() => {
    if (!inTauri) return;
    void refreshEnv();
    void getRecordingStatus()
      .then((status) => {
        setRecording(status.recording);
        setRecordingStartedMs(status.started_at_ms);
      })
      .catch(() => undefined);
  }, [inTauri, refreshEnv]);

  useEffect(() => {
    if (!inTauri) return;
    const timer = window.setTimeout(() => {
      void refreshClips(searchQuery, activeTag);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [inTauri, searchQuery, activeTag, refreshClips]);

  useEffect(() => {
    if (!inTauri || !selectedId) {
      setSelectedClip(null);
      return;
    }
    let cancelled = false;
    setClipLoading(true);
    void getClip(selectedId)
      .then((record) => {
        if (!cancelled) setSelectedClip(record);
      })
      .catch((err) => {
        if (!cancelled) setGlobalError(String(err));
      })
      .finally(() => {
        if (!cancelled) setClipLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [inTauri, selectedId]);

  const handleStartRecording = async (title: string, tags: string, audioDevice: string | null) => {
    if (!inTauri) {
      setGlobalError("Screen recording requires launching ClipContext via npm run tauri dev.");
      return;
    }
    setGlobalError(null);
    setBusyAction(true);
    try {
      const status = await startRecording(title, tags, audioDevice);
      setRecording(status.recording);
      setRecordingStartedMs(status.started_at_ms);
      setRecorderOpen(false);
    } catch (err) {
      setGlobalError(String(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleStopRecording = async () => {
    setGlobalError(null);
    setBusyAction(true);
    try {
      const clip = await stopRecording();
      setRecording(false);
      setRecordingStartedMs(null);
      setSelectedId(clip.id);
      setSelectedClip(clip);
      await refreshClips(searchQuery, activeTag);
    } catch (err) {
      setGlobalError(String(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleImportVideo = async () => {
    if (!inTauri) {
      setGlobalError("Video import requires launching ClipContext via npm run tauri dev.");
      return;
    }
    setGlobalError(null);
    try {
      const picked = await pickVideoFile();
      if (!picked) return;
      setBusyAction(true);
      const clip = await importVideo(picked);
      setSelectedId(clip.id);
      setSelectedClip(clip);
      await refreshClips(searchQuery, activeTag);
    } catch (err) {
      setGlobalError(String(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveMeta = async (id: string, title: string, notes: string, tags: string) => {
    setBusyAction(true);
    try {
      const updated = await updateClipMeta(id, title, notes, tags);
      setSelectedClip(updated);
      await refreshClips(searchQuery, activeTag);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveTranscript = async (id: string, segments: TranscriptSegment[]) => {
    setBusyAction(true);
    try {
      const updated = await saveTranscript(id, segments);
      setSelectedClip(updated);
      await refreshClips(searchQuery, activeTag);
    } finally {
      setBusyAction(false);
    }
  };

  const handleImportSrt = async (id: string) => {
    const picked = await pickSrtFile();
    if (!picked) return;
    setBusyAction(true);
    try {
      const updated = await importSrt(id, picked);
      setSelectedClip(updated);
      await refreshClips(searchQuery, activeTag);
    } finally {
      setBusyAction(false);
    }
  };

  const handleTranscribeLocal = async (id: string, language: string) => {
    setBusyAction(true);
    try {
      const updated = await transcribeClipLocal(id, language);
      setSelectedClip(updated);
      await refreshClips(searchQuery, activeTag);
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportVideo = async (
    id: string,
    startSec: number,
    endSec: number | null,
    burnSubtitles: boolean,
  ) => {
    setBusyAction(true);
    try {
      return await exportVideoClip(id, startSec, endSec, burnSubtitles);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyAiContext = async (id: string) => {
    const text = await getAiContextText(id);
    await navigator.clipboard.writeText(text);
  };

  const handleOpenPath = async (path: string) => {
    setGlobalError(null);
    try {
      await openPathInExplorer(path);
    } catch (err) {
      setGlobalError(String(err));
    }
  };

  const handleSavePerformanceSettings = async (settings: PerformanceSettings) => {
    setEnvSaving(true);
    try {
      const bundle = await savePerformanceSettings(settings);
      setEnv((prev) =>
        prev
          ? {
              ...prev,
              hardware: bundle.hardware,
              settings: bundle.settings,
              effective: bundle.effective,
            }
          : prev,
      );
    } finally {
      setEnvSaving(false);
    }
  };

  const handleDeleteClip = async (id: string) => {
    setBusyAction(true);
    try {
      await deleteClip(id);
      if (selectedId === id) {
        setSelectedId(null);
        setSelectedClip(null);
      }
      await refreshClips(searchQuery, activeTag);
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="app-shell">
      <HeaderBar
        theme={theme}
        recording={recording}
        elapsedMs={elapsedMs}
        busyAction={busyAction}
        recorderPanelOpen={recorderOpen}
        sidebarOpen={sidebarMobileOpen}
        onToggleSidebar={() => setSidebarMobileOpen((v) => !v)}
        onToggleTheme={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
        onOpenRecorderPanel={() => setRecorderOpen((v) => !v)}
        onStopRecording={handleStopRecording}
        onImportVideo={handleImportVideo}
        onOpenEnvironment={() => setEnvOpen(true)}
      />

      {!inTauri && (
        <div
          role="status"
          className="border-b px-4 py-2 text-xs"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          Browser preview mode: native recording, SQLite search, and FFmpeg exports require running{" "}
          <span className="font-mono-readout">npm run tauri dev</span>.
        </div>
      )}

      {globalError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b px-4 py-2 text-xs"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--danger)",
          }}
        >
          <span style={{ color: "var(--danger)" }}>{globalError}</span>
          <button
            type="button"
            onClick={() => setGlobalError(null)}
            className="control-surface min-h-[28px] px-2.5 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      <RecorderPanel
        open={recorderOpen && !recording}
        audioDevices={env?.audio_devices ?? []}
        busy={busyAction}
        onStart={handleStartRecording}
        onCancel={() => setRecorderOpen(false)}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <ClipSidebar
          clips={clips}
          allClipsForTags={allClipsForTags}
          selectedId={selectedId}
          searchQuery={searchQuery}
          activeTag={activeTag}
          loading={listLoading}
          error={listError}
          openMobile={sidebarMobileOpen}
          onSearchChange={setSearchQuery}
          onTagSelect={setActiveTag}
          onSelectClip={setSelectedId}
          onRetry={() => void refreshClips(searchQuery, activeTag)}
          onClearFilters={() => {
            setSearchQuery("");
            setActiveTag(null);
          }}
          onStartRecord={() => setRecorderOpen(true)}
          onImportVideo={handleImportVideo}
          onCloseMobile={() => setSidebarMobileOpen(false)}
        />

        <ClipWorkspace
          clip={selectedClip}
          loading={clipLoading}
          sttStatus={env?.stt ?? null}
          busy={busyAction}
          onSaveMeta={handleSaveMeta}
          onSaveTranscript={handleSaveTranscript}
          onImportSrt={handleImportSrt}
          onTranscribeLocal={handleTranscribeLocal}
          onExportVideo={handleExportVideo}
          onCopyAiContext={handleCopyAiContext}
          onOpenPath={handleOpenPath}
          onDeleteClip={handleDeleteClip}
        />
      </div>

      <EnvironmentDrawer
        open={envOpen}
        loading={envLoading}
        savingSettings={envSaving}
        error={envError}
        env={env}
        inTauri={inTauri}
        onRefresh={() => void refreshEnv()}
        onSaveSettings={handleSavePerformanceSettings}
        onOpenDataDir={(dir) => void handleOpenPath(dir)}
        onClose={() => setEnvOpen(false)}
      />
    </div>
  );
}
