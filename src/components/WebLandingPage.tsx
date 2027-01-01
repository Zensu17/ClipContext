import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Moon,
  Play,
  Puzzle,
  Scissors,
  Sparkles,
  Subtitles,
  Sun,
  Terminal,
  Video,
  Wand2,
  ZoomIn,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { setAppLanguage } from "../i18n";
import { getPresetMeta, SUBTITLE_FONTS, SUBTITLE_PRESETS } from "../lib/subtitlePresets";
import type { SubtitlePresetId } from "../types/clip";
import { BrandMark } from "./BrandMark";

interface WebLandingPageProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onLaunchPlayground: (openDemo: boolean) => void;
}

type InstallTab = "web" | "desktop" | "mcp" | "plugin" | "all";
type SandboxBackdropId = "ocean" | "sunset" | "aurora" | "carbon";
type McpScenarioId = "short" | "proofread" | "search";

const PREVIEW_PRESETS: SubtitlePresetId[] = [
  "kinetic_lime",
  "hormozi_pop",
  "glass_frost",
  "retro_arcade",
];

const SANDBOX_BACKDROPS: Record<
  SandboxBackdropId,
  { label: string; bg: string; swatch: string }
> = {
  ocean: {
    label: "Ocean",
    bg: "linear-gradient(135deg, #0ea5e9 0%, #1e3a8a 100%)",
    swatch: "linear-gradient(135deg, #0ea5e9, #1e3a8a)",
  },
  sunset: {
    label: "Sunset",
    bg: "linear-gradient(135deg, #f97316 0%, #be123c 100%)",
    swatch: "linear-gradient(135deg, #f97316, #be123c)",
  },
  aurora: {
    label: "Aurora",
    bg: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
    swatch: "linear-gradient(135deg, #8b5cf6, #ec4899)",
  },
  carbon: {
    label: "Carbon",
    bg: "#1f2937",
    swatch: "#1f2937",
  },
};

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const REPO_URL = "https://github.com/Zensu17/ClipContext";
const RELEASES_URL = "https://github.com/Zensu17/ClipContext/releases";

export function WebLandingPage({
  theme,
  onToggleTheme,
  onLaunchPlayground,
}: WebLandingPageProps) {
  const { i18n } = useTranslation();
  const isId = i18n.language.startsWith("id");
  const reduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  });

  const videoWrapRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: videoProgress } = useScroll({
    target: videoWrapRef,
    offset: ["start end", "center center"],
  });
  const videoScale = useTransform(videoProgress, [0, 1], [reduceMotion ? 1 : 0.94, 1]);

  const [heroPreset, setHeroPreset] = useState<SubtitlePresetId>("kinetic_lime");
  const [backdrop, setBackdrop] = useState<SandboxBackdropId>("ocean");
  const [autoZoomOn, setAutoZoomOn] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState(0);
  const [expandedFeature, setExpandedFeature] = useState<number | null>(0);
  const [mcpScenario, setMcpScenario] = useState<McpScenarioId>("short");
  const [installTab, setInstallTab] = useState<InstallTab>("plugin");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const meta = getPresetMeta(heroPreset);
  const sampleWords = isId
    ? ["SUBTITLE", "ANIMASI", "LOKAL", "INSTAN!"]
    : ["SHIP", "CLEANER", "DEMO", "CLIPS!"];

  useEffect(() => {
    if (reduceMotion) return;
    const id = window.setInterval(() => {
      setActiveWordIdx((cur) => (cur + 1) % sampleWords.length);
    }, 520);
    return () => window.clearInterval(id);
  }, [reduceMotion, sampleWords.length]);

  const copySnippet = (id: string, text: string) => {
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedId(id);
        toast.success(isId ? "Disalin ke clipboard!" : "Copied to clipboard!");
        window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600);
      })
      .catch(() => toast.error(isId ? "Gagal menyalin." : "Copy failed."));
  };

  const heroTitleWords = isId
    ? ["Rekam,", "beri", "subtitle", "animasi,", "edit", "teks,", "&", "hubungkan", "AI."]
    : ["Record,", "animate", "captions,", "edit", "by", "text,", "&", "bridge", "AI."];

  const metrics = isId
    ? [
        { value: "24×10", label: "Preset & Animasi" },
        { value: "22", label: "Font Modern" },
        { value: "11", label: "Tool MCP AI" },
        { value: "2.68 MB", label: "Installer .exe" },
      ]
    : [
        { value: "24×10", label: "Presets & Animations" },
        { value: "22", label: "Modern Fonts" },
        { value: "11", label: "AI MCP Tools" },
        { value: "2.68 MB", label: ".exe Installer" },
      ];

  const workflowSteps = isId
    ? [
        {
          step: "01",
          title: "Rekam atau Impor",
          desc: "Rekam layar + mic di Windows atau drag-drop file .mp4 / .webm / .srt langsung di browser tanpa instalasi.",
        },
        {
          step: "02",
          title: "Style, Potong & Zoom",
          desc: "Transkrip Whisper offline, potong jeda hening dari teks, tambahkan Screen Studio Backdrop & Auto-Zoom 1.35x.",
        },
        {
          step: "03",
          title: "Export atau Kirim ke AI",
          desc: "Render MP4 via NVENC / QSV / AMF / MF / x264 atau hubungkan 11 MCP tools langsung ke coding agent Anda.",
        },
      ]
    : [
        {
          step: "01",
          title: "Record or Import",
          desc: "Capture screen + mic on Windows or drag & drop .mp4 / .webm / .srt right in the browser with zero install.",
        },
        {
          step: "02",
          title: "Style, Cut & Zoom",
          desc: "Transcribe offline with Whisper, cut silence straight from text, wrap with Backdrops & smooth Auto-Zoom.",
        },
        {
          step: "03",
          title: "Export or Pipe to AI",
          desc: "Render MP4 across NVENC / QSV / AMF / MF / x264 or connect 11 MCP tools to your AI coding agents.",
        },
      ];

  const features = isId
    ? [
        {
          icon: <Subtitles className="h-6 w-6" />,
          title: "24 Preset × 22 Font × 10 Animasi",
          desc: "Studio gaya subtitle lengkap dengan preview akurat PlayResY=1080 dan posisi drag vertikal langsung di atas video.",
          detail:
            "Termasuk preset viral baru (Kinetic Lime, Rose Creator, Retro Arcade, Gold Editorial, Glass Frost, Cinema Crisp) dan animasi Elastic Bounce, Typewriter, serta Glow Pulse yang tersinkron ke file .ass FFmpeg native.",
        },
        {
          icon: <Scissors className="h-6 w-6" />,
          title: "Edit Video dari Transkrip & Timeline",
          desc: "Potong video tanpa merusak file asli cukup dengan klik ikon gunting pada kalimat transkrip atau split di waveform.",
          detail:
            "Mendukung Time Ruler, Trim Start/End (I/O), Auto-Zoom Keyframe Track, Delete All, Shift Timestamp (-0.5s/+0.5s), Merge segment, Undo/Redo, serta bookmark marker.",
        },
        {
          icon: <Wand2 className="h-6 w-6" />,
          title: "Screen Studio Backdrop & Auto-Zoom",
          desc: "Ubah rekaman layar polos menjadi demo profesional dengan 6 gradien studio, warna solid brand kustom, dan zoom-in halus.",
          detail:
            "Dirender native menggunakan FFmpeg (static PPM + rounded mask PGM anti-aliased) agar proses export tetap ringan bahkan di laptop tanpa GPU dedicated.",
        },
        {
          icon: <Sparkles className="h-6 w-6" />,
          title: "Whisper Offline + Notes & AI Hub",
          desc: "Transkrip lokal offline (Model Manager bawaan) + tab Notes & AI yang otomatis menyinkronkan Markdown & FTS5 search.",
          detail:
            "Simpan langkah reproduksi bug, tag, dan ringkasan di Notes & AI — otomatis tersedia untuk Copy for AI, pencarian cepat Ctrl+K, dan AI Auto-Fill Notes dalam 1 klik.",
        },
        {
          icon: <Cpu className="h-6 w-6" />,
          title: "Optimal di Semua CPU & GPU",
          desc: "Probing paralel untuk NVENC · QSV · AMF · MediaFoundation · x264 dengan fallback aman GPU→CPU & prioritas background rendah.",
          detail:
            "Dilengkapi cascade compute type CUDA (int8_float16 → float16 → int8 → float32) agar GPU NVIDIA lama tetap cepat, serta mode Eco otomatis untuk RAM ≤ 4.5 GB.",
        },
        {
          icon: <Puzzle className="h-6 w-6" />,
          title: "11-Tool MCP Server Mandiri",
          desc: "Terpasang ke path runtime khusus proyek %LOCALAPPDATA%\\ClipContext\\mcp-server — terpisah dari folder kode sumber Anda.",
          detail:
            "Bisa diaktifkan/dimatikan kapan saja sebagai plugin Antigravity atau dipasang standalone ke Cursor, Claude Desktop, dan Windsurf tanpa wajib install Desktop App.",
        },
      ]
    : [
        {
          icon: <Subtitles className="h-6 w-6" />,
          title: "24 Presets × 22 Fonts × 10 Animations",
          desc: "Side-by-side caption studio with PlayResY=1080 accurate scaling and vertical drag positioning directly on the stage.",
          detail:
            "Includes new presets (Kinetic Lime, Rose Creator, Retro Arcade, Gold Editorial, Glass Frost, Cinema Crisp) plus Elastic Bounce, Typewriter, and Glow Pulse animations rendered natively in FFmpeg .ass.",
        },
        {
          icon: <Scissors className="h-6 w-6" />,
          title: "Text-Based Editing & Waveform Timeline",
          desc: "Cut moments non-destructively right from transcript lines or split cleanly on the interactive audio waveform.",
          detail:
            "Features Time Ruler ticks, Trim Start/End (I/O), Auto-Zoom Track, Delete All, Shift Timestamps (-0.5s/+0.5s), Merge rows, Undo/Redo, and bookmark markers.",
        },
        {
          icon: <Wand2 className="h-6 w-6" />,
          title: "Screen Studio Backdrop & Auto-Zoom",
          desc: "Turn raw screen captures into polished demos with 6 studio gradients, custom solid brand colors, and smooth zoom-in keyframes.",
          detail:
            "Rendered natively in FFmpeg using fast static PPM backdrops and anti-aliased PGM corner masks so exports stay fast even on integrated GPUs.",
        },
        {
          icon: <Sparkles className="h-6 w-6" />,
          title: "Offline Whisper + Notes & AI Hub",
          desc: "Local offline transcription with an in-app Model Manager plus a Notes & AI hub synced to Markdown & FTS5 search.",
          detail:
            "Store bug repro steps, tags, and summaries in Notes & AI — automatically synced for Copy for AI, instant Ctrl+K search, and 1-click AI Auto-Fill Notes & Tags.",
        },
        {
          icon: <Cpu className="h-6 w-6" />,
          title: "Universal CPU & GPU Acceleration",
          desc: "Parallel probe for NVENC · QSV · AMF · MediaFoundation · x264 with automatic GPU→CPU fallback and below-normal priority.",
          detail:
            "Includes CUDA compute cascade (int8_float16 → float16 → int8 → float32) for older GPUs and automatic Eco/tiny Whisper selection on ≤ 4.5 GB RAM laptops.",
        },
        {
          icon: <Puzzle className="h-6 w-6" />,
          title: "Standalone 11-Tool MCP Server",
          desc: "Deploys to its own dedicated runtime path %LOCALAPPDATA%\\ClipContext\\mcp-server — independent of your repo folder.",
          detail:
            "Toggle on/off anytime as an Antigravity plugin or wire directly into Cursor, Claude Desktop, and Windsurf without needing the Desktop App.",
        },
      ];

  const mcpScenarios: Record<
    McpScenarioId,
    { label: string; prompt: string; steps: { tool: string; args: string; result: string }[] }
  > = {
    short: {
      label: isId ? "Potong hening → 9:16 Short" : "Cut silence → 9:16 Short",
      prompt: isId
        ? '"Potong jeda hening pada demo terakhir, ubah ke 9:16 backdrop Ocean, dan pakai Kinetic Lime."'
        : '"Cut silence from my latest demo, frame it 9:16 on Ocean backdrop, and apply Kinetic Lime."',
      steps: [
        {
          tool: "detect_clip_silence",
          args: '{ "clip_id": "clip-demo", "noise_db": -32 }',
          result: "→ 4 speech ranges kept · 18.4s dead air removed",
        },
        {
          tool: "set_video_edits",
          args: '{ "aspect_ratio": "9:16", "backdrop_preset": "ocean_slate" }',
          result: "→ EditPlan saved (non-destructive SQLite)",
        },
        {
          tool: "apply_subtitle_preset",
          args: '{ "clip_id": "clip-demo", "preset_id": "kinetic_lime" }',
          result: "→ Sidecar synced live to desktop studio",
        },
      ],
    },
    proofread: {
      label: isId ? "Koreksi istilah teknis" : "Proofread tech terms",
      prompt: isId
        ? '"Perbaiki salah eja istilah teknis di transkrip tanpa mengubah timestamp."'
        : '"Fix misspelled technical acronyms in the transcript while preserving every timestamp."',
      steps: [
        {
          tool: "list_clips",
          args: '{ "limit": 5 }',
          result: '→ Found "Checkout API Bug Demo" (01:42)',
        },
        {
          tool: "get_clip_transcript",
          args: '{ "clip_id": "clip-demo" }',
          result: '→ 24 segments ("O Off 401" → "OAuth 401")',
        },
        {
          tool: "update_clip_transcript",
          args: '{ "segments": "[24 verified segments]" }',
          result: "→ SQLite FTS5 & Markdown note updated",
        },
      ],
    },
    search: {
      label: isId ? "Cari bug OAuth 401" : "Search OAuth 401 bug",
      prompt: isId
        ? '"Cari rekaman yang membahas error OAuth 401 lalu rangkum langkah reproduksinya."'
        : '"Find recordings mentioning OAuth 401 and summarize the exact repro steps."',
      steps: [
        {
          tool: "search_clips",
          args: '{ "query": "OAuth 401" }',
          result: "→ 2 matching recordings via FTS5 (0.8 ms)",
        },
        {
          tool: "get_clip_markdown",
          args: '{ "clip_id": "clip-auth" }',
          result: "→ Frontmatter + Notes & AI context loaded",
        },
        {
          tool: "update_clip_metadata",
          args: '{ "tags": "bug,oauth,verified" }',
          result: "→ Repro checklist pinned to clip notes",
        },
      ],
    },
  };

  const activeScenario = mcpScenarios[mcpScenario];

  const mcpJsonSnippet = JSON.stringify(
    {
      mcpServers: {
        clipcontext: {
          command: "node",
          args: ["--no-warnings", "%LOCALAPPDATA%/ClipContext/mcp-server/dist/index.js"],
        },
      },
    },
    null,
    2,
  );

  const installModes: Record<
    InstallTab,
    { label: string; badge: string; desc: string; code?: string; cta?: { label: string; onClick: () => void } }
  > = {
    web: {
      label: "Web Only",
      badge: "0 Install",
      desc: isId
        ? "Coba langsung di browser dengan video demo bergerak & bersuara, drag-drop video lokal (.mp4/.webm), impor .srt, edit transkrip, & download subtitle."
        : "Try instantly in your browser with a voiced moving demo video, local video/SRT import, editing, and client-side subtitle export.",
      cta: {
        label: isId ? "Buka Web Playground" : "Launch Web Playground",
        onClick: () => onLaunchPlayground(true),
      },
    },
    desktop: {
      label: "Desktop App",
      badge: "v1.0.0 · 2.68 MB .exe / 3.64 MB .msi",
      desc: isId
        ? "Rekam layar penuh, transkrip Whisper offline, render MP4 FFmpeg (NVENC/QSV/AMF/MF/x264), Screen Studio Backdrop, & Auto-Zoom tanpa perlu Node.js atau Rust."
        : "Full screen recording, offline Whisper STT, FFmpeg MP4 export (NVENC/QSV/AMF/MF/x264), Screen Studio Backdrop, and Auto-Zoom — no Node.js or Rust needed.",
      cta: {
        label: isId ? "Download v1.0.0 dari GitHub Releases" : "Download v1.0.0 on GitHub Releases",
        onClick: () => window.open(RELEASES_URL, "_blank", "noopener,noreferrer"),
      },
    },
    mcp: {
      label: "MCP Only",
      badge: "11 Tools · Stdio",
      desc: isId
        ? "Installer otomatis men-deploy runtime produksi ringan ke %LOCALAPPDATA%\\ClipContext\\mcp-server (mandiri, terpisah dari folder repo)."
        : "The installer deploys a standalone production runtime to %LOCALAPPDATA%\\ClipContext\\mcp-server (independent of your cloned repo).",
      code: mcpJsonSnippet,
    },
    plugin: {
      label: "AI Plugin",
      badge: isId ? "Direkomendasikan" : "Recommended",
      desc: isId
        ? "Satu paket plugin Antigravity resmi (11 MCP tools + skill workflow + rules) yang berjalan dari runtime khusus proyek ClipContext."
        : "Official Antigravity plugin bundle (11 MCP tools + workflow skill + agent rules) running from ClipContext's dedicated runtime directory.",
      code: "git clone https://github.com/Zensu17/ClipContext.git\ncd ClipContext\npowershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode plugin",
    },
    all: {
      label: "All-in-One",
      badge: "Desktop + Plugin",
      desc: isId
        ? "Gabungkan Desktop App untuk produksi video lokal dengan Plugin MCP agar AI coding agent langsung terhubung ke seluruh rekaman Anda."
        : "Combine the Windows Desktop App for local video production with the AI Plugin so your coding agents stay synced with every clip.",
      code: "# 1) Install ClipContext_1.0.0_x64-setup.exe (2.68 MB) from GitHub Releases\n# 2) Deploy standalone MCP runtime & plugin:\npowershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode plugin",
    },
  };

  const activeInstall = installModes[installTab];
  const marqueeItems = SUBTITLE_PRESETS.slice(0, 12);

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden"
      style={{ backgroundColor: "var(--bg-canvas)", color: "var(--text-primary)" }}
    >
      {/* Top Scroll Progress Bar */}
      <motion.div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left"
        style={{ backgroundColor: "var(--accent)", scaleX: smoothProgress }}
      />

      {/* Sticky Header */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in srgb, var(--bg-surface) 90%, transparent)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span className="text-lg font-bold tracking-tight">ClipContext</span>
            <span
              className="font-mono-readout rounded-full border px-2.5 py-0.5 text-xs font-semibold"
              style={{
                borderColor: "var(--accent)",
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent)",
              }}
            >
              v1.0.0
            </span>
          </div>

          <nav
            className="hidden items-center gap-7 text-sm font-medium md:flex"
            style={{ color: "var(--text-secondary)" }}
          >
            <a href="#intro-video" className="transition-colors hover:text-[var(--text-primary)]">
              {isId ? "Video Intro" : "Intro Film"}
            </a>
            <a href="#features" className="transition-colors hover:text-[var(--text-primary)]">
              {isId ? "Fitur" : "Features"}
            </a>
            <a href="#ai-mcp" className="transition-colors hover:text-[var(--text-primary)]">
              AI MCP
            </a>
            <a href="#modular-install" className="transition-colors hover:text-[var(--text-primary)]">
              {isId ? "Instalasi" : "Install"}
            </a>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="control-surface flex min-h-[38px] items-center gap-1.5 px-3.5 text-sm font-medium"
            >
              GitHub
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>

            <select
              aria-label="Language"
              value={isId ? "id" : "en"}
              onChange={(e) => setAppLanguage(e.target.value === "id" ? "id" : "en")}
              className="field-input min-h-[38px] cursor-pointer px-2.5 text-sm font-medium"
            >
              <option value="en">EN</option>
              <option value="id">ID</option>
            </select>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="control-surface flex h-[38px] w-[38px] items-center justify-center"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onLaunchPlayground(true)}
              className="btn-accent flex min-h-[38px] items-center gap-2 px-4 text-sm font-semibold"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {isId ? "Playground" : "Playground"}
            </button>
          </div>
        </div>
      </header>

      {/* Hero with masked word-by-word reveal + Interactive Mini Studio Sandbox */}
      <section className="landing-grid-bg border-b" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-8 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <motion.span
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: EASE_OUT }}
                className="inline-flex flex-wrap items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold sm:text-sm"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                }}
              >
                <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
                <span>v1.0.0 · 2.68 MB Windows Installer · NVENC / QSV / AMF / MF / x264</span>
              </motion.span>

              <h1 className="text-4xl leading-[1.06] font-extrabold tracking-tight sm:text-6xl lg:text-[4rem]">
                {heroTitleWords.map((word, idx) => {
                  const isAccent =
                    word.includes("subtitle") ||
                    word.includes("animasi") ||
                    word.includes("animate") ||
                    word.includes("captions");
                  return (
                    <span key={`${word}-${idx}`} className="mr-[0.24em] inline-block overflow-hidden pb-1">
                      <motion.span
                        className="inline-block"
                        style={{ color: isAccent ? "var(--accent)" : undefined }}
                        initial={reduceMotion ? false : { y: "100%", opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.42, delay: 0.05 + idx * 0.045, ease: EASE_OUT }}
                      >
                        {word}
                      </motion.span>
                    </span>
                  );
                })}
              </h1>

              <motion.p
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.25, ease: EASE_OUT }}
                className="max-w-2xl text-base leading-relaxed sm:text-lg lg:text-xl"
                style={{ color: "var(--text-secondary)" }}
              >
                {isId
                  ? "ClipContext menyatukan perekam layar Windows, 24×10 studio subtitle animasi, Web Playground bersuara, dan Plugin MCP 11-tool — optimal di semua CPU & GPU tanpa biaya langganan."
                  : "ClipContext unites a Windows screen recorder, 24×10 animated caption studio, voiced Web Playground, and modular 11-tool MCP Plugin — optimized across every CPU & GPU with zero subscriptions."}
              </motion.p>

              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.32, ease: EASE_OUT }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <button
                  type="button"
                  onClick={() => onLaunchPlayground(true)}
                  className="btn-accent flex min-h-[48px] items-center gap-2 px-6 text-base font-semibold"
                >
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                  {isId ? "Coba Web Playground" : "Try Web Playground"}
                </button>

                <a
                  href="#intro-video"
                  className="control-surface flex min-h-[48px] items-center gap-2 px-5 text-base font-medium"
                >
                  <Video className="h-5 w-5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                  {isId ? "Tonton Video Intro (28s)" : "Watch Intro Film (28s)"}
                </a>

                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="control-surface flex min-h-[48px] items-center gap-2 px-5 text-base font-medium"
                >
                  <Download className="h-5 w-5" aria-hidden="true" />
                  .exe (2.68 MB)
                </a>
              </motion.div>

              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.38, ease: EASE_OUT }}
                className="grid max-w-2xl grid-cols-2 gap-3 pt-3 sm:grid-cols-4"
              >
                {metrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-[10px] border px-4 py-3"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "color-mix(in srgb, var(--bg-surface) 84%, transparent)",
                    }}
                  >
                    <div className="font-mono-readout text-xl font-bold">{m.value}</div>
                    <div className="text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
                      {m.label}
                    </div>
                  </div>
                ))}
              </motion.div>
            </div>

            {/* Interactive Mini Studio Sandbox */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18, ease: EASE_OUT }}
              className="lg:col-span-5"
            >
              <div className="studio-card overflow-hidden p-4 shadow-2xl">
                <div
                  className="relative flex aspect-video w-full flex-col justify-between overflow-hidden rounded-[12px] p-4 transition-colors duration-300"
                  style={{ background: SANDBOX_BACKDROPS[backdrop].bg }}
                >
                  <div
                    className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[10px] bg-[#0b0e14] p-3.5 shadow-2xl"
                    style={{
                      transform: autoZoomOn ? "scale(1.2)" : "scale(1)",
                      transformOrigin: "50% 56%",
                      transition: "transform 280ms var(--ease-out)",
                    }}
                  >
                    <div className="flex items-center justify-between text-xs text-white/65">
                      <span className="font-mono">clipcontext-studio.mp4</span>
                      <span className="flex items-center gap-1.5 rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        {autoZoomOn ? "ZOOM 1.35x" : "LIVE SANDBOX"}
                      </span>
                    </div>

                    <div className="my-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-2 text-center">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={heroPreset}
                          initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.18, ease: EASE_OUT }}
                          className="flex flex-wrap items-center justify-center gap-x-2 rounded-md px-3.5 py-2 text-base sm:text-lg"
                          style={{
                            fontFamily: meta.fontFamily,
                            fontWeight: meta.fontWeight,
                            color: meta.textColor,
                            backgroundColor: meta.backgroundCss,
                            textShadow: meta.textShadow,
                            textTransform: meta.uppercase ? "uppercase" : "none",
                          }}
                        >
                          {sampleWords.map((word, idx) => {
                            const active = idx === activeWordIdx;
                            return (
                              <span
                                key={`${heroPreset}-${word}`}
                                style={{
                                  color: active ? meta.highlightColor : meta.textColor,
                                  transform: active && !reduceMotion ? "scale(1.08)" : "scale(1)",
                                  display: "inline-block",
                                  transition: "transform 160ms var(--ease-out), color 140ms ease",
                                }}
                              >
                                {word}
                              </span>
                            );
                          })}
                        </motion.div>
                      </AnimatePresence>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full w-full origin-left rounded-full"
                        style={{
                          backgroundColor: "var(--accent)",
                          transform: `scaleX(${(activeWordIdx + 1) / sampleWords.length})`,
                          transition: "transform 360ms var(--ease-out)",
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PREVIEW_PRESETS.map((pid) => {
                      const p = getPresetMeta(pid);
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setHeroPreset(pid)}
                          className={`min-h-[32px] px-3 text-xs font-semibold ${
                            heroPreset === pid ? "btn-accent" : "control-surface"
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                        Backdrop:
                      </span>
                      {(Object.keys(SANDBOX_BACKDROPS) as SandboxBackdropId[]).map((bid) => (
                        <button
                          key={bid}
                          type="button"
                          aria-label={SANDBOX_BACKDROPS[bid].label}
                          title={SANDBOX_BACKDROPS[bid].label}
                          onClick={() => setBackdrop(bid)}
                          className="h-6 w-6 rounded-full border-2 transition-transform active:scale-95"
                          style={{
                            background: SANDBOX_BACKDROPS[bid].swatch,
                            borderColor: backdrop === bid ? "var(--accent)" : "transparent",
                          }}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setAutoZoomOn((v) => !v)}
                      aria-pressed={autoZoomOn}
                      className={`flex min-h-[32px] items-center gap-1.5 px-3 text-xs font-semibold ${
                        autoZoomOn ? "btn-accent" : "control-surface"
                      }`}
                    >
                      <ZoomIn className="h-4 w-4" aria-hidden="true" />
                      Auto-Zoom
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Smooth Infinite Marquee showcasing 24 presets & 22 fonts */}
      <section
        aria-label="Subtitle presets showcase"
        className="marquee-wrap overflow-hidden border-b py-4"
        style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface)" }}
      >
        <div className="marquee-track gap-4 pr-4">
          {[...marqueeItems, ...marqueeItems].map((p, idx) => (
            <button
              key={`${p.id}-${idx}`}
              type="button"
              onClick={() => setHeroPreset(p.id)}
              className="flex shrink-0 items-center gap-2.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors hover:border-[var(--accent)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: p.highlightColor }}
                aria-hidden="true"
              />
              <span style={{ fontFamily: p.fontFamily }}>{p.label}</span>
              <span className="font-mono-readout text-xs" style={{ color: "var(--text-secondary)" }}>
                {p.recommendedAnimation}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Embedded Voiced Intro Film Section */}
      <section id="intro-video" className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
        <div className="mb-8 space-y-2 text-center">
          <span
            className="font-mono-readout inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold"
            style={{
              borderColor: "var(--accent)",
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent)",
            }}
          >
            <Video className="h-3.5 w-3.5" aria-hidden="true" />
            {isId ? "FILM PERKENALAN · 28 DETIK · BERSUARA" : "LAUNCH FILM · 28 SECONDS · VOICED"}
          </span>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            {isId ? "Lihat ClipContext v1.0 Beraksi" : "Watch ClipContext v1.0 in Action"}
          </h2>
          <p
            className="mx-auto max-w-2xl text-base sm:text-lg"
            style={{ color: "var(--text-secondary)" }}
          >
            {isId
              ? "Dari rekam layar, subtitle animasi 24×10, potong jeda hening, hingga koneksi AI MCP — tonton ringkasannya langsung di sini."
              : "From screen capture and 24×10 animated captions to text-based cuts and AI MCP automation — watch the full overview."}
          </p>
        </div>

        <motion.div
          ref={videoWrapRef}
          style={{ scale: videoScale }}
          className="studio-card overflow-hidden p-3 shadow-2xl sm:p-4"
        >
          <div className="relative aspect-video w-full overflow-hidden rounded-[10px] bg-black">
            <video
              controls
              playsInline
              preload="metadata"
              src="./clipcontext-intro.mp4"
              className="h-full w-full object-contain"
              aria-label={isId ? "Video perkenalan ClipContext v1.0" : "ClipContext v1.0 intro film"}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-sm" style={{ color: "var(--text-secondary)" }}>
            <span>
              1920×1080 · 30 fps · H.264 + AAC · {SUBTITLE_FONTS.length} Fonts · {SUBTITLE_PRESETS.length} Presets
            </span>
            <button
              type="button"
              onClick={() => onLaunchPlayground(true)}
              className="font-semibold hover:underline"
              style={{ color: "var(--accent)" }}
            >
              {isId ? "Coba Demo Bersuara di Playground →" : "Try Voiced Demo in Playground →"}
            </button>
          </div>
        </motion.div>
      </section>

      {/* 3-Step Workflow + Expandable Bento Feature Grid */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
        <div className="mb-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {workflowSteps.map((w, i) => (
            <motion.div
              key={w.step}
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.34, delay: i * 0.06, ease: EASE_OUT }}
              className="studio-card landing-card-hover flex flex-col gap-3 p-6"
            >
              <div className="flex items-center justify-between">
                <span
                  className="font-mono-readout rounded-md px-2.5 py-1 text-xs font-bold"
                  style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
                >
                  STEP {w.step}
                </span>
                {i < 2 && (
                  <ArrowRight className="hidden h-5 w-5 md:block" style={{ color: "var(--text-secondary)" }} aria-hidden="true" />
                )}
              </div>
              <h3 className="text-xl font-bold">{w.title}</h3>
              <p className="text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-secondary)" }}>
                {w.desc}
              </p>
            </motion.div>
          ))}
        </div>

        <div className="mb-8 space-y-2">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            {isId ? "Apa yang Kami Bangun di v1.0" : "What We Built in v1.0"}
          </h2>
          <p className="max-w-2xl text-base sm:text-lg" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Klik kartu mana pun untuk membuka penjelasan teknis & cara kerjanya."
              : "Click any feature card below to expand how it works under the hood."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, idx) => {
            const expanded = expandedFeature === idx;
            return (
              <motion.button
                key={f.title}
                layout
                type="button"
                onClick={() => setExpandedFeature(expanded ? null : idx)}
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.3, delay: (idx % 3) * 0.05, ease: EASE_OUT }}
                aria-expanded={expanded}
                className="studio-card landing-card-hover flex flex-col gap-3 p-6 text-left"
                style={{
                  borderColor: expanded ? "var(--accent)" : undefined,
                }}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className="inline-flex h-11 w-11 items-center justify-center rounded-[10px]"
                    style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
                  >
                    {f.icon}
                  </span>
                  <ChevronDown
                    className="h-5 w-5 transition-transform duration-200"
                    style={{
                      color: "var(--text-secondary)",
                      transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                    }}
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-lg font-bold sm:text-xl">{f.title}</h3>
                <p className="text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-secondary)" }}>
                  {f.desc}
                </p>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="w-full border-t pt-3 text-sm leading-relaxed"
                      style={{
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {f.detail}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Interactive Live MCP Simulator */}
      <section id="ai-mcp" className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
        <div className="studio-card grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <span
              className="font-mono-readout inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                borderColor: "var(--accent)",
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent)",
              }}
            >
              <Puzzle className="h-3.5 w-3.5" aria-hidden="true" />
              11 MCP TOOLS · STDIO
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
              {isId
                ? "Simulasi AI Agent Terhubung ke Klip Anda"
                : "Try the AI Agent MCP Workflow Live"}
            </h2>
            <p className="text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Pilih skenario perintah nyata untuk melihat panggilan JSON-RPC MCP yang dijalankan Cursor, Claude Desktop, atau Antigravity ke database lokal Anda."
                : "Pick a real prompt below to inspect the exact stdio JSON-RPC calls your coding agent runs against your local SQLite clip library."}
            </p>

            <div className="flex flex-col gap-2.5">
              {(Object.keys(mcpScenarios) as McpScenarioId[]).map((sid) => {
                const active = mcpScenario === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => setMcpScenario(sid)}
                    className={`flex min-h-[44px] items-center justify-between px-4 text-left text-sm font-semibold ${
                      active ? "btn-accent" : "control-surface"
                    }`}
                  >
                    <span>{mcpScenarios[sid].label}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="flex flex-col overflow-hidden rounded-[12px] border lg:col-span-7"
            style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-stage)" }}
          >
            <div
              className="flex items-center justify-between border-b px-4 py-3 text-xs sm:text-sm"
              style={{ borderColor: "rgba(255,255,255,0.08)", color: "rgba(243,241,236,0.75)" }}
            >
              <span className="font-mono-readout flex items-center gap-2">
                <Terminal className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
                clipcontext-mcp · v1.0.0
              </span>
              <button
                type="button"
                onClick={() => copySnippet("mcp-sim", mcpJsonSnippet)}
                className="flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-white/85 hover:bg-white/10"
              >
                {copiedId === "mcp-sim" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isId ? "Salin Config" : "Copy Config"}
              </button>
            </div>

            <div className="flex-1 p-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={mcpScenario}
                  initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="space-y-3.5"
                >
                  <div className="rounded-[8px] border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/95">
                    {activeScenario.prompt}
                  </div>

                  <div className="space-y-3">
                    {activeScenario.steps.map((s, idx) => (
                      <motion.div
                        key={s.tool}
                        initial={reduceMotion ? false : { opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2, delay: idx * 0.08, ease: EASE_OUT }}
                        className="font-mono-readout rounded-[8px] border border-white/10 bg-black/35 p-3.5 text-xs sm:text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span style={{ color: "var(--accent)" }}>tool_call</span>
                          <span className="font-semibold text-white">{s.tool}</span>
                          <span className="text-white/60">{s.args}</span>
                        </div>
                        <div className="mt-1.5 text-emerald-400">{s.result}</div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Modular Install Picker with animated layoutId pill */}
      <section id="modular-install" className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
        <div className="studio-card space-y-6 p-6 sm:p-8">
          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
              {isId
                ? "Instalasi Modular — Pilih Sesuai Kebutuhan Anda"
                : "Modular Setup — Install Only What You Need"}
            </h2>
            <p className="text-sm sm:text-base" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Gunakan Web saja, Desktop saja, MCP Server mandiri (%LOCALAPPDATA%\\ClipContext\\mcp-server), Plugin AI, atau semuanya."
                : "Pick Web Only, Desktop App, standalone MCP Server (%LOCALAPPDATA%\\ClipContext\\mcp-server), the AI Plugin, or combine them all."}
            </p>
          </div>

          <div
            className="inline-flex flex-wrap gap-1 rounded-[10px] border p-1"
            role="tablist"
            aria-label="Install modes"
            style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}
          >
            {(Object.keys(installModes) as InstallTab[]).map((tabId) => {
              const info = installModes[tabId];
              const active = installTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setInstallTab(tabId)}
                  className="relative flex min-h-[38px] items-center px-4 text-sm font-semibold"
                  style={{ color: active ? "var(--accent-btn-fg)" : "var(--text-secondary)" }}
                >
                  {active && (
                    <motion.span
                      layoutId="install-tab-pill"
                      transition={{ type: "spring", duration: 0.28, bounce: 0.16 }}
                      className="absolute inset-0 rounded-[7px]"
                      style={{ backgroundColor: "var(--accent-btn-bg)" }}
                    />
                  )}
                  <span className="relative z-10">{info.label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={installTab}
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="space-y-4 rounded-[12px] border p-5"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">{activeInstall.label}</h3>
                <span
                  className="font-mono-readout rounded-full border px-3 py-1 text-xs font-medium"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-elevated)",
                    color: "var(--text-secondary)",
                  }}
                >
                  {activeInstall.badge}
                </span>
              </div>

              <p className="text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-secondary)" }}>
                {activeInstall.desc}
              </p>

              {activeInstall.code && (
                <div className="relative">
                  <pre
                    className="font-mono-readout overflow-x-auto rounded-[8px] border p-4 pr-14 text-xs leading-relaxed sm:text-sm"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-stage)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {activeInstall.code}
                  </pre>
                  <button
                    type="button"
                    onClick={() => copySnippet(installTab, activeInstall.code!)}
                    aria-label="Copy snippet"
                    className="control-surface absolute top-3 right-3 flex h-8 w-8 items-center justify-center"
                  >
                    {copiedId === installTab ? (
                      <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}

              {activeInstall.cta && (
                <button
                  type="button"
                  onClick={activeInstall.cta.onClick}
                  className="btn-accent min-h-[42px] px-5 text-sm font-semibold"
                >
                  {activeInstall.cta.label}
                </button>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Footer */}
      <footer
        className="mt-10 border-t py-8 text-sm"
        style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-8">
          <span>
            ClipContext v1.0.0 — MIT License ·{" "}
            {isId ? "Local-first, tanpa watermark." : "Local-first, zero watermarks."}
          </span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onLaunchPlayground(true)}
              className="font-semibold hover:underline"
              style={{ color: "var(--accent)" }}
            >
              {isId ? "Coba Web Playground →" : "Try Web Playground →"}
            </button>
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:underline">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
