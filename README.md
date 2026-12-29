# ClipContext

Local-first desktop screen and voice capture workbench for Windows. Record short demos or bug clips, index timestamped transcripts in SQLite FTS5, export trimmed MP4 videos with burned-in subtitles, and expose saved context to AI coding agents over a local stdio MCP server.

## Prerequisites

- Node.js 24+ (used by the frontend toolchain and `node:sqlite` in `mcp-server`)
- Rust stable toolchain (`x86_64-pc-windows-msvc`) with Visual Studio C++ Build Tools and Windows SDK
- WebView2 runtime
- `ffmpeg` and `ffprobe` on `PATH` (with `libass` enabled for subtitle burn-in)
- Optional local transcription engine:
  - Python `faster-whisper`: `pip install faster-whisper`
  - Or `whisper-cli` on `PATH` with `CLIPCONTEXT_WHISPER_MODEL` pointing to a local GGML model file

If no local transcription engine is installed, you can still import `.srt` files or add and edit timestamped transcript segments manually.

## Data Storage

By default, ClipContext stores all files locally in `%LOCALAPPDATA%\ClipContext`:

- `clipcontext.db` (SQLite with FTS5 full-text index)
- `clips/` (recorded and imported videos)
- `thumbs/` (generated preview thumbnails)
- `markdown/` (synced Markdown context notes)
- `exports/` (trimmed and subtitled MP4 exports)

Set `CLIPCONTEXT_DATA_DIR` to override this location for both the desktop app and the MCP server.

## Development

```powershell
# Install root dependencies and start the desktop app
npm install
npm run tauri dev

# Frontend unit tests and production build
npm test
npm run build

# Rust backend unit tests (includes SQLite FTS5, SRT, Markdown, and FFmpeg smoke tests)
cd src-tauri
cargo test
```

## MCP Server

Build and test the local stdio MCP server:

```powershell
cd mcp-server
npm install
npm run build
npm test
```

Available read-only tools:

- `list_clips` (`limit`, optional `tag`)
- `search_clips` (`query`, optional `limit`)
- `get_clip_transcript` (`clip_id`)
- `get_clip_markdown` (`clip_id`)

Example MCP client configuration:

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
