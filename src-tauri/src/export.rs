use crate::db::{ClipRecord, TranscriptSegment};
use std::path::{Path, PathBuf};

pub fn format_srt_timestamp(ms: u64) -> String {
    let hours = ms / 3_600_000;
    let minutes = (ms % 3_600_000) / 60_000;
    let seconds = (ms % 60_000) / 1000;
    let millis = ms % 1000;
    format!("{:02}:{:02}:{:02},{:03}", hours, minutes, seconds, millis)
}

pub fn format_short_timestamp(ms: u64) -> String {
    let total_sec = ms / 1000;
    let minutes = total_sec / 60;
    let seconds = total_sec % 60;
    let tenths = (ms % 1000) / 100;
    format!("{:02}:{:02}.{}", minutes, seconds, tenths)
}

pub fn format_srt(segments: &[TranscriptSegment]) -> String {
    let mut out = String::new();
    for (idx, seg) in segments.iter().enumerate() {
        let text = seg.text.trim();
        if text.is_empty() {
            continue;
        }
        out.push_str(&format!(
            "{}\n{} --> {}\n{}\n\n",
            idx + 1,
            format_srt_timestamp(seg.start_ms),
            format_srt_timestamp(seg.end_ms.max(seg.start_ms + 200)),
            text
        ));
    }
    out
}

pub fn format_markdown(clip: &ClipRecord) -> String {
    let tags_yaml = clip
        .tags
        .split(',')
        .map(str::trim)
        .filter(|t| !t.is_empty())
        .collect::<Vec<_>>()
        .join(", ");

    let mut md = format!(
        "---\nid: {}\ntitle: {}\ncreated_at: {}\nduration_ms: {}\ntags: [{}]\nsource_file: {}\ntranscript_status: {}\n---\n\n# {}\n\n",
        clip.id,
        yaml_escape(&clip.title),
        clip.created_at,
        clip.duration_ms,
        tags_yaml,
        yaml_escape(&clip.file_path),
        clip.transcript_status,
        clip.title
    );

    if !clip.notes.trim().is_empty() {
        md.push_str("## Notes\n\n");
        md.push_str(clip.notes.trim());
        md.push_str("\n\n");
    }

    md.push_str("## Transcript\n\n");
    if clip.transcript_segments.is_empty() {
        md.push_str("No transcript saved yet.\n");
    } else {
        for seg in &clip.transcript_segments {
            md.push_str(&format!(
                "- `[{}]` {}\n",
                format_short_timestamp(seg.start_ms),
                seg.text.trim()
            ));
        }
    }

    md
}

pub fn format_ai_context(clip: &ClipRecord) -> String {
    let mut ctx = format!(
        "## ClipContext Recording\nTitle: {}\nClip ID: {}\nDuration: {}\nSource File: {}\n",
        clip.title,
        clip.id,
        format_short_timestamp(clip.duration_ms.max(0) as u64),
        clip.file_path
    );

    if !clip.tags.trim().is_empty() {
        ctx.push_str(&format!("Tags: {}\n", clip.tags.trim()));
    }

    if !clip.notes.trim().is_empty() {
        ctx.push_str(&format!("\n### Notes\n{}\n", clip.notes.trim()));
    }

    ctx.push_str("\n### Transcript\n");
    if clip.transcript_segments.is_empty() {
        ctx.push_str("No transcript available.\n");
    } else {
        for seg in &clip.transcript_segments {
            ctx.push_str(&format!(
                "[{}] {}\n",
                format_short_timestamp(seg.start_ms),
                seg.text.trim()
            ));
        }
    }
    ctx
}

pub fn write_markdown_file(clip: &ClipRecord, markdown_dir: &Path) -> Result<PathBuf, String> {
    let path = markdown_dir.join(format!("{}.md", clip.id));
    std::fs::write(&path, format_markdown(clip))
        .map_err(|e| format!("Failed to write markdown file {}: {}", path.display(), e))?;
    Ok(path)
}

fn yaml_escape(value: &str) -> String {
    let escaped = value.replace('"', "\\\"");
    format!("\"{}\"", escaped)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_srt_markdown_and_ai_context() {
        let segs = vec![TranscriptSegment {
            start_ms: 1500,
            end_ms: 4000,
            text: "Repro steps start here".to_string(),
        }];
        let srt = format_srt(&segs);
        assert!(srt.contains("00:00:01,500 --> 00:00:04,000"));
        assert!(srt.contains("Repro steps start here"));

        let clip = ClipRecord {
            id: "abc".to_string(),
            title: "Login Crash".to_string(),
            notes: "Happens on empty password".to_string(),
            tags: "bug,auth".to_string(),
            file_path: "D:\\clips\\abc.mp4".to_string(),
            thumb_path: None,
            markdown_path: None,
            duration_ms: 4000,
            file_size_bytes: 512,
            transcript_text: "Repro steps start here".to_string(),
            transcript_segments: segs,
            transcript_status: "manual".to_string(),
            created_at: "2026-12-29T14:00:00Z".to_string(),
            updated_at: "2026-12-29T14:00:00Z".to_string(),
        };

        let md = format_markdown(&clip);
        assert!(md.contains("title: \"Login Crash\""));
        assert!(md.contains("[00:01.5]"));

        let ctx = format_ai_context(&clip);
        assert!(ctx.contains("Clip ID: abc"));
        assert!(ctx.contains("Happens on empty password"));
    }
}
