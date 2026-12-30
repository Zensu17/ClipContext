import { BookOpen, FolderOpen, Film, HelpCircle, Scissors, Sparkles, Subtitles, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { UiTooltip } from "./UiTooltip";

export function FeatureHint({ text }: { text: string }) {
  return (
    <UiTooltip label={text}>
      <button
        type="button"
        aria-label={text}
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full opacity-70 transition-opacity hover:opacity-100"
        style={{ color: "var(--text-secondary)" }}
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </UiTooltip>
  );
}

interface FeatureGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function FeatureGuideModal({ open, onClose }: FeatureGuideModalProps) {
  const { i18n } = useTranslation();
  const isId = i18n.language.startsWith("id");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const sections = isId
    ? [
        {
          icon: <FolderOpen className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "1. Library Folder Lokal (Data Aman di Laptop Anda)",
          body: "Semua video, hasil export, catatan Markdown, thumbnail, dan database pencarian disimpan di satu folder pilihan Anda. Tidak ada video yang diunggah ke cloud secara otomatis. Anda bisa mengubah lokasinya kapan saja di Pengaturan → Info Sistem → Ganti Folder.",
        },
        {
          icon: <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "2. Transkrip & AI Subtitle Assistant (3 Cara)",
          body: "• Transkrip Lokal (Whisper): Gratis, 100% offline, cocok untuk semua laptop (Eco/CUDA). Istilah teknis otomatis diambil dari judul, tag, & catatan.\n• AI Cloud Sub (Groq/OpenAI): Super cepat untuk laptop ringan tanpa perlu install Python/CUDA.\n• AI Polish & Translate: Rapikan ejaan, tanda baca, atau terjemahkan subtitle dalam 1 klik (atau pakai mode Gratis Salin Prompt → Paste JSON tanpa API key).",
        },
        {
          icon: <Subtitles className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "3. Gaya Subtitle & Animasi (18 Preset · 16 Font)",
          body: "Pilih preset siap pakai (Viral, Boxed, Minimal, Dev) dan 7 animasi (Fade, Pop, Slide Up, Karaoke, Word Highlight, Word Reveal). Drag subtitle langsung di atas video untuk mengatur posisi vertikal. File .ass menyimpan animasi penuh, sedangkan .srt/.vtt cocok untuk YouTube.",
        },
        {
          icon: <Scissors className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "4. Edit Video Tanpa Merusak File Asli",
          body: "• Potong dari Transkrip: Klik ikon gunting pada baris kalimat untuk memotong bagian itu dari video (dan klik ulang untuk mengembalikan).\n• Timeline Waveform: Tekan S untuk split, M untuk bookmark, Ctrl+Z untuk undo.\n• Screen Studio Backdrop: Tambahkan bingkai gradien, sudut membulat, dan bayangan halus.\n• Blur Privasi: Sembunyikan API key, email, atau password langsung di video.",
        },
        {
          icon: <Film className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "5. Export & Integrasi AI Agent (MCP Server)",
          body: "Gunakan preset cepat TikTok/Reels (9:16) atau YouTube (16:9). Klik 'Copy for AI' untuk menyalin ringkasan + timestamp rapi ke ChatGPT/Claude/Cursor. AI coding agent juga dapat terhubung langsung melalui MCP Server (11 tools) untuk mencari, mengoreksi transkrip, dan menyiapkan editan.",
        },
      ]
    : [
        {
          icon: <FolderOpen className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "1. Local Library Folder (Private on Your Machine)",
          body: "All recordings, exported MP4s, Markdown notes, thumbnails, and the SQLite FTS5 search database live in one folder you choose. Nothing is uploaded automatically. Change it anytime in Settings → System Info → Change Folder.",
        },
        {
          icon: <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "2. Captions & AI Subtitle Assistant (3 Ways)",
          body: "• Local Whisper: Free, 100% offline, adapts to Eco/Balanced/Studio hardware. Technical terms are auto-extracted from your clip title, tags, and notes.\n• AI Cloud Sub (Groq/OpenAI): Ultra-fast transcription for low-end laptops with no Python/CUDA setup.\n• AI Polish & Translate: Fix punctuation/terms or translate captions in 1 click (or use the Free Copy Prompt → Paste JSON workflow with no API key).",
        },
        {
          icon: <Subtitles className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "3. Subtitle Styles & Animations (18 Presets · 16 Fonts)",
          body: "Pick from Viral, Boxed, Minimal, or Dev presets and 7 animations (Fade, Pop, Slide Up, Karaoke, Word Highlight, Word Reveal). Drag captions vertically directly on the video stage. Export .ass for full animations or .srt/.vtt for YouTube.",
        },
        {
          icon: <Scissors className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "4. Non-Destructive Video Editing",
          body: "• Text-Based Cutting: Click the scissors icon on any transcript line to cut that moment from the video (click again to restore).\n• Waveform Timeline: Press S to split, M for markers, Ctrl+Z to undo.\n• Screen Studio Backdrop: Frame your video on a smooth gradient canvas with rounded corners and shadow.\n• Privacy Blur: Draw boxes over API keys, passwords, or private popups.",
        },
        {
          icon: <Film className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "5. Export & AI Agent Integration (MCP Server)",
          body: "Use quick presets for TikTok/Reels (9:16) or YouTube (16:9). Click 'Copy for AI' to copy structured Markdown + timestamps to any chat AI. Connect Cursor/Claude/Windsurf directly via the built-in 11-tool MCP server.",
        },
      ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="feature-guide-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(5, 8, 15, 0.7)", backdropFilter: "blur(4px)" }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="studio-card flex max-h-[86vh] w-full max-w-[660px] flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between gap-3 border-b px-5 py-3.5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
                <h2 id="feature-guide-title" className="text-base font-semibold">
                  {isId ? "Panduan Fitur ClipContext" : "ClipContext Feature Guide"}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={isId ? "Tutup panduan" : "Close guide"}
                className="control-surface flex h-8 w-8 items-center justify-center"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {sections.map((sec) => (
                <section
                  key={sec.title}
                  className="rounded-[8px] border p-3.5"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                >
                  <h3 className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
                    {sec.icon}
                    {sec.title}
                  </h3>
                  <p
                    className="whitespace-pre-line text-xs leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {sec.body}
                  </p>
                </section>
              ))}
            </div>

            <div
              className="flex justify-end border-t px-5 py-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <button
                type="button"
                onClick={onClose}
                className="btn-accent min-h-[34px] px-4 text-xs font-semibold"
              >
                {isId ? "Mengerti" : "Got it"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
