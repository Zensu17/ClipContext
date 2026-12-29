use crate::db::{ClipRecord, TranscriptSegment};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SubtitleStyle {
    pub preset: String,
    pub position: String,
    pub font_size: String,
    pub margin_v: u32,
    pub max_chars_per_line: usize,
}

impl Default for SubtitleStyle {
    fn default() -> Self {
        Self {
            preset: "studio_box".to_string(),
            position: "bottom".to_string(),
            font_size: "md".to_string(),
            margin_v: 54,
            max_chars_per_line: 42,
        }
    }
}

pub fn format_srt_timestamp(ms: u64) -> String {
    let hours = ms / 3_600_000;
    let minutes = (ms % 3_600_000) / 60_000;
    let seconds = (ms % 60_000) / 1000;
    let millis = ms % 1000;
    format!("{:02}:{:02}:{:02},{:03}", hours, minutes, seconds, millis)
}

pub fn format_vtt_timestamp(ms: u64) -> String {
    let hours = ms / 3_600_000;
    let minutes = (ms % 3_600_000) / 60_000;
    let seconds = (ms % 60_000) / 1000;
    let millis = ms % 1000;
    format!("{:02}:{:02}:{:02}.{:03}", hours, minutes, seconds, millis)
}

pub fn format_ass_timestamp(ms: u64) -> String {
    let hours = ms / 3_600_000;
    let minutes = (ms % 3_600_000) / 60_000;
    let seconds = (ms % 60_000) / 1000;
    let centis = (ms % 1000) / 10;
    format!("{}:{:02}:{:02}.{:02}", hours, minutes, seconds, centis)
}

pub fn format_short_timestamp(ms: u64) -> String {
    let total_sec = ms / 1000;
    let minutes = total_sec / 60;
    let seconds = total_sec % 60;
    let tenths = (ms % 1000) / 100;
    format!("{:02}:{:02}.{}", minutes, seconds, tenths)
}

// Split a caption into two visually balanced lines when it exceeds max_chars_per_line.
pub fn wrap_caption_lines(text: &str, max_chars_per_line: usize) -> String {
    let clean = text.split_whitespace().collect::<Vec<_>>().join(" ");
    let max_len = max_chars_per_line.clamp(22, 64);
    let total_chars = clean.chars().count();
    if total_chars <= max_len {
        return clean;
    }

    let midpoint = total_chars / 2;
    let mut best_split: Option<usize> = None;
    let mut best_dist = usize::MAX;
    let mut char_pos = 0usize;

    for (byte_idx, ch) in clean.char_indices() {
        if ch == ' ' {
            let dist = char_pos.abs_diff(midpoint);
            if dist < best_dist {
                best_dist = dist;
                best_split = Some(byte_idx);
            }
        }
        char_pos += 1;
    }

    if let Some(idx) = best_split {
        let left = clean[..idx].trim();
        let right = clean[idx + 1..].trim();
        if !left.is_empty() && !right.is_empty() {
            return format!("{}\n{}", left, right);
        }
    }
    clean
}

// Break long wall-of-text segments into crisp <= 2-line captions with proportional timestamps.
pub fn chunk_segments_for_captions(
    segments: &[TranscriptSegment],
    max_chars_per_line: usize,
) -> Vec<TranscriptSegment> {
    let max_line = max_chars_per_line.clamp(22, 64);
    let max_chunk_chars = (max_line * 2).clamp(44, 128);
    let max_chunk_words = 14usize;
    let mut out = Vec::new();

    for seg in segments {
        let words: Vec<&str> = seg.text.split_whitespace().collect();
        if words.is_empty() {
            continue;
        }
        let full_len = words.iter().map(|w| w.chars().count()).sum::<usize>() + words.len() - 1;
        if full_len <= max_chunk_chars && words.len() <= max_chunk_words {
            out.push(TranscriptSegment {
                start_ms: seg.start_ms,
                end_ms: seg.end_ms.max(seg.start_ms + 350),
                text: words.join(" "),
            });
            continue;
        }

        let mut chunks: Vec<String> = Vec::new();
        let mut current: Vec<&str> = Vec::new();
        let mut current_len = 0usize;

        for word in words {
            let word_len = word.chars().count();
            let next_len = if current.is_empty() {
                word_len
            } else {
                current_len + 1 + word_len
            };
            let hit_limit =
                !current.is_empty() && (next_len > max_chunk_chars || current.len() >= max_chunk_words);

            if hit_limit {
                chunks.push(current.join(" "));
                current.clear();
                current_len = 0;
            }

            current.push(word);
            current_len = if current.len() == 1 {
                word_len
            } else {
                current_len + 1 + word_len
            };

            let ends_sentence = word.ends_with('.') || word.ends_with('?') || word.ends_with('!');
            let ends_clause = word.ends_with(',') || word.ends_with(';');
            if (ends_sentence && current_len >= max_line / 2)
                || (ends_clause && current_len >= max_line)
            {
                chunks.push(current.join(" "));
                current.clear();
                current_len = 0;
            }
        }
        if !current.is_empty() {
            chunks.push(current.join(" "));
        }

        let total_weight: usize = chunks.iter().map(|c| c.chars().count().max(1)).sum();
        let total_dur = seg.end_ms.saturating_sub(seg.start_ms).max((chunks.len() as u64) * 450);
        let mut cursor = seg.start_ms;

        for (idx, text) in chunks.iter().enumerate() {
            let is_last = idx + 1 == chunks.len();
            let end_ms = if is_last {
                seg.end_ms.max(cursor + 450)
            } else {
                let share = (total_dur as f64)
                    * (text.chars().count().max(1) as f64 / total_weight as f64);
                cursor + share.round().max(450.0) as u64
            };
            out.push(TranscriptSegment {
                start_ms: cursor,
                end_ms,
                text: text.clone(),
            });
            cursor = end_ms;
        }
    }

    out
}

#[cfg(test)]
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

pub fn format_srt_wrapped(segments: &[TranscriptSegment], max_chars_per_line: usize) -> String {
    let chunked = chunk_segments_for_captions(segments, max_chars_per_line);
    let mut out = String::new();
    for (idx, seg) in chunked.iter().enumerate() {
        let wrapped = wrap_caption_lines(&seg.text, max_chars_per_line);
        if wrapped.is_empty() {
            continue;
        }
        out.push_str(&format!(
            "{}\n{} --> {}\n{}\n\n",
            idx + 1,
            format_srt_timestamp(seg.start_ms),
            format_srt_timestamp(seg.end_ms.max(seg.start_ms + 200)),
            wrapped
        ));
    }
    out
}

pub fn format_vtt(segments: &[TranscriptSegment], max_chars_per_line: usize) -> String {
    let chunked = chunk_segments_for_captions(segments, max_chars_per_line);
    let mut out = String::from("WEBVTT\n\n");
    for seg in chunked {
        let wrapped = wrap_caption_lines(&seg.text, max_chars_per_line);
        if wrapped.is_empty() {
            continue;
        }
        out.push_str(&format!(
            "{} --> {}\n{}\n\n",
            format_vtt_timestamp(seg.start_ms),
            format_vtt_timestamp(seg.end_ms.max(seg.start_ms + 200)),
            wrapped
        ));
    }
    out
}

pub fn format_ass(segments: &[TranscriptSegment], style: &SubtitleStyle) -> String {
    let max_line = style.max_chars_per_line.clamp(22, 64);
    let alignment = if style.position == "top" { 8 } else { 2 };
    let margin_v = match style.position.as_str() {
        "top" => style.margin_v.clamp(24, 180),
        "lower_third" => (style.margin_v + 56).clamp(80, 240),
        _ => style.margin_v.clamp(24, 200),
    };

    let (font_size, primary, outline_colour, back_colour, bold, border_style, outline, shadow, margin_h) =
        match style.preset.as_str() {
            "clean_outline" => {
                let sz = match style.font_size.as_str() {
                    "sm" => 36,
                    "lg" => 48,
                    _ => 42,
                };
                (sz, "&H00FFFFFF", "&H00121214", "&H88000000", -1, 1, "2.4", "1.6", 140)
            }
            "minimal_cinema" => {
                let sz = match style.font_size.as_str() {
                    "sm" => 34,
                    "lg" => 44,
                    _ => 38,
                };
                (sz, "&H00E9EFF2", "&H001B1818", "&H90000000", 0, 1, "1.6", "1.2", 180)
            }
            _ => {
                let sz = match style.font_size.as_str() {
                    "sm" => 36,
                    "lg" => 48,
                    _ => 42,
                };
                (sz, "&H00FFFFFF", "&H55121010", "&H55121010", 0, 3, "11", "0", 140)
            }
        };

    let mut out = format!(
        "[Script Info]\n\
         ScriptType: v4.00+\n\
         PlayResX: 1920\n\
         PlayResY: 1080\n\
         ScaledBorderAndShadow: yes\n\
         WrapStyle: 2\n\n\
         [V4+ Styles]\n\
         Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n\
         Style: Default,Segoe UI,{},{},&H000000FF,{},{},{},0,0,0,100,100,0,0,{},{},{},{},{},{},{},1\n\n\
         [Events]\n\
         Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n",
        font_size,
        primary,
        outline_colour,
        back_colour,
        bold,
        border_style,
        outline,
        shadow,
        alignment,
        margin_h,
        margin_h,
        margin_v
    );

    let chunked = chunk_segments_for_captions(segments, max_line);
    for seg in chunked {
        let wrapped = wrap_caption_lines(&seg.text, max_line);
        if wrapped.is_empty() {
            continue;
        }
        let escaped = wrapped
            .replace('{', "(")
            .replace('}', ")")
            .replace('\n', "\\N");
        out.push_str(&format!(
            "Dialogue: 0,{},{},Default,,0,0,0,,{}\n",
            format_ass_timestamp(seg.start_ms),
            format_ass_timestamp(seg.end_ms.max(seg.start_ms + 300)),
            escaped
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

    #[test]
    fn chunks_wall_of_text_into_balanced_captions() {
        let long_seg = vec![TranscriptSegment {
            start_ms: 0,
            end_ms: 12_000,
            text: "Halo saya Albert Damian Sitorus menjelaskan proyek CrisisSim untuk mencatat bencana banjir, gempa bumi, dan kebakaran hutan dengan arsitektur bersih dan pengujian lengkap di CI CD.".to_string(),
        }];
        let chunked = chunk_segments_for_captions(&long_seg, 42);
        assert!(chunked.len() >= 2);
        let mut prev_end = 0;
        for seg in &chunked {
            assert!(seg.end_ms > seg.start_ms);
            assert!(seg.start_ms >= prev_end);
            prev_end = seg.end_ms;
            let wrapped = wrap_caption_lines(&seg.text, 42);
            assert!(wrapped.lines().count() <= 2);
        }
    }

    #[test]
    fn formats_ass_studio_box_and_vtt() {
        let segs = vec![TranscriptSegment {
            start_ms: 1000,
            end_ms: 4500,
            text: "Operator menugaskan unit medis dan logistik menuju lokasi bencana".to_string(),
        }];
        let ass = format_ass(&segs, &SubtitleStyle::default());
        assert!(ass.contains("[Script Info]"));
        assert!(ass.contains("PlayResX: 1920"));
        assert!(ass.contains(",3,11,0,2,140,140,54,1"));
        assert!(ass.contains("Dialogue: 0,0:00:01.00,0:00:04.50,Default,,0,0,0,,"));
        assert!(ass.contains("\\N"));

        let vtt = format_vtt(&segs, 42);
        assert!(vtt.starts_with("WEBVTT\n\n"));
        assert!(vtt.contains("00:00:01.000 --> 00:00:04.500"));
    }
}
