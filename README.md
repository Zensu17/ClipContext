# ClipContext

Local-first Windows desktop screen/voice recorder, animated caption studio, non-destructive video editor, and **MCP server (11 tools)** built for **both humans and AI coding agents**.

Everything runs locally on your machine with no cloud uploads: SQLite FTS5 full-text search, FFmpeg encoding (`h264_nvenc` / `h264_qsv` / `h264_amf` / `libx264`), `faster-whisper` transcription (`large-v3-turbo` CUDA or CPU `int8`), animated `.ass` subtitle burn-in, and a stdio MCP server.

---

## Architecture Overview

- **Desktop App (for Humans):** Tauri v2 + Rust + React 19 + TypeScript + Zustand (`v2.1` single-mount responsive layout, isolated zero-lag player & timeline, SQLite hardware-profile caching, in-memory waveform caching).
- **MCP Server (for AI Agents):** Node 24 native `node:sqlite` + `@modelcontextprotocol/sdk` + Zod (`mcp-server/dist/index.js`) exposing **11 Read / Edit / Media tools** over stdio.
- **Shared Local Store:** Both the desktop app and MCP server read/write `%LOCALAPPDATA%\ClipContext\clipcontext.db` (overridable via `CLIPCONTEXT_DATA_DIR`), automatically syncing SQLite FTS5 search and `.md` context notes.

---

## For Humans — Quick Start & 5-Step Workflow

### 1. Capture or Import Video
- Start from the **Home Dashboard** (shows your active GPU/CPU profile, quick actions, and **Recent Clips** grid).
- Click **Record Screen** or **Import Video**, or **drag & drop** any `.mp4`, `.mkv`, `.mov`, `.webm`, or `.avi` file anywhere onto the window.
- Use the **Sidebar Collapse** button in the top bar on smaller laptop screens to maximize your workspace, or drag the split border to resize.

### 2. Transcribe Locally (**Transcript** tab)
- Choose from **15+ languages** (`auto`, English, Indonesian, Malay, Javanese, Sundanese, Japanese, Korean, Mandarin, Arabic, Spanish, French, German, Hindi, Portuguese).
- Add domain terms or click a **Glossary Preset** (`Web / Dev`, `AI & Data`, `Presentasi Kuliah`) to boost accuracy on technical/mixed-language speech.
- Click **Transcribe Locally** (`faster-whisper` runs off the main thread with live progress and audio pre-cleaning: `highpass`, `lowpass`, `dynaudnorm`).
- Post-process captions in one click: **Auto-Split**, **Clean Fillers** (`uh`, `um`, `eh`, `hmm`, `anu`), **Find & Replace**, **YT Chapters**, **Import `.srt`**, or **AI Polish** (copy prompt -> polish in ChatGPT/Claude/Gemini -> paste JSON back).

### 3. Style Subtitles Side-by-Side (**Subtitle Style** tab)
- Preview updates immediately on the pinned video stage with **no scrolling back up** (`PlayResY=1080`-accurate sizing).
- Browse **18 studio presets** filtered by category (`All`, `Viral`, `Boxed`, `Minimal`, `Dev`), **16 Windows-native fonts**, and **7 ASS animations** (`none`, `fade`, `pop`, `slide_up`, `karaoke`, `word_highlight`, `word_reveal`).
- Drag the caption vertically directly on the video stage to adjust position.

### 4. Edit Video Non-Destructively (**Video Edit** tab & Timeline)
- **Interactive Waveform Timeline:** click/scrub with zero-lag hover timestamp preview, **Zoom (`1x`–`4x`)**, **Split (`S`)**, **Bookmark Markers (`M`)**, multi-cut removal, and **Undo/Redo (`Ctrl+Z` / `Ctrl+Y`)**.
- **Core Controls (always visible):**
  - **Auto-Remove Silence** (adjustable noise threshold & minimum pause length)
  - **Aspect Ratio & Framing** (`original`, `16:9`, `9:16`, `1:1`, `4:5` with `blur_bg` fit or `crop_center` fill)
  - **Playback Speed** (`0.75x`–`2x`) & **Studio Voice Polish** (`highpass` + `afftdn` + `loudnorm`)
  - **Privacy Blur / Redact Boxes** (draw directly on the video stage)
- **More Video Polish (collapsible accordion):**
  - **Color Grading & Look** (7 presets: `Original`, `Vivid`, `Cinematic`, `B&W`, `Warm`, `Cool`, `Bright+` + manual Brightness, Contrast, Saturation)
  - **Orientation:** Flip Horizontal (`hflip`) & Rotate (`0°/90°/180°/270°`)
  - **Audio Gain (`-12dB` to `+12dB`)**, **Mute Original Audio**, and **Fade In / Fade Out** (video + audio)
  - **Brand Watermark** (text + 4 corner positions)
- **Custom Studio Player:** Play/Pause (`Space`), `-5s`/`+5s` (`J`/`L`), `-1/+1` frame step, **Skip Cuts** live preview, **Frame Snapshot PNG** (camera button), volume slider, and fullscreen.

### 5. Export or Share (**Export** & **Notes & AI** tabs)
- One-click **Quick Export Presets:** `TikTok / Reels / Shorts (9:16)`, `YouTube / Demo (16:9)`, and `Ready for AI Agent`.
- Export trimmed/edited **MP4** (with live progress bar & cancel button) or standalone **`.ass` / `.srt` / `.vtt`** subtitles.
- Click **Copy for AI** to copy structured Markdown + timestamps to your clipboard.

### Low-End Laptop Tips
- Open **Settings** (gear icon in header) to switch between:
  - **Eco / Low-End:** `24 fps`, `720p` cap, `libx264` ultrafast, Whisper `base` (CPU `int8`), reduced UI animations.
  - **Balanced:** `30 fps`, Whisper `small`.
  - **Studio / High-End:** up to `60 fps`, hardware GPU encoder (`h264_nvenc` / `h264_qsv`), Whisper `large-v3-turbo` on CUDA when available.
- Hardware detection is **cached in SQLite** (`hardware_profile_v2`) so subsequent startups are instant; click **Refresh** in Settings only after installing new drivers/GPU or Whisper models.
- UI defaults to **English** with an instant **`EN` / `ID`** toggle in the header.

---

## For AI Agents — MCP Server v2 (11 Tools)

### Client Configuration
Add ClipContext to Claude Desktop, Cursor, Windsurf, Antigravity, or any stdio MCP client:

```json
{
  "mcpServers": {
    "clipcontext": {
      "command": "node",
      "args": ["--no-warnings", "D:/Code/ClipContext/mcp-server/dist/index.js"],
      "env": {
        "CLIPCONTEXT_DATA_DIR": "C:/Users/<YOU>/AppData/Local/ClipContext"
      }
    }
  }
}
```

> `CLIPCONTEXT_DATA_DIR` is optional; it defaults to `%LOCALAPPDATA%\ClipContext` on Windows.

### Live Sync Behavior
- Every MCP write tool updates `clipcontext.db` (`updated_at` timestamp), refreshes SQLite **FTS5**, and rewrites the synced `.md` file when present.
- When the human focuses the ClipContext desktop window, the app performs a **silent refresh** and updates the active clip **only if `updated_at` changed** in the database — unsaved manual edits are never overwritten.

### Read Tools (5)

| Tool | Parameters | Purpose |
|---|---|---|
| `list_clips` | `limit?` (1–200), `tag?` | List saved recordings with metadata, tags, duration, and transcript status. |
| `search_clips` | `query` (required), `limit?` | Full-text search across titles, notes, tags, and transcripts (SQLite FTS5). |
| `get_clip_transcript` | `clip_id` (required) | Return full clip record including metadata, notes, file path, edit plan, and timestamped transcript segments. |
| `get_clip_markdown` | `clip_id` (required) | Return formatted Markdown context note (frontmatter, notes, and timestamped transcript). |
| `get_clip_edit_state` | `clip_id` (required) | Return the clip's current `ClipEditPlan`, duration, file path, and transcript count. |

### Edit Tools (4)

| Tool | Parameters | Purpose |
|---|---|---|
| `update_clip_metadata` | `clip_id`, `title?`, `notes?`, `tags?` | Update clip metadata and auto-sync FTS5 + `.md`. |
| `update_clip_transcript` | `clip_id`, `segments: [{ start_ms, end_ms, text }]` | Replace transcript segments (e.g., after proofreading technical terms) and auto-sync FTS5 + `.md`. |
| `apply_subtitle_preset` | `clip_id`, `preset_id` | Write a validated `<clip_id>.subtitle-style.json` sidecar matching the desktop app's **18 presets**. |
| `set_video_edits` | `clip_id`, optional edit fields below | Persist non-destructive edits directly into `clips.edits_json`. |

**Valid `preset_id` values (18):**
`studio_box`, `hormozi_pop`, `mrbeast_impact`, `tiktok_neon`, `cyber_magenta`, `comic_punch`, `clean_outline`, `minimal_cinema`, `apple_minimal`, `broadcast_ribbon`, `sunset_glow`, `podcast_clean`, `ocean_wave`, `high_contrast_yellow`, `paper_editorial`, `warm_amber_pill`, `emerald_dev`, `mono_terminal`.

**`set_video_edits` fields:**
- `keep_ranges`: `Array<{ start_ms, end_ms }>`
- `aspect_ratio`: `"original" | "16:9" | "9:16" | "1:1" | "4:5"`
- `crop_mode`: `"blur_bg" | "crop_center"` *(legacy `fit_mode` is still read if present in old JSON)*
- `speed`: `0.5`–`3.0`
- `voice_enhance`: `boolean`
- `blur_regions`: `Array<{ id, x_pct, y_pct, w_pct, h_pct, start_ms, end_ms, strength }>` *(coordinates in `0`–`100`%)*
- `filter_preset`: `"none" | "vivid" | "cinematic" | "bw" | "warm" | "cool" | "bright_boost"`
- `brightness`: `-0.3`–`0.3`, `contrast`: `0.5`–`1.8`, `saturation`: `0.0`–`2.2`
- `fade_in_sec` / `fade_out_sec`: `0`–`3`
- `flip_h`: `boolean`, `rotate_deg`: `0 | 90 | 180 | 270`
- `watermark_text`: `string` (max 64), `watermark_position`: `"top_left" | "top_right" | "bottom_left" | "bottom_right"`
- `audio_gain_db`: `-12`–`12`, `mute_audio`: `boolean`
- `markers`: `Array<{ id, time_ms, label }>`

### Media Tools (2)

| Tool | Parameters | Purpose |
|---|---|---|
| `detect_clip_silence` | `clip_id`, `noise_db?` (`-60` to `-10`), `min_silence_sec?` (`0.2`–`5`) | Run FFmpeg `silencedetect` and return speech `keep_ranges` ready for `set_video_edits`. |
| `export_clip_media` | `clip_id`, `format: "srt" \| "vtt"`, `output_path?` | Write timestamped `.srt` or `.vtt` subtitle file to disk and return path + byte count. |

### Example AI Agent Workflows
1. **Proofread Technical Transcript:**
   `list_clips` -> `get_clip_transcript` -> fix misspelled acronyms/terms while preserving `start_ms` & `end_ms` -> `update_clip_transcript` -> `export_clip_media(format: "srt")`.
2. **Auto-Trim Silence & Convert to Vertical Short (9:16):**
   `detect_clip_silence(clip_id, noise_db: -32, min_silence_sec: 0.7)` -> `set_video_edits(keep_ranges, aspect_ratio: "9:16", crop_mode: "blur_bg", voice_enhance: true, filter_preset: "vivid")` -> `apply_subtitle_preset(preset_id: "mrbeast_impact")`.
3. **Bug Demo Triage for Engineering Tickets:**
   `search_clips(query: "500 error")` -> `get_clip_markdown(clip_id)` -> summarize reproduction steps -> `update_clip_metadata(clip_id, notes: "...", tags: "bug,triaged")`.

### No-MCP Alternative: AI Polish JSON Contract
Inside the **Transcript -> AI Polish** drawer, humans can copy a ready-made prompt for any chat AI (ChatGPT, Claude, Gemini). The AI must return **only** a JSON array matching:

```json
[
  { "start_ms": 0, "end_ms": 1800, "text": "Corrected subtitle line" }
]
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Desktop Shell | Tauri v2, Rust, SQLite FTS5 (`rusqlite`) |
| Frontend UI | React 19, TypeScript, Tailwind CSS v4, Zustand, Motion, Radix Tooltip/Switch/Slider, `cmdk`, `driver.js`, `react-resizable-panels`, `i18next`, Sonner |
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
  If CUDA is unavailable, ClipContext automatically falls back to CPU `int8`.

## Development & Verification Commands

```powershell
# Launch desktop app (root directory)
npm install
npm run tauri dev

# Frontend unit tests & code-split production build
npm test
npm run build

# Rust backend unit tests (DB, FTS5, hardware cache, edit plans, ASS export, FFmpeg smoke test)
cd src-tauri
cargo test

# MCP server build & unit tests
cd ../mcp-server
npm install
npm run build
npm test
```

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

## Local Data Storage

All files stay locally under `%LOCALAPPDATA%\ClipContext`:

- `clipcontext.db` — SQLite database (clips, FTS5 index, `edits_json`, cached `hardware_profile_v2`)
- `clips/` — recorded and imported video files
- `thumbs/` — preview thumbnails
- `markdown/` — synced Markdown context notes
- `exports/` — exported MP4 videos and subtitle files
