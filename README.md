# ClipContext `v1.0`

**Local-first Windows desktop screen/voice recorder, animated subtitle studio, non-destructive video editor, interactive Web Playground, and modular 11-tool MCP Plugin built for both humans and AI coding agents.**

- **Live Web Showcase & Playground:** [https://zensu17.github.io/ClipContext/](https://zensu17.github.io/ClipContext/)
- **Windows v1.0 Installer (`2.68 MB .exe` / `3.64 MB .msi`):** [GitHub Releases](https://github.com/Zensu17/ClipContext/releases)
- **Repository:** [https://github.com/Zensu17/ClipContext](https://github.com/Zensu17/ClipContext)
- **License:** [MIT](LICENSE)

Everything runs locally on your machine with no mandatory cloud uploads or watermarks: SQLite FTS5 full-text search, universal hardware-aware FFmpeg encoding (`h264_nvenc` / `h264_qsv` / `h264_amf` / `h264_mf` / `libx264` with automatic GPU→CPU fallback and below-normal background priority), offline `faster-whisper` transcription with CUDA compute cascade and an in-app Model Manager, optional BYOK **AI Subtitle Assistant** (Groq free tier, OpenAI, Gemini, or local Ollama), animated `.ass` subtitle burn-in, and a stdio MCP server / Antigravity Plugin.

---

## Modular Setup — Choose Only What You Need

| Option | Best For | How to Install / Use |
|---|---|---|
| **Web Only** | Try ClipContext instantly with 0 install | Open [Web Playground](https://zensu17.github.io/ClipContext/) — includes Demo Clip, local `.mp4`/`.webm`/`.srt`/`.vtt` drag-drop, editing, & subtitle export |
| **Desktop App** | Full screen recording, offline Whisper STT, FFmpeg MP4 export, Screen Studio Backdrop, Auto-Zoom | Download `ClipContext_1.0.0_x64-setup.exe` (**2.68 MB**) or `.msi` (**3.64 MB**) from [GitHub Releases](https://github.com/Zensu17/ClipContext/releases) (no Node.js or Rust required) |
| **MCP Server Only** | Attach 11 ClipContext tools to Cursor, Claude Desktop, Windsurf, or Antigravity | Run `powershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode mcp` |
| **AI Agent Plugin** | One-bundle Antigravity plugin (11 MCP tools + `clipcontext-studio` skill + rules, toggleable on/off) | Run `powershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode plugin` |
| **All-in-One** | Desktop App + AI Agent Plugin synced to the same local SQLite library | Install the Windows `.exe`/`.msi` **and** run `scripts/install.ps1 -Mode plugin` |

To uninstall the plugin or MCP entry anytime:
```powershell
powershell -ExecutionPolicy Bypass -File scripts/install.ps1 -Mode uninstall
```

---

## Local Library Directory (First-Launch Setup)

On first launch, ClipContext asks where to store your local library (default `%LOCALAPPDATA%\ClipContext`, or any custom drive like `D:\ClipContextData`), changeable anytime in **Settings → System Info → Change Folder**.

Inside that folder:
- `clips/` — screen recordings and imported video files
- `exports/` — rendered MP4 videos and subtitle files (`.ass`, `.srt`, `.vtt`)
- `markdown/` — synced `.md` context notes & transcripts for AI agents
- `thumbs/` — clip preview thumbnails
- `clipcontext.db` — SQLite FTS5 full-text search database and cached hardware profile

---

## Key Features (`v1.0.0`)

### 1. Web Landing Showcase & Interactive Playground
- Dedicated **Product Overview** landing page (EN/ID, Dark/Light) with an interactive **Mini Studio Sandbox** (4 animated word-highlight presets, 4 Screen Studio backdrops, Auto-Zoom toggle), live **AI Agent / MCP Simulator**, scroll-revealed bento grid, and modular install picker.
- Switch seamlessly between **Overview** and the **Interactive Web Playground** (drag & drop `.mp4`/`.webm`/`.srt`/`.vtt`).

### 2. Local Whisper + AI Subtitle Assistant (**Transcript** tab)
- **Local Whisper (Free & Offline):** 15+ languages, hardware-aware (`Eco` / `Balanced` / `Studio`, CUDA optional with CPU `int8` fallback), and an **In-App Whisper Model Manager** (`tiny`, `base`, `small`, `medium`, `large-v3-turbo`).
- **Auto Technical Glossary:** automatically extracts acronyms, CamelCase, tags, and proper nouns from clip title, tags, and notes.
- **AI Cloud Sub (Optional BYOK):** lightweight 16 kHz mono MP3 audio extracted for **Groq (`whisper-large-v3-turbo`)** or **OpenAI (`whisper-1`)**.
- **1-Click AI Polish, Translate & Bilingual Dual-Subtitles:** fix punctuation/terms or translate (with optional **Bilingual — Keep Original**) using Groq, OpenAI, Gemini, or local **Ollama** — plus a **Free (No API Key)** Copy Prompt → Paste JSON workflow.
- **Subtitle Quality Checker:** detects long lines, fast reading speeds, and overlapping timestamps with 1-click **Fix All**.
- **Text-Based Video Editing:** cut/restore video moments straight from transcript rows (synced with timeline Undo/Redo).
- Utilities: **Delete All** (confirm dialog), **Shift Timestamps (`-0.5s` / `+0.5s`)**, **Merge with Next**, **Unsaved** badge, **Auto-Split**, **Clean Fillers**, **Find & Replace**, **YT Chapters**, **Drag-Drop `.srt`/`.vtt`**.

### 3. Subtitle Style Studio (**Subtitle Style** tab)
- **18 studio presets** (`All`, `Viral`, `Boxed`, `Minimal`, `Dev`), **16 fonts**, and **7 ASS animations** (`none`, `fade`, `pop`, `slide_up`, `karaoke`, `word_highlight`, `word_reveal`).
- Live preview scaled accurately to `PlayResY=1080`; drag captions vertically right on the stage.

### 4. Non-Destructive Video Editor (**Video Edit** tab & Timeline)
- **Screen Studio Backdrop:** `Off`, **Custom Solid Brand Color** (hex color picker), plus 6 studio gradients (`Sunset`, `Ocean`, `Carbon`, `Emerald`, `Aurora`, `Paper`) with **Padding (`%`)** and **Corner Radius (`px`)**, rendered fast in native FFmpeg (static PPM + anti-aliased PGM rounded mask).
- **Auto-Zoom / Spotlight Keyframes:** smooth `1.25x–2.0x` zoom-in moments focused on any screen corner or center (`crop` + `scale` + `overlay` in native FFmpeg).
- **Interactive Waveform Timeline:** time ruler ticks, **Auto-Zoom** visual track, click/scrub preview, Zoom (`1x`–`6x` or `Ctrl + Scroll`), **Split (`S`)**, **Trim Start (`I`)**, **Trim End (`O`)**, **Bookmark Markers (`M`)** with prev/next jump, Undo/Redo, and `Unsaved changes` indicator (auto-saved on export).
- **Auto-Remove Silence**, **Aspect Ratio & Framing** (`original`, `16:9`, `9:16`, `1:1`, `4:5`), **Speed (`0.75x`–`2x`)**, **Studio Voice Polish**, **Privacy Blur Boxes**, **Color Grading**, **Flip/Rotate** (with rotated ASS dimensions), **Audio Gain / Mute**, **Fade In/Out**, and **Watermark**.
- **Fullscreen Preview (`F` or double-click):** proportional fullscreen with **Loop Playback**, **Social Safe-Zone Guide (`9:16`/`16:9`)**, **Compare Original**, rotated PNG frame snapshot, and live Skip Cuts.

### 5. Export, Recipes & AI Agent Context (**Export** & **Notes & AI** tabs)
- **Saved Studio Recipes:** 3 built-in recipes (`TikTok Dev Short`, `Screen Studio Demo`, `Clean YouTube Tutorial`) + save/delete custom recipes.
- **Export Pre-Flight Summary:** final duration, estimated file size, aspect ratio, and active effects before rendering.
- **1-Click `Copy YouTube Pack`:** title + notes + chapters + hashtags ready to paste.
- **MP4 Export** with live progress & cancel, plus remapped **`.ass` / `.srt` / `.vtt`** export.
- **AI Auto-Fill Notes & Tags** in `Notes & AI`.

---

## Development & Publishing Releases

```powershell
# Desktop app (root directory)
npm install
npm run tauri dev

# Web Showcase & Playground
npm run dev

# Run tests & build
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

### GitHub Release Checklist
1. On GitHub, enable **Settings → Actions → General → Workflow permissions → Read and write permissions** (required so `GITHUB_TOKEN` can publish releases).
2. Enable **Settings → Pages → Source: GitHub Actions**.
3. Push a fresh tag to trigger a new installer build:
   ```powershell
   git push origin main
   git tag -fa v1.0.0 -m "ClipContext v1.0.0"
   git push origin v1.0.0 --force
   ```

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Space` | Play / Pause |
| `J` / `L` or `←` / `→` | Seek -5s / +5s |
| `S` | Split clip at playhead |
| `I` / `O` | Trim start before / end after playhead |
| `M` | Add bookmark marker |
| `F` | Toggle fullscreen preview |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo timeline edits |
| `Ctrl+K` | Open Command Palette |
| `?` | Open Keyboard Shortcuts sheet |
