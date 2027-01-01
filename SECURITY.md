# Security Policy

## Local-First Privacy Architecture

ClipContext is designed to keep your media private by default:

- All recordings, exported MP4s, subtitles, thumbnails, Markdown notes, and the SQLite FTS5 database stay locally in your configured library directory (default `%LOCALAPPDATA%\ClipContext`).
- No telemetry or automatic video uploads are performed.
- Optional **AI Subtitle Assistant** API keys (BYOK) are stored locally in browser/WebView `localStorage` and are only sent directly to the provider you configure.
- Standalone MCP server deployment uses `%LOCALAPPDATA%\ClipContext\mcp-server` with production-only dependencies (`npm ci --omit=dev`).

## Reporting a Vulnerability

If you discover a security issue (for example in FFmpeg command escaping, MCP tool validation, or file path handling), please **do not** open a public issue with exploit details.

Instead, report it privately via GitHub Security Advisories:
- https://github.com/Zensu17/ClipContext/security/advisories/new

Include reproduction steps, affected version/component (`src/`, `src-tauri/`, `mcp-server/`, or `plugins/`), and potential impact. We aim to acknowledge reports promptly and release a patched build.
