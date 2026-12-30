import { Database, FileCode2, Film, FolderOpen, Image as ImageIcon, Video, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { pickDirectory } from "../lib/tauri";
import type { LibrarySetupStatus } from "../types/clip";

interface LibrarySetupModalProps {
  open: boolean;
  status: LibrarySetupStatus | null;
  required?: boolean;
  busy?: boolean;
  onSaveDirectory: (newDir: string) => Promise<void>;
  onClose: () => void;
}

export function LibrarySetupModal({
  open,
  status,
  required = false,
  busy = false,
  onSaveDirectory,
  onClose,
}: LibrarySetupModalProps) {
  const { i18n } = useTranslation();
  const isId = i18n.language.startsWith("id");
  const [selectedDir, setSelectedDir] = useState("");

  useEffect(() => {
    if (status) {
      setSelectedDir(status.current_dir || status.default_dir);
    }
  }, [status, open]);

  useEffect(() => {
    if (!open || required) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, required, onClose]);

  const handleBrowse = async () => {
    try {
      const picked = await pickDirectory();
      if (picked) setSelectedDir(picked);
    } catch (err) {
      toast.error(String(err));
    }
  };

  const handleConfirm = async (dir: string) => {
    if (!dir.trim()) {
      toast.error(isId ? "Pilih folder library terlebih dahulu." : "Choose a library folder first.");
      return;
    }
    try {
      await onSaveDirectory(dir.trim());
      toast.success(
        isId ? "Folder library berhasil disimpan." : "Library folder updated.",
      );
      onClose();
    } catch (err) {
      toast.error(String(err));
    }
  };

  const items = isId
    ? [
        { icon: <Video className="h-3.5 w-3.5" />, name: "clips/", desc: "Video hasil rekaman layar & video yang diimpor." },
        { icon: <Film className="h-3.5 w-3.5" />, name: "exports/", desc: "Hasil render video MP4 & file subtitle (.ass / .srt / .vtt)." },
        { icon: <FileCode2 className="h-3.5 w-3.5" />, name: "markdown/", desc: "Catatan konteks & transkrip .md untuk AI agent." },
        { icon: <ImageIcon className="h-3.5 w-3.5" />, name: "thumbs/", desc: "Gambar thumbnail preview tiap klip." },
        { icon: <Database className="h-3.5 w-3.5" />, name: "clipcontext.db", desc: "Database pencarian lokal SQLite FTS5 & pengaturan performa." },
      ]
    : [
        { icon: <Video className="h-3.5 w-3.5" />, name: "clips/", desc: "Screen recordings and imported video files." },
        { icon: <Film className="h-3.5 w-3.5" />, name: "exports/", desc: "Rendered MP4 videos and subtitle files (.ass / .srt / .vtt)." },
        { icon: <FileCode2 className="h-3.5 w-3.5" />, name: "markdown/", desc: "Structured .md context notes & transcripts for AI agents." },
        { icon: <ImageIcon className="h-3.5 w-3.5" />, name: "thumbs/", desc: "Preview thumbnail images for each clip." },
        { icon: <Database className="h-3.5 w-3.5" />, name: "clipcontext.db", desc: "Local SQLite FTS5 search database & cached settings." },
      ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="library-setup-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(5, 8, 15, 0.75)", backdropFilter: "blur(4px)" }}
          onClick={() => {
            if (!required) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="studio-card flex max-h-[88vh] w-full max-w-[560px] flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between gap-3 border-b px-5 py-3.5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
                <h2 id="library-setup-title" className="text-base font-semibold">
                  {isId ? "Pilih Lokasi Local Library Directory" : "Choose Local Library Directory"}
                </h2>
              </div>
              {!required && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="control-surface flex h-8 w-8 items-center justify-center"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="space-y-4 overflow-y-auto p-5 text-xs">
              <p className="leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {isId
                  ? "ClipContext menyimpan semua file secara lokal di komputer Anda. Pilih di mana folder library ingin dibuat (misal di drive D: agar drive C: tetap lega):"
                  : "ClipContext stores everything locally on your computer. Choose where you want your library folder created (for example, on drive D: to save space on C:):"}
              </p>

              <div
                className="space-y-2 rounded-[8px] border p-3"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <p className="text-[11px] font-semibold">
                  {isId ? "Isi folder ini nantinya:" : "What will be stored inside:"}
                </p>
                <ul className="space-y-1.5">
                  {items.map((item) => (
                    <li key={item.name} className="flex items-start gap-2">
                      <span className="mt-0.5 shrink-0" style={{ color: "var(--accent)" }}>
                        {item.icon}
                      </span>
                      <span>
                        <span className="font-mono-readout font-semibold">{item.name}</span>{" "}
                        <span style={{ color: "var(--text-secondary)" }}>— {item.desc}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="lib-dir-input" className="block font-semibold">
                  {isId ? "Lokasi folder pilihan" : "Selected folder path"}
                </label>
                <div className="flex gap-2">
                  <input
                    id="lib-dir-input"
                    type="text"
                    value={selectedDir}
                    onChange={(e) => setSelectedDir(e.target.value)}
                    className="field-input font-mono-readout min-h-[38px] flex-1 px-3 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleBrowse()}
                    className="control-surface min-h-[38px] shrink-0 px-3 text-xs font-medium"
                  >
                    {isId ? "Pilih Folder..." : "Browse..."}
                  </button>
                </div>
              </div>
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              {status?.default_dir && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirm(status.default_dir)}
                  className="control-surface min-h-[36px] px-3 text-xs font-medium"
                >
                  {isId ? "Gunakan Default" : "Use Default"}
                </button>
              )}
              <button
                type="button"
                disabled={busy || !selectedDir.trim()}
                onClick={() => void handleConfirm(selectedDir)}
                className="btn-accent ml-auto min-h-[36px] px-4 text-xs font-semibold"
              >
                {busy
                  ? isId
                    ? "Menyimpan..."
                    : "Saving..."
                  : isId
                    ? "Simpan & Lanjutkan"
                    : "Save & Continue"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
