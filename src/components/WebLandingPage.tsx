import {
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
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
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

const PREVIEW_PRESETS: SubtitlePresetId[] = [
  "hormozi_pop",
  "tiktok_neon",
  "apple_minimal",
  "mono_terminal",
];

const REPO_URL = "https://github.com/Zensu17/ClipContext";
const RELEASES_URL = "https://github.com/Zensu17/ClipContext/releases";

export function WebLandingPage({
  theme,
  onToggleTheme,
  onLaunchPlayground,
}: WebLandingPageProps) {
  const { i18n } = useTranslation();
  const isId = i18n.language.startsWith("id");
  const [heroPreset, setHeroPreset] = useState<SubtitlePresetId>("hormozi_pop");
  const [installTab, setInstallTab] = useState<InstallTab>("plugin");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const meta = getPresetMeta(heroPreset);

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
          desc: "Bingkai video dengan 6 gradien studio atau warna solid brand kustom, sudut membulat, bayangan halus, serta zoom-in 1.25x–2.0x yang dirender native FFmpeg.",
        },
        {
          icon: <Sparkles className="h-5 w-5" />,
          title: "Whisper Offline + AI Subtitle Assistant",
          desc: "Transkrip lokal offline (Model Manager bawaan) atau super cepat via Groq/OpenAI Whisper, 1-Click Fix, Translate, Bilingual, & Auto-Glossary.",
        },
        {
          icon: <Cpu className="h-5 w-5" />,
          title: "Ringan di Laptop Low-End & RTX",
          desc: "Deteksi hardware otomatis (Eco 24fps/720p, Balanced, Studio 60fps/NVENC/CUDA) dengan fallback CPU int8 yang aman di semua komputer.",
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
          title: "Built for Low-End to RTX Laptops",
          desc: "Hardware-aware tiers (Eco 24fps/720p, Balanced, Studio 60fps/NVENC/CUDA) with safe CPU int8 fallback and cached hardware probes.",
        },
        {
          icon: <Puzzle className="h-5 w-5" />,
          title: "11-Tool MCP Server & AI Agent Plugin",
          desc: "Connect Cursor, Claude Desktop, Windsurf, or Antigravity directly to your clips for FTS5 search, proofreading, and non-destructive edits.",
        },
      ];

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
      label: isId ? "Web Only" : "Web Only",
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
      label: isId ? "Desktop App" : "Desktop App",
      badge: "Windows .exe / .msi",
      desc: isId
        ? "Untuk rekam layar, transkrip Whisper offline, render MP4 FFmpeg (NVENC/x264), Screen Studio Backdrop, & Auto-Zoom tanpa perlu Node.js atau Rust."
        : "Full screen recording, offline Whisper STT, FFmpeg MP4 export (NVENC/x264), Screen Studio Backdrop, and Auto-Zoom — no Node.js or Rust needed.",
      cta: {
        label: isId ? "Download dari GitHub Releases" : "Download from GitHub Releases",
        onClick: () => window.open(RELEASES_URL, "_blank", "noopener,noreferrer"),
      },
    },
    mcp: {
      label: isId ? "MCP Only" : "MCP Only",
      badge: "11 Tools · Stdio",
      desc: isId
        ? "Pasang server MCP mandiri ke Claude Desktop, Cursor, Windsurf, atau Antigravity tanpa harus memasang aplikasi desktop."
        : "Attach the standalone 11-tool MCP server to Claude Desktop, Cursor, Windsurf, or Antigravity.",
      code: mcpJsonSnippet,
    },
    plugin: {
      label: isId ? "AI Plugin" : "AI Plugin",
      badge: isId ? "Direkomendasikan" : "Recommended",
      desc: isId
        ? "Satu paket plugin Antigravity resmi (11 MCP tools + skill workflow + rules). Bisa di-enable/disable kapan saja lewat /mcp."
        : "Official Antigravity plugin bundle (11 MCP tools + workflow skill + agent rules). Toggle on/off anytime.",
      code: "git clone https://github.com/Zensu17/ClipContext.git\ncd ClipContext\npowershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode plugin",
    },
    all: {
      label: isId ? "All-in-One" : "All-in-One",
      badge: isId ? "Desktop + Plugin" : "Desktop + Plugin",
      desc: isId
        ? "Gabungkan Desktop App untuk produksi video lokal dengan Plugin MCP agar AI coding agent langsung terhubung ke seluruh rekaman Anda."
        : "Combine the Windows Desktop App for local video production with the AI Plugin so your coding agents stay synced with every clip.",
      code: "# 1) Install Windows .exe / .msi from GitHub Releases\n# 2) Run modular plugin installer:\npowershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode plugin",
    },
  };

  const activeInstall = installModes[installTab];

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
              v1.0
            </span>
          </div>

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

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-10 sm:px-6 lg:pt-16">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-elevated)",
                color: "var(--text-secondary)",
              }}
            >
              <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
              {isId
                ? "100% Lokal · Gratis Tanpa Watermark · Untuk Manusia & AI Agent"
                : "100% Local-First · Zero Watermarks · Built for Humans & AI Agents"}
            </span>

            <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-5xl">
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
            </h1>

            <p className="max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "ClipContext adalah studio desktop Windows + Web Playground + Plugin MCP (11 tools) yang dirancang ringan untuk laptop low-end hingga RTX. Bebas pilih: pakai di Web, install Desktop, pasang Plugin AI saja, atau semuanya."
                : "ClipContext combines a Windows desktop studio, an interactive Web Playground, and a modular 11-tool MCP Plugin — optimized for low-end laptops up to RTX GPUs. Use only what you need."}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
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
                {isId ? "Download Windows v1.0" : "Download Windows v1.0"}
              </a>

              <a
                href="#modular-install"
                className="control-surface flex min-h-[42px] items-center gap-2 px-4 text-sm font-medium"
              >
                <Terminal className="h-4 w-4" aria-hidden="true" />
                {isId ? "Pasang Plugin / MCP" : "Install Plugin / MCP"}
              </a>
            </div>
          </div>

          {/* Interactive live subtitle showcase card */}
          <div className="lg:col-span-5">
            <div className="studio-card overflow-hidden p-3">
              <div
                className="relative flex aspect-video w-full flex-col justify-between overflow-hidden rounded-[10px] p-4"
                style={{
                  background: "linear-gradient(135deg, #0ea5e9 0%, #1e3a8a 100%)",
                }}
              >
                <div className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[10px] bg-[#0b0e14] p-3 shadow-2xl">
                  <div className="flex items-center justify-between text-[10px] text-white/60">
                    <span className="font-mono">clipcontext-studio.mp4</span>
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                      LIVE PREVIEW
                    </span>
                  </div>
                  <div className="my-auto flex items-center justify-center px-2 text-center">
                    <motion.div
                      key={heroPreset}
                      initial={{ opacity: 0, scale: 0.9, y: 6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="rounded-md px-3 py-1.5 text-base sm:text-lg"
                      style={{
                        fontFamily: meta.fontFamily,
                        fontWeight: meta.fontWeight,
                        color: meta.textColor,
                        backgroundColor: meta.backgroundCss,
                        textShadow: meta.textShadow,
                        textTransform: meta.uppercase ? "uppercase" : "none",
                      }}
                    >
                      {isId ? "SUBTITLE " : "SHIP "}
                      <span style={{ color: meta.highlightColor }}>
                        {isId ? "ANIMASI INSTAN!" : "CLEANER DEMOS!"}
                      </span>
                    </motion.div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div className="h-full w-2/3 rounded-full bg-[var(--accent)]" />
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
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
            </div>
          </div>
        </div>
      </section>

      {/* What We Built */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-6 space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">
            {isId ? "Apa yang Kami Bangun di v1.0" : "What We Built in v1.0"}
          </h2>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Dirancang dari nol untuk kreator, developer, dan AI coding agents — tanpa biaya langganan."
              : "Designed from scratch for developers, creators, and AI coding agents — zero subscriptions."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="studio-card space-y-2.5 p-5">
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
            </div>
          ))}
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

          <div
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
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        className="mt-8 border-t py-6 text-center text-xs"
        style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span>
            ClipContext v1.0 — {isId ? "Local-first, tanpa watermark." : "Local-first, zero watermarks."}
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
