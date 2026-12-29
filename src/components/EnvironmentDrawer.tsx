import { useEffect, useRef } from "react";
import type { EnvironmentStatus } from "../types/clip";

interface EnvironmentDrawerProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  env: EnvironmentStatus | null;
  inTauri: boolean;
  onRefresh: () => void;
  onOpenDataDir: (path: string) => void;
  onClose: () => void;
}

export function EnvironmentDrawer({
  open,
  loading,
  error,
  env,
  inTauri,
  onRefresh,
  onOpenDataDir,
  onClose,
}: EnvironmentDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      triggerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      triggerRef.current?.focus();
    }
  }, [open]);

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
      className="m-auto w-[min(94vw,540px)] rounded-[10px] border p-5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-control)",
        color: "var(--text-primary)",
      }}
    >
      <div className="flex items-center justify-between gap-4 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
        <h2 id="env-dialog-title" className="text-base font-semibold">
          Local Environment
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

      <div className="mt-4 space-y-4 text-sm">
        {!inTauri && (
          <p style={{ color: "var(--text-secondary)" }}>
            Desktop backend checks are unavailable in a browser preview. Launch with{" "}
            <span className="font-mono-readout">npm run tauri dev</span> to inspect FFmpeg,
            audio devices, and local storage.
          </p>
        )}

        {inTauri && loading && (
          <p style={{ color: "var(--text-secondary)" }}>Checking local tools and devices...</p>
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
          </>
        )}
      </div>
    </dialog>
  );
}
