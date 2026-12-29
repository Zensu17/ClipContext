import { useEffect, useRef, useState } from "react";
import type { EnvironmentStatus, PerformanceSettings } from "../types/clip";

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
  onClose: () => void;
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
  onClose,
}: EnvironmentDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const [draft, setDraft] = useState<PerformanceSettings>({
    profile: "auto",
    video_encoder: "auto",
    whisper_model: "auto",
    whisper_device: "auto",
    reduced_effects: false,
  });
  const [saveMessage, setSaveMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (env?.settings) {
      setDraft(env.settings);
    }
  }, [env?.settings]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      triggerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setSaveMessage(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      triggerRef.current?.focus();
    }
  }, [open]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    try {
      await onSaveSettings(draft);
      setSaveMessage({ kind: "ok", text: "Performance settings saved." });
    } catch (err) {
      setSaveMessage({ kind: "err", text: String(err) });
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (open) onClose();
      }}
      aria-labelledby="env-dialog-title"
      className="m-auto max-h-[90vh] w-[min(94vw,600px)] overflow-y-auto rounded-[10px] border p-5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-control)",
        color: "var(--text-primary)",
      }}
    >
      <div className="flex items-center justify-between gap-4 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
        <h2 id="env-dialog-title" className="text-base font-semibold">
          Environment & Performance
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={!inTauri || loading}
            className="control-surface min-h-[36px] px-3 text-xs font-medium"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={onClose}
            className="control-surface min-h-[36px] px-3 text-xs font-medium"
          >
            Close
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-5 text-sm">
        {!inTauri && (
          <p style={{ color: "var(--text-secondary)" }}>
            Desktop backend checks are unavailable in a browser preview. Launch with{" "}
            <span className="font-mono-readout">npm run tauri dev</span> to inspect hardware,
            FFmpeg, audio devices, and performance settings.
          </p>
        )}

        {inTauri && loading && (
          <p style={{ color: "var(--text-secondary)" }}>Detecting local hardware and tools...</p>
        )}

        {inTauri && !loading && error && (
          <div className="rounded-[6px] border p-3" style={{ borderColor: "var(--danger)" }}>
            <p className="font-medium" style={{ color: "var(--danger)" }}>
              Environment check failed
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              {error}
            </p>
          </div>
        )}

        {inTauri && !loading && !error && env && (
          <>
            <dl className="space-y-3">
              <div>
                <dt className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Detected hardware
                </dt>
                <dd className="font-mono-readout mt-0.5 text-xs">
                  {env.hardware.logical_cores} logical cores · {env.hardware.total_ram_gb.toFixed(1)}{" "}
                  GB RAM · recommended: {env.hardware.recommended_tier}
                </dd>
                <dd className="font-mono-readout mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                  Verified encoders: {env.hardware.available_encoders.join(", ")}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Active runtime profile
                </dt>
                <dd className="font-mono-readout mt-0.5 text-xs">
                  {env.effective.tier} · {env.effective.encoder} · {env.effective.record_fps} fps
                  {env.effective.record_scale_height
                    ? ` (max ${env.effective.record_scale_height}p)`
                    : ""}
                  {" · "}Whisper {env.effective.whisper_model} ({env.effective.whisper_device}, beam{" "}
                  {env.effective.whisper_beam_size})
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  FFmpeg
                </dt>
                <dd className="mt-0.5">
                  {env.ffmpeg.available ? (
                    <span>
                      Ready ({env.ffmpeg.ffprobe_available ? "ffprobe ready" : "ffprobe missing"})
                    </span>
                  ) : (
                    <span style={{ color: "var(--danger)" }}>Not found in PATH</span>
                  )}
                  {env.ffmpeg.version && (
                    <p className="font-mono-readout mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                      {env.ffmpeg.version}
                    </p>
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Audio input devices (DirectShow)
                </dt>
                <dd className="mt-0.5">
                  {env.audio_devices.length > 0 ? (
                    <ul className="space-y-0.5">
                      {env.audio_devices.map((dev) => (
                        <li key={dev} className="font-mono-readout text-xs">
                          {dev}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span style={{ color: "var(--text-secondary)" }}>
                      No microphone detected. Screen-only capture remains available.
                    </span>
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Local transcription engine
                </dt>
                <dd className="mt-0.5">
                  {env.stt.available ? (
                    <span>Ready ({env.stt.engine_name})</span>
                  ) : (
                    <div>
                      <span style={{ color: "var(--text-secondary)" }}>Not installed</span>
                      <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                        {env.stt.install_hint}
                      </p>
                    </div>
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Local library directory
                </dt>
                <dd className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-readout break-all text-xs">{env.data_dir}</span>
                  <button
                    type="button"
                    onClick={() => onOpenDataDir(env.data_dir)}
                    className="control-surface min-h-[34px] px-3 text-xs font-medium"
                  >
                    Open Folder
                  </button>
                </dd>
              </div>
            </dl>

            <form
              onSubmit={handleSave}
              className="space-y-3 border-t pt-4"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <h3 className="text-sm font-semibold">Performance Profile</h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="perf-profile" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Profile tier
                  </label>
                  <select
                    id="perf-profile"
                    value={draft.profile}
                    onChange={(e) => setDraft((prev) => ({ ...prev, profile: e.target.value }))}
                    className="field-input min-h-[38px] w-full px-2.5 text-sm"
                  >
                    <option value="auto">Auto ({env.hardware.recommended_tier})</option>
                    <option value="eco">Low-End / Eco (24 fps, 720p cap)</option>
                    <option value="balanced">Balanced (30 fps)</option>
                    <option value="studio">High-End / Studio (up to 60 fps)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="perf-encoder" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Video encoder
                  </label>
                  <select
                    id="perf-encoder"
                    value={draft.video_encoder}
                    onChange={(e) => setDraft((prev) => ({ ...prev, video_encoder: e.target.value }))}
                    className="field-input min-h-[38px] w-full px-2.5 text-sm"
                  >
                    <option value="auto">Auto ({env.hardware.preferred_encoder})</option>
                    {env.hardware.available_encoders.map((enc) => (
                      <option key={enc} value={enc}>
                        {enc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="perf-whisper-model" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Whisper model
                  </label>
                  <select
                    id="perf-whisper-model"
                    value={draft.whisper_model}
                    onChange={(e) => setDraft((prev) => ({ ...prev, whisper_model: e.target.value }))}
                    className="field-input min-h-[38px] w-full px-2.5 text-sm"
                  >
                    <option value="auto">Auto</option>
                    <option value="tiny">tiny (fastest)</option>
                    <option value="base">base (low-end friendly)</option>
                    <option value="small">small (balanced accuracy)</option>
                    <option value="medium">medium (high-end accuracy)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="perf-whisper-device" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Whisper device
                  </label>
                  <select
                    id="perf-whisper-device"
                    value={draft.whisper_device}
                    onChange={(e) => setDraft((prev) => ({ ...prev, whisper_device: e.target.value }))}
                    className="field-input min-h-[38px] w-full px-2.5 text-sm"
                  >
                    <option value="auto">Auto (CPU safe default)</option>
                    <option value="cpu">CPU (int8)</option>
                    <option value="cuda">CUDA (requires cuBLAS 12)</option>
                  </select>
                </div>
              </div>

              <label className="flex min-h-[34px] items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.reduced_effects}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, reduced_effects: e.target.checked }))
                  }
                  className="h-4 w-4"
                />
                <span>Reduce UI animations and visual effects</span>
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="btn-accent min-h-[38px] px-4 text-sm"
                >
                  {savingSettings ? "Saving..." : "Save Performance Settings"}
                </button>
                {saveMessage && (
                  <span
                    role={saveMessage.kind === "err" ? "alert" : "status"}
                    className="text-xs font-medium"
                    style={{
                      color: saveMessage.kind === "err" ? "var(--danger)" : "var(--success)",
                    }}
                  >
                    {saveMessage.text}
                  </span>
                )}
              </div>
            </form>
          </>
        )}
      </div>
    </dialog>
  );
}
