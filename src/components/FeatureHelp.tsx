import {
  BookOpen,
  Compass,
  FileText,
  Film,
  FolderOpen,
  HelpCircle,
  Scissors,
  Sparkles,
  Subtitles,
  X,
} from "lucide-react";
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
  onStartTour?: () => void;
}

export function FeatureGuideModal({ open, onClose, onStartTour }: FeatureGuideModalProps) {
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
          title: "1. Library Folder Lokal (100% Privat di Perangkat Anda)",
          body: "Semua rekaman video, hasil export, catatan Markdown, thumbnail, dan database pencarian SQLite FTS5 disimpan di satu folder pilihan Anda. Tidak ada video yang diunggah otomatis. Bahasa aplikasi & profil hardware diatur di satu tempat melalui menu Settings.",
        },
        {
          icon: <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "2. Tab Transcript & AI Subtitle Assistant",
          body: "• Transkrip Lokal (Whisper): Gratis & offline, otomatis memilih model ringan/berat sesuai RAM & GPU Anda (CUDA compute cascade + CPU int8).\n• AI Cloud Sub (Groq/OpenAI): Transkripsi super cepat tanpa perlu instalasi Python.\n• AI Polish & Translate: Rapikan ejaan, tanda baca, istilah teknis (Auto-Glossary), atau terjemahkan bilingual dalam 1 klik.",
        },
        {
          icon: <Subtitles className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "3. Tab Subtitle Style (24 Preset · 22 Font · 10 Animasi)",
          body: "Pilih 24 preset siap pakai (Viral, Boxed, Minimal, Dev), 22 font modern, dan 10 animasi (Fade, Pop, Elastic Bounce, Slide Up, Karaoke, Active Word, Word Reveal, Typewriter, Glow Pulse). Drag teks langsung di atas preview untuk mengubah posisi vertikal.",
        },
        {
          icon: <Scissors className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "4. Tab Video Edit & Timeline (Non-Destruktif)",
          body: "• Potong dari Transkrip: Klik ikon gunting pada baris kalimat untuk memotong bagian itu tanpa merusak file asli.\n• Timeline Waveform: Tekan S untuk split, I/O untuk Trim Start/End, M untuk bookmark, Ctrl+Z untuk Undo.\n• Screen Studio Backdrop & Auto-Zoom: Bingkai video dengan gradien/warna solid brand, sudut membulat, serta zoom-in halus.",
        },
        {
          icon: <FileText className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "5. Tab Notes & AI (Pusat Konteks Klip untuk Manusia & AI)",
          body: "Menyimpan judul, tag, langkah reproduksi bug, dan catatan teknis klip Anda. Setiap kali disimpan:\n• Otomatis tersinkron ke file Markdown (.md) lokal.\n• Langsung terindeks di pencarian cepat Ctrl+K (SQLite FTS5).\n• Dipakai sebagai konteks utama saat klik 'Copy for AI' atau saat dibaca AI coding agent lewat 11 MCP Tools.\n• Klik 'AI Auto-Fill Notes & Tags' untuk menyusun draf judul, tag, dan ringkasan otomatis dari transkrip.",
        },
        {
          icon: <Film className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "6. Tab Export & 11-Tool MCP Server",
          body: "Render MP4 via hardware encoder (NVENC · QSV · AMF · MediaFoundation · x264) dengan fallback aman GPU→CPU, atau export subtitle .ass / .srt / .vtt. Gunakan skrip installer modular untuk menghubungkan 11 MCP tools dari runtime mandiri %LOCALAPPDATA%\\ClipContext\\mcp-server.",
        },
      ]
    : [
        {
          icon: <FolderOpen className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "1. Local Library Folder (100% Private on Your Machine)",
          body: "All recordings, exported MP4s, Markdown notes, thumbnails, and the SQLite FTS5 search database live in one folder you choose. Nothing is uploaded automatically. App language and hardware profiles are unified inside Settings.",
        },
        {
          icon: <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "2. Transcript Tab & AI Subtitle Assistant",
          body: "• Local Whisper: Free & offline, adapts automatically to your RAM/GPU (CUDA compute cascade + safe CPU int8).\n• AI Cloud Sub (Groq/OpenAI): Ultra-fast STT without installing Python.\n• AI Polish & Translate: Fix punctuation/terms (Auto-Glossary) or create bilingual captions in 1 click.",
        },
        {
          icon: <Subtitles className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "3. Subtitle Style Tab (24 Presets · 22 Fonts · 10 Animations)",
          body: "Pick from 24 studio presets (Viral, Boxed, Minimal, Dev), 22 modern fonts, and 10 animations (Fade, Pop, Elastic Bounce, Slide Up, Karaoke, Active Word, Word Reveal, Typewriter, Glow Pulse). Drag captions vertically directly on the video stage.",
        },
        {
          icon: <Scissors className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "4. Video Edit Tab & Waveform Timeline (Non-Destructive)",
          body: "• Text-Based Cutting: Click the scissors icon on any transcript line to cut that moment without modifying the source file.\n• Timeline: Press S to split, I/O to trim start/end, M for bookmarks, Ctrl+Z to undo.\n• Screen Studio Backdrop & Auto-Zoom: Wrap footage on gradients or solid brand colors with rounded corners and smooth zoom-in keyframes.",
        },
        {
          icon: <FileText className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "5. Notes & AI Tab (Context Hub for Humans & AI Agents)",
          body: "Stores your clip title, tags, bug repro steps, and technical notes. Every save:\n• Syncs automatically to a local Markdown (.md) file.\n• Indexes instantly into Ctrl+K SQLite FTS5 full-text search.\n• Powers 'Copy for AI' and AI coding agents connected via the 11 MCP Tools.\n• Use 'AI Auto-Fill Notes & Tags' to draft title, tags, and bullet summaries from the transcript.",
        },
        {
          icon: <Film className="h-4 w-4" style={{ color: "var(--accent)" }} />,
          title: "6. Export Tab & 11-Tool MCP Server",
          body: "Render MP4 across universal encoders (NVENC · QSV · AMF · MediaFoundation · x264) with automatic GPU→CPU fallback, or export .ass / .srt / .vtt subtitles. The modular installer deploys a standalone MCP runtime to %LOCALAPPDATA%\\ClipContext\\mcp-server.",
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
            className="studio-card flex max-h-[86vh] w-full max-w-[680px] flex-col overflow-hidden"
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
              className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              {onStartTour ? (
                <button
                  type="button"
                  onClick={onStartTour}
                  className="control-surface flex min-h-[34px] items-center gap-1.5 px-3.5 text-xs font-medium"
                >
                  <Compass className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                  {isId ? "Mulai Tur Interaktif" : "Start Interactive Tour"}
                </button>
              ) : (
                <span />
              )}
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
