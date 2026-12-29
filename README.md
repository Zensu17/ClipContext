# ClipContext

Local-first Windows desktop screen/voice recorder, caption studio, non-destructive video editor, and MCP context server for developers, creators, and AI coding agents.

Everything runs locally on your machine — SQLite FTS5 search, FFmpeg encoding, `faster-whisper` transcription, animated `.ass` subtitle burn-in, and a stdio MCP server with 11 tools.

## Key Features

- **Adaptive Hardware Engine (Low-End to High-End)**
  - Auto-detects CPU cores, RAM, FFmpeg hardware encoders (`h264_nvenc`, `h264_qsv`, `h264_amf`, `libx264`), NVIDIA CUDA Whisper readiness, and cached local Whisper models.
  - Three profiles (`Eco`, `Balanced`, `Studio`) with safe `libx264` and CPU `int8` fallbacks so low-end laptops stay responsive.
- **No-Scroll Split Studio Layout & 5 Separated Tabs**
  - Pinned live video player + waveform timeline on the left; independently scrollable inspector tabs on the right: **Transcript**, **Subtitle Style**, **Video Edit**, **Export**, and **Notes & AI**.
  - Custom Studio Transport Bar (Play/Pause, click-to-play, `-5s`/`+5s`, `-1/+1` frame step, volume/mute, speed, **Skip Cuts** live preview, fullscreen).
  - Live aspect ratio preview (`original`, `16:9`, `9:16`, `1:1`, `4:5`) matching `crop_center` or `blur_bg` export framing.
- **Local Transcription & Caption Editing**
  - `faster-whisper` streaming transcription off the main thread with progress bar and audio pre-cleaning (`highpass`, `lowpass`, `dynaudnorm`).
  - Supports **`large-v3-turbo`**, `medium`, `small`, `base`, and `tiny` across **15+ languages** (`auto`, English, Indonesian, Malay, Javanese, Sundanese, Japanese, Korean, Mandarin, Arabic, Spanish, French, German, Hindi, Portuguese).
  - Automatic Windows CUDA DLL registration (`nvidia-cublas-cu12` / `nvidia-cudnn-cu12` namespace packages) with safe fallback to CPU `int8`.
  - Technical glossary presets (`Web / Dev`, `AI & Data`, `Presentasi Kuliah`), Find & Replace, Auto-Split, `.srt` import, **Clean Fillers**, **YouTube Chapters**, and **AI Polish JSON** workflow.
- **Subtitle Style Studio**
  - **18 studio presets** organized by category (`Viral`, `Boxed`, `Minimal`, `Dev`) including `mrbeast_impact`, `cyber_magenta`, `sunset_glow`, `podcast_clean`, `apple_minimal`, `comic_punch`, `ocean_wave`, and `mono_terminal`.
  - **16 Windows-native fonts** (`Segoe UI`, `Arial`, `Arial Black`, `Impact`, `Calibri`, `Cambria`, `Candara`, `Consolas`, `Courier New`, `Franklin Gothic Medium`, `Georgia`, `Lucida Console`, `Tahoma`, `Trebuchet MS`, `Verdana`, `Comic Sans MS`).
  - **7 ASS animations:** `none`, `fade`, `pop`, `slide_up`, `karaoke`, `word_highlight`, `word_reveal`.
  - Live scaled preview matching `PlayResY=1080` export proportions, draggable vertical positioning directly on the video stage, and `.ass` / `.srt` / `.vtt` export.
- **Non-Destructive Video Editor**
  - Interactive waveform timeline with zoom (`1x`–`4x`), hover time preview, bookmark markers (`M`), playhead scrubbing, Split (`S`), multi-cut deletion, Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), and color-coded track legend.
  - **Color Grading & Look** (7 presets: `Original`, `Vivid`, `Cinematic`, `B&W`, `Warm`, `Cool`, `Bright+`, plus manual Brightness, Contrast, Saturation sliders).
  - **Orientation & Framing:** aspect ratios (`original`, `16:9`, `9:16`, `1:1`, `4:5`), `Fit`/`Crop`, **Flip Horizontal**, and **Rotate (`0°/90°/180°/270°`)**.
  - **Audio & Transitions:** **Auto-Remove Silence**, **Playback Speed** (`0.75x`–`2x`), **Audio Gain (`-12dB` to `+12dB`)**, **Mute Original Audio**, **Studio Voice Polish** (`highpass` + `afftdn` + `loudnorm`), and **Fade In / Fade Out** (video + audio).
  - **Brand Watermark** (4 corner positions), **Frame Snapshot PNG**, and draggable **Privacy Blur / Redact Boxes**.
- **Beginner-Friendly UX & Localization**
  - English default UI with instant **`EN` / `ID`** toggle (`i18next`).
  - Drag-and-drop video import (`.mp4`, `.mkv`, `.mov`, `.webm`, `.avi`), 3-step onboarding card, workflow stepper, Radix tooltips, keyboard shortcuts (`?`), Command Palette (`Ctrl+K`), resizable desktop sidebar, and lazy-loaded interactive tour (`driver.js`).
  - Quick Export Presets (`TikTok / Reels 9:16`, `YouTube / Demo 16:9`, `Ready for AI Agent`).

## Tech Stack

| Layer | Technologies |
|---|---|
| Desktop Shell | Tauri v2, Rust, SQLite FTS5 (`rusqlite`) |
| Frontend UI | React 19, TypeScript, Tailwind CSS v4, Zustand, Motion, Radix Tooltip, `cmdk`, `driver.js`, `react-resizable-panels`, `i18next`, Sonner |
| Media & STT | FFmpeg / FFprobe (`libass`), `faster-whisper` (`ctranslate2`, optional CUDA 12) |
| AI Integration | Local stdio MCP server (`@modelcontextprotocol/sdk`, Zod, Node 24 `node:sqlite`) |

## Prerequisites

- **Node.js 24+** (frontend toolchain + native `node:sqlite` in `mcp-server`)
- **Rust stable toolchain** (`x86_64-pc-windows-msvc`) with Visual Studio C++ Build Tools and Windows SDK
- **WebView2 runtime**
- **`ffmpeg` and `ffprobe` on `PATH`** (with `libass` enabled for `.ass` subtitle burn-in)
- **Optional local transcription engine:**
  ```powershell
  pip install faster-whisper
  ```
- **Optional NVIDIA GPU acceleration (Windows CUDA 12):**
  ```powershell
  pip install nvidia-cublas-cu12 nvidia-cudnn-cu12
  ```
  If CUDA is not installed or unavailable, ClipContext automatically falls back to CPU `int8`.

## Quick Start & Verification

```powershell
# Desktop app (root directory)
npm install
npm run tauri dev

# Frontend unit tests & code-split production build
npm test
npm run build

# Rust backend unit tests (DB, FTS5, edit plans, ASS export, FFmpeg smoke test)
cd src-tauri
cargo test

# MCP server build & tests
cd ../mcp-server
npm install
npm run build
npm test
```

## Local Data Storage

All media and index files stay locally under `%LOCALAPPDATA%\ClipContext`:

- `clipcontext.db` — SQLite database with FTS5 full-text search and `edits_json` edit plans
- `clips/` — recorded and imported video files
- `thumbs/` — preview thumbnails
- `markdown/` — synced Markdown context notes
- `exports/` — exported MP4 videos and subtitle files

Override this directory for both the desktop app and MCP server with `CLIPCONTEXT_DATA_DIR`.

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Space` | Play / Pause video |
| `J` / `←` | Jump back 5 seconds |
| `L` / `→` | Jump forward 5 seconds |
| `S` | Split clip at playhead |
| `M` | Add timeline bookmark marker |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo timeline edit |
| `Ctrl+K` | Open Command Palette |
| `?` | Show / hide shortcuts cheat sheet |
| `Esc` | Close modal / palette |

## MCP Server v2 (11 Tools)

Configure your MCP client (Claude Desktop, Cursor, Antigravity, etc.):

```json
{
  "mcpServers": {
    "clipcontext": {
      "command": "node",
      "args": ["--no-warnings", "D:/Code/ClipContext/mcp-server/dist/index.js"]
    }
  }
}
```

### Read Tools (5)
- `list_clips` (`limit?`, `tag?`) — List saved recordings with metadata and transcript status.
- `search_clips` (`query`, `limit?`) — Full-text search across titles, notes, tags, and transcripts (SQLite FTS5).
- `get_clip_transcript` (`clip_id`) — Return metadata, notes, file path, edit plan, and timestamped transcript segments.
- `get_clip_markdown` (`clip_id`) — Return the formatted Markdown context note.
- `get_clip_edit_state` (`clip_id`) — Return the clip's current `ClipEditPlan` (`keep_ranges`, `aspect_ratio`, `crop_mode`, `speed`, `voice_enhance`, `blur_regions`).

### Edit Tools (4)
- `update_clip_metadata` (`clip_id`, `title?`, `notes?`, `tags?`) — Update metadata and auto-sync FTS5 + Markdown.
- `update_clip_transcript` (`clip_id`, `segments`) — Replace timestamped transcript segments (e.g., after AI proofreading) and auto-sync FTS5 + Markdown.
- `apply_subtitle_preset` (`clip_id`, `preset_id`) — Write a validated studio subtitle preset sidecar JSON matching the desktop app's 10 presets.
- `set_video_edits` (`clip_id`, `keep_ranges?`, `aspect_ratio?`, `crop_mode?`, `speed?`, `voice_enhance?`, `blur_regions?`) — Persist non-destructive video edits directly into `clipcontext.db` (reflected live when focusing ClipContext).

### Media Tools (2)
- `detect_clip_silence` (`clip_id`, `noise_db?`, `min_silence_sec?`) — Run FFmpeg `silencedetect` and return speech `keep_ranges`.
- `export_clip_media` (`clip_id`, `format: "srt" | "vtt"`, `output_path?`) — Export timestamped subtitles to disk.
