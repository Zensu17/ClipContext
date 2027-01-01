import { Cpu, Download, FolderOpen, RefreshCw, SlidersHorizontal, Sparkles, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { setAppLanguage } from "../i18n";
import {
  AI_PROVIDER_DEFAULTS,
  defaultAiSettings,
  loadAiSettings,
  saveAiSettings,
  type AiProviderId,
  type AiProviderSettings,
} from "../lib/aiAssistant";
import {
  deleteWhisperModel,
  downloadWhisperModel,
  listWhisperModels,
} from "../lib/tauri";
import type { EnvironmentStatus, PerformanceSettings, WhisperModelInfo } from "../types/clip";
import { StudioSwitch } from "./StudioControls";

interface EnvironmentDrawerProps {
  open: boolean;
  loading: boolean;
  savingSettings: boolean;
  error: string | null;
  env: EnvironmentStatus | null;
  inTauri: boolean;
  onRefresh: () => void;
  onSaveSettings: (settings: PerformanceSettings) => Promise<void>;
  onOpenDataDir: (path: string) => void;
  onChangeDataDir?: () => void;
  onClose: () => void;
}

const WHISPER_MODEL_OPTIONS = [
  { id: "auto", label: "Auto", desc: "Auto-selected for your hardware" },
  { id: "tiny", label: "tiny", desc: "Fastest (~75 MB · basic)" },
  { id: "base", label: "base", desc: "Light / Low-End (~145 MB)" },
  { id: "small", label: "small", desc: "Balanced (~480 MB)" },
  { id: "medium", label: "medium", desc: "High Accuracy (~1.5 GB)" },
  {
    id: "large-v3-turbo",
    label: "large-v3-turbo",
    desc: "Best Accuracy & Mixed Language (~1.6 GB)",
  },
];

function friendlyEncoderName(enc: string): string {
  switch (enc) {
    case "h264_nvenc":
      return "NVIDIA NVENC (Fast GPU)";
    case "h264_qsv":
      return "Intel QuickSync (GPU)";
    case "h264_amf":
      return "AMD AMF (GPU)";
    case "h264_mf":
      return "Windows Media Foundation (Universal GPU)";
    case "libx264":
      return "CPU x264 (Universal / Safe)";
    default:
      return enc;
  }
}

export function EnvironmentDrawer({
  open,
  loading,
  savingSettings,
  error,
  env,
  inTauri,
  onRefresh,
  onSaveSettings,
  onOpenDataDir,
  onChangeDataDir,
  onClose,
}: EnvironmentDrawerProps) {
  const { t, i18n } = useTranslation();
  const isId = i18n.language.startsWith("id");
  const [tab, setTab] = useState<"general" | "system">("general");
  const [aiSettings, setAiSettings] = useState<AiProviderSettings>(loadAiSettings);
  const [draft, setDraft] = useState<PerformanceSettings>({
    profile: "auto",
    video_encoder: "auto",
    whisper_model: "auto",
    whisper_device: "auto",
    reduced_effects: false,
  });
  const [saveMessage, setSaveMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [models, setModels] = useState<WhisperModelInfo[]>([]);
  const [busyModelId, setBusyModelId] = useState<string | null>(null);

  useEffect(() => {
    if (env?.settings) {
      setDraft(env.settings);
    }
  }, [env?.settings]);

  useEffect(() => {
    if (!open || !inTauri) return;
    let cancelled = false;
    void listWhisperModels()
      .then((list) => {
        if (!cancelled) setModels(list);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, inTauri]);

  const handleDownloadModel = async (modelId: string) => {
    setBusyModelId(modelId);
    try {
      const updated = await downloadWhisperModel(modelId);
      setModels(updated);
      onRefresh();
      toast.success(`Whisper "${modelId}" downloaded.`);
    } catch (err) {
      toast.error(String(err));
    } finally {
      setBusyModelId(null);
    }
  };

  const handleDeleteModel = async (modelId: string) => {
    setBusyModelId(modelId);
    try {
      const updated = await deleteWhisperModel(modelId);
      setModels(updated);
      onRefresh();
      toast.success(`Whisper "${modelId}" removed from cache.`);
    } catch (err) {
      toast.error(String(err));
    } finally {
      setBusyModelId(null);
    }
  };

  useEffect(() => {
    if (!open) return;
    setSaveMessage(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    try {
      await onSaveSettings(draft);
      setSaveMessage({ kind: "ok", text: t("settings.saved") });
    } catch (err) {
      setSaveMessage({ kind: "err", text: String(err) });
    }
  };

  const cachedModels = env?.hardware.cached_whisper_models ?? [];
  const cudaReady = Boolean(env?.hardware.cuda_whisper_ready);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="env-dialog-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(5, 8, 15, 0.68)", backdropFilter: "blur(4px)" }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="studio-card flex max-h-[88vh] w-full max-w-[640px] flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between gap-3 border-b px-5 py-3.5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="min-w-0">
                <h2 id="env-dialog-title" className="text-base font-semibold">
                  {t("settings.title")}
                </h2>
                {env && (
                  <p className="mt-0.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                    {env.hardware.logical_cores} core
                    {env.hardware.cpu_arch ? ` (${env.hardware.cpu_arch})` : ""} ·{" "}
                    {env.hardware.total_ram_gb.toFixed(1)} GB RAM ·{" "}
                    <span style={{ color: cudaReady ? "var(--success)" : "#f59e0b" }}>
                      {cudaReady ? t("header.gpuReady") : t("header.cpuMode")}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={!inTauri || loading}
                  className="control-surface flex min-h-[32px] items-center gap-1 px-2.5 text-xs font-medium"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
                  {t("settings.refresh")}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t("settings.close")}
                  className="control-surface flex h-8 w-8 items-center justify-center"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div
              className="flex gap-1.5 border-b px-5 py-2"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}
            >
              <button
                type="button"
                onClick={() => setTab("general")}
                className={`flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-medium ${
                  tab === "general" ? "btn-accent" : "control-surface"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                {t("settings.tabGeneral")}
              </button>
              <button
                type="button"
                onClick={() => setTab("system")}
                className={`flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-medium ${
                  tab === "system" ? "btn-accent" : "control-surface"
                }`}
              >
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                {t("settings.tabSystem")}
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 text-sm">
              {!inTauri && tab === "general" && (
                <div className="space-y-4">
                  <p
                    className="rounded-[7px] border px-3 py-2 text-xs"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {isId
                      ? "Mode Web Playground: Bahasa Aplikasi & AI Subtitle Assistant aktif langsung di browser. Profil hardware, FFmpeg, dan model Whisper lokal aktif di Desktop App."
                      : "Web Playground mode: App Language & AI Subtitle Assistant work right in the browser. Hardware profile, FFmpeg, and local Whisper models run in the Desktop App."}
                  </p>

                  <div>
                    <label htmlFor="web-app-language-select" className="mb-1 block text-xs font-semibold">
                      {isId ? "Bahasa Aplikasi" : "Application Language"}
                    </label>
                    <select
                      id="web-app-language-select"
                      value={isId ? "id" : "en"}
                      onChange={(e) => setAppLanguage(e.target.value === "id" ? "id" : "en")}
                      className="field-input min-h-[38px] w-full px-3 text-xs"
                    >
                      <option value="en">English (Default)</option>
                      <option value="id">Bahasa Indonesia</option>
                    </select>
                  </div>

                  <div
                    className="space-y-2.5 rounded-[8px] border p-3"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                      {isId
                        ? "AI Subtitle Assistant (Opsional · BYOK)"
                        : "AI Subtitle Assistant (Optional · BYOK)"}
                    </div>
                    <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                      {isId
                        ? "Key hanya tersimpan di browser perangkat Anda (localStorage)."
                        : "Your key stays in this browser only (localStorage)."}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <select
                        aria-label="AI Provider"
                        value={aiSettings.provider}
                        onChange={(e) => {
                          const next = e.target.value as AiProviderId;
                          const defaults = defaultAiSettings(next);
                          setAiSettings((prev) => ({
                            ...defaults,
                            apiKey: prev.provider === next ? prev.apiKey : "",
                          }));
                        }}
                        className="field-input min-h-[34px] w-full px-2.5 text-xs"
                      >
                        {(Object.keys(AI_PROVIDER_DEFAULTS) as AiProviderId[]).map((pid) => (
                          <option key={pid} value={pid}>
                            {AI_PROVIDER_DEFAULTS[pid].label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        aria-label="AI Model"
                        value={aiSettings.model}
                        onChange={(e) =>
                          setAiSettings((prev) => ({ ...prev, model: e.target.value }))
                        }
                        placeholder="Model ID"
                        className="field-input font-mono-readout min-h-[34px] w-full px-2.5 text-xs"
                      />
                    </div>

                    {AI_PROVIDER_DEFAULTS[aiSettings.provider].requiresKey && (
                      <input
                        type="password"
                        aria-label="AI API Key"
                        value={aiSettings.apiKey}
                        onChange={(e) =>
                          setAiSettings((prev) => ({ ...prev, apiKey: e.target.value }))
                        }
                        placeholder={
                          aiSettings.provider === "groq"
                            ? "gsk_..."
                            : aiSettings.provider === "openai"
                              ? "sk-..."
                              : "AIza..."
                        }
                        className="field-input font-mono-readout min-h-[34px] w-full px-2.5 text-xs"
                      />
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          saveAiSettings(aiSettings);
                          toast.success(
                            isId
                              ? "Pengaturan AI Assistant disimpan lokal."
                              : "AI Assistant settings saved locally.",
                          );
                        }}
                        className="control-surface min-h-[30px] px-3 text-[11px] font-medium"
                      >
                        {isId ? "Simpan AI Key" : "Save AI Key"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {!inTauri && tab === "system" && (
                <p style={{ color: "var(--text-secondary)" }}>
                  {t("settings.backendDesktopOnly")}{" "}
                  <span className="font-mono-readout">npm run tauri dev</span>.
                </p>
              )}

              {inTauri && loading && (
                <p style={{ color: "var(--text-secondary)" }}>{t("settings.detecting")}</p>
              )}

              {inTauri && !loading && error && (
                <div className="rounded-[7px] border p-3" style={{ borderColor: "var(--danger)" }}>
                  <p className="text-xs font-medium" style={{ color: "var(--danger)" }}>
                    {error}
                  </p>
                </div>
              )}

              {inTauri && !loading && !error && env && tab === "general" && (
                <form onSubmit={handleSave} className="space-y-4">
                  <div>
                    <label htmlFor="app-language-select" className="mb-1 block text-xs font-semibold">
                      {isId ? "Bahasa Aplikasi" : "Application Language"}
                    </label>
                    <select
                      id="app-language-select"
                      value={isId ? "id" : "en"}
                      onChange={(e) => setAppLanguage(e.target.value === "id" ? "id" : "en")}
                      className="field-input min-h-[38px] w-full px-3 text-xs"
                    >
                      <option value="en">English (Default)</option>
                      <option value="id">Bahasa Indonesia</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="perf-profile" className="mb-1 block text-xs font-semibold">
                      {t("settings.profileTier")}
                    </label>
                    <p className="mb-1.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                      {t("settings.profileHint")}
                    </p>
                    <select
                      id="perf-profile"
                      value={draft.profile}
                      onChange={(e) => setDraft((prev) => ({ ...prev, profile: e.target.value }))}
                      className="field-input min-h-[38px] w-full px-3 text-xs"
                    >
                      <option value="auto">
                        {t("settings.profileAuto")} ({env.hardware.recommended_tier})
                      </option>
                      <option value="eco">{t("settings.profileEco")}</option>
                      <option value="balanced">{t("settings.profileBalanced")}</option>
                      <option value="studio">{t("settings.profileStudio")}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="perf-whisper-model" className="mb-1 block text-xs font-semibold">
                      {t("settings.whisperModel")}
                    </label>
                    <p className="mb-1.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                      {t("settings.whisperModelHint")}
                    </p>
                    <select
                      id="perf-whisper-model"
                      value={draft.whisper_model}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, whisper_model: e.target.value }))
                      }
                      className="field-input min-h-[38px] w-full px-3 text-xs"
                    >
                      {WHISPER_MODEL_OPTIONS.map((m) => {
                        const isCached = cachedModels.includes(m.id);
                        return (
                          <option key={m.id} value={m.id}>
                            {m.label} — {m.desc}
                            {isCached ? ` [${t("settings.downloaded")}]` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {models.length > 0 && (
                    <div
                      className="space-y-2 rounded-[8px] border p-3"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">Whisper Model Manager</span>
                        <span className="text-[10px]" style={{ color: "var(--text-secondary)" }}>
                          {models.filter((m) => m.downloaded).length}/{models.length} cached
                        </span>
                      </div>

                      <ul className="space-y-1.5">
                        {models.map((m) => {
                          const isBusy = busyModelId === m.id;
                          const isActive = draft.whisper_model === m.id;
                          return (
                            <li
                              key={m.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-2.5 py-1.5 text-xs"
                              style={{
                                borderColor: isActive ? "var(--accent)" : "var(--border-subtle)",
                                backgroundColor: "var(--bg-elevated)",
                              }}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="font-mono-readout font-semibold">{m.label}</span>
                                <span
                                  className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                                  style={{
                                    backgroundColor: "var(--bg-canvas)",
                                    color: "var(--text-secondary)",
                                  }}
                                >
                                  {m.tier_hint}
                                </span>
                                <span
                                  className="font-mono-readout text-[10px]"
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {m.downloaded && m.disk_size_mb
                                    ? `${m.disk_size_mb} MB`
                                    : `~${m.approx_size_mb} MB`}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {m.downloaded ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDraft((prev) => ({ ...prev, whisper_model: m.id }))
                                      }
                                      className={`min-h-[26px] px-2 text-[11px] font-medium ${
                                        isActive ? "btn-accent" : "control-surface"
                                      }`}
                                    >
                                      {isActive ? "Selected" : "Use"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyModelId !== null}
                                      onClick={() => void handleDeleteModel(m.id)}
                                      aria-label={`Delete ${m.label} model`}
                                      className="control-surface flex h-[26px] w-[26px] items-center justify-center"
                                      style={{ color: "var(--danger)" }}
                                    >
                                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyModelId !== null}
                                    onClick={() => void handleDownloadModel(m.id)}
                                    className="control-surface flex min-h-[26px] items-center gap-1 px-2 text-[11px] font-medium"
                                  >
                                    <Download className="h-3 w-3" aria-hidden="true" />
                                    {isBusy ? "Downloading..." : "Download"}
                                  </button>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="perf-whisper-device" className="mb-1 block text-xs font-semibold">
                        {t("settings.whisperDevice")}
                      </label>
                      <select
                        id="perf-whisper-device"
                        value={draft.whisper_device}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, whisper_device: e.target.value }))
                        }
                        className="field-input min-h-[38px] w-full px-3 text-xs"
                      >
                        <option value="auto">{t("settings.deviceAuto")}</option>
                        <option value="cpu">{t("settings.deviceCpu")}</option>
                        <option value="cuda">{t("settings.deviceCuda")}</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="perf-encoder" className="mb-1 block text-xs font-semibold">
                        {t("settings.encoder")}
                      </label>
                      <select
                        id="perf-encoder"
                        value={draft.video_encoder}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, video_encoder: e.target.value }))
                        }
                        className="field-input min-h-[38px] w-full px-3 text-xs"
                      >
                        <option value="auto">
                          {t("settings.encoderAuto")} ({friendlyEncoderName(env.hardware.preferred_encoder)})
                        </option>
                        {env.hardware.available_encoders.map((enc) => (
                          <option key={enc} value={enc}>
                            {friendlyEncoderName(enc)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex min-h-[34px] items-center gap-2.5 rounded-[7px] border px-3 py-2 text-xs" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                    <StudioSwitch
                      id="reduced-effects-switch"
                      checked={draft.reduced_effects}
                      onCheckedChange={(checked) =>
                        setDraft((prev) => ({ ...prev, reduced_effects: checked }))
                      }
                    />
                    <label htmlFor="reduced-effects-switch">{t("settings.reducedEffects")}</label>
                  </div>

                  <div
                    className="space-y-2.5 rounded-[8px] border p-3"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                      {isId
                        ? "AI Subtitle Assistant (Opsional · BYOK)"
                        : "AI Subtitle Assistant (Optional · BYOK)"}
                    </div>
                    <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                      {isId
                        ? "Untuk transkrip cloud cepat (Groq/OpenAI), rapikan ejaan, terjemahkan subtitle, & isi catatan otomatis. Key hanya tersimpan di perangkat Anda."
                        : "Enables fast cloud transcription (Groq/OpenAI), 1-click caption polish, translation, and auto-notes. Your key stays on this device only."}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <select
                        aria-label="AI Provider"
                        value={aiSettings.provider}
                        onChange={(e) => {
                          const next = e.target.value as AiProviderId;
                          const defaults = defaultAiSettings(next);
                          setAiSettings((prev) => ({
                            ...defaults,
                            apiKey: prev.provider === next ? prev.apiKey : "",
                          }));
                        }}
                        className="field-input min-h-[34px] w-full px-2.5 text-xs"
                      >
                        {(Object.keys(AI_PROVIDER_DEFAULTS) as AiProviderId[]).map((pid) => (
                          <option key={pid} value={pid}>
                            {AI_PROVIDER_DEFAULTS[pid].label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        aria-label="AI Model"
                        value={aiSettings.model}
                        onChange={(e) =>
                          setAiSettings((prev) => ({ ...prev, model: e.target.value }))
                        }
                        placeholder="Model ID"
                        className="field-input font-mono-readout min-h-[34px] w-full px-2.5 text-xs"
                      />
                    </div>

                    {AI_PROVIDER_DEFAULTS[aiSettings.provider].requiresKey && (
                      <input
                        type="password"
                        aria-label="AI API Key"
                        value={aiSettings.apiKey}
                        onChange={(e) =>
                          setAiSettings((prev) => ({ ...prev, apiKey: e.target.value }))
                        }
                        placeholder={
                          aiSettings.provider === "groq"
                            ? "gsk_..."
                            : aiSettings.provider === "openai"
                              ? "sk-..."
                              : "AIza..."
                        }
                        className="field-input font-mono-readout min-h-[34px] w-full px-2.5 text-xs"
                      />
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          saveAiSettings(aiSettings);
                          toast.success(
                            isId
                              ? "Pengaturan AI Assistant disimpan lokal."
                              : "AI Assistant settings saved locally.",
                          );
                        }}
                        className="control-surface min-h-[30px] px-3 text-[11px] font-medium"
                      >
                        {isId ? "Simpan AI Key" : "Save AI Key"}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
                    {saveMessage ? (
                      <span
                        role={saveMessage.kind === "err" ? "alert" : "status"}
                        className="text-xs font-medium"
                        style={{
                          color: saveMessage.kind === "err" ? "var(--danger)" : "var(--success)",
                        }}
                      >
                        {saveMessage.text}
                      </span>
                    ) : (
                      <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                        {t("settings.activeSummary")}: {env.effective.tier} · {env.effective.whisper_model} ({env.effective.whisper_device})
                      </span>
                    )}

                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="btn-accent min-h-[36px] px-4 text-xs font-semibold"
                    >
                      {savingSettings ? t("settings.saving") : t("settings.save")}
                    </button>
                  </div>
                </form>
              )}

              {inTauri && !loading && !error && env && tab === "system" && (
                <dl className="space-y-3 text-xs">
                  <div className="rounded-[8px] border p-3" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                    <dt className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                      {t("settings.hwDetected")}
                    </dt>
                    <dd className="font-mono-readout mt-1">
                      {env.hardware.logical_cores} logical cores · {env.hardware.total_ram_gb.toFixed(1)} GB RAM · recommended: {env.hardware.recommended_tier}
                    </dd>
                    <dd className="font-mono-readout mt-0.5" style={{ color: "var(--text-secondary)" }}>
                      Encoders: {env.hardware.available_encoders.join(", ")}
                    </dd>
                    <dd className="font-mono-readout mt-0.5" style={{ color: "var(--text-secondary)" }}>
                      Cached models: {cachedModels.length > 0 ? cachedModels.join(", ") : "none"}
                    </dd>
                  </div>

                  <div className="rounded-[8px] border p-3" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                    <dt className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                      {t("settings.activeProfile")}
                    </dt>
                    <dd className="font-mono-readout mt-1">
                      {env.effective.tier} · {env.effective.encoder} · {env.effective.record_fps} fps
                      {env.effective.record_scale_height ? ` (max ${env.effective.record_scale_height}p)` : ""}
                      {" · "}Whisper {env.effective.whisper_model} ({env.effective.whisper_device}, beam {env.effective.whisper_beam_size})
                    </dd>
                  </div>

                  <div className="rounded-[8px] border p-3" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                    <dt className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                      {t("settings.ffmpeg")}
                    </dt>
                    <dd className="mt-1">
                      {env.ffmpeg.available ? (
                        <span style={{ color: "var(--success)" }}>
                          Ready ({env.ffmpeg.ffprobe_available ? "ffprobe ready" : "ffprobe missing"})
                        </span>
                      ) : (
                        <span style={{ color: "var(--danger)" }}>Not found in PATH</span>
                      )}
                      {env.ffmpeg.version && (
                        <p className="font-mono-readout mt-0.5 truncate text-[11px]" style={{ color: "var(--text-secondary)" }}>
                          {env.ffmpeg.version}
                        </p>
                      )}
                    </dd>
                  </div>

                  <div className="rounded-[8px] border p-3" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                    <dt className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                      {t("settings.audioDevices")}
                    </dt>
                    <dd className="mt-1">
                      {env.audio_devices.length > 0 ? (
                        <ul className="space-y-0.5">
                          {env.audio_devices.map((dev) => (
                            <li key={dev} className="font-mono-readout">
                              {dev}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span style={{ color: "var(--text-secondary)" }}>{t("settings.noMic")}</span>
                      )}
                    </dd>
                  </div>

                  <div className="rounded-[8px] border p-3" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                    <dt className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                      {t("settings.sttEngine")}
                    </dt>
                    <dd className="mt-1">
                      {env.stt.available ? (
                        <span style={{ color: "var(--success)" }}>Ready ({env.stt.engine_name})</span>
                      ) : (
                        <span style={{ color: "var(--text-secondary)" }}>{env.stt.install_hint}</span>
                      )}
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border p-3" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                    <div className="min-w-0 flex-1">
                      <dt className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                        {t("settings.dataDir")}
                      </dt>
                      <dd className="font-mono-readout mt-0.5 break-all">{env.data_dir}</dd>
                      <dd className="mt-1 text-[10px]" style={{ color: "var(--text-secondary)" }}>
                        {isId
                          ? "Berisi: clips/ (video), exports/ (hasil render), markdown/ (catatan AI), thumbs/ (thumbnail), clipcontext.db (pencarian)."
                          : "Contains: clips/ (videos), exports/ (renders), markdown/ (AI notes), thumbs/ (thumbnails), clipcontext.db (search index)."}
                      </dd>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {onChangeDataDir && (
                        <button
                          type="button"
                          onClick={onChangeDataDir}
                          className="control-surface flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-medium"
                        >
                          {isId ? "Ganti Folder" : "Change Folder"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenDataDir(env.data_dir)}
                        className="control-surface flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-medium"
                      >
                        <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("settings.openFolder")}
                      </button>
                    </div>
                  </div>
                </dl>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
