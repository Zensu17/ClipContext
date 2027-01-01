# ClipContext Plugin Rules

Guidelines for AI coding agents working with ClipContext MCP tools:

- Always call `get_clip_edit_state` or `get_clip_transcript` before mutating a clip's edits or transcript.
- Preserve existing `start_ms` and `end_ms` timestamps when proofreading or correcting technical terminology in `update_clip_transcript`.
- Never overwrite unrelated fields in `set_video_edits` — pass only the fields you intend to change.
- Never delete local video files or wipe a clip's transcript without explicit user confirmation.
- Report the exact output path and byte count after calling `export_clip_media`.
