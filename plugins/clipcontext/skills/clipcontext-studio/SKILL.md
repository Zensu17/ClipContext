---
name: clipcontext-studio
description: Manage local ClipContext video recordings, transcripts, animated subtitle presets, silence trimming, Screen Studio backdrops, Auto-Zoom keyframes, and exports via the 11-tool ClipContext MCP server.
---

# ClipContext Studio Skill

Use this skill whenever the user wants to search, read, proofread, trim, style, or export recordings stored in ClipContext (`%LOCALAPPDATA%\ClipContext\clipcontext.db` or `CLIPCONTEXT_DATA_DIR`).

## Available MCP Tools (11)

### Read Tools (5)
- `list_clips` (`limit?`, `tag?`) — List saved recordings.
- `search_clips` (`query`, `limit?`) — SQLite FTS5 full-text search across titles, notes, tags, and transcripts.
- `get_clip_transcript` (`clip_id`) — Full clip record with timestamped transcript segments.
- `get_clip_markdown` (`clip_id`) — Formatted Markdown context note + transcript.
- `get_clip_edit_state` (`clip_id`) — Current non-destructive `ClipEditPlan`, duration, and file path.

### Edit Tools (4)
- `update_clip_metadata` (`clip_id`, `title?`, `notes?`, `tags?`) — Syncs SQLite FTS5 and Markdown.
- `update_clip_transcript` (`clip_id`, `segments`) — Replaces segments while syncing FTS5 and Markdown.
- `apply_subtitle_preset` (`clip_id`, `preset_id`) — Writes `<clip_id>.subtitle-style.json` sidecar (24 presets, 22 fonts, 10 animations, live-synced to desktop UI on focus).
- `set_video_edits` (`clip_id`, optional fields) — Updates `keep_ranges`, `aspect_ratio` (`original|16:9|9:16|1:1|4:5`), `crop_mode` (`blur_bg|crop_center`), `speed`, `voice_enhance`, `blur_regions`, `filter_preset`, `brightness`/`contrast`/`saturation`, `fade_in_sec`/`fade_out_sec`, `flip_h`, `rotate_deg`, `watermark_text`/`watermark_position`, `audio_gain_db`, `mute_audio`, `markers`, `backdrop_preset` (`none|solid|sunset_amber|ocean_slate|midnight_carbon|emerald_mint|violet_aurora|warm_paper`), `backdrop_color` (`#RRGGBB`), `backdrop_padding` (`0..20`), `backdrop_radius` (`0..32`), and `zoom_keyframes`.

### Media Tools (2)
- `detect_clip_silence` (`clip_id`, `noise_db?`, `min_silence_sec?`) — FFmpeg `silencedetect` returning speech `keep_ranges`.
- `export_clip_media` (`clip_id`, `format: "srt"|"vtt"`, `output_path?`) — Export subtitle file to disk.

## Common Workflows
1. **Proofread Technical Transcript:** `list_clips` -> `get_clip_transcript` -> fix misspelled acronyms/names preserving timestamps -> `update_clip_transcript`.
2. **Vertical Short Prep (9:16):** `detect_clip_silence` -> `set_video_edits` (`keep_ranges`, `aspect_ratio: "9:16"`, `crop_mode: "blur_bg"`, `voice_enhance: true`, `backdrop_preset: "ocean_slate"`) -> `apply_subtitle_preset` (`preset_id: "hormozi_pop"`).
3. **Bug Triage Summary:** `search_clips` -> `get_clip_markdown` -> summarize repro steps -> `update_clip_metadata`.
