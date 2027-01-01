# Contributing to ClipContext

Thank you for your interest in improving ClipContext! Whether you are fixing a bug, adding a new subtitle preset, improving hardware encoding compatibility, or expanding the MCP server, contributions are welcome.

## Local Development Setup

```powershell
# 1. Install frontend dependencies
npm install

# 2. Run the Web Showcase & Playground locally
npm run dev

# 3. Run the Tauri Desktop App locally (requires Rust + MSVC Build Tools)
npm run tauri dev

# 4. Run the MCP Server build & tests
cd mcp-server
npm install
npm run build
npm test
```

## Adding a New Subtitle Preset or Animation

Keep all three layers in sync so live preview, native FFmpeg export, and MCP agents match 100%:

1. **Frontend:** `src/types/clip.ts`, `src/lib/subtitlePresets.ts`, `src/lib/webSubtitles.ts`, and `src/components/VideoStage.tsx`.
2. **Rust FFmpeg ASS Export:** `src-tauri/src/export.rs`.
3. **MCP Server:** `mcp-server/src/db.ts`.

## Verification Checklist Before Opening a PR

- `npm test` passes (Vitest)
- `npm run build` succeeds (`tsc && vite build`)
- `cd src-tauri && cargo test --quiet` passes with 0 warnings
- `cd mcp-server && npm run build && npm test` passes
- No personal machine paths, API keys, or large binary media files committed
- Follow **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`)
