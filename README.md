<p align="center">
  <img src="public/social-preview.png" alt="ClipContext v1.0 — Local-First Video Studio & AI MCP Bridge" width="100%" />
</p>

<h1 align="center">ClipContext <code>v1.0</code></h1>

<p align="center">
  <strong>Local-first Windows screen/voice recorder, 24×22×10 animated subtitle studio, non-destructive video editor, Full HD SFX Web Playground, and modular 11-tool MCP Plugin built for both humans and AI coding agents.</strong>
</p>

<p align="center">
  <a href="https://github.com/Zensu17/ClipContext/releases"><img src="https://img.shields.io/github/v/release/Zensu17/ClipContext?style=flat-square&color=e65a2b&label=Release" alt="Release" /></a>
  <a href="https://github.com/Zensu17/ClipContext/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/Zensu17/ClipContext/release.yml?style=flat-square&label=Windows%20Build" alt="Windows Build" /></a>
  <a href="https://github.com/Zensu17/ClipContext/actions/workflows/deploy-web.yml"><img src="https://img.shields.io/github/actions/workflow/status/Zensu17/ClipContext/deploy-web.yml?style=flat-square&label=Web%20Deploy" alt="Web Deploy" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Installer-2.68%20MB%20.exe-10b981?style=flat-square" alt="Installer Size" />
  <img src="https://img.shields.io/badge/MCP%20Tools-11-f59e0b?style=flat-square" alt="11 MCP Tools" />
</p>

<p align="center">
  <a href="https://zensu17.github.io/ClipContext/"><strong>Try Live Web Playground</strong></a> ·
  <a href="https://github.com/Zensu17/ClipContext/releases"><strong>Download Windows v1.0 (.exe / .msi)</strong></a> ·
  <a href="CHANGELOG.md"><strong>Changelog</strong></a> ·
  <a href="CONTRIBUTING.md"><strong>Contributing</strong></a>
</p>

Everything runs locally on your machine with zero mandatory cloud uploads or watermarks: SQLite FTS5 full-text search, universal hardware-aware FFmpeg encoding (`h264_nvenc` / `h264_qsv` / `h264_amf` / `h264_mf` / `libx264` with automatic GPU→CPU fallback and below-normal background priority), offline `faster-whisper` transcription with CUDA compute cascade and an in-app Model Manager, optional BYOK **AI Subtitle Assistant** (Groq, OpenAI, Gemini, or local Ollama), animated `.ass` subtitle burn-in, and a standalone stdio MCP server / Antigravity Plugin.

---

## Why ClipContext?

| Capability | ClipContext `v1.0` | Typical Paid Cloud / Desktop Tools |
|---|---|---|
| **Price & Watermark** | Free, MIT License, **0 watermarks** | Paid monthly subscription or watermark |
| **Installer Size** | **2.68 MB** `.exe` (`3.64 MB` `.msi`) | 100 MB – 600 MB+ |
| **Data Privacy** | **100% local-first** (SQLite + `.md` + offline Whisper) | Cloud upload required |
| **Low-End Hardware** | Auto `Eco` mode + `h264_mf` / `x264` + GPU→CPU fallback | Heavy or requires dedicated GPU |
| **AI Coding Agent Bridge** | **Built-in 11-tool MCP Server & Plugin** | None / copy-paste only |
| **Try Before Installing** | **Full HD SFX Web Playground** (0 install) | Account signup / trial wall |

---

## Modular Setup — Choose Only What You Need

| Option | Best For | How to Install / Use |
|---|---|---|
| **Web Only** | Try ClipContext instantly with 0 install | Open [Web Playground](https://zensu17.github.io/ClipContext/) — includes the **28s voiced Intro Film**, a **voiced moving Demo Clip**, drag-drop `.mp4`/`.webm`/`.srt`/`.vtt`, editing, & client-side subtitle export |
| **Desktop App** | Full screen recording, offline Whisper STT, FFmpeg MP4 export, Screen Studio Backdrop, Auto-Zoom | Download `ClipContext_1.0.0_x64-setup.exe` (**2.68 MB**) or `.msi` (**3.64 MB**) from [GitHub Releases](https://github.com/Zensu17/ClipContext/releases) (no Node.js or Rust required) |
| **MCP Server Only** | Attach 11 ClipContext tools to Cursor, Claude Desktop, Windsurf, or Antigravity | Run `powershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode mcp` (deploys standalone runtime to `%LOCALAPPDATA%\ClipContext\mcp-server`) |
| **AI Agent Plugin** | One-bundle Antigravity plugin (11 MCP tools + `clipcontext-studio` skill + rules, toggleable on/off) | Run `powershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode plugin` |
| **All-in-One** | Desktop App + AI Agent Plugin synced to the same local SQLite library | Install the Windows `.exe`/`.msi` **and** run `scripts/install.ps1 -Mode plugin` |

To uninstall the plugin, MCP entry, and standalone runtime (your recordings and `clipcontext.db` are preserved):
```powershell
powershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode uninstall
```

---

## Dedicated Project Paths (No Repo-Coupled Configs)

ClipContext uses its own dedicated local directories (configurable anytime):

- **Local Library Directory (Desktop App):** `%LOCALAPPDATA%\ClipContext` (or any custom drive folder you pick on first launch or via **Settings → System Info → Change Folder**):
  - `clips/` — screen recordings and imported video files
  - `exports/` — rendered MP4 videos and subtitle files (`.ass`, `.srt`, `.vtt`)
  - `markdown/` — synced `.md` context notes & transcripts for AI agents
  - `thumbs/` — clip preview thumbnails
  - `clipcontext.db` — SQLite FTS5 full-text search database and cached hardware profile
- **Standalone MCP Server Runtime:** `%LOCALAPPDATA%\ClipContext\mcp-server\dist\index.js`
  - Deployed automatically by `scripts/install.ps1` with production-only dependencies (`npm ci --omit=dev`).
  - Independent of where the source repository was cloned — moving or deleting the repo folder will not break your MCP integration.
  - Override the library path anytime via the `CLIPCONTEXT_DATA_DIR` environment variable or `-DataDir` installer flag.

---

## What Every Studio Tab Does

| Tab | Purpose | Key Capabilities |
|---|---|---|
| **Transcript** | Create, fix, and cut video from spoken text | Offline **Local Whisper** (Model Manager + CUDA cascade + Eco `tiny` for ≤ 4.5 GB RAM), optional **AI Cloud Sub** (Groq/OpenAI), **1-Click AI Polish / Translate / Bilingual**, **Auto-Glossary**, Quality Checker, **Text-Based Cutting**, Delete All, Shift Timestamps, Merge, Auto-Split, Clean Fillers, Find & Replace, YT Chapters, Drag-Drop `.srt`/`.vtt` |
| **Subtitle Style** | Customize caption look & motion | **24 Studio Presets** (`All`, `Viral`, `Boxed`, `Minimal`, `Dev` — incl. `Kinetic Lime`, `Glass Frost`, `Cinema Crisp`, `Gold Editorial`, `Retro Arcade`, `Rose Creator`), **22 Modern Fonts** (incl. `Montserrat`, `Poppins`, `Outfit`, `Space Grotesk`, `JetBrains Mono`, `Playfair Display`), **10 ASS Animations** (`none`, `fade`, `pop`, `bounce_pop`, `slide_up`, `karaoke`, `word_highlight`, `word_reveal`, `typewriter`, `glow_pulse`), live `PlayResY=1080` preview, drag vertical position |
| **Video Edit** | Non-destructive video framing & polish | **Screen Studio Backdrop** (6 gradients + Custom Solid brand color + padding + corner radius), **Auto-Zoom / Spotlight Keyframes** (`1.25x–2.0x`), Auto-Remove Silence, Aspect Ratio (`original`, `16:9`, `9:16`, `1:1`, `4:5`), Speed (`0.75x–2x`), Studio Voice Polish, Privacy Blur Boxes, Color Grading, Flip/Rotate, Audio Gain/Mute, Fade In/Out, Watermark, Waveform Timeline (`S` split, `I`/`O` trim, `M` markers, Undo/Redo) |
| **Export** | Render finished video, captions & packs | **Universal CPU/GPU Engine** (`h264_nvenc` → `h264_qsv` → `h264_amf` → `h264_mf` → `libx264`) with parallel probe, `-hwaccel auto`, safe GPU→CPU fallback, and below-normal background priority. Includes 3 built-in + custom **Studio Recipes**, **Export Pre-Flight Summary**, **Copy YouTube Pack**, MP4 export with cancel, and remapped `.ass`/`.srt`/`.vtt` export |
| **Notes & AI** | **Context Hub for Humans & AI Agents** | Stores clip **Title**, **Tags**, bug repro steps, and technical notes. Every save **auto-syncs to local Markdown (`.md`)**, updates **instant `Ctrl+K` SQLite FTS5 search**, and feeds **Copy for AI** plus AI coding agents connected via the **11 MCP Tools**. Includes 1-click **AI Auto-Fill Notes & Tags** drafted straight from your transcript |

---

## Development & Verification

```powershell
# Run Web Showcase & Playground locally (includes public/clipcontext-intro.mp4 & public/demo-clip.mp4)
npm install
npm run dev

# Run Tauri Desktop App locally
npm run tauri dev

# Frontend unit tests & production build
npm test
npm run build

# Free Rust debug build cache (~5 GB)
npm run clean:rust

# Rust backend tests
cd src-tauri
cargo test

# MCP server build & tests
cd ../mcp-server
npm install
npm run build
npm test
```

### Header & Settings Notes
- **Language** (`EN` / `ID`) is unified inside **Settings** (no duplicate dropdown in the header).
- **Guide** (`Panduan`) opens the complete Feature Guide modal with a **Start Interactive Tour** button right inside it.

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Space` | Play / Pause preview |
| `S` | Split timeline at playhead |
| `I` / `O` | Trim start / end at playhead |
| `M` | Add bookmark marker |
| `F` | Toggle fullscreen preview |
| `Ctrl+K` | Open Command Palette & FTS5 search |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo edit actions |
