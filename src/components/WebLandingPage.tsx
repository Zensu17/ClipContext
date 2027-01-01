import {
  ArrowRight,
  Check,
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
  Wand2,
  ZoomIn,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { setAppLanguage } from "../i18n";
import { getPresetMeta } from "../lib/subtitlePresets";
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
  "hormozi_pop",
  "tiktok_neon",
  "apple_minimal",
  "mono_terminal",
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

  const [heroPreset, setHeroPreset] = useState<SubtitlePresetId>("hormozi_pop");
  const [backdrop, setBackdrop] = useState<SandboxBackdropId>("ocean");
  const [autoZoomOn, setAutoZoomOn] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState(0);
  const [mcpScenario, setMcpScenario] = useState<McpScenarioId>("short");
  const [installTab, setInstallTab] = useState<InstallTab>("plugin");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const meta = getPresetMeta(heroPreset);
  const sampleWords = isId
    ? ["SUBTITLE", "ANIMASI", "LOKAL", "INSTAN!"]
    : ["SHIP", "CLEANER", "DEMO", "CLIPS!"];

  // Live looping word-highlight preview (paused automatically when reduced motion is preferred)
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

  const metrics = isId
    ? [
        { value: "18×7", label: "Preset & Animasi" },
        { value: "11", label: "Tool MCP AI" },
        { value: "2.68 MB", label: "Installer .exe" },
        { value: "0", label: "Watermark / Biaya" },
      ]
    : [
        { value: "18×7", label: "Presets & Animations" },
        { value: "11", label: "AI MCP Tools" },
        { value: "2.68 MB", label: ".exe Installer" },
        { value: "0", label: "Watermarks" },
      ];

  const workflowSteps = isId
    ? [
        {
          step: "01",
          title: "Rekam atau Impor",
          desc: "Rekam layar + mic langsung di desktop atau drag-drop file .mp4/.webm/.srt ke browser.",
        },
        {
          step: "02",
          title: "Style, Potong & Zoom",
          desc: "Transkrip Whisper lokal, hapus jeda hening dari teks, pasang Screen Studio Backdrop & Auto-Zoom.",
        },
        {
          step: "03",
          title: "Export atau Kirim ke AI",
          desc: "Render MP4 via NVENC/QSV/AMF/MF/x264 atau sambungkan 11 MCP tools ke coding agent Anda.",
        },
      ]
    : [
        {
          step: "01",
          title: "Record or Import",
          desc: "Capture screen + mic on Windows or drag & drop .mp4/.webm/.srt right into the browser.",
        },
        {
          step: "02",
          title: "Style, Cut & Zoom",
          desc: "Transcribe offline with Whisper, cut silence from text, wrap with Backdrops & Auto-Zoom.",
        },
        {
          step: "03",
          title: "Export or Pipe to AI",
          desc: "Render MP4 across NVENC/QSV/AMF/MF/x264 or connect 11 MCP tools to your AI agents.",
        },
      ];

  const features = isId
    ? [
        {
          icon: <Subtitles className="h-5 w-5" />,
          title: "18 Preset × 7 Animasi Subtitle",
          desc: "Studio gaya subtitle side-by-side dengan 16 font, preview akurat PlayResY=1080, drag posisi vertikal, dan export .ass / .srt / .vtt.",
        },
        {
          icon: <Scissors className="h-5 w-5" />,
          title: "Potong Video dari Transkrip & Timeline",
          desc: "Hapus bagian video langsung dari kalimat transkrip, Trim Start/End (I/O), Time Ruler, Auto-Zoom Track, Delete All, Shift Timestamp, & Merge.",
        },
        {
          icon: <Wand2 className="h-5 w-5" />,
          title: "Screen Studio Backdrop & Auto-Zoom",
          desc: "Bingkai video dengan 6 gradien studio atau warna solid brand kustom, sudut membulat, bayangan halus, serta zoom-in 1.25x–2.0x native FFmpeg.",
        },
        {
          icon: <Sparkles className="h-5 w-5" />,
          title: "Whisper Offline + AI Subtitle Assistant",
          desc: "Transkrip lokal offline (Model Manager bawaan) atau cepat via Groq/OpenAI Whisper, 1-Click Fix, Translate, Bilingual, & Auto-Glossary.",
        },
        {
          icon: <Cpu className="h-5 w-5" />,
          title: "Optimal di Semua CPU & GPU",
          desc: "Auto-detect parallel encoder (NVENC · QSV · AMF · MediaFoundation · x264), HW decode, fallback GPU→CPU aman, & prioritas background rendah agar anti-lag.",
        },
        {
          icon: <Puzzle className="h-5 w-5" />,
          title: "11-Tool MCP Server & AI Agent Plugin",
          desc: "Hubungkan Cursor, Claude Desktop, Windsurf, atau Antigravity langsung ke klip Anda — cari FTS5, koreksi transkrip, & atur edit non-destruktif.",
        },
      ]
    : [
        {
          icon: <Subtitles className="h-5 w-5" />,
          title: "18 Presets × 7 Subtitle Animations",
          desc: "Live side-by-side caption studio with 16 fonts, PlayResY=1080 accurate scaling, vertical drag positioning, and .ass / .srt / .vtt export.",
        },
        {
          icon: <Scissors className="h-5 w-5" />,
          title: "Text-Based Editing & Waveform Timeline",
          desc: "Cut video moments straight from transcript rows, Trim Start/End (I/O), Time Ruler, Auto-Zoom Track, Delete All, Shift Timestamps, and Merge.",
        },
        {
          icon: <Wand2 className="h-5 w-5" />,
          title: "Screen Studio Backdrop & Auto-Zoom",
          desc: "Frame demos on 6 studio gradients or custom solid brand colors with rounded corners, soft shadows, and native FFmpeg zoom-in keyframes.",
        },
        {
          icon: <Sparkles className="h-5 w-5" />,
          title: "Offline Whisper + AI Subtitle Assistant",
          desc: "Local offline Whisper with an in-app Model Manager or fast Groq/OpenAI Whisper cloud STT, 1-Click Fix, Translate, Bilingual mode, and Auto-Glossary.",
        },
        {
          icon: <Cpu className="h-5 w-5" />,
          title: "Universal CPU & GPU Acceleration",
          desc: "Parallel probe for NVENC · QSV · AMF · MediaFoundation · x264, safe GPU→CPU fallback, CUDA compute cascade, and below-normal background priority.",
        },
        {
          icon: <Puzzle className="h-5 w-5" />,
          title: "11-Tool MCP Server & AI Agent Plugin",
          desc: "Connect Cursor, Claude Desktop, Windsurf, or Antigravity directly to your clips for FTS5 search, proofreading, and non-destructive edits.",
        },
      ];

  const mcpScenarios: Record<
    McpScenarioId,
    { label: string; prompt: string; steps: { tool: string; args: string; result: string }[] }
  > = {
    short: {
      label: isId ? "Potong hening → 9:16 Short" : "Cut silence → 9:16 Short",
      prompt: isId
        ? '"Potong jeda hening pada demo terakhir, ubah ke 9:16 backdrop Ocean, dan pakai Hormozi Pop."'
        : '"Cut silence from my latest demo, frame it 9:16 on Ocean backdrop, and apply Hormozi Pop."',
      steps: [
        {
          tool: "detect_clip_silence",
          args: '{ "clip_id": "clip-demo", "noise_db": -32 }',
          result: "→ 4 speech ranges kept · 18.4s dead air removed",
        },
        {
          tool: "set_video_edits",
          args: '{ "aspect_ratio": "9:16", "backdrop_preset": "ocean_slate", "voice_enhance": true }',
          result: "→ EditPlan saved (non-destructive)",
        },
        {
          tool: "apply_subtitle_preset",
          args: '{ "clip_id": "clip-demo", "preset_id": "hormozi_pop" }',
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
          result: "→ Frontmatter + timestamped transcript loaded",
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
          args: ["--no-warnings", "D:/Code/ClipContext/mcp-server/dist/index.js"],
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
      badge: isId ? "0 Install" : "0 Install",
      desc: isId
        ? "Coba langsung di browser tanpa install apa pun — Demo Clip, impor video lokal (.mp4/.webm), impor .srt, edit transkrip, & download subtitle."
        : "Try instantly in your browser with nothing to install — Demo Clip, local video/SRT import, editing, and client-side subtitle export.",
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
        ? "Pasang server MCP mandiri ke Claude Desktop, Cursor, Windsurf, atau Antigravity tanpa harus memasang aplikasi desktop."
        : "Attach the standalone 11-tool MCP server to Claude Desktop, Cursor, Windsurf, or Antigravity.",
      code: mcpJsonSnippet,
    },
    plugin: {
      label: "AI Plugin",
      badge: isId ? "Direkomendasikan" : "Recommended",
      desc: isId
        ? "Satu paket plugin Antigravity resmi (11 MCP tools + skill workflow + rules + deskripsi lengkap). Bisa di-enable/disable kapan saja lewat /mcp."
        : "Official Antigravity plugin bundle (11 MCP tools + workflow skill + agent rules). Toggle on/off anytime via /mcp.",
      code: "git clone https://github.com/Zensu17/ClipContext.git\ncd ClipContext\npowershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode plugin",
    },
    all: {
      label: "All-in-One",
      badge: isId ? "Desktop + Plugin" : "Desktop + Plugin",
      desc: isId
        ? "Gabungkan Desktop App untuk produksi video lokal dengan Plugin MCP agar AI coding agent langsung terhubung ke seluruh rekaman Anda."
        : "Combine the Windows Desktop App for local video production with the AI Plugin so your coding agents stay synced with every clip.",
      code: "# 1) Install ClipContext_1.0.0_x64-setup.exe (2.68 MB) from GitHub Releases\n# 2) Run modular plugin installer:\npowershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode plugin",
    },
  };

  const activeInstall = installModes[installTab];
  const heroEnter = (delay: number) =>
    reduceMotion
      ? { initial: false as const, animate: { opacity: 1 } }
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.36, delay, ease: EASE_OUT },
        };

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden"
      style={{ backgroundColor: "var(--bg-canvas)", color: "var(--text-primary)" }}
    >
      {/* Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in srgb, var(--bg-surface) 88%, transparent)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-base font-semibold tracking-tight">ClipContext</span>
            <span
              className="font-mono-readout rounded-full border px-2 py-0.5 text-[10px] font-semibold"
              style={{
                borderColor: "var(--accent)",
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent)",
              }}
            >
              v1.0.0
            </span>
          </div>

          <nav className="hidden items-center gap-5 text-xs font-medium md:flex" style={{ color: "var(--text-secondary)" }}>
            <a href="#features" className="hover:text-[var(--text-primary)]">
              {isId ? "Fitur" : "Features"}
            </a>
            <a href="#ai-mcp" className="hover:text-[var(--text-primary)]">
              AI MCP
            </a>
            <a href="#modular-install" className="hover:text-[var(--text-primary)]">
              {isId ? "Instalasi" : "Install"}
            </a>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="control-surface flex min-h-[34px] items-center gap-1.5 px-3 text-xs font-medium"
            >
              GitHub
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>

            <select
              aria-label="Language"
              value={isId ? "id" : "en"}
              onChange={(e) => setAppLanguage(e.target.value === "id" ? "id" : "en")}
              className="field-input min-h-[34px] cursor-pointer px-2 text-xs font-medium"
            >
              <option value="en">EN · English</option>
              <option value="id">ID · Indonesia</option>
            </select>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="control-surface flex h-[34px] w-[34px] items-center justify-center"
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
              className="btn-accent flex min-h-[34px] items-center gap-1.5 px-3.5 text-xs font-semibold"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {isId ? "Coba Playground" : "Launch Playground"}
            </button>
          </div>
        </div>
      </header>

      {/* Hero with subtle grid & ambient glow */}
      <section className="landing-grid-bg border-b" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="mx-auto max-w-6xl px-4 pt-12 pb-12 sm:px-6 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <motion.span
                {...heroEnter(0)}
                className="inline-flex flex-wrap items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                }}
              >
                <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                <span>
                  {isId
                    ? "v1.0.0 · 2.68 MB Installer · NVENC / QSV / AMF / MF / x264"
                    : "v1.0.0 · 2.68 MB Windows Installer · NVENC / QSV / AMF / MF / x264"}
                </span>
              </motion.span>

              <motion.h1
                {...heroEnter(0.06)}
                className="text-3xl leading-[1.12] font-bold tracking-tight sm:text-5xl"
              >
                {isId ? (
                  <>
                    Rekam layar, beri{" "}
                    <span style={{ color: "var(--accent)" }}>subtitle animasi</span>, edit dari teks,
                    &amp; hubungkan ke AI.
                  </>
                ) : (
                  <>
                    Record screens, style{" "}
                    <span style={{ color: "var(--accent)" }}>animated captions</span>, edit by text,
                    &amp; bridge to AI.
                  </>
                )}
              </motion.h1>

              <motion.p
                {...heroEnter(0.12)}
                className="max-w-xl text-sm leading-relaxed sm:text-base"
                style={{ color: "var(--text-secondary)" }}
              >
                {isId
                  ? "ClipContext menggabungkan studio desktop Windows, Web Playground interaktif, dan Plugin MCP 11-tool — optimal di semua prosesor & GPU (laptop low-end hingga RTX). Bebas pilih komponen yang Anda perlukan."
                  : "ClipContext unifies a Windows desktop studio, interactive Web Playground, and modular 11-tool MCP Plugin — optimized across every CPU & GPU from low-end laptops to RTX rigs."}
              </motion.p>

              <motion.div {...heroEnter(0.18)} className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onLaunchPlayground(true)}
                  className="btn-accent flex min-h-[42px] items-center gap-2 px-5 text-sm font-semibold"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  {isId ? "Buka Web Playground" : "Launch Interactive Playground"}
                </button>

                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="control-surface flex min-h-[42px] items-center gap-2 px-4 text-sm font-medium"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {isId ? "Download .exe (2.68 MB)" : "Download .exe (2.68 MB)"}
                </a>

                <a
                  href="#modular-install"
                  className="control-surface flex min-h-[42px] items-center gap-2 px-4 text-sm font-medium"
                >
                  <Terminal className="h-4 w-4" aria-hidden="true" />
                  {isId ? "Pasang Plugin / MCP" : "Install Plugin / MCP"}
                </a>
              </motion.div>

              {/* Metrics strip */}
              <motion.div
                {...heroEnter(0.24)}
                className="grid max-w-xl grid-cols-2 gap-3 pt-3 sm:grid-cols-4"
              >
                {metrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-[8px] border px-3 py-2"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "color-mix(in srgb, var(--bg-surface) 80%, transparent)",
                    }}
                  >
                    <div className="font-mono-readout text-base font-bold" style={{ color: "var(--text-primary)" }}>
                      {m.value}
                    </div>
                    <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                      {m.label}
                    </div>
                  </div>
                ))}
              </motion.div>
            </div>

            {/* Interactive Mini Studio Sandbox */}
            <motion.div
              {...heroEnter(0.14)}
              className="lg:col-span-5"
            >
              <div className="studio-card overflow-hidden p-3 shadow-2xl">
                <div
                  className="relative flex aspect-video w-full flex-col justify-between overflow-hidden rounded-[10px] p-4 transition-colors duration-300"
                  style={{ background: SANDBOX_BACKDROPS[backdrop].bg }}
                >
                  <div
                    className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[10px] bg-[#0b0e14] p-3 shadow-2xl"
                    style={{
                      transform: autoZoomOn ? "scale(1.22)" : "scale(1)",
                      transformOrigin: "50% 56%",
                      transition: "transform 280ms var(--ease-out)",
                    }}
                  >
                    <div className="flex items-center justify-between text-[10px] text-white/60">
                      <span className="font-mono">clipcontext-studio.mp4</span>
                      <span className="flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        {autoZoomOn ? "ZOOM 1.35x" : "LIVE SANDBOX"}
                      </span>
                    </div>

                    <div className="my-auto flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 px-2 text-center">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={heroPreset}
                          initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.18, ease: EASE_OUT }}
                          className="flex flex-wrap items-center justify-center gap-x-1.5 rounded-md px-3 py-1.5 text-sm sm:text-base"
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
                                  transform: active && !reduceMotion ? "scale(1.06)" : "scale(1)",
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

                {/* Preset controls */}
                <div className="mt-3 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PREVIEW_PRESETS.map((pid) => {
                      const p = getPresetMeta(pid);
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setHeroPreset(pid)}
                          className={`min-h-[28px] px-2.5 text-[11px] font-medium ${
                            heroPreset === pid ? "btn-accent" : "control-surface"
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Backdrop swatches + Auto-Zoom toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: "var(--border-subtle)" }}>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-medium" style={{ color: "var(--text-secondary)" }}>
                        {isId ? "Backdrop:" : "Backdrop:"}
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
                      className={`flex min-h-[28px] items-center gap-1 px-2.5 text-[11px] font-medium ${
                        autoZoomOn ? "btn-accent" : "control-surface"
                      }`}
                    >
                      <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                      Auto-Zoom
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 3-Step Workflow + Feature Bento Grid */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {workflowSteps.map((w, i) => (
            <motion.div
              key={w.step}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.32, delay: i * 0.06, ease: EASE_OUT }}
              className="studio-card landing-card-hover flex flex-col gap-2 p-5"
            >
              <div className="flex items-center justify-between">
                <span
                  className="font-mono-readout rounded px-2 py-0.5 text-[11px] font-semibold"
                  style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
                >
                  STEP {w.step}
                </span>
                {i < 2 && (
                  <ArrowRight className="hidden h-4 w-4 md:block" style={{ color: "var(--text-secondary)" }} aria-hidden="true" />
                )}
              </div>
              <h3 className="text-sm font-semibold">{w.title}</h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {w.desc}
              </p>
            </motion.div>
          ))}
        </div>

        <div className="mb-6 space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">
            {isId ? "Apa yang Kami Bangun di v1.0" : "What We Built in v1.0"}
          </h2>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Dirancang dari nol untuk kreator, developer, dan AI coding agents — ringan di semua prosesor & GPU."
              : "Designed from scratch for developers, creators, and AI coding agents — optimized across every CPU & GPU."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, idx) => (
            <motion.div
              key={f.title}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.3, delay: (idx % 3) * 0.05, ease: EASE_OUT }}
              className="studio-card landing-card-hover space-y-2.5 p-5"
            >
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-[8px]"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
              >
                {f.icon}
              </span>
              <h3 className="text-sm font-semibold">{f.title}</h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {f.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Interactive Live MCP / AI Agent Simulator */}
      <section id="ai-mcp" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="studio-card grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <span
              className="font-mono-readout inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold"
              style={{
                borderColor: "var(--accent)",
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent)",
              }}
            >
              <Puzzle className="h-3 w-3" aria-hidden="true" />
              11 MCP TOOLS · STDIO
            </span>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              {isId
                ? "Simulasi AI Agent Terhubung ke Klip Anda"
                : "Try the AI Agent MCP Workflow Live"}
            </h2>
            <p className="text-xs leading-relaxed sm:text-sm" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Pilih salah satu perintah nyata untuk melihat bagaimana Cursor, Claude Desktop, atau Antigravity memanggil tool ClipContext langsung ke database lokal Anda."
                : "Pick a real prompt below to inspect the exact stdio JSON-RPC calls your coding agent runs against your local SQLite clip library."}
            </p>

            <div className="flex flex-col gap-2">
              {(Object.keys(mcpScenarios) as McpScenarioId[]).map((sid) => {
                const active = mcpScenario === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => setMcpScenario(sid)}
                    className={`flex min-h-[38px] items-center justify-between px-3.5 text-left text-xs font-medium ${
                      active ? "btn-accent" : "control-surface"
                    }`}
                  >
                    <span>{mcpScenarios[sid].label}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="flex flex-col overflow-hidden rounded-[10px] border lg:col-span-7"
            style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-stage)" }}
          >
            <div
              className="flex items-center justify-between border-b px-4 py-2.5 text-[11px]"
              style={{ borderColor: "rgba(255,255,255,0.08)", color: "rgba(243,241,236,0.7)" }}
            >
              <span className="font-mono-readout flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                clipcontext-mcp · v1.0.0
              </span>
              <button
                type="button"
                onClick={() => copySnippet("mcp-sim", mcpJsonSnippet)}
                className="flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium text-white/80 hover:bg-white/10"
              >
                {copiedId === "mcp-sim" ? (
                  <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3" aria-hidden="true" />
                )}
                {isId ? "Salin Config" : "Copy Config"}
              </button>
            </div>

            <div className="flex-1 p-4">
              <AnimatePresence mode="wait">
                <motion.div
                  key={mcpScenario}
                  initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="space-y-3"
                >
                  <div className="rounded-[6px] border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/90">
                    {activeScenario.prompt}
                  </div>

                  <div className="space-y-2.5">
                    {activeScenario.steps.map((s, idx) => (
                      <motion.div
                        key={s.tool}
                        initial={reduceMotion ? false : { opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2, delay: idx * 0.08, ease: EASE_OUT }}
                        className="font-mono-readout rounded-[6px] border border-white/10 bg-black/30 p-2.5 text-[11px]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span style={{ color: "var(--accent)" }}>tool_call</span>
                          <span className="font-semibold text-white">{s.tool}</span>
                          <span className="text-white/55">{s.args}</span>
                        </div>
                        <div className="mt-1 text-emerald-400">{s.result}</div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Modular Install Picker */}
      <section id="modular-install" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="studio-card space-y-5 p-6">
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight">
              {isId
                ? "Instalasi Modular — Pilih Sesuai Kebutuhan Anda"
                : "Modular Setup — Install Only What You Need"}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Tidak wajib install semuanya. Gunakan Web saja, Desktop saja, MCP Server mandiri, atau Plugin Antigravity."
                : "Pick Web Only, Desktop App, standalone MCP Server, the AI Agent Plugin, or combine them all."}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Install modes">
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
                  className={`flex min-h-[34px] items-center gap-1.5 px-3 text-xs font-medium ${
                    active ? "btn-accent" : "control-surface"
                  }`}
                >
                  {info.label}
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
              className="space-y-3 rounded-[10px] border p-4"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{activeInstall.label}</h3>
                <span
                  className="font-mono-readout rounded-full border px-2.5 py-0.5 text-[10px] font-medium"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-elevated)",
                    color: "var(--text-secondary)",
                  }}
                >
                  {activeInstall.badge}
                </span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {activeInstall.desc}
              </p>

              {activeInstall.code && (
                <div className="relative">
                  <pre
                    className="font-mono-readout overflow-x-auto rounded-[8px] border p-3 pr-12 text-[11px] leading-relaxed"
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
                    className="control-surface absolute top-2 right-2 flex h-7 w-7 items-center justify-center"
                  >
                    {copiedId === installTab ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}

              {activeInstall.cta && (
                <button
                  type="button"
                  onClick={activeInstall.cta.onClick}
                  className="btn-accent min-h-[36px] px-4 text-xs font-semibold"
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
        className="mt-8 border-t py-6 text-center text-xs"
        style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span>
            ClipContext v1.0.0 — MIT License ·{" "}
            {isId ? "Local-first, tanpa watermark." : "Local-first, zero watermarks."}
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onLaunchPlayground(true)}
              className="font-medium hover:underline"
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
