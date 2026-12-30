# ClipContext

Local-first Windows desktop screen/voice recorder, animated subtitle studio, non-destructive video editor, **Interactive Web Playground**, and **MCP server (11 tools)** built for **both humans and AI coding agents**.

Everything stays local on your machine with no mandatory cloud uploads: SQLite FTS5 full-text search, FFmpeg encoding (`h264_nvenc` / `h264_qsv` / `h264_amf` / `libx264`), offline `faster-whisper` transcription with an in-app Model Manager, optional BYOK **AI Subtitle Assistant** (Groq free tier, OpenAI, Gemini, or local Ollama), animated `.ass` subtitle burn-in, and a stdio MCP server.

---

## Distribution & How Users Run ClipContext

| Mode | Best For | Size | How to Get It |
|---|---|---|---|
| **Windows Desktop App** (`.exe` / `.msi`) | Full screen recording, offline Whisper STT, FFmpeg MP4 export, Screen Studio Backdrop | ~10–15 MB installer | Download from **GitHub Releases** (auto-built by `.github/workflows/release.yml` when you push a `v*.*.*` tag) |
| **Interactive Web Playground** | Instant browser preview — demo clip, local `.mp4`/`.webm`/`.srt` import, 18 subtitle presets, client `.ass`/`.srt`/`.vtt` export | ~200 kB gzip | Deploy `dist/` to **GitHub Pages** (auto-built by `.github/workflows/deploy-web.yml`) or run `npm run dev` |
| **MCP Server (11 tools)** | AI coding agents (Cursor, Claude Desktop, Windsurf, Antigravity) | Lightweight Node 24 stdio server | Point your MCP client to `mcp-server/dist/index.js` |

> **Why not `.apk`?** ClipContext is a Windows desktop video/screen-capture studio built on Tauri v2, DirectShow, FFmpeg, and optional CUDA acceleration — so end users download the **Windows Installer (`.exe` / `.msi`)** from GitHub Releases rather than an Android `.apk`.

> **Why is my local folder > 5 GB?** `src-tauri/target/` holds Rust debug build cache (~5.4 GB) and is **ignored by Git**. The actual source code + `.git` repository is only **~1.6 MB**. You can free that disk space anytime with `npm run clean:rust`.

---

## Local Library Directory (First-Launch Setup)

On first launch, ClipContext asks you where to create your **Local Library Directory** (default `%LOCALAPPDATA%\ClipContext`, or any custom drive such as `D:\ClipContextData`), and you can change it anytime in **Settings → System Info → Change Folder**.

Inside that folder:
- `clips/` — screen recordings and imported video files
- `exports/` — rendered MP4 videos and exported subtitle files (`.ass`, `.srt`, `.vtt`)
- `markdown/` — synced `.md` context notes & transcripts for AI agents
- `thumbs/` — clip preview thumbnails
- `clipcontext.db` — SQLite FTS5 full-text search database and cached performance settings

---

## Key Features (v3.0 + Fase D1)

### 1. Capture, Import & Home Dashboard
- Click the **ClipContext** logo in the header anytime to return to the Home Dashboard.
- Record screen + mic directly (auto-selects first available microphone), import videos, or drag & drop `.mp4`, `.mkv`, `.mov`, `.webm`, or `.avi`.
- Built-in **Feature Guide** modal + inline `?` help tooltips explaining every tool in plain English and Bahasa Indonesia (`EN · English` / `ID · Indonesia` switcher in header and Settings).

### 2. Local Whisper + AI Subtitle Assistant (**Transcript** tab)
- **Local Whisper (Free & Offline):** 15+ languages, hardware-aware (`Eco` / `Balanced` / `Studio`, CUDA optional with CPU `int8` fallback), and an **In-App Whisper Model Manager** (`tiny`, `base`, `small`, `medium`, `large-v3-turbo`) in Settings to download, switch, or delete cached models.
- **Auto Technical Glossary:** automatically extracts acronyms, CamelCase, tags, and proper nouns from your clip title, tags, and notes — no manual typing required (manual overrides tucked cleanly inside **Advanced Context**).
- **AI Cloud Sub (Optional BYOK):** extracts lightweight 16 kHz mono MP3 audio and transcribes via **Groq (`whisper-large-v3-turbo` — fast free tier)** or **OpenAI (`whisper-1`)**, great for low-end laptops without Python/CUDA.
- **1-Click AI Polish, Translate & Bilingual Dual-Subtitles:** fix punctuation/technical terms or translate captions (English, Indonesian, Japanese, Korean, Spanish) with an optional **Bilingual (Keep Original)** toggle — plus a **Free (No API Key)** Copy Prompt → Paste JSON workflow.
- **Subtitle Quality Checker:** automatically flags overlapping timestamps, long lines, and fast reading speeds with a 1-click **Fix All** button.
- **Text-Based Video Editing:** click the **scissors icon** on any transcript line to cut that moment from the video (click again to restore), synced with timeline Undo/Redo (`Ctrl+Z` / `Ctrl+Y`).
- Utilities: **Delete All** (with confirm), **Shift Timestamps (`-0.5s` / `+0.5s`)**, **Merge with Next**, **Unsaved** badge, **Auto-Split**, **Clean Fillers**, **Find & Replace**, **YT Chapters**, **Import `.srt`**.

### 3. Subtitle Style Studio (**Subtitle Style** tab)
- **18 studio presets** (`All`, `Viral`, `Boxed`, `Minimal`, `Dev`), **16 fonts**, and **7 ASS animations** (`none`, `fade`, `pop`, `slide_up`, `karaoke`, `word_highlight`, `word_reveal`).
- Live side-by-side preview matching `PlayResY=1080` scale; drag captions vertically directly on the stage.

### 4. Non-Destructive Video Editor (**Video Edit** tab & Timeline)
- **Screen Studio Backdrop:** 7 studio presets (`Off`, `Sunset`, `Ocean`, `Carbon`, `Emerald`, `Aurora`, `Paper`) with adjustable **Padding (`%`)** and **Corner Radius (`px`)**, live CSS preview, and fast native FFmpeg render (static PPM gradient + PGM anti-aliased rounded mask).
- **Auto-Zoom / Spotlight Keyframes:** add smooth `1.25x–2.0x` zoom-in moments focused on any screen corner or center (`crop` + `scale` + `overlay` in native FFmpeg).
- **Interactive Waveform Timeline:** time ruler ticks, **Auto-Zoom** visual track, click/scrub preview, Zoom (`1x`–`6x` or `Ctrl + Scroll`), **Split (`S`)**, **Trim Start (`I`)**, **Trim End (`O`)**, **Bookmark Markers (`M`)** with prev/next jump, Undo/Redo, and amber `Unsaved changes` indicator (auto-saved on export).
- **Auto-Remove Silence**, **Aspect Ratio & Framing** (`original`, `16:9`, `9:16`, `1:1`, `4:5` with `blur_bg` or `crop_center`), **Speed (`0.75x`–`2x`)**, **Studio Voice Polish**, and **Privacy Blur Boxes**.
- **More Video Polish (accordion):** 7 Color Grading presets + Brightness/Contrast/Saturation, Flip Horizontal, Rotate (`0°/90°/180°/270°`, properly swapping ASS dimensions), Audio Gain (`-12dB` to `+12dB`), Mute Audio, Fade In/Out, and Brand Watermark.
- **Fixed Fullscreen Preview:** fills the screen proportionally (`F` or double-click) with **Loop Playback**, **Social Safe-Zone Guide (`9:16`/`16:9`)**, **Compare Original**, rotated PNG frame snapshot, volume slider, and live Skip Cuts.

### 5. Export & AI Agent Context (**Export** & **Notes & AI** tabs)
- **Saved Studio Recipes:** apply built-in recipes (`TikTok Dev Short`, `Screen Studio Demo`, `Clean YouTube Tutorial`) or save your own custom look (aspect ratio + backdrop + color grade + subtitle style) for 1-click reuse.
- **Export Pre-Flight Summary:** preview final duration (after cuts & speed), estimated file size, aspect ratio, and active effects before rendering.
- Quick presets for **TikTok / Reels / Shorts (9:16)**, **YouTube / Demo (16:9)**, and **Ready for AI Agent**.
- **MP4 Export** with live progress & cancel, plus **`.ass` / `.srt` / `.vtt` export** automatically remapped for timeline cuts, speed, aspect ratio, and rotation.
- **AI Auto-Fill Notes & Tags** in the `Notes & AI` tab.

---

## For AI Agents — MCP Server v2 (11 Tools)

Configure your MCP client (Claude Desktop, Cursor, Windsurf, Antigravity):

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

- **Read (5):** `list_clips`, `search_clips`, `get_clip_transcript`, `get_clip_markdown`, `get_clip_edit_state`
- **Edit (4):** `update_clip_metadata`, `update_clip_transcript`, `apply_subtitle_preset` (synced live into Desktop UI), `set_video_edits` (includes `backdrop_preset`, `backdrop_padding`, `backdrop_radius`, color grading, fades, orientation, watermark, audio gain, markers)
- **Media (2):** `detect_clip_silence`, `export_clip_media`

---

## Development & Release Commands

```powershell
# Desktop app (root directory)
npm install
npm run tauri dev

# Web Playground
npm run dev

# Run tests & production build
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

### Publishing a Release on GitHub
1. Push your repository to GitHub (only ~1.6 MB; `target/` and `node_modules/` are ignored).
2. Create and push a version tag:
   ```powershell
   git tag v1.0.0
   git push origin main --tags
   ```
3. GitHub Actions automatically builds the Windows **`.exe` & `.msi`** installer under **Releases** and deploys the **Web Playground** to **GitHub Pages** (enable *Settings → Pages → Source: GitHub Actions*).

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Space` | Play / Pause |
| `J` / `L` or `←` / `→` | Seek -5s / +5s |
| `S` | Split clip at playhead |
| `M` | Add bookmark marker |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo timeline edits |
| `Ctrl+K` | Open Command Palette |
| `?` | Open Keyboard Shortcuts sheet |
