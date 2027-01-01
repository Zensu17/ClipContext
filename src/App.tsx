import { getCurrentWindow } from "@tauri-apps/api/window";
import { Upload } from "lucide-react";
import { MotionConfig } from "motion/react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Group, Panel, Separator } from "react-resizable-panels";
import { Toaster, toast } from "sonner";
import { ClipSidebar } from "./components/ClipSidebar";
import { ClipWorkspace, type StudioTab } from "./components/ClipWorkspace";
import { EnvironmentDrawer } from "./components/EnvironmentDrawer";
import { FeatureGuideModal } from "./components/FeatureHelp";
import { HeaderBar } from "./components/HeaderBar";
import { LibrarySetupModal } from "./components/LibrarySetupModal";
import { RecorderPanel } from "./components/RecorderPanel";
import { ShortcutSheet } from "./components/ShortcutSheet";
import { RadixTooltip } from "./components/UiTooltip";
import { WebLandingPage } from "./components/WebLandingPage";
import { setAppLanguage } from "./i18n";
import { startClipContextTour } from "./lib/tour";
import { useEditorStore } from "./store/useEditorStore";

const CommandPalette = lazy(() => import("./components/CommandPalette"));
import {
  autoSplitTranscript,
  cancelExport,
  deleteClip,
  detectClipSilence,
  exportSubtitleFile,
  exportVideoClip,
  getAiContextText,
  getClip,
  getClipSubtitleStyle,
  getEnvironmentStatus,
  getLibrarySetupStatus,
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
  setLibraryDirectory,
  startRecording,
  stopRecording,
  transcribeClipLocal,
  updateClipEdits,
  updateClipMeta,
} from "./lib/tauri";
import {
  createDemoClip,
  DEMO_CLIP_ID,
  filterClipsClient,
  importBrowserVideoFile,
  pickBrowserFile,
  revokeBrowserClipUrls,
  startBrowserScreenRecording,
  type BrowserRecordingSession,
} from "./lib/webPlayground";
import {
  autoSplitSegmentsClient,
  formatAiContextClient,
  formatAssClient,
  formatSrtClient,
  formatVttClient,
  parseSrtText,
  remapSegmentsForEdits,
  triggerBrowserDownload,
} from "./lib/webSubtitles";
import {
  DEFAULT_SUBTITLE_STYLE,
  type ClipEditPlan,
  type ClipRecord,
  type ClipSummary,
  type EnvironmentStatus,
  type LibrarySetupStatus,
  type PerformanceSettings,
  type SubtitleStyle,
  type TranscriptSegment,
} from "./types/clip";

function readInitialTheme(): "dark" | "light" {
  try {
    const saved = localStorage.getItem("clipcontext-theme");
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function readInitialSubtitleStyle(): SubtitleStyle {
  try {
    const raw = localStorage.getItem("clipcontext-subtitle-style");
    if (!raw) return DEFAULT_SUBTITLE_STYLE;
    return { ...DEFAULT_SUBTITLE_STYLE, ...(JSON.parse(raw) as Partial<SubtitleStyle>) };
  } catch {
    return DEFAULT_SUBTITLE_STYLE;
  }
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return true;
    }
    return window.matchMedia("(min-width: 1024px)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isDesktop;
}

export function App() {
  const { t, i18n } = useTranslation();
  const inTauri = isTauriRuntime();
  const isDesktop = useIsDesktop();
  const selectedClipRef = useRef<ClipRecord | null>(null);
  const webRecorderRef = useRef<BrowserRecordingSession | null>(null);
  const [webClips, setWebClips] = useState<ClipRecord[]>(() =>
    inTauri ? [] : [createDemoClip()],
  );
  const [theme, setTheme] = useState<"dark" | "light">(readInitialTheme);
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>(readInitialSubtitleStyle);
  const [activeTab, setActiveTab] = useState<StudioTab>("transcript");
  const [commandOpen, setCommandOpen] = useState(false);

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
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(() => {
    try {
      return localStorage.getItem("clipcontext-sidebar") !== "closed";
    } catch {
      return true;
    }
  });
  const [draggingFile, setDraggingFile] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [webView, setWebView] = useState<"landing" | "playground">(() =>
    inTauri ? "playground" : "landing",
  );
  const [libraryStatus, setLibraryStatus] = useState<LibrarySetupStatus | null>(null);
  const [libraryModalOpen, setLibraryModalOpen] = useState(false);
  const [librarySaving, setLibrarySaving] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("clipcontext-theme", theme);
    } catch {
      // Ignore storage errors inside restricted webviews.
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem("clipcontext-subtitle-style", JSON.stringify(subtitleStyle));
    } catch {
      // Ignore storage errors.
    }
  }, [subtitleStyle]);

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
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        setSidebarMobileOpen(false);
        setShortcutsOpen(false);
        setCommandOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (!isTyping && e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    selectedClipRef.current = selectedClip;
  }, [selectedClip]);

  const refreshEnv = useCallback(
    async (forceRefresh = false) => {
      if (!inTauri) return;
      setEnvLoading(true);
      setEnvError(null);
      try {
        const status = await getEnvironmentStatus(forceRefresh);
        setEnv(status);
      } catch (err) {
        setEnvError(String(err));
      } finally {
        setEnvLoading(false);
      }
    },
    [inTauri],
  );

  const refreshClips = useCallback(
    async (query: string, tag: string | null, silent = false) => {
      if (!inTauri) {
        setListLoading(false);
        return;
      }
      if (!silent) {
        setListLoading(true);
        setListError(null);
      }
      try {
        const [filtered, full] = await Promise.all([
          listClips(query, tag ?? undefined),
          listClips(),
        ]);
        setClips(filtered);
        setAllClipsForTags(full);
      } catch (err) {
        if (!silent) setListError(String(err));
      } finally {
        if (!silent) setListLoading(false);
      }
    },
    [inTauri],
  );

  useEffect(() => {
    if (!inTauri) return;
    void getLibrarySetupStatus()
      .then((status) => {
        setLibraryStatus(status);
        if (!status.configured) {
          setLibraryModalOpen(true);
        }
      })
      .catch(() => undefined);
    void refreshEnv();
    void getRecordingStatus()
      .then((status) => {
        setRecording(status.recording);
        setRecordingStartedMs(status.started_at_ms);
      })
      .catch(() => undefined);
  }, [inTauri, refreshEnv]);

  useEffect(() => {
    if (inTauri) return;
    setClips(filterClipsClient(webClips, searchQuery, activeTag));
    setAllClipsForTags(filterClipsClient(webClips, "", null));
    setListLoading(false);
    if (selectedId) {
      const found = webClips.find((c) => c.id === selectedId) ?? null;
      setSelectedClip(found);
    }
  }, [inTauri, webClips, searchQuery, activeTag, selectedId]);

  useEffect(() => {
    if (!inTauri) return;
    const timer = window.setTimeout(() => {
      void refreshClips(searchQuery, activeTag);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [inTauri, searchQuery, activeTag, refreshClips]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedClip(null);
      return;
    }
    if (!inTauri) {
      const found = webClips.find((c) => c.id === selectedId) ?? null;
      setSelectedClip(found);
      setClipLoading(false);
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
    void getClipSubtitleStyle(selectedId)
      .then((sidecar) => {
        if (cancelled || !sidecar) return;
        setSubtitleStyle((prev) => {
          const merged = { ...prev, ...sidecar };
          return JSON.stringify(merged) === JSON.stringify(prev) ? prev : merged;
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [inTauri, selectedId]);

  useEffect(() => {
    if (!inTauri) return;
    const onFocus = () => {
      void refreshClips(searchQuery, activeTag, true);
      if (selectedId) {
        void getClip(selectedId)
          .then((record) => {
            if (!record) return;
            const prev = selectedClipRef.current;
            if (!prev || prev.id !== record.id || prev.updated_at !== record.updated_at) {
              setSelectedClip(record);
            }
          })
          .catch(() => undefined);
        void getClipSubtitleStyle(selectedId)
          .then((sidecar) => {
            if (!sidecar) return;
            setSubtitleStyle((prev) => {
              const merged = { ...prev, ...sidecar };
              return JSON.stringify(merged) === JSON.stringify(prev) ? prev : merged;
            });
          })
          .catch(() => undefined);
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [inTauri, refreshClips, searchQuery, activeTag, selectedId]);

  const handleStartRecording = async (title: string, tags: string, audioDevice: string | null) => {
    if (!inTauri) {
      setGlobalError(null);
      setBusyAction(true);
      try {
        const session = await startBrowserScreenRecording();
        webRecorderRef.current = session;
        setRecording(true);
        setRecordingStartedMs(Date.now());
        setRecorderOpen(false);
        toast.info("Browser screen recording started.");
      } catch (err) {
        const msg = String(err);
        setGlobalError(msg);
        toast.error("Could not start browser screen recording.");
      } finally {
        setBusyAction(false);
      }
      return;
    }
    setGlobalError(null);
    setBusyAction(true);
    try {
      const status = await startRecording(title, tags, audioDevice);
      setRecording(status.recording);
      setRecordingStartedMs(status.started_at_ms);
      setRecorderOpen(false);
      toast.info("Screen recording started.");
    } catch (err) {
      setGlobalError(String(err));
      toast.error("Failed to start recording.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleStopRecording = async () => {
    if (!inTauri) {
      const session = webRecorderRef.current;
      webRecorderRef.current = null;
      setRecording(false);
      setRecordingStartedMs(null);
      if (!session) return;
      setBusyAction(true);
      try {
        const file = await session.stop();
        const { clip } = await importBrowserVideoFile(file, undefined, "screen-recording");
        setWebClips((prev) => [clip, ...prev]);
        setSelectedId(clip.id);
        setSelectedClip(clip);
        toast.success("Browser recording added to playground.");
      } catch (err) {
        toast.error(String(err));
      } finally {
        setBusyAction(false);
      }
      return;
    }
    setGlobalError(null);
    setBusyAction(true);
    try {
      const clip = await stopRecording();
      setRecording(false);
      setRecordingStartedMs(null);
      setSelectedId(clip.id);
      setSelectedClip(clip);
      await refreshClips(searchQuery, activeTag);
      toast.success("Recording saved to library.");
    } catch (err) {
      setGlobalError(String(err));
      toast.error("Failed to stop recording.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleImportVideoPath = useCallback(
    async (sourcePath: string) => {
      if (!inTauri) return;
      setGlobalError(null);
      setBusyAction(true);
      try {
        const clip = await importVideo(sourcePath);
        setSelectedId(clip.id);
        setSelectedClip(clip);
        await refreshClips(searchQuery, activeTag);
        toast.success("Video imported.");
      } catch (err) {
        setGlobalError(String(err));
        toast.error("Failed to import video.");
      } finally {
        setBusyAction(false);
      }
    },
    [inTauri, refreshClips, searchQuery, activeTag],
  );

  useEffect(() => {
    if (!inTauri) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    const supported = /\.(mp4|mkv|mov|webm|avi)$/i;
    const supportedSub = /\.(srt|vtt)$/i;

    void getCurrentWindow()
      .onDragDropEvent((event) => {
        if (event.payload.type === "enter" || event.payload.type === "over") {
          setDraggingFile(true);
        } else if (event.payload.type === "leave") {
          setDraggingFile(false);
        } else if (event.payload.type === "drop") {
          setDraggingFile(false);
          const videoPath = event.payload.paths.find((p) => supported.test(p));
          const subPath = event.payload.paths.find((p) => supportedSub.test(p));
          if (videoPath) {
            void handleImportVideoPath(videoPath);
          } else if (subPath) {
            const active = selectedClipRef.current;
            if (!active) {
              toast.info("Open a clip first to drop an .srt/.vtt subtitle file.");
            } else {
              void importSrt(active.id, subPath)
                .then((updated) => {
                  setSelectedClip(updated);
                  toast.success("Imported subtitles from dropped file.");
                })
                .catch((err) => toast.error(String(err)));
            }
          } else {
            toast.info("Drop a video (.mp4, .mkv, .mov, .webm, .avi) or subtitle (.srt, .vtt) file.");
          }
        }
      })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [inTauri, handleImportVideoPath]);

  const handleImportBrowserFile = useCallback(async (file: File) => {
    setGlobalError(null);
    setBusyAction(true);
    try {
      const { clip } = await importBrowserVideoFile(file);
      setWebClips((prev) => [clip, ...prev]);
      setSelectedId(clip.id);
      setSelectedClip(clip);
      toast.success("Video loaded in Web Playground.");
    } catch (err) {
      setGlobalError(String(err));
      toast.error("Failed to load browser video.");
    } finally {
      setBusyAction(false);
    }
  }, []);

  useEffect(() => {
    if (inTauri) return;
    const supported = /\.(mp4|mkv|mov|webm|avi)$/i;
    const supportedSub = /\.(srt|vtt)$/i;
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setDraggingFile(true);
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.relatedTarget === null) setDraggingFile(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setDraggingFile(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      const videoFile = files.find((f) => supported.test(f.name));
      const subFile = files.find((f) => supportedSub.test(f.name));
      if (videoFile) {
        setWebView("playground");
        void handleImportBrowserFile(videoFile);
      } else if (subFile) {
        const active = selectedClipRef.current;
        if (!active) {
          toast.info("Open a clip first to drop an .srt/.vtt subtitle file.");
        } else {
          void subFile.text().then((raw) => {
            const parsed = parseSrtText(raw);
            if (parsed.length === 0) {
              toast.error("No valid captions found in dropped subtitle file.");
              return;
            }
            const now = new Date().toISOString();
            setWebClips((prev) =>
              prev.map((c) =>
                c.id === active.id
                  ? {
                      ...c,
                      transcript_segments: parsed,
                      transcript_text: parsed.map((s) => s.text).join(" "),
                      transcript_status: "manual",
                      updated_at: now,
                    }
                  : c,
              ),
            );
            toast.success(`Imported ${parsed.length} captions from dropped file.`);
          });
        }
      } else {
        toast.info("Drop a video (.mp4, .mkv, .mov, .webm, .avi) or subtitle (.srt, .vtt) file.");
      }
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [inTauri, handleImportBrowserFile]);

  const handleImportVideo = async () => {
    if (!inTauri) {
      const file = await pickBrowserFile("video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.mkv,.avi");
      if (!file) return;
      await handleImportBrowserFile(file);
      return;
    }
    setGlobalError(null);
    try {
      const picked = await pickVideoFile();
      if (!picked) return;
      await handleImportVideoPath(picked);
    } catch (err) {
      setGlobalError(String(err));
      toast.error("Failed to import video.");
    }
  };

  const handleSaveMeta = async (id: string, title: string, notes: string, tags: string) => {
    if (!inTauri) {
      const now = new Date().toISOString();
      setWebClips((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title, notes, tags, updated_at: now } : c)),
      );
      return;
    }
    setBusyAction(true);
    try {
      const updated = await updateClipMeta(id, title, notes, tags);
      setSelectedClip(updated);
      await refreshClips(searchQuery, activeTag);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveEdits = async (id: string, edits: ClipEditPlan) => {
    if (!inTauri) {
      const now = new Date().toISOString();
      setWebClips((prev) =>
        prev.map((c) => (c.id === id ? { ...c, edits, updated_at: now } : c)),
      );
      useEditorStore.getState().markSaved();
      return;
    }
    setBusyAction(true);
    try {
      const updated = await updateClipEdits(id, edits);
      setSelectedClip(updated);
      useEditorStore.getState().markSaved();
    } finally {
      setBusyAction(false);
    }
  };

  const handleDetectSilence = async (id: string, noiseDb: number, minSilenceSec: number) => {
    if (!inTauri) {
      throw new Error("FFmpeg silence detection is available in ClipContext Desktop.");
    }
    setBusyAction(true);
    try {
      return await detectClipSilence(id, noiseDb, minSilenceSec);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveTranscript = async (id: string, segments: TranscriptSegment[]) => {
    if (!inTauri) {
      const now = new Date().toISOString();
      const transcript_text = segments.map((s) => s.text).join(" ");
      setWebClips((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                transcript_segments: segments,
                transcript_text,
                transcript_status: segments.length > 0 ? "manual" : "none",
                updated_at: now,
              }
            : c,
        ),
      );
      return;
    }
    setBusyAction(true);
    try {
      const updated = await saveTranscript(id, segments);
      setSelectedClip(updated);
      await refreshClips(searchQuery, activeTag);
    } finally {
      setBusyAction(false);
    }
  };

  const handleAutoSplit = async (id: string, maxCharsPerLine: number) => {
    if (!inTauri) {
      const now = new Date().toISOString();
      setWebClips((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const nextSegs = autoSplitSegmentsClient(c.transcript_segments, maxCharsPerLine);
          return {
            ...c,
            transcript_segments: nextSegs,
            transcript_text: nextSegs.map((s) => s.text).join(" "),
            updated_at: now,
          };
        }),
      );
      return;
    }
    setBusyAction(true);
    try {
      const updated = await autoSplitTranscript(id, maxCharsPerLine);
      setSelectedClip(updated);
      await refreshClips(searchQuery, activeTag);
    } finally {
      setBusyAction(false);
    }
  };

  const handleImportSrt = async (id: string) => {
    if (!inTauri) {
      const file = await pickBrowserFile(".srt,.vtt,text/plain");
      if (!file) return;
      const raw = await file.text();
      const parsed = parseSrtText(raw);
      if (parsed.length === 0) {
        toast.error("No valid captions found in the selected subtitle file.");
        return;
      }
      const now = new Date().toISOString();
      setWebClips((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                transcript_segments: parsed,
                transcript_text: parsed.map((s) => s.text).join(" "),
                transcript_status: "manual",
                updated_at: now,
              }
            : c,
        ),
      );
      toast.success(`Imported ${parsed.length} caption segments.`);
      return;
    }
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

  const handleTranscribeLocal = async (
    id: string,
    language: string,
    initialPrompt: string,
  ) => {
    if (!inTauri) {
      throw new Error(
        "Local Whisper transcription runs in ClipContext Desktop. Use Import .srt, Add, or AI Polish here.",
      );
    }
    setBusyAction(true);
    try {
      const updated = await transcribeClipLocal(id, language, initialPrompt);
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
    style: SubtitleStyle,
    edits: ClipEditPlan,
  ) => {
    if (!inTauri) {
      throw new Error("MP4 rendering with FFmpeg runs in ClipContext Desktop.");
    }
    setBusyAction(true);
    try {
      if (useEditorStore.getState().dirty) {
        const updated = await updateClipEdits(id, edits);
        setSelectedClip(updated);
        useEditorStore.getState().markSaved();
      }
      return await exportVideoClip(id, startSec, endSec, burnSubtitles, style, edits);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCancelExport = async () => {
    if (!inTauri) return;
    await cancelExport();
  };

  const handleExportSubtitle = async (
    id: string,
    format: "srt" | "ass" | "vtt",
    style: SubtitleStyle,
    destinationPath: string | null,
    edits?: ClipEditPlan,
  ) => {
    if (!inTauri) {
      const clip = webClips.find((c) => c.id === id);
      if (!clip || clip.transcript_segments.length === 0) {
        throw new Error("Cannot export subtitles: clip has no transcript segments.");
      }
      const plan = edits ?? clip.edits;
      const speed = plan?.speed ?? 1.0;
      const keepRanges = plan?.keep_ranges ?? [];
      const remapped =
        keepRanges.length > 0 || Math.abs(speed - 1.0) >= 0.01
          ? remapSegmentsForEdits(clip.transcript_segments, keepRanges, speed)
          : clip.transcript_segments;
      const content =
        format === "ass"
          ? formatAssClient(remapped, style, plan?.aspect_ratio ?? "original")
          : format === "vtt"
            ? formatVttClient(remapped, style.max_chars_per_line)
            : formatSrtClient(remapped, style.max_chars_per_line);
      const slug =
        clip.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || "clip";
      const fileName = `${slug}.${format}`;
      triggerBrowserDownload(fileName, content, "text/plain;charset=utf-8");
      return fileName;
    }
    setBusyAction(true);
    try {
      return await exportSubtitleFile(id, format, style, destinationPath, edits);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyAiContext = async (id: string) => {
    if (!inTauri) {
      const clip = webClips.find((c) => c.id === id);
      if (!clip) return;
      await navigator.clipboard.writeText(formatAiContextClient(clip));
      return;
    }
    const text = await getAiContextText(id);
    await navigator.clipboard.writeText(text);
  };

  const handleOpenPath = async (path: string) => {
    if (!inTauri) {
      toast.info("Opening local folders requires ClipContext Desktop.");
      return;
    }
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
      toast.success(`Profile set to ${bundle.effective.tier} (${bundle.effective.encoder}).`);
    } finally {
      setEnvSaving(false);
    }
  };

  const handleDeleteClip = async (id: string) => {
    if (!inTauri) {
      const target = webClips.find((c) => c.id === id);
      if (target) revokeBrowserClipUrls(target);
      setWebClips((prev) => prev.filter((c) => c.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
        setSelectedClip(null);
      }
      toast.success("Clip removed from playground.");
      return;
    }
    setBusyAction(true);
    try {
      await deleteClip(id);
      if (selectedId === id) {
        setSelectedId(null);
        setSelectedClip(null);
      }
      await refreshClips(searchQuery, activeTag);
      toast.success("Clip deleted.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleLaunchDemo = () => {
    const existing = webClips.find((c) => c.id === DEMO_CLIP_ID);
    if (existing) {
      setSelectedId(existing.id);
      setSelectedClip(existing);
      return;
    }
    const fresh = createDemoClip();
    setWebClips((prev) => [fresh, ...prev]);
    setSelectedId(fresh.id);
    setSelectedClip(fresh);
  };

  const handleResetDemo = () => {
    webClips.forEach((c) => revokeBrowserClipUrls(c));
    const fresh = createDemoClip();
    setWebClips([fresh]);
    setSelectedId(fresh.id);
    setSelectedClip(fresh);
    setSearchQuery("");
    setActiveTag(null);
    toast.success("Demo playground reset.");
  };

  const handleStartTour = () => {
    void startClipContextTour(i18n.language.startsWith("id"), Boolean(selectedClip));
  };

  const handleSaveLibraryDir = async (newDir: string) => {
    setLibrarySaving(true);
    try {
      const next = await setLibraryDirectory(newDir);
      setLibraryStatus(next);
      setSelectedId(null);
      setSelectedClip(null);
      await refreshEnv(true);
      await refreshClips(searchQuery, activeTag);
    } finally {
      setLibrarySaving(false);
    }
  };

  const handleGoHome = () => {
    setSelectedId(null);
    setSelectedClip(null);
  };

  const handleToggleDesktopSidebar = () => {
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("clipcontext-sidebar", next ? "open" : "closed");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const sidebarNode = (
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
  );

  const workspaceNode = (
    <ClipWorkspace
      clip={selectedClip}
      loading={clipLoading}
      sttStatus={env?.stt ?? null}
      effectiveConfig={env?.effective ?? null}
      subtitleStyle={subtitleStyle}
      busy={busyAction}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onSubtitleStyleChange={setSubtitleStyle}
      onSaveMeta={handleSaveMeta}
      onSaveEdits={handleSaveEdits}
      onDetectSilence={handleDetectSilence}
      onSaveTranscript={handleSaveTranscript}
      onAutoSplit={handleAutoSplit}
      onImportSrt={handleImportSrt}
      onTranscribeLocal={handleTranscribeLocal}
      onExportVideo={handleExportVideo}
      onCancelExport={handleCancelExport}
      onExportSubtitle={handleExportSubtitle}
      onCopyAiContext={handleCopyAiContext}
      onOpenPath={handleOpenPath}
      onDeleteClip={handleDeleteClip}
      onStartRecord={() => setRecorderOpen(true)}
      onImportVideo={() => void handleImportVideo()}
      onOpenShortcuts={() => setShortcutsOpen(true)}
      onStartTour={handleStartTour}
      onGoHome={handleGoHome}
      recentClips={clips.slice(0, 6)}
      onSelectClip={setSelectedId}
      isWebPlayground={!inTauri}
      onLaunchDemo={handleLaunchDemo}
    />
  );

  if (!inTauri && webView === "landing") {
    return (
      <RadixTooltip.Provider delayDuration={300}>
        <MotionConfig reducedMotion="user">
          <WebLandingPage
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
            onLaunchPlayground={(openDemo) => {
              setWebView("playground");
              if (openDemo) handleLaunchDemo();
            }}
          />
          <Toaster theme={theme} position="bottom-right" richColors closeButton />
        </MotionConfig>
      </RadixTooltip.Provider>
    );
  }

  return (
    <RadixTooltip.Provider delayDuration={300}>
    <MotionConfig reducedMotion={env?.effective.reduced_effects ? "always" : "user"}>
      <div className="app-shell">
        <HeaderBar
          theme={theme}
          recording={recording}
          elapsedMs={elapsedMs}
          busyAction={busyAction}
          recorderPanelOpen={recorderOpen}
          sidebarOpen={sidebarMobileOpen}
          desktopSidebarOpen={desktopSidebarOpen}
          isHome={!selectedClip}
          effectiveConfig={env?.effective ?? null}
          onToggleSidebar={() => setSidebarMobileOpen((v) => !v)}
          onToggleDesktopSidebar={handleToggleDesktopSidebar}
          onGoHome={handleGoHome}
          onToggleTheme={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
          onOpenRecorderPanel={() => setRecorderOpen((v) => !v)}
          onStopRecording={handleStopRecording}
          onImportVideo={handleImportVideo}
          onOpenEnvironment={() => setEnvOpen(true)}
          onOpenCommand={() => setCommandOpen(true)}
          onStartTour={handleStartTour}
          onOpenGuide={() => setGuideOpen(true)}
        />

        {!inTauri && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <span>{t("playground.banner")}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWebView("landing")}
                className="control-surface min-h-[28px] px-2.5 text-[11px] font-medium"
              >
                ← Overview
              </button>
              <button
                type="button"
                onClick={handleLaunchDemo}
                className="btn-accent min-h-[28px] px-2.5 text-[11px] font-medium"
              >
                {t("playground.tryDemo")}
              </button>
              <button
                type="button"
                onClick={() => void handleImportVideo()}
                className="control-surface min-h-[28px] px-2.5 text-[11px] font-medium"
              >
                {t("playground.importLocal")}
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="control-surface min-h-[28px] px-2.5 text-[11px] font-medium"
              >
                {t("playground.resetDemo")}
              </button>
            </div>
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
              {t("app.dismiss")}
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

        {/* Single-mount responsive layout: NEVER mount sidebarNode/workspaceNode twice */}
        {isDesktop ? (
          <div className="flex min-h-0 flex-1">
            {desktopSidebarOpen ? (
              <Group orientation="horizontal" className="h-full w-full">
                <Panel defaultSize="24%" minSize="18%" maxSize="36%">
                  {sidebarNode}
                </Panel>
                <Separator
                  className="w-1.5 cursor-col-resize transition-colors hover:bg-[var(--accent)]"
                  style={{ backgroundColor: "transparent" }}
                />
                <Panel minSize="55%">
                  <div className="flex h-full min-h-0 flex-col">{workspaceNode}</div>
                </Panel>
              </Group>
            ) : (
              <div className="flex h-full min-h-0 w-full flex-col">{workspaceNode}</div>
            )}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            {sidebarNode}
            {workspaceNode}
          </div>
        )}

        <EnvironmentDrawer
          open={envOpen}
          loading={envLoading}
          savingSettings={envSaving}
          error={envError}
          env={env}
          inTauri={inTauri}
          onRefresh={() => void refreshEnv(true)}
          onSaveSettings={handleSavePerformanceSettings}
          onOpenDataDir={(dir) => void handleOpenPath(dir)}
          onChangeDataDir={() => {
            setEnvOpen(false);
            setLibraryModalOpen(true);
          }}
          onClose={() => setEnvOpen(false)}
        />

        <LibrarySetupModal
          open={libraryModalOpen && inTauri}
          status={libraryStatus}
          required={Boolean(libraryStatus && !libraryStatus.configured)}
          busy={librarySaving}
          onSaveDirectory={handleSaveLibraryDir}
          onClose={() => setLibraryModalOpen(false)}
        />

        <FeatureGuideModal
          open={guideOpen}
          onClose={() => setGuideOpen(false)}
          onStartTour={() => {
            setGuideOpen(false);
            handleStartTour();
          }}
        />

        <ShortcutSheet open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

        {commandOpen && (
          <Suspense fallback={null}>
            <CommandPalette
              open={commandOpen}
              onOpenChange={setCommandOpen}
              actions={{
                hasClip: Boolean(selectedClip),
                onGoHome: handleGoHome,
                onRecord: () => setRecorderOpen(true),
                onImport: () => void handleImportVideo(),
                onStartTour: handleStartTour,
                onOpenSettings: () => setEnvOpen(true),
                onOpenShortcuts: () => setShortcutsOpen(true),
                onToggleTheme: () => setTheme((prev) => (prev === "dark" ? "light" : "dark")),
                onToggleLang: () =>
                  setAppLanguage(i18n.language.startsWith("id") ? "en" : "id"),
                onCopyAiContext: () => {
                  if (selectedClip) void handleCopyAiContext(selectedClip.id);
                },
                onSwitchTab: setActiveTab,
                onSetAspect: (ratio) => {
                  const st = useEditorStore.getState();
                  st.commitEdits({ ...st.edits, aspect_ratio: ratio });
                  toast.success(`Aspect ratio: ${ratio}`);
                },
              }}
            />
          </Suspense>
        )}

        {draggingFile && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-6"
            style={{ backgroundColor: "rgba(5, 8, 15, 0.72)", backdropFilter: "blur(4px)" }}
          >
            <div
              className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-10 py-8 text-center"
              style={{
                borderColor: "var(--accent)",
                backgroundColor: "var(--bg-elevated)",
              }}
            >
              <Upload className="h-8 w-8" style={{ color: "var(--accent)" }} />
              <p className="text-base font-semibold">Drop video to import into ClipContext</p>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Supports .mp4, .mkv, .mov, .webm, and .avi
              </p>
            </div>
          </div>
        )}

        <Toaster theme={theme} position="bottom-right" richColors closeButton />
      </div>
    </MotionConfig>
    </RadixTooltip.Provider>
  );
}
