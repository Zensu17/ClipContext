import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Film,
  Moon,
  MoveHorizontal,
  Play,
  Scissors,
  Sparkles,
  Subtitles,
  Sun,
  Terminal,
  Video,
  ZoomIn,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { setAppLanguage } from "../i18n";
import { getPresetMeta, SUBTITLE_PRESETS } from "../lib/subtitlePresets";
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
type DesktopTourTab = "transcript" | "style" | "edit" | "export" | "notes";
type HardwareTierId = "eco" | "balanced" | "studio";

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

  const [heroPreset, setHeroPreset] = useState<SubtitlePresetId>("kinetic_lime");
  const [backdrop, setBackdrop] = useState<SandboxBackdropId>("ocean");
  const [autoZoomOn, setAutoZoomOn] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState(0);
  const [comparePct, setComparePct] = useState(52);
  const compareRef = useRef<HTMLDivElement | null>(null);
  const draggingCompare = useRef(false);

  const [desktopTab, setDesktopTab] = useState<DesktopTourTab>("transcript");
  const [hwTier, setHwTier] = useState<HardwareTierId>("balanced");
  const [mcpScenario, setMcpScenario] = useState<McpScenarioId>("short");
  const [installTab, setInstallTab] = useState<InstallTab>("plugin");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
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

  const updateCompareFromClientX = (clientX: number) => {
    const rect = compareRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
    setComparePct(Math.round(pct));
  };

  const metrics = isId
    ? [
        { value: "24×10", label: "Preset & Animasi" },
        { value: "22", label: "Font Modern" },
        { value: "11", label: "MCP Tools" },
        { value: "2.68 MB", label: "Installer .exe" },
      ]
    : [
        { value: "24×10", label: "Presets & Animations" },
        { value: "22", label: "Modern Fonts" },
        { value: "11", label: "MCP Tools" },
        { value: "2.68 MB", label: ".exe Installer" },
      ];

  const desktopTabs: Record<
    DesktopTourTab,
    { label: string; icon: React.ReactNode; title: string; summary: string; points: string[] }
  > = {
    transcript: {
      label: "Transcript",
      icon: <Sparkles className="h-4 w-4" aria-hidden="true" />,
      title: isId ? "Transkrip Offline + AI Subtitle Assistant" : "Offline Whisper + AI Subtitle Assistant",
      summary: isId
        ? "Ubah suara menjadi subtitle akurat langsung di laptop Anda tanpa biaya cloud, lalu rapikan atau potong video langsung dari teks."
        : "Turn speech into accurate timestamped captions directly on your machine with zero cloud fees, then polish or cut video straight from the text.",
      points: isId
        ? [
            "Model Manager Whisper offline bawaan: tiny (75 MB) hingga large-v3-turbo (1.6 GB).",
            "CUDA compute cascade otomatis (int8_float16 → float16 → int8 → float32) dengan fallback CPU int8 aman.",
            "Auto-Glossary: otomatis menarik istilah teknis dari judul, tag, dan catatan klip.",
            "Opsional AI Cloud Sub (Groq/OpenAI), 1-Click Polish, Translate Bilingual, & Quality Checker.",
            "Potong jeda hening langsung dari baris kalimat, Shift Timestamp (-0.5s/+0.5s), Merge, & Delete All.",
          ]
        : [
            "In-app offline Whisper Model Manager from tiny (75 MB) up to large-v3-turbo (1.6 GB).",
            "Automatic CUDA compute cascade (int8_float16 → float16 → int8 → float32) with safe CPU int8 fallback.",
            "Auto-Glossary automatically extracts technical terms from your title, tags, and clip notes.",
            "Optional BYOK Cloud Whisper (Groq/OpenAI), 1-Click Polish, Bilingual Translate, and Quality Checker.",
            "Text-based cutting right from transcript lines, Shift Timestamps (-0.5s/+0.5s), Merge, and Delete All.",
          ],
    },
    style: {
      label: "Subtitle Style",
      icon: <Subtitles className="h-4 w-4" aria-hidden="true" />,
      title: isId ? "24 Preset × 22 Font × 10 Animasi ASS" : "24 Presets × 22 Fonts × 10 ASS Animations",
      summary: isId
        ? "Atur tampilan dan gerak subtitle berdampingan dengan preview video yang presisi (PlayResY=1080) — tanpa perlu scroll bolak-balik."
        : "Design captions side-by-side with an accurate PlayResY=1080 video preview — drag captions vertically directly on the stage.",
      points: isId
        ? [
            "24 preset kategori Viral, Boxed, Minimal, & Dev (termasuk Kinetic Lime, Glass Frost, Cinema Crisp, Gold Editorial, Retro Arcade, Rose Creator).",
            "22 font modern termasuk Montserrat, Poppins, Outfit, Space Grotesk, JetBrains Mono, & Playfair Display.",
            "10 animasi live & native FFmpeg .ass: Static, Fade, Pop Bounce, Elastic Bounce, Slide Up, Karaoke, Active Word, Word Reveal, Typewriter, Glow Pulse.",
            "Kustom warna teks, highlight, ukuran huruf, uppercase, dan panjang karakter per baris.",
          ]
        : [
            "24 presets across Viral, Boxed, Minimal, and Dev (incl. Kinetic Lime, Glass Frost, Cinema Crisp, Gold Editorial, Retro Arcade, Rose Creator).",
            "22 modern fonts including Montserrat, Poppins, Outfit, Space Grotesk, JetBrains Mono, and Playfair Display.",
            "10 animations rendered live and in native FFmpeg .ass: Static, Fade, Pop Bounce, Elastic Bounce, Slide Up, Karaoke, Active Word, Word Reveal, Typewriter, Glow Pulse.",
            "Custom text color, highlight color, font size, uppercase toggle, and balanced line wrapping.",
          ],
    },
    edit: {
      label: "Video Edit",
      icon: <Scissors className="h-4 w-4" aria-hidden="true" />,
      title: isId ? "Non-Destructive Video Editor & Timeline" : "Non-Destructive Video Editor & Timeline",
      summary: isId
        ? "Percantik rekaman layar mentah menjadi video demo profesional tanpa pernah merusak file sumber asli Anda."
        : "Transform raw screen recordings into studio-grade demos while keeping your original source video completely untouched.",
      points: isId
        ? [
            "Screen Studio Backdrop: 6 gradien studio atau warna solid brand kustom (hex picker), Padding (%), dan Corner Radius (px).",
            "Auto-Zoom / Spotlight Keyframes (1.25x–2.0x) yang dirender mulus secara native oleh FFmpeg.",
            "Privacy Blur Boxes: tutup API key, password, email, atau notifikasi pribadi pada rentang waktu tertentu.",
            "Auto-Remove Silence, Aspect Ratio (16:9 / 9:16 / 1:1 / 4:5), Speed (0.75x–2x), Studio Voice Polish, Color Grading, Flip/Rotate, & Watermark.",
            "Waveform Timeline lengkap: Time Ruler, Split (S), Trim Start/End (I/O), Marker (M), Auto-Zoom Track, & Undo/Redo.",
          ]
        : [
            "Screen Studio Backdrop: 6 studio gradients or custom solid brand hex colors, Padding (%), and Corner Radius (px).",
            "Auto-Zoom / Spotlight Keyframes (1.25x–2.0x) rendered natively in FFmpeg.",
            "Privacy Blur Boxes: mask API keys, passwords, emails, or popups across exact time ranges.",
            "Auto-Remove Silence, Aspect Ratio (16:9 / 9:16 / 1:1 / 4:5), Speed (0.75x–2x), Studio Voice Polish, Color Grading, Flip/Rotate, and Watermark.",
            "Interactive Waveform Timeline with Time Ruler, Split (S), Trim Start/End (I/O), Markers (M), Auto-Zoom Track, and Undo/Redo.",
          ],
    },
    export: {
      label: "Export",
      icon: <Film className="h-4 w-4" aria-hidden="true" />,
      title: isId ? "Export Cepat, Studio Recipes & YouTube Pack" : "Fast Export, Studio Recipes & YouTube Pack",
      summary: isId
        ? "Render MP4 berkecepatan tinggi lintas GPU/CPU dengan progress real-time, tombol cancel, dan estimasi ukuran sebelum export dimulai."
        : "Render high-speed MP4s across every CPU/GPU with live progress, safe cancel, and a clear Pre-Flight Summary before rendering.",
      points: isId
        ? [
            "3 Studio Recipes bawaan (TikTok Dev Short, Screen Studio Demo, Clean YouTube Tutorial) + simpan resep kustom Anda.",
            "Export Pre-Flight Summary menampilkan durasi akhir, estimasi ukuran file, rasio aspek, & efek aktif.",
            "1-Click 'Copy YouTube Pack' (judul + catatan + timestamp chapters + hashtag siap tempel).",
            "Export subtitle ter-remap otomatis mengikuti potongan video & kecepatan (.ass, .srt, .vtt).",
          ]
        : [
            "3 built-in Studio Recipes (TikTok Dev Short, Screen Studio Demo, Clean YouTube Tutorial) plus unlimited custom recipes.",
            "Export Pre-Flight Summary displays final duration, estimated file size, aspect ratio, and active effects.",
            "1-Click 'Copy YouTube Pack' (title + notes + timestamp chapters + hashtags ready to paste).",
            "Automatic timestamp remapping for .ass, .srt, and .vtt exports after cuts and speed changes.",
          ],
    },
    notes: {
      label: "Notes & AI",
      icon: <FileText className="h-4 w-4" aria-hidden="true" />,
      title: isId ? "Pusat Konteks Klip untuk Manusia & AI Agents" : "Context Hub for Humans & AI Coding Agents",
      summary: isId
        ? "Ini adalah jembatan utama antara rekaman video Anda dan AI coding agent. Setiap catatan tersimpan rapi dan dapat langsung dicari maupun dibaca AI."
        : "The bridge connecting your screen recordings to AI coding agents. Everything saved here becomes structured, searchable engineering context.",
      points: isId
        ? [
            "Simpan judul, tag, langkah reproduksi bug, dan catatan teknis klip di satu tempat.",
            "Otomatis tersinkron ke file Markdown (.md) lokal di folder library Anda.",
            "Langsung terindeks ke pencarian instan Ctrl+K (SQLite FTS5) — temukan rekaman lama dalam < 1 ms.",
            "Dipakai otomatis saat klik 'Copy for AI' atau saat dibaca AI via 11 MCP Tools.",
            "Tombol 'AI Auto-Fill Notes & Tags' menyusun draf judul, tag, & ringkasan langsung dari transkrip.",
          ]
        : [
            "Store clip title, tags, bug reproduction steps, and technical notes in one organized place.",
            "Automatically synced to a local Markdown (.md) file inside your library folder.",
            "Instantly indexed for Ctrl+K full-text search (SQLite FTS5) across every recording.",
            "Feeds 'Copy for AI' and AI coding agents connected via the 11 MCP Tools.",
            "1-Click 'AI Auto-Fill Notes & Tags' drafts title, tags, and bullet summaries from your transcript.",
          ],
    },
  };

  const hardwareConfigs: Record<
    HardwareTierId,
    { label: string; spec: string; encoder: string; fps: string; whisper: string; note: string }
  > = {
    eco: {
      label: isId ? "Low-End / Laptop Hemat" : "Eco / Low-End Laptop",
      spec: isId ? "2–4 core · RAM ≤ 4.5–6 GB · Tanpa GPU" : "2–4 cores · ≤ 4.5–6 GB RAM · Integrated GPU",
      encoder: "h264_mf / libx264 (ultrafast)",
      fps: "24 fps · 720p cap",
      whisper: "tiny (75 MB, RAM ≤ 4.5 GB) · CPU int8",
      note: isId
        ? "Efek UI berat otomatis dikurangi dan proses FFmpeg/Whisper dijalankan di BELOW_NORMAL_PRIORITY_CLASS agar mouse & Windows tetap lancar."
        : "Heavy UI effects are automatically toned down and FFmpeg/Whisper run at BELOW_NORMAL_PRIORITY_CLASS so Windows stays responsive.",
    },
    balanced: {
      label: isId ? "Balanced / Menengah" : "Balanced / Mainstream",
      spec: isId ? "6–8 core · RAM 8–12 GB · Intel/AMD iGPU" : "6–8 cores · 8–12 GB RAM · Intel/AMD iGPU",
      encoder: "h264_qsv / h264_amf / h264_mf",
      fps: "30 fps · Native res",
      whisper: "small (480 MB) · CPU int8 / CUDA",
      note: isId
        ? "Encoder diprobe secara paralel saat startup agar cold-start 3–4× lebih cepat, dengan fallback otomatis GPU → libx264 bila driver bermasalah."
        : "Encoders are probed in parallel at startup for faster launch, with automatic GPU → libx264 fallback if a driver fails mid-export.",
    },
    studio: {
      label: isId ? "Studio / Creator RTX" : "Studio / Creator RTX",
      spec: isId ? "10+ core · RAM 16 GB+ · NVIDIA / QSV" : "10+ cores · 16 GB+ RAM · NVIDIA / QSV",
      encoder: "h264_nvenc (p4, CRF 19)",
      fps: "60 fps · Full native res",
      whisper: "large-v3-turbo (CUDA cascade)",
      note: isId
        ? "Mengaktifkan CUDA compute cascade (int8_float16 → float16 → int8 → float32) sehingga baik RTX modern maupun GTX lama tetap terakselerasi."
        : "Uses a CUDA compute cascade (int8_float16 → float16 → int8 → float32) so both modern RTX and older GTX GPUs accelerate cleanly.",
    },
  };

  const mcpTools = {
    read: [
      { name: "list_clips", desc: isId ? "Daftar rekaman terbaru & filter tag." : "List saved clips with optional tag filter." },
      { name: "search_clips", desc: isId ? "Pencarian cepat SQLite FTS5." : "Instant SQLite FTS5 full-text search." },
      { name: "get_clip_transcript", desc: isId ? "Ambil segmen & timestamp lengkap." : "Fetch full clip record & timestamped segments." },
      { name: "get_clip_markdown", desc: isId ? "Ambil catatan Markdown & konteks AI." : "Return formatted Markdown context note." },
      { name: "get_clip_edit_state", desc: isId ? "Baca EditPlan non-destruktif saat ini." : "Inspect current non-destructive ClipEditPlan." },
    ],
    edit: [
      { name: "update_clip_metadata", desc: isId ? "Ubah judul, catatan, & tag (sync .md)." : "Update title, notes & tags (syncs .md & FTS5)." },
      { name: "update_clip_transcript", desc: isId ? "Koreksi transkrip jaga timestamp." : "Replace segments while syncing FTS5 & .md." },
      { name: "apply_subtitle_preset", desc: isId ? "Terapkan 1 dari 24 preset live." : "Apply any of the 24 presets to sidecar." },
      { name: "set_video_edits", desc: isId ? "Atur crop, backdrop, zoom, blur, & audio." : "Configure ratio, backdrop, zoom, blur & audio." },
    ],
    media: [
      { name: "detect_clip_silence", desc: isId ? "Deteksi jeda hening via FFmpeg." : "Run FFmpeg silencedetect returning keep ranges." },
      { name: "export_clip_media", desc: isId ? "Export .srt / .vtt langsung ke disk." : "Export remapped .srt or .vtt file to disk." },
    ],
  };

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
        { tool: "detect_clip_silence", args: '{ "clip_id": "clip-demo", "noise_db": -32 }', result: "→ 4 speech ranges kept · 18.4s removed" },
        { tool: "set_video_edits", args: '{ "aspect_ratio": "9:16", "backdrop_preset": "ocean_slate" }', result: "→ EditPlan saved (non-destructive)" },
        { tool: "apply_subtitle_preset", args: '{ "clip_id": "clip-demo", "preset_id": "kinetic_lime" }', result: "→ Synced live to desktop studio" },
      ],
    },
    proofread: {
      label: isId ? "Koreksi istilah teknis" : "Proofread tech terms",
      prompt: isId
        ? '"Perbaiki salah eja istilah teknis di transkrip tanpa mengubah timestamp."'
        : '"Fix misspelled technical acronyms in the transcript while preserving every timestamp."',
      steps: [
        { tool: "list_clips", args: '{ "limit": 5 }', result: '→ Found "Checkout API Bug Demo" (01:42)' },
        { tool: "get_clip_transcript", args: '{ "clip_id": "clip-demo" }', result: '→ 24 segments ("O Off 401" → "OAuth 401")' },
        { tool: "update_clip_transcript", args: '{ "segments": "[24 verified segments]" }', result: "→ SQLite FTS5 & Markdown updated" },
      ],
    },
    search: {
      label: isId ? "Cari bug OAuth 401" : "Search OAuth 401 bug",
      prompt: isId
        ? '"Cari rekaman yang membahas error OAuth 401 lalu rangkum langkah reproduksinya."'
        : '"Find recordings mentioning OAuth 401 and summarize the exact repro steps."',
      steps: [
        { tool: "search_clips", args: '{ "query": "OAuth 401" }', result: "→ 2 matching recordings via FTS5 (0.8 ms)" },
        { tool: "get_clip_markdown", args: '{ "clip_id": "clip-auth" }', result: "→ Frontmatter + Notes & AI loaded" },
        { tool: "update_clip_metadata", args: '{ "tags": "bug,oauth,verified" }', result: "→ Repro checklist pinned to notes" },
      ],
    },
  };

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
        ? "Coba langsung di browser dengan video demo HD bergerak & efek suara, drag-drop video lokal (.mp4/.webm), impor .srt, edit transkrip, & download subtitle."
        : "Try instantly in your browser with the HD SFX-animated demo clip, local video/SRT import, editing, and client-side subtitle export.",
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
        ? "Satu paket plugin Antigravity resmi (11 MCP tools + skill clipcontext-studio + aturan keamanan agent) dari runtime khusus proyek ClipContext."
        : "Official Antigravity plugin bundle (11 MCP tools + clipcontext-studio skill + agent safety rules) running from ClipContext's dedicated runtime directory.",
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

  const faqs = isId
    ? [
        {
          q: "Apakah ClipContext benar-benar gratis dan tanpa watermark?",
          a: "Ya. ClipContext v1.0 berlisensi MIT, 100% gratis, tanpa watermark pada hasil export MP4 maupun subtitle, dan tidak mewajibkan langganan cloud.",
        },
        {
          q: "Apakah aman dijalankan di laptop low-end tanpa GPU NVIDIA?",
          a: "Sangat aman. Aplikasi mendeteksi jumlah core CPU, RAM, dan encoder secara paralel (NVENC, QSV, AMF, Windows Media Foundation, x264), memilih mode Eco (24fps, 720p, Whisper tiny/base) untuk RAM rendah, dan memakai prioritas background rendah agar Windows tidak lag.",
        },
        {
          q: "Di mana video dan catatan saya disimpan?",
          a: "Semua tersimpan 100% lokal di folder pilihan Anda (default %LOCALAPPDATA%\\ClipContext). Anda bebas memindahkannya ke drive lain saat pertama kali membuka aplikasi atau melalui Settings → System Info → Change Folder.",
        },
        {
          q: "Apa beda memasang MCP Server saja vs AI Plugin Antigravity?",
          a: "MCP Only hanya menambahkan konfigurasi server 11-tool ke mcp_config.json (cocok untuk Cursor/Claude Desktop/Windsurf). AI Plugin membundel server MCP tersebut sekaligus skill workflow clipcontext-studio dan aturan keamanan agent agar bisa diaktifkan/dinonaktifkan dengan mudah.",
        },
        {
          q: "Apakah folder repo kode sumber harus tetap ada setelah install Plugin/MCP?",
          a: "Tidak perlu. Skrip install.ps1 otomatis men-deploy runtime produksi mandiri ke %LOCALAPPDATA%\\ClipContext\\mcp-server sehingga plugin & MCP tetap jalan walau folder clone repo dipindahkan atau dihapus.",
        },
      ]
    : [
        {
          q: "Is ClipContext completely free with zero watermarks?",
          a: "Yes. ClipContext v1.0 is MIT-licensed, 100% free, adds zero watermarks to exported MP4s or subtitles, and requires no cloud subscription.",
        },
        {
          q: "Will it run smoothly on a low-end laptop without an NVIDIA GPU?",
          a: "Yes. ClipContext probes CPU cores, RAM, and encoders in parallel (NVENC, QSV, AMF, Windows Media Foundation, x264), automatically selects Eco mode (24fps, 720p, Whisper tiny/base) on low RAM, and runs background media jobs at below-normal priority.",
        },
        {
          q: "Where are my recordings and notes stored?",
          a: "Everything stays 100% local in a folder you pick (default %LOCALAPPDATA%\\ClipContext). Change it anytime on first launch or via Settings → System Info → Change Folder.",
        },
        {
          q: "What is the difference between MCP Only and the AI Plugin?",
          a: "MCP Only wires the standalone 11-tool stdio server into your client's mcp_config.json (Cursor, Claude Desktop, Windsurf). The AI Plugin bundles that MCP server plus the clipcontext-studio workflow skill and safety rules so you can toggle it cleanly.",
        },
        {
          q: "Do I need to keep the cloned repository after installing MCP/Plugin?",
          a: "No. install.ps1 deploys a standalone production runtime to %LOCALAPPDATA%\\ClipContext\\mcp-server, keeping your MCP setup working even if you move or delete the source repo.",
        },
      ];

  const activeDesktop = desktopTabs[desktopTab];
  const activeHw = hardwareConfigs[hwTier];
  const activeScenario = mcpScenarios[mcpScenario];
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
        className="fixed inset-x-0 top-0 z-50 h-[2px] origin-left"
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
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-base font-bold tracking-tight">ClipContext</span>
            <span
              className="font-mono-readout rounded-full border px-2 py-0.5 text-[11px] font-semibold"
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
            <a href="#intro-video" className="hover:text-[var(--text-primary)]">{isId ? "Video" : "Intro Film"}</a>
            <a href="#before-after" className="hover:text-[var(--text-primary)]">Before / After</a>
            <a href="#desktop-features" className="hover:text-[var(--text-primary)]">{isId ? "Desktop App" : "Desktop App"}</a>
            <a href="#ai-mcp" className="hover:text-[var(--text-primary)]">AI MCP</a>
            <a href="#modular-install" className="hover:text-[var(--text-primary)]">{isId ? "Instalasi" : "Install"}</a>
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
              <option value="en">EN</option>
              <option value="id">ID</option>
            </select>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="control-surface flex h-[34px] w-[34px] items-center justify-center"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={() => onLaunchPlayground(true)}
              className="btn-accent flex min-h-[34px] items-center gap-1.5 px-3.5 text-xs font-semibold"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {isId ? "Playground" : "Playground"}
            </button>
          </div>
        </div>
      </header>

      {/* Proportional Hero + Interactive Mini Studio Sandbox */}
      <section className="landing-grid-bg border-b" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <span
                className="inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                }}
              >
                <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                <span>v1.0.0 · 2.68 MB Windows Installer · NVENC / QSV / AMF / MF / x264</span>
              </span>

              <motion.h1
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: EASE_OUT }}
                className="text-3xl leading-[1.12] font-bold tracking-tight sm:text-4xl lg:text-[2.75rem]"
              >
                {isId
                  ? "Studio video lokal, subtitle animasi, dan jembatan AI MCP dalam satu aplikasi ringan."
                  : "Local-first video studio, animated captions, and an AI MCP bridge in one lightweight app."}
              </motion.h1>

              <p className="max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-secondary)" }}>
                {isId
                  ? "Rekam layar, transkrip offline dengan Whisper, potong jeda hening dari teks, tambahkan Screen Studio Backdrop & Auto-Zoom, lalu hubungkan langsung ke Cursor, Claude, atau Antigravity via 11 MCP tools — tanpa biaya langganan atau watermark."
                  : "Record screens, transcribe offline with Whisper, cut silence from text, wrap footage in Screen Studio Backdrops with Auto-Zoom, and wire clips directly to Cursor, Claude, or Antigravity via 11 MCP tools — zero subscriptions or watermarks."}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onLaunchPlayground(true)}
                  className="btn-accent flex min-h-[40px] items-center gap-2 px-4 text-sm font-semibold"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  {isId ? "Coba Web Playground" : "Launch Web Playground"}
                </button>

                <a href="#intro-video" className="control-surface flex min-h-[40px] items-center gap-2 px-4 text-sm font-medium">
                  <Video className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
                  {isId ? "Tonton Film Intro (HD)" : "Watch HD Intro Film"}
                </a>

                <a href={RELEASES_URL} target="_blank" rel="noreferrer" className="control-surface flex min-h-[40px] items-center gap-2 px-4 text-sm font-medium">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  .exe (2.68 MB)
                </a>
              </div>

              <div className="grid max-w-lg grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4">
                {metrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-[8px] border px-3 py-2"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "color-mix(in srgb, var(--bg-surface) 84%, transparent)",
                    }}
                  >
                    <div className="font-mono-readout text-base font-bold">{m.value}</div>
                    <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>{m.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Mini Studio Sandbox */}
            <div className="lg:col-span-5">
              <div className="studio-card overflow-hidden p-3 shadow-xl">
                <div
                  className="relative flex aspect-video w-full flex-col justify-between overflow-hidden rounded-[10px] p-3.5 transition-colors duration-300"
                  style={{ background: SANDBOX_BACKDROPS[backdrop].bg }}
                >
                  <div
                    className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[8px] bg-[#0b0e14] p-3 shadow-xl"
                    style={{
                      transform: autoZoomOn ? "scale(1.18)" : "scale(1)",
                      transformOrigin: "50% 56%",
                      transition: "transform 240ms var(--ease-out)",
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] text-white/65">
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
                          initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 3 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.16, ease: EASE_OUT }}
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
                                  transform: active && !reduceMotion ? "scale(1.07)" : "scale(1)",
                                  display: "inline-block",
                                  transition: "transform 150ms var(--ease-out), color 130ms ease",
                                }}
                              >
                                {word}
                              </span>
                            );
                          })}
                        </motion.div>
                      </AnimatePresence>
                    </div>

                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full w-full origin-left rounded-full"
                        style={{
                          backgroundColor: "var(--accent)",
                          transform: `scaleX(${(activeWordIdx + 1) / sampleWords.length})`,
                          transition: "transform 340ms var(--ease-out)",
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PREVIEW_PRESETS.map((pid) => {
                      const p = getPresetMeta(pid);
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setHeroPreset(pid)}
                          className={`min-h-[28px] px-2.5 text-xs font-medium ${heroPreset === pid ? "btn-accent" : "control-surface"}`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: "var(--border-subtle)" }}>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs" style={{ color: "var(--text-secondary)" }}>Backdrop:</span>
                      {(Object.keys(SANDBOX_BACKDROPS) as SandboxBackdropId[]).map((bid) => (
                        <button
                          key={bid}
                          type="button"
                          aria-label={SANDBOX_BACKDROPS[bid].label}
                          title={SANDBOX_BACKDROPS[bid].label}
                          onClick={() => setBackdrop(bid)}
                          className="h-5 w-5 rounded-full border-2 transition-transform active:scale-95"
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
                      className={`flex min-h-[28px] items-center gap-1 px-2.5 text-xs font-medium ${autoZoomOn ? "btn-accent" : "control-surface"}`}
                    >
                      <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                      Auto-Zoom
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Preset Marquee */}
      <section
        aria-label="Subtitle presets strip"
        className="marquee-wrap overflow-hidden border-b py-3"
        style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface)" }}
      >
        <div className="marquee-track gap-3 pr-3">
          {[...marqueeItems, ...marqueeItems].map((p, idx) => (
            <button
              key={`${p.id}-${idx}`}
              type="button"
              onClick={() => setHeroPreset(p.id)}
              className="flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors hover:border-[var(--accent)]"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.highlightColor }} aria-hidden="true" />
              <span style={{ fontFamily: p.fontFamily }}>{p.label}</span>
              <span className="font-mono-readout text-[11px]" style={{ color: "var(--text-secondary)" }}>
                {p.recommendedAnimation}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Full HD SFX Intro Film Showcase */}
      <section id="intro-video" className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="mb-5 space-y-1.5 text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {isId ? "Film Perkenalan ClipContext v1.0 (Full HD · SFX)" : "Watch ClipContext v1.0 in Action (Full HD · SFX)"}
          </h2>
          <p className="mx-auto max-w-xl text-sm" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Dibuat dengan HyperFrames — efek suara studio asli & animasi kursor nyata tanpa dubbing."
              : "Built with HyperFrames — real studio sound effects and crisp cursor motion with zero robotic dubbing."}
          </p>
        </div>

        <div className="studio-card overflow-hidden p-2.5 shadow-xl">
          <div className="relative aspect-video w-full overflow-hidden rounded-[8px] bg-black">
            <video
              controls
              playsInline
              preload="metadata"
              src="./clipcontext-intro.mp4"
              className="h-full w-full object-contain"
              aria-label={isId ? "Video perkenalan ClipContext v1.0 HD" : "ClipContext v1.0 HD intro film"}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs" style={{ color: "var(--text-secondary)" }}>
            <span>1920×1080 Full HD · 30 fps · Studio SFX (-16 LUFS)</span>
            <button
              type="button"
              onClick={() => onLaunchPlayground(true)}
              className="font-semibold hover:underline"
              style={{ color: "var(--accent)" }}
            >
              {isId ? "Coba Demo Interaktif →" : "Open Interactive Playground →"}
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Before / After Drag Slider */}
      <section id="before-after" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="studio-card grid grid-cols-1 items-center gap-6 p-5 sm:p-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {isId ? "Before vs After Sekali Klik" : "Raw Capture vs Studio Output"}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Geser garis pembanding untuk melihat bagaimana ClipContext mengubah rekaman layar mentah (terpotong, API key terbuka, tanpa subtitle) menjadi video demo rapi dengan Backdrop gradien, sudut membulat, Privacy Blur, dan subtitle animasi."
                : "Drag the divider to see how ClipContext turns a plain raw recording (flat edges, exposed API key, no captions) into a polished demo with a gradient backdrop, rounded corners, privacy blur, and animated captions."}
            </p>
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: "var(--accent)" }}>
              <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>{isId ? `Posisi pembanding: ${comparePct}%` : `Split position: ${comparePct}%`}</span>
            </div>
            <input
              type="range"
              min={8}
              max={92}
              value={comparePct}
              aria-label="Before and after comparison slider"
              onChange={(e) => setComparePct(Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>

          <div
            ref={compareRef}
            onPointerDown={(e) => {
              draggingCompare.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateCompareFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingCompare.current) return;
              updateCompareFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              draggingCompare.current = false;
            }}
            onPointerCancel={() => {
              draggingCompare.current = false;
            }}
            className="relative aspect-video cursor-ew-resize overflow-hidden rounded-[10px] border select-none lg:col-span-7"
            style={{ borderColor: "var(--border-control)" }}
          >
            {/* Base layer: BEFORE (raw capture) */}
            <div className="absolute inset-0 flex flex-col justify-between bg-[#0e0e10] p-5">
              <span className="font-mono-readout w-fit rounded bg-white/10 px-2 py-0.5 text-[11px] text-white/70">
                BEFORE · RAW CAPTURE
              </span>
              <div className="my-auto space-y-2 font-mono text-xs text-slate-300 sm:text-sm">
                <p>POST /v1/auth/callback → 200 OK</p>
                <p className="w-fit rounded bg-rose-500/20 px-2 py-1 text-rose-300">
                  API_KEY = sk_live_EXPOSED_9981
                </p>
                <p className="text-slate-500">// No backdrop · No captions · Flat corners</p>
              </div>
              <span className="text-[11px] text-white/40">00:12 / 01:45</span>
            </div>

            {/* Clipped top layer: AFTER (ClipContext Studio Output) */}
            <div
              className="absolute inset-0 flex items-center justify-center p-4 sm:p-5"
              style={{
                background: "linear-gradient(135deg, #0ea5e9 0%, #1e3a8a 100%)",
                clipPath: `inset(0 ${100 - comparePct}% 0 0)`,
              }}
            >
              <div className="flex h-full w-full flex-col justify-between rounded-[12px] bg-[#0b0e14] p-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="font-mono-readout rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-300">
                    AFTER · CLIPCONTEXT
                  </span>
                  <span className="font-mono-readout text-[11px] text-amber-300">ZOOM 1.35x</span>
                </div>
                <div className="my-auto space-y-2 font-mono text-xs text-slate-200 sm:text-sm">
                  <p>POST /v1/auth/callback → 200 OK</p>
                  <p className="w-fit rounded border border-amber-400/60 bg-slate-500/30 px-2 py-1 blur-[3px] select-none">
                    API_KEY = sk_live_HIDDEN_XXXX
                  </p>
                </div>
                <div className="text-center text-sm font-black tracking-wide text-white uppercase sm:text-base" style={{ textShadow: "0 2px 0 #090d0b" }}>
                  SHIP <span style={{ color: "#a3e635" }}>CLEANER</span> DEMOS
                </div>
              </div>
            </div>

            {/* Divider line & handle */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.8)]"
              style={{ left: `${comparePct}%` }}
            >
              <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white bg-[#141311] text-white shadow-lg">
                <MoveHorizontal className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deep-Dive Desktop App 5-Tab Tour */}
      <section id="desktop-features" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-5 space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {isId ? "Jelajahi 5 Tab Utama di Desktop App" : "Inside the ClipContext Desktop Studio"}
          </h2>
          <p className="max-w-2xl text-sm" style={{ color: "var(--text-secondary)" }}>
            {isId
              ? "Pilih tab di bawah untuk membaca penjelasan lengkap setiap fitur yang tersedia di aplikasi Windows."
              : "Click through every studio tab below to see exactly what the Windows desktop application does."}
          </p>
        </div>

        <div className="studio-card p-5 sm:p-6">
          <div
            className="mb-5 inline-flex flex-wrap gap-1 rounded-[9px] border p-1"
            role="tablist"
            aria-label="Desktop studio tabs"
            style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}
          >
            {(Object.keys(desktopTabs) as DesktopTourTab[]).map((tid) => {
              const active = desktopTab === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDesktopTab(tid)}
                  className="relative flex min-h-[34px] items-center gap-1.5 px-3 text-xs font-semibold"
                  style={{ color: active ? "var(--accent-btn-fg)" : "var(--text-secondary)" }}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-tour-pill"
                      transition={{ type: "spring", duration: 0.25, bounce: 0.14 }}
                      className="absolute inset-0 rounded-[6px]"
                      style={{ backgroundColor: "var(--accent-btn-bg)" }}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {desktopTabs[tid].icon}
                    {desktopTabs[tid].label}
                  </span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={desktopTab}
              initial={reduceMotion ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="grid grid-cols-1 gap-5 lg:grid-cols-12"
            >
              <div className="space-y-2 lg:col-span-5">
                <h3 className="text-lg font-bold">{activeDesktop.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {activeDesktop.summary}
                </p>
              </div>
              <ul className="space-y-2 lg:col-span-7">
                {activeDesktop.points.map((pt) => (
                  <li
                    key={pt}
                    className="flex items-start gap-2.5 rounded-[8px] border px-3.5 py-2.5 text-sm leading-relaxed"
                    style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}
                  >
                    <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Interactive Hardware Tier Auto-Estimator */}
      <section id="hardware" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="studio-card space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {isId ? "Optimal di Semua CPU & GPU" : "Tuned for Every CPU & GPU"}
              </h2>
              <p className="max-w-2xl text-sm" style={{ color: "var(--text-secondary)" }}>
                {isId
                  ? "Pilih spesifikasi laptop Anda untuk melihat profil otomatis yang diterapkan ClipContext."
                  : "Pick your machine tier to preview the exact hardware profile ClipContext configures automatically."}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(hardwareConfigs) as HardwareTierId[]).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setHwTier(tid)}
                  className={`min-h-[34px] px-3 text-xs font-semibold ${hwTier === tid ? "btn-accent" : "control-surface"}`}
                >
                  {tid === "eco" ? "Low-End 4 GB" : tid === "balanced" ? "Balanced 8–12 GB" : "Studio / RTX 16 GB+"}
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={hwTier}
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="rounded-[8px] border p-3.5" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  <Cpu className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} /> Profile
                </div>
                <div className="mt-1 text-sm font-bold">{activeHw.label}</div>
                <div className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>{activeHw.spec}</div>
              </div>
              <div className="rounded-[8px] border p-3.5" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                <div className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>Video Encoder</div>
                <div className="font-mono-readout mt-1 text-sm font-bold">{activeHw.encoder}</div>
                <div className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>Auto fallback → libx264</div>
              </div>
              <div className="rounded-[8px] border p-3.5" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                <div className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>Capture Target</div>
                <div className="font-mono-readout mt-1 text-sm font-bold">{activeHw.fps}</div>
                <div className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>Zero frame-drop priority</div>
              </div>
              <div className="rounded-[8px] border p-3.5" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
                <div className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>Offline Whisper</div>
                <div className="font-mono-readout mt-1 text-sm font-bold">{activeHw.whisper}</div>
                <div className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>Thread-pinned (OMP/MKL)</div>
              </div>
            </motion.div>
          </AnimatePresence>

          <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {activeHw.note}
          </p>
        </div>
      </section>

      {/* Deep-Dive MCP Server Simulator + Complete 11-Tool Reference */}
      <section id="ai-mcp" className="mx-auto max-w-6xl space-y-5 px-4 py-10 sm:px-6">
        <div className="studio-card grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {isId ? "11-Tool MCP Server & AI Agent Plugin" : "11-Tool MCP Server & AI Plugin"}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Hubungkan Cursor, Claude Desktop, Windsurf, atau Antigravity langsung ke klip lokal Anda. Runtime di-deploy ke %LOCALAPPDATA%\\ClipContext\\mcp-server (mandiri dari folder kode sumber)."
                : "Wire Cursor, Claude Desktop, Windsurf, or Antigravity directly to your local clips. Deployed to %LOCALAPPDATA%\\ClipContext\\mcp-server (independent of your cloned repo)."}
            </p>
            <div className="flex flex-col gap-2">
              {(Object.keys(mcpScenarios) as McpScenarioId[]).map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => setMcpScenario(sid)}
                  className={`flex min-h-[38px] items-center justify-between px-3.5 text-left text-xs font-semibold ${mcpScenario === sid ? "btn-accent" : "control-surface"}`}
                >
                  <span>{mcpScenarios[sid].label}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col overflow-hidden rounded-[10px] border lg:col-span-7" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-stage)" }}>
            <div className="flex items-center justify-between border-b px-4 py-2.5 text-xs" style={{ borderColor: "rgba(255,255,255,0.08)", color: "rgba(243,241,236,0.75)" }}>
              <span className="font-mono-readout flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                clipcontext-mcp · v1.0.0
              </span>
              <button
                type="button"
                onClick={() => copySnippet("mcp-sim", mcpJsonSnippet)}
                className="flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-white/85 hover:bg-white/10"
              >
                {copiedId === "mcp-sim" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {isId ? "Salin Config" : "Copy Config"}
              </button>
            </div>
            <div className="flex-1 p-4">
              <AnimatePresence mode="wait">
                <motion.div
                  key={mcpScenario}
                  initial={reduceMotion ? false : { opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  className="space-y-2.5"
                >
                  <div className="rounded-[6px] border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/95">
                    {activeScenario.prompt}
                  </div>
                  {activeScenario.steps.map((s) => (
                    <div key={s.tool} className="font-mono-readout rounded-[6px] border border-white/10 bg-black/35 p-2.5 text-xs">
                      <div className="flex flex-wrap gap-1.5">
                        <span style={{ color: "var(--accent)" }}>tool_call</span>
                        <span className="font-semibold text-white">{s.tool}</span>
                        <span className="text-white/60">{s.args}</span>
                      </div>
                      <div className="mt-1 text-emerald-400">{s.result}</div>
                    </div>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Complete 11-Tool Reference Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { title: isId ? "Read Tools (5)" : "Read Tools (5)", items: mcpTools.read, badge: "READ-ONLY" },
            { title: isId ? "Edit Tools (4)" : "Edit Tools (4)", items: mcpTools.edit, badge: "SYNCED" },
            { title: isId ? "Media Tools (2)" : "Media Tools (2)", items: mcpTools.media, badge: "FFMPEG" },
          ].map((grp) => (
            <div key={grp.title} className="studio-card space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{grp.title}</h3>
                <span className="font-mono-readout rounded px-2 py-0.5 text-[10px] font-semibold" style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}>
                  {grp.badge}
                </span>
              </div>
              <ul className="space-y-2">
                {grp.items.map((item) => (
                  <li key={item.name} className="border-t pt-2 first:border-t-0 first:pt-0" style={{ borderColor: "var(--border-subtle)" }}>
                    <div className="font-mono-readout text-xs font-semibold">{item.name}</div>
                    <div className="text-xs" style={{ color: "var(--text-secondary)" }}>{item.desc}</div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Modular Install Picker */}
      <section id="modular-install" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="studio-card space-y-5 p-5 sm:p-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {isId ? "Instalasi Modular — Pilih Sesuai Kebutuhan" : "Modular Setup — Install Only What You Need"}
            </h2>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              {isId
                ? "Tidak wajib install semuanya. Pilih Web Only, Desktop App, MCP Server mandiri, AI Plugin, atau All-in-One."
                : "Use Web Only, Desktop App, standalone MCP Server, the AI Agent Plugin, or combine them all."}
            </p>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-[9px] border p-1" role="tablist" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
            {(Object.keys(installModes) as InstallTab[]).map((tabId) => {
              const active = installTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setInstallTab(tabId)}
                  className="relative flex min-h-[34px] items-center px-3.5 text-xs font-semibold"
                  style={{ color: active ? "var(--accent-btn-fg)" : "var(--text-secondary)" }}
                >
                  {active && (
                    <motion.span
                      layoutId="install-tab-pill"
                      transition={{ type: "spring", duration: 0.25, bounce: 0.14 }}
                      className="absolute inset-0 rounded-[6px]"
                      style={{ backgroundColor: "var(--accent-btn-bg)" }}
                    />
                  )}
                  <span className="relative z-10">{installModes[tabId].label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={installTab}
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="space-y-3 rounded-[10px] border p-4"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold">{activeInstall.label}</h3>
                <span className="font-mono-readout rounded-full border px-2.5 py-0.5 text-[11px] font-medium" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}>
                  {activeInstall.badge}
                </span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>{activeInstall.desc}</p>

              {activeInstall.code && (
                <div className="relative">
                  <pre className="font-mono-readout overflow-x-auto rounded-[8px] border p-3.5 pr-12 text-xs leading-relaxed" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-stage)", color: "var(--text-primary)" }}>
                    {activeInstall.code}
                  </pre>
                  <button
                    type="button"
                    onClick={() => copySnippet(installTab, activeInstall.code!)}
                    aria-label="Copy snippet"
                    className="control-surface absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center"
                  >
                    {copiedId === installTab ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              )}

              {activeInstall.cta && (
                <button type="button" onClick={activeInstall.cta.onClick} className="btn-accent min-h-[38px] px-4 text-xs font-semibold">
                  {activeInstall.cta.label}
                </button>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Beginner FAQ Accordion */}
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h2 className="mb-5 text-center text-2xl font-bold tracking-tight sm:text-3xl">
          {isId ? "Pertanyaan Umum (FAQ)" : "Frequently Asked Questions"}
        </h2>
        <div className="space-y-2.5">
          {faqs.map((f, idx) => {
            const open = openFaq === idx;
            return (
              <div key={f.q} className="studio-card overflow-hidden">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-semibold"
                >
                  <span>{f.q}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 transition-transform duration-150"
                    style={{
                      color: "var(--text-secondary)",
                      transform: open ? "rotate(180deg)" : "rotate(0deg)",
                    }}
                    aria-hidden="true"
                  />
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.14 }}
                      className="border-t px-4 py-3 text-sm leading-relaxed"
                      style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
                    >
                      {f.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-8 border-t py-6 text-xs" style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span>
            ClipContext v1.0.0 — MIT License ·{" "}
            {isId ? "Local-first, tanpa watermark." : "Local-first, zero watermarks."}
          </span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => onLaunchPlayground(true)} className="font-semibold hover:underline" style={{ color: "var(--accent)" }}>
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
