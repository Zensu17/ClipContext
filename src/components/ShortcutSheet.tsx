import { Keyboard, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

interface ShortcutSheetProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ["Space"], action: "Play / Pause video" },
  { keys: ["J", "←"], action: "Jump back 5 seconds" },
  { keys: ["L", "→"], action: "Jump forward 5 seconds" },
  { keys: ["S"], action: "Split clip at playhead" },
  { keys: ["M"], action: "Add timeline bookmark marker" },
  { keys: ["Ctrl", "Z"], action: "Undo timeline edit" },
  { keys: ["Ctrl", "Y"], action: "Redo timeline edit" },
  { keys: ["?"], action: "Show or hide this cheat sheet" },
  { keys: ["Esc"], action: "Close modal" },
];

export function ShortcutSheet({ open, onClose }: ShortcutSheetProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(5, 8, 15, 0.68)", backdropFilter: "blur(4px)" }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="studio-card w-full max-w-md space-y-4 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
                <h2 className="text-sm font-semibold">Keyboard Shortcuts</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shortcuts dialog"
                className="control-surface flex h-8 w-8 items-center justify-center"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ul className="space-y-2">
              {SHORTCUTS.map((item) => (
                <li
                  key={item.action}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span style={{ color: "var(--text-secondary)" }}>{item.action}</span>
                  <span className="flex items-center gap-1">
                    {item.keys.map((key, idx) => (
                      <span key={key} className="inline-flex items-center gap-1">
                        {idx > 0 && (
                          <span style={{ color: "var(--text-secondary)" }}>/</span>
                        )}
                        <kbd
                          className="font-mono-readout rounded border px-1.5 py-0.5 text-[11px] font-medium"
                          style={{
                            borderColor: "var(--border-subtle)",
                            backgroundColor: "var(--bg-canvas)",
                            color: "var(--text-primary)",
                          }}
                        >
                          {key}
                        </kbd>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
