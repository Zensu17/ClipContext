use crate::db::{ClipRecord, KeepRange, TranscriptSegment, WordTimestamp};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(default)]
pub struct SubtitleStyle {
    pub preset: String,
    pub animation: String,
    pub position: String,
    pub font_size: String,
    pub font_family: String,
    pub text_color: String,
    pub highlight_color: String,
    pub uppercase: bool,
    pub margin_v: u32,
    pub max_chars_per_line: usize,
}

impl Default for SubtitleStyle {
    fn default() -> Self {
        Self {
            preset: "studio_box".to_string(),
            animation: "fade".to_string(),
            position: "bottom".to_string(),
            font_size: "md".to_string(),
            font_family: "Segoe UI".to_string(),
            text_color: "#FFFFFF".to_string(),
            highlight_color: "#FFD400".to_string(),
            uppercase: false,
            margin_v: 54,
            max_chars_per_line: 42,
        }
    }
}

struct PresetSpec {
    font_family: &'static str,
    primary_hex: &'static str,
    highlight_hex: &'static str,
    outline_ass: &'static str,
    back_ass: &'static str,
    bold: i32,
    border_style: i32,
    outline: &'static str,
    shadow: &'static str,
    margin_h: u32,
    base_sm: u32,
    base_md: u32,
    base_lg: u32,
    default_uppercase: bool,
}

fn preset_spec(name: &str) -> PresetSpec {
    match name {
        "hormozi_pop" => PresetSpec {
            font_family: "Arial Black",
            primary_hex: "#FFFFFF",
            highlight_hex: "#FFD400",
            outline_ass: "&H000C0C0E",
            back_ass: "&H80000000",
            bold: -1,
            border_style: 1,
            outline: "4.0",
            shadow: "2.0",
            margin_h: 120,
            base_sm: 40,
            base_md: 48,
            base_lg: 56,
            default_uppercase: true,
        },
        "tiktok_neon" => PresetSpec {
            font_family: "Arial Black",
            primary_hex: "#FFFFFF",
            highlight_hex: "#22D3EE",
            outline_ass: "&H000B1117",
            back_ass: "&H80000000",
            bold: -1,
            border_style: 1,
            outline: "3.2",
            shadow: "2.2",
            margin_h: 120,
            base_sm: 38,
            base_md: 46,
            base_lg: 54,
            default_uppercase: true,
        },
        "clean_outline" => PresetSpec {
            font_family: "Segoe UI",
            primary_hex: "#FFFFFF",
            highlight_hex: "#FFD400",
            outline_ass: "&H00121214",
            back_ass: "&H88000000",
            bold: -1,
            border_style: 1,
            outline: "2.4",
            shadow: "1.6",
            margin_h: 140,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
        "minimal_cinema" => PresetSpec {
            font_family: "Georgia",
            primary_hex: "#F2EFE9",
            highlight_hex: "#F5C469",
            outline_ass: "&H0018181B",
            back_ass: "&H90000000",
            bold: 0,
            border_style: 1,
            outline: "1.6",
            shadow: "1.2",
            margin_h: 180,
            base_sm: 34,
            base_md: 38,
            base_lg: 44,
            default_uppercase: false,
        },
        "broadcast_ribbon" => PresetSpec {
            font_family: "Segoe UI",
            primary_hex: "#FFFFFF",
            highlight_hex: "#FF6B3D",
            outline_ass: "&H331A1614",
            back_ass: "&H331A1614",
            bold: -1,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 120,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
        "high_contrast_yellow" => PresetSpec {
            font_family: "Segoe UI",
            primary_hex: "#FFE600",
            highlight_hex: "#FFFFFF",
            outline_ass: "&H18050505",
            back_ass: "&H18050505",
            bold: -1,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 130,
            base_sm: 38,
            base_md: 44,
            base_lg: 50,
            default_uppercase: false,
        },
        "paper_editorial" => PresetSpec {
            font_family: "Segoe UI",
            primary_hex: "#1B1917",
            highlight_hex: "#C23E14",
            outline_ass: "&H12ECE7DD",
            back_ass: "&H12ECE7DD",
            bold: -1,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 140,
            base_sm: 36,
            base_md: 40,
            base_lg: 46,
            default_uppercase: false,
        },
        "emerald_dev" => PresetSpec {
            font_family: "Consolas",
            primary_hex: "#F4F6F8",
            highlight_hex: "#34D399",
            outline_ass: "&H3A11181C",
            back_ass: "&H3A11181C",
            bold: -1,
            border_style: 3,
            outline: "10",
            shadow: "0",
            margin_h: 130,
            base_sm: 34,
            base_md: 38,
            base_lg: 44,
            default_uppercase: false,
        },
        "warm_amber_pill" => PresetSpec {
            font_family: "Segoe UI",
            primary_hex: "#FFF8EB",
            highlight_hex: "#FBBF24",
            outline_ass: "&H3B161C24",
            back_ass: "&H3B161C24",
            bold: 0,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 140,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
        "mrbeast_impact" => PresetSpec {
            font_family: "Impact",
            primary_hex: "#FFFFFF",
            highlight_hex: "#4ADE80",
            outline_ass: "&H00050505",
            back_ass: "&H80000000",
            bold: -1,
            border_style: 1,
            outline: "4.2",
            shadow: "2.2",
            margin_h: 120,
            base_sm: 40,
            base_md: 48,
            base_lg: 56,
            default_uppercase: true,
        },
        "sunset_glow" => PresetSpec {
            font_family: "Segoe UI",
            primary_hex: "#FFF7ED",
            highlight_hex: "#FDE047",
            outline_ass: "&H24122D7C",
            back_ass: "&H24122D7C",
            bold: -1,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 130,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
        "cyber_magenta" => PresetSpec {
            font_family: "Arial Black",
            primary_hex: "#F8FAFC",
            highlight_hex: "#F472B6",
            outline_ass: "&H2436111E",
            back_ass: "&H2436111E",
            bold: -1,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 120,
            base_sm: 38,
            base_md: 44,
            base_lg: 52,
            default_uppercase: true,
        },
        "podcast_clean" => PresetSpec {
            font_family: "Segoe UI",
            primary_hex: "#F8FAFC",
            highlight_hex: "#38BDF8",
            outline_ass: "&H201B1818",
            back_ass: "&H201B1818",
            bold: -1,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 130,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
        "apple_minimal" => PresetSpec {
            font_family: "Segoe UI",
            primary_hex: "#FFFFFF",
            highlight_hex: "#93C5FD",
            outline_ass: "&H52141212",
            back_ass: "&H52141212",
            bold: 0,
            border_style: 3,
            outline: "11",
            shadow: "0",
            margin_h: 140,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
        "comic_punch" => PresetSpec {
            font_family: "Impact",
            primary_hex: "#FDE047",
            highlight_hex: "#FFFFFF",
            outline_ass: "&H00000000",
            back_ass: "&H80000000",
            bold: -1,
            border_style: 1,
            outline: "4.2",
            shadow: "2.0",
            margin_h: 120,
            base_sm: 40,
            base_md: 48,
            base_lg: 56,
            default_uppercase: true,
        },
        "ocean_wave" => PresetSpec {
            font_family: "Trebuchet MS",
            primary_hex: "#F0F9FF",
            highlight_hex: "#2DD4BF",
            outline_ass: "&H203A220C",
            back_ass: "&H203A220C",
            bold: -1,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 130,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
        "mono_terminal" => PresetSpec {
            font_family: "Consolas",
            primary_hex: "#86EFAC",
            highlight_hex: "#22C55E",
            outline_ass: "&H140A0C06",
            back_ass: "&H140A0C06",
            bold: -1,
            border_style: 3,
            outline: "10",
            shadow: "0",
            margin_h: 130,
            base_sm: 34,
            base_md: 38,
            base_lg: 44,
            default_uppercase: false,
        },
        "kinetic_lime" => PresetSpec {
            font_family: "Montserrat",
            primary_hex: "#FFFFFF",
            highlight_hex: "#A3E635",
            outline_ass: "&H000B0D09",
            back_ass: "&H80000000",
            bold: -1,
            border_style: 1,
            outline: "4.0",
            shadow: "2.0",
            margin_h: 120,
            base_sm: 40,
            base_md: 48,
            base_lg: 56,
            default_uppercase: true,
        },
        "glass_frost" => PresetSpec {
            font_family: "Outfit",
            primary_hex: "#F8FAFC",
            highlight_hex: "#38BDF8",
            outline_ass: "&H442A170F",
            back_ass: "&H442A170F",
            bold: -1,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 130,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
        "netflix_crisp" => PresetSpec {
            font_family: "Space Grotesk",
            primary_hex: "#FFFFFF",
            highlight_hex: "#FDE68A",
            outline_ass: "&H00101010",
            back_ass: "&H80000000",
            bold: -1,
            border_style: 1,
            outline: "2.2",
            shadow: "1.8",
            margin_h: 160,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
        "gold_luxury" => PresetSpec {
            font_family: "Playfair Display",
            primary_hex: "#FEF3C7",
            highlight_hex: "#F59E0B",
            outline_ass: "&H00100E0B",
            back_ass: "&H88000000",
            bold: -1,
            border_style: 1,
            outline: "2.0",
            shadow: "2.0",
            margin_h: 160,
            base_sm: 36,
            base_md: 42,
            base_lg: 50,
            default_uppercase: false,
        },
        "retro_arcade" => PresetSpec {
            font_family: "JetBrains Mono",
            primary_hex: "#FDE68A",
            highlight_hex: "#F43F5E",
            outline_ass: "&H182A0A18",
            back_ass: "&H182A0A18",
            bold: -1,
            border_style: 3,
            outline: "12",
            shadow: "0",
            margin_h: 120,
            base_sm: 34,
            base_md: 40,
            base_lg: 46,
            default_uppercase: true,
        },
        "rose_creator" => PresetSpec {
            font_family: "Poppins",
            primary_hex: "#FFFFFF",
            highlight_hex: "#FB7185",
            outline_ass: "&H000E0918",
            back_ass: "&H80000000",
            bold: -1,
            border_style: 1,
            outline: "3.4",
            shadow: "2.0",
            margin_h: 130,
            base_sm: 38,
            base_md: 44,
            base_lg: 52,
            default_uppercase: false,
        },
        _ => PresetSpec {
            font_family: "Segoe UI",
            primary_hex: "#FFFFFF",
            highlight_hex: "#FFD400",
            outline_ass: "&H55121010",
            back_ass: "&H55121010",
            bold: 0,
            border_style: 3,
            outline: "11",
            shadow: "0",
            margin_h: 140,
            base_sm: 36,
            base_md: 42,
            base_lg: 48,
            default_uppercase: false,
        },
    }
}

pub fn hex_to_ass_bgr(hex: &str, alpha_hex: &str) -> String {
    let trimmed = hex.trim().trim_start_matches('#');
    if trimmed.len() == 6 && trimmed.chars().all(|c| c.is_ascii_hexdigit()) {
        let r = &trimmed[0..2].to_ascii_uppercase();
        let g = &trimmed[2..4].to_ascii_uppercase();
        let b = &trimmed[4..6].to_ascii_uppercase();
        return format!("&H{}{}{}{}", alpha_hex.to_ascii_uppercase(), b, g, r);
    }
    format!("&H{}FFFFFF", alpha_hex.to_ascii_uppercase())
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

pub fn resolve_segment_words(seg: &TranscriptSegment) -> Vec<WordTimestamp> {
    if !seg.words.is_empty() {
        return seg.words.clone();
    }
    let raw_words: Vec<&str> = seg.text.split_whitespace().collect();
    if raw_words.is_empty() {
        return Vec::new();
    }
    let total_weight: usize = raw_words.iter().map(|w| w.chars().count().max(1)).sum();
    let total_dur = seg
        .end_ms
        .saturating_sub(seg.start_ms)
        .max((raw_words.len() as u64) * 120);
    let mut cursor = seg.start_ms;
    let mut out = Vec::with_capacity(raw_words.len());

    for (idx, word) in raw_words.iter().enumerate() {
        let is_last = idx + 1 == raw_words.len();
        let end_ms = if is_last {
            seg.end_ms.max(cursor + 80)
        } else {
            let share =
                (total_dur as f64) * (word.chars().count().max(1) as f64 / total_weight as f64);
            cursor + share.round().max(80.0) as u64
        };
        out.push(WordTimestamp {
            start_ms: cursor,
            end_ms,
            word: (*word).to_string(),
        });
        cursor = end_ms;
    }
    out
}

pub fn split_balanced_words(
    words: &[WordTimestamp],
    max_chars_per_line: usize,
) -> Vec<Vec<WordTimestamp>> {
    if words.is_empty() {
        return Vec::new();
    }
    let max_len = max_chars_per_line.clamp(22, 64);
    let joined_len: usize =
        words.iter().map(|w| w.word.chars().count()).sum::<usize>() + words.len().saturating_sub(1);
    if joined_len <= max_len || words.len() < 2 {
        return vec![words.to_vec()];
    }

    let midpoint = joined_len / 2;
    let mut acc = 0usize;
    let mut best_idx = 1usize;
    let mut best_dist = usize::MAX;

    for (i, w) in words.iter().enumerate().take(words.len() - 1) {
        acc += w.word.chars().count();
        let dist = acc.abs_diff(midpoint);
        if dist < best_dist {
            best_dist = dist;
            best_idx = i + 1;
        }
        acc += 1;
    }

    vec![words[..best_idx].to_vec(), words[best_idx..].to_vec()]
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

// Break long wall-of-text segments into crisp <= 2-line captions with preserved word timestamps.
pub fn chunk_segments_for_captions(
    segments: &[TranscriptSegment],
    max_chars_per_line: usize,
) -> Vec<TranscriptSegment> {
    let max_line = max_chars_per_line.clamp(22, 64);
    let max_chunk_chars = (max_line * 2).clamp(44, 128);
    let max_chunk_words = 14usize;
    let mut out = Vec::new();

    for seg in segments {
        let resolved = resolve_segment_words(seg);
        if resolved.is_empty() {
            continue;
        }
        let full_len = resolved
            .iter()
            .map(|w| w.word.chars().count())
            .sum::<usize>()
            + resolved.len()
            - 1;
        if full_len <= max_chunk_chars && resolved.len() <= max_chunk_words {
            out.push(TranscriptSegment {
                start_ms: seg.start_ms,
                end_ms: seg.end_ms.max(seg.start_ms + 350),
                text: resolved
                    .iter()
                    .map(|w| w.word.as_str())
                    .collect::<Vec<_>>()
                    .join(" "),
                words: resolved,
            });
            continue;
        }

        let mut current: Vec<WordTimestamp> = Vec::new();
        let mut current_len = 0usize;

        for word in resolved {
            let word_len = word.word.chars().count();
            let next_len = if current.is_empty() {
                word_len
            } else {
                current_len + 1 + word_len
            };
            let hit_limit = !current.is_empty()
                && (next_len > max_chunk_chars || current.len() >= max_chunk_words);

            if hit_limit {
                push_word_chunk(&mut out, &current);
                current.clear();
                current_len = 0;
            }

            let ends_sentence = word.word.ends_with('.')
                || word.word.ends_with('?')
                || word.word.ends_with('!');
            let ends_clause = word.word.ends_with(',') || word.word.ends_with(';');

            current.push(word);
            current_len = if current.len() == 1 {
                word_len
            } else {
                current_len + 1 + word_len
            };

            if (ends_sentence && current_len >= max_line / 2)
                || (ends_clause && current_len >= max_line)
            {
                push_word_chunk(&mut out, &current);
                current.clear();
                current_len = 0;
            }
        }
        if !current.is_empty() {
            push_word_chunk(&mut out, &current);
        }
    }

    out
}

fn push_word_chunk(out: &mut Vec<TranscriptSegment>, chunk: &[WordTimestamp]) {
    if chunk.is_empty() {
        return;
    }
    let start_ms = chunk.first().map(|w| w.start_ms).unwrap_or(0);
    let end_ms = chunk
        .last()
        .map(|w| w.end_ms)
        .unwrap_or(start_ms + 450)
        .max(start_ms + 450);
    let text = chunk
        .iter()
        .map(|w| w.word.as_str())
        .collect::<Vec<_>>()
        .join(" ");
    out.push(TranscriptSegment {
        start_ms,
        end_ms,
        text,
        words: chunk.to_vec(),
    });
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

fn escape_ass_word(word: &str, uppercase: bool) -> String {
    let cleaned = word.replace('{', "(").replace('}', ")");
    if uppercase {
        cleaned.to_uppercase()
    } else {
        cleaned
    }
}

pub fn remap_time_ms(ts_ms: u64, keep_ranges: &[KeepRange], speed: f64) -> Option<u64> {
    let safe_speed = speed.clamp(0.5, 4.0);
    if keep_ranges.is_empty() {
        return Some((ts_ms as f64 / safe_speed).round() as u64);
    }
    let mut output_cursor = 0u64;
    for range in keep_ranges {
        if range.end_ms <= range.start_ms {
            continue;
        }
        if ts_ms >= range.start_ms && ts_ms <= range.end_ms {
            let local = ts_ms - range.start_ms;
            return Some(((output_cursor + local) as f64 / safe_speed).round() as u64);
        }
        output_cursor += range.end_ms - range.start_ms;
    }
    None
}

// Clip and shift transcript segments + word timestamps across multi-cut keep_ranges and speed changes.
pub fn remap_segments_for_edits(
    segments: &[TranscriptSegment],
    keep_ranges: &[KeepRange],
    speed: f64,
) -> Vec<TranscriptSegment> {
    let safe_speed = speed.clamp(0.5, 4.0);
    if keep_ranges.is_empty() {
        return segments
            .iter()
            .map(|seg| TranscriptSegment {
                start_ms: (seg.start_ms as f64 / safe_speed).round() as u64,
                end_ms: (seg.end_ms as f64 / safe_speed).round() as u64,
                text: seg.text.clone(),
                words: seg
                    .words
                    .iter()
                    .map(|w| WordTimestamp {
                        start_ms: (w.start_ms as f64 / safe_speed).round() as u64,
                        end_ms: (w.end_ms as f64 / safe_speed).round() as u64,
                        word: w.word.clone(),
                    })
                    .collect(),
            })
            .collect();
    }

    let mut out = Vec::new();
    let mut output_cursor = 0u64;

    for range in keep_ranges {
        if range.end_ms <= range.start_ms {
            continue;
        }
        let range_dur = range.end_ms - range.start_ms;

        for seg in segments {
            let overlap_start = seg.start_ms.max(range.start_ms);
            let overlap_end = seg.end_ms.min(range.end_ms);
            if overlap_end <= overlap_start {
                continue;
            }
            let words_src = resolve_segment_words(seg);
            let clipped_words: Vec<WordTimestamp> = words_src
                .into_iter()
                .filter_map(|w| {
                    let ws = w.start_ms.max(range.start_ms);
                    let we = w.end_ms.min(range.end_ms);
                    if we <= ws {
                        return None;
                    }
                    Some(WordTimestamp {
                        start_ms: (((output_cursor + (ws - range.start_ms)) as f64) / safe_speed)
                            .round() as u64,
                        end_ms: (((output_cursor + (we - range.start_ms)) as f64) / safe_speed)
                            .round() as u64,
                        word: w.word,
                    })
                })
                .collect();

            let text = if !clipped_words.is_empty() {
                clipped_words
                    .iter()
                    .map(|w| w.word.as_str())
                    .collect::<Vec<_>>()
                    .join(" ")
            } else {
                seg.text.clone()
            };
            if text.trim().is_empty() {
                continue;
            }

            let out_start =
                (((output_cursor + (overlap_start - range.start_ms)) as f64) / safe_speed).round()
                    as u64;
            let out_end = (((output_cursor + (overlap_end - range.start_ms)) as f64) / safe_speed)
                .round() as u64;

            out.push(TranscriptSegment {
                start_ms: out_start,
                end_ms: out_end.max(out_start + 100),
                text,
                words: clipped_words,
            });
        }
        output_cursor += range_dur;
    }

    out
}

#[cfg(test)]
pub fn format_ass(segments: &[TranscriptSegment], style: &SubtitleStyle) -> String {
    format_ass_for_resolution(segments, style, 1920, 1080)
}

pub fn format_ass_for_resolution(
    segments: &[TranscriptSegment],
    style: &SubtitleStyle,
    play_res_x: u32,
    play_res_y: u32,
) -> String {
    let spec = preset_spec(style.preset.as_str());
    let res_x = play_res_x.max(320);
    let res_y = play_res_y.max(240);
    let is_vertical = res_y > res_x;
    let max_line = if is_vertical {
        style.max_chars_per_line.clamp(18, 30)
    } else {
        style.max_chars_per_line.clamp(22, 64)
    };
    let alignment = if style.position == "top" { 8 } else { 2 };
    let scale_y = res_y as f32 / 1080.0;
    let base_margin_v = ((style.margin_v as f32) * scale_y).round() as u32;
    let margin_v = match style.position.as_str() {
        "top" => base_margin_v.clamp(24, (res_y / 3).max(40)),
        "lower_third" => (base_margin_v + (56.0 * scale_y).round() as u32).clamp(64, res_y / 2),
        _ => base_margin_v.clamp(24, (res_y / 3).max(40)),
    };
    let font_size_base = match style.font_size.as_str() {
        "sm" => spec.base_sm,
        "lg" => spec.base_lg,
        _ => spec.base_md,
    };
    let font_size = ((font_size_base as f32) * (if is_vertical { 1.15 } else { 1.0 }) * scale_y.max(0.65)).round() as u32;
    let margin_h = if is_vertical {
        (res_x / 12).max(48)
    } else {
        ((spec.margin_h as f32) * (res_x as f32 / 1920.0)).round() as u32
    };
    let center_x = (res_x / 2) as i32;
    let font_family = if style.font_family.trim().is_empty() {
        spec.font_family
    } else {
        style.font_family.trim()
    };
    let text_hex = if style.text_color.trim().is_empty() {
        spec.primary_hex
    } else {
        style.text_color.trim()
    };
    let hi_hex = if style.highlight_color.trim().is_empty() {
        spec.highlight_hex
    } else {
        style.highlight_color.trim()
    };
    let uppercase = style.uppercase || spec.default_uppercase;

    let base_ass = hex_to_ass_bgr(text_hex, "00");
    let hi_ass = hex_to_ass_bgr(hi_hex, "00");

    // In karaoke mode libass sweeps from SecondaryColour to PrimaryColour.
    let (style_primary, style_secondary) = if style.animation == "karaoke" {
        (hi_ass.as_str(), base_ass.as_str())
    } else {
        (base_ass.as_str(), "&H000000FF")
    };

    let mut out = format!(
        "[Script Info]\n\
         ScriptType: v4.00+\n\
         PlayResX: {}\n\
         PlayResY: {}\n\
         ScaledBorderAndShadow: yes\n\
         WrapStyle: 2\n\n\
         [V4+ Styles]\n\
         Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n\
         Style: Default,{},{},{},{},{},{},{},0,0,0,100,100,0,0,{},{},{},{},{},{},{},1\n\n\
         [Events]\n\
         Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n",
        res_x,
        res_y,
        font_family,
        font_size,
        style_primary,
        style_secondary,
        spec.outline_ass,
        spec.back_ass,
        spec.bold,
        spec.border_style,
        spec.outline,
        spec.shadow,
        alignment,
        margin_h,
        margin_h,
        margin_v
    );

    let chunked = chunk_segments_for_captions(segments, max_line);
    for seg in chunked {
        let words = resolve_segment_words(&seg);
        if words.is_empty() {
            continue;
        }
        let lines = split_balanced_words(&words, max_line);
        let seg_start = seg.start_ms;
        let seg_end = seg.end_ms.max(seg_start + 300);

        match style.animation.as_str() {
            "fade" => {
                let text = format_lines_plain(&lines, uppercase);
                out.push_str(&format!(
                    "Dialogue: 0,{},{},Default,,0,0,0,,{{\\fad(160,130)}}{}\n",
                    format_ass_timestamp(seg_start),
                    format_ass_timestamp(seg_end),
                    text
                ));
            }
            "pop" => {
                let text = format_lines_plain(&lines, uppercase);
                out.push_str(&format!(
                    "Dialogue: 0,{},{},Default,,0,0,0,,{{\\fscx82\\fscy82\\t(0,90,\\fscx108\\fscy108)\\t(90,175,\\fscx100\\fscy100)}}{}\n",
                    format_ass_timestamp(seg_start),
                    format_ass_timestamp(seg_end),
                    text
                ));
            }
            "bounce_pop" => {
                let text = format_lines_plain(&lines, uppercase);
                out.push_str(&format!(
                    "Dialogue: 0,{},{},Default,,0,0,0,,{{\\fscx78\\fscy78\\t(0,110,\\fscx108\\fscy108)\\t(110,210,\\fscx100\\fscy100)}}{}\n",
                    format_ass_timestamp(seg_start),
                    format_ass_timestamp(seg_end),
                    text
                ));
            }
            "glow_pulse" => {
                let text = format_lines_plain(&lines, uppercase);
                out.push_str(&format!(
                    "Dialogue: 0,{},{},Default,,0,0,0,,{{\\blur3\\t(0,180,\\blur0.8)\\1c{}\\t(0,240,\\1c{})}}{}\n",
                    format_ass_timestamp(seg_start),
                    format_ass_timestamp(seg_end),
                    hi_ass,
                    base_ass,
                    text
                ));
            }
            "typewriter" => {
                let mut line_strings = Vec::with_capacity(lines.len());
                for line in &lines {
                    let mut parts = Vec::with_capacity(line.len());
                    for lw in line {
                        let offset = lw.start_ms.saturating_sub(seg_start);
                        parts.push(format!(
                            "{{\\alpha&HFF&\\t({},{},\\alpha&H00&)}}{}",
                            offset,
                            offset + 35,
                            escape_ass_word(&lw.word, uppercase)
                        ));
                    }
                    line_strings.push(parts.join(" "));
                }
                out.push_str(&format!(
                    "Dialogue: 0,{},{},Default,,0,0,0,,{}\n",
                    format_ass_timestamp(seg_start),
                    format_ass_timestamp(seg_end),
                    line_strings.join("\\N")
                ));
            }
            "slide_up" => {
                let text = format_lines_plain(&lines, uppercase);
                let (y_from, y_to) = if style.position == "top" {
                    let target = margin_v as i32;
                    (target - 26, target)
                } else {
                    let target = res_y as i32 - margin_v as i32;
                    (target + 26, target)
                };
                out.push_str(&format!(
                    "Dialogue: 0,{},{},Default,,0,0,0,,{{\\fad(150,120)\\move({},{},{},{},0,180)}}{}\n",
                    format_ass_timestamp(seg_start),
                    format_ass_timestamp(seg_end),
                    center_x,
                    y_from,
                    center_x,
                    y_to,
                    text
                ));
            }
            "karaoke" => {
                let mut line_strings = Vec::with_capacity(lines.len());
                let flat = &words;
                let mut global_idx = 0usize;
                for line in &lines {
                    let mut parts = Vec::with_capacity(line.len());
                    for w in line {
                        let next_start = flat
                            .get(global_idx + 1)
                            .map(|nw| nw.start_ms)
                            .unwrap_or(seg_end);
                        let cs = ((next_start.saturating_sub(w.start_ms)) / 10).max(5);
                        parts.push(format!("{{\\kf{}}}{}", cs, escape_ass_word(&w.word, uppercase)));
                        global_idx += 1;
                    }
                    line_strings.push(parts.join(" "));
                }
                out.push_str(&format!(
                    "Dialogue: 0,{},{},Default,,0,0,0,,{}\n",
                    format_ass_timestamp(seg_start),
                    format_ass_timestamp(seg_end),
                    line_strings.join("\\N")
                ));
            }
            "word_highlight" => {
                for (active_idx, w) in words.iter().enumerate() {
                    let ev_start = if active_idx == 0 {
                        seg_start
                    } else {
                        w.start_ms
                    };
                    let ev_end = words
                        .get(active_idx + 1)
                        .map(|nw| nw.start_ms.max(ev_start + 50))
                        .unwrap_or(seg_end);
                    let mut line_strings = Vec::with_capacity(lines.len());
                    let mut global_idx = 0usize;
                    for line in &lines {
                        let mut parts = Vec::with_capacity(line.len());
                        for lw in line {
                            let escaped = escape_ass_word(&lw.word, uppercase);
                            if global_idx == active_idx {
                                parts.push(format!(
                                    "{{\\1c{}\\fscx114\\fscy114}}{}{{\\1c{}\\fscx100\\fscy100}}",
                                    hi_ass, escaped, base_ass
                                ));
                            } else {
                                parts.push(escaped);
                            }
                            global_idx += 1;
                        }
                        line_strings.push(parts.join(" "));
                    }
                    out.push_str(&format!(
                        "Dialogue: 0,{},{},Default,,0,0,0,,{}\n",
                        format_ass_timestamp(ev_start),
                        format_ass_timestamp(ev_end),
                        line_strings.join("\\N")
                    ));
                }
            }
            "word_reveal" => {
                for (active_idx, w) in words.iter().enumerate() {
                    let ev_start = if active_idx == 0 {
                        seg_start
                    } else {
                        w.start_ms
                    };
                    let ev_end = words
                        .get(active_idx + 1)
                        .map(|nw| nw.start_ms.max(ev_start + 50))
                        .unwrap_or(seg_end);
                    let mut line_strings = Vec::new();
                    let mut global_idx = 0usize;
                    for line in &lines {
                        let mut parts = Vec::new();
                        for lw in line {
                            if global_idx <= active_idx {
                                let escaped = escape_ass_word(&lw.word, uppercase);
                                if global_idx == active_idx {
                                    parts.push(format!(
                                        "{{\\1c{}\\fscx106\\fscy106}}{}{{\\1c{}\\fscx100\\fscy100}}",
                                        hi_ass, escaped, base_ass
                                    ));
                                } else {
                                    parts.push(escaped);
                                }
                            }
                            global_idx += 1;
                        }
                        if !parts.is_empty() {
                            line_strings.push(parts.join(" "));
                        }
                    }
                    if !line_strings.is_empty() {
                        out.push_str(&format!(
                            "Dialogue: 0,{},{},Default,,0,0,0,,{}\n",
                            format_ass_timestamp(ev_start),
                            format_ass_timestamp(ev_end),
                            line_strings.join("\\N")
                        ));
                    }
                }
            }
            _ => {
                let text = format_lines_plain(&lines, uppercase);
                out.push_str(&format!(
                    "Dialogue: 0,{},{},Default,,0,0,0,,{}\n",
                    format_ass_timestamp(seg_start),
                    format_ass_timestamp(seg_end),
                    text
                ));
            }
        }
    }

    out
}

fn format_lines_plain(lines: &[Vec<WordTimestamp>], uppercase: bool) -> String {
    lines
        .iter()
        .map(|line| {
            line.iter()
                .map(|w| escape_ass_word(&w.word, uppercase))
                .collect::<Vec<_>>()
                .join(" ")
        })
        .collect::<Vec<_>>()
        .join("\\N")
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
    fn converts_hex_rgb_to_ass_bgr() {
        assert_eq!(hex_to_ass_bgr("#FFD400", "00"), "&H0000D4FF");
        assert_eq!(hex_to_ass_bgr("#22D3EE", "55"), "&H55EED322");
    }

    #[test]
    fn formats_srt_markdown_and_ai_context() {
        let segs = vec![TranscriptSegment {
            start_ms: 1500,
            end_ms: 4000,
            text: "Repro steps start here".to_string(),
            words: Vec::new(),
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
            edits: crate::db::ClipEditPlan::default(),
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
            words: Vec::new(),
        }];
        let chunked = chunk_segments_for_captions(&long_seg, 42);
        assert!(chunked.len() >= 2);
        let mut prev_end = 0;
        for seg in &chunked {
            assert!(seg.end_ms > seg.start_ms);
            assert!(seg.start_ms >= prev_end);
            assert!(!seg.words.is_empty());
            prev_end = seg.end_ms;
            let wrapped = wrap_caption_lines(&seg.text, 42);
            assert!(wrapped.lines().count() <= 2);
        }
    }

    #[test]
    fn formats_ass_presets_and_all_animations() {
        let segs = vec![TranscriptSegment {
            start_ms: 1000,
            end_ms: 3500,
            text: "Halo dunia selamat datang".to_string(),
            words: Vec::new(),
        }];

        let karaoke = format_ass(
            &segs,
            &SubtitleStyle {
                animation: "karaoke".to_string(),
                ..SubtitleStyle::default()
            },
        );
        assert!(karaoke.contains("\\kf"));

        let highlight = format_ass(
            &segs,
            &SubtitleStyle {
                preset: "hormozi_pop".to_string(),
                animation: "word_highlight".to_string(),
                ..SubtitleStyle::default()
            },
        );
        assert!(highlight.contains("\\fscx114\\fscy114"));
        assert!(highlight.contains("HALO"));
        assert_eq!(highlight.matches("Dialogue:").count(), 4);

        let pop = format_ass(
            &segs,
            &SubtitleStyle {
                animation: "pop".to_string(),
                ..SubtitleStyle::default()
            },
        );
        assert!(pop.contains("\\fscx82\\fscy82"));

        let slide = format_ass(
            &segs,
            &SubtitleStyle {
                animation: "slide_up".to_string(),
                ..SubtitleStyle::default()
            },
        );
        assert!(slide.contains("\\move(960,"));

        let reveal = format_ass(
            &segs,
            &SubtitleStyle {
                animation: "word_reveal".to_string(),
                ..SubtitleStyle::default()
            },
        );
        assert_eq!(reveal.matches("Dialogue:").count(), 4);

        let fade = format_ass(
            &segs,
            &SubtitleStyle {
                preset: "paper_editorial".to_string(),
                animation: "fade".to_string(),
                ..SubtitleStyle::default()
            },
        );
        assert!(fade.contains("\\fad(160,130)"));
        assert!(fade.contains("PlayResX: 1920"));

        for preset_id in [
            "mrbeast_impact",
            "sunset_glow",
            "cyber_magenta",
            "podcast_clean",
            "apple_minimal",
            "comic_punch",
            "ocean_wave",
            "mono_terminal",
        ] {
            let rendered = format_ass(
                &segs,
                &SubtitleStyle {
                    preset: preset_id.to_string(),
                    ..SubtitleStyle::default()
                },
            );
            assert!(rendered.contains("Dialogue:"), "missing dialogue for {}", preset_id);
        }

        let vtt = format_vtt(&segs, 42);
        assert!(vtt.starts_with("WEBVTT\n\n"));
    }

    #[test]
    fn remaps_segments_across_cuts_and_speed() {
        let segs = vec![
            TranscriptSegment {
                start_ms: 0,
                end_ms: 2000,
                text: "First part".to_string(),
                words: Vec::new(),
            },
            TranscriptSegment {
                start_ms: 3000,
                end_ms: 5000,
                text: "Second kept part".to_string(),
                words: Vec::new(),
            },
        ];
        let keep = vec![
            KeepRange {
                start_ms: 0,
                end_ms: 1000,
            },
            KeepRange {
                start_ms: 3000,
                end_ms: 5000,
            },
        ];
        let mapped = remap_segments_for_edits(&segs, &keep, 2.0);
        assert_eq!(mapped.len(), 2);
        assert_eq!(mapped[0].start_ms, 0);
        assert_eq!(mapped[0].end_ms, 500);
        assert_eq!(mapped[1].start_ms, 500);
        assert_eq!(mapped[1].end_ms, 1500);

        let vert_ass = format_ass_for_resolution(&mapped, &SubtitleStyle::default(), 1080, 1920);
        assert!(vert_ass.contains("PlayResX: 1080"));
        assert!(vert_ass.contains("PlayResY: 1920"));
    }
}
