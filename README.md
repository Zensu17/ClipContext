# ClipContext `v1.0`

**Local-first Windows screen/voice recorder, 24×22×10 animated subtitle studio, non-destructive video editor, voiced interactive Web Playground, and modular 11-tool MCP Plugin built for both humans and AI coding agents.**

- **Live Web Showcase & Playground:** [https://zensu17.github.io/ClipContext/](https://zensu17.github.io/ClipContext/)
- **Windows v1.0 Installer (`2.68 MB .exe` / `3.64 MB .msi`):** [GitHub Releases](https://github.com/Zensu17/ClipContext/releases)
- **Repository:** [https://github.com/Zensu17/ClipContext](https://github.com/Zensu17/ClipContext)
- **License:** [MIT](LICENSE)

Everything runs locally on your machine with zero mandatory cloud uploads or watermarks: SQLite FTS5 full-text search, universal hardware-aware FFmpeg encoding (`h264_nvenc` / `h264_qsv` / `h264_amf` / `h264_mf` / `libx264` with automatic GPU→CPU fallback and below-normal background priority), offline `faster-whisper` transcription with CUDA compute cascade and an in-app Model Manager, optional BYOK **AI Subtitle Assistant** (Groq, OpenAI, Gemini, or local Ollama), animated `.ass` subtitle burn-in, and a standalone stdio MCP server / Antigravity Plugin.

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
