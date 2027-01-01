use crate::hardware::{HardwareProfile, PerformanceSettings};
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WordTimestamp {
    pub start_ms: u64,
    pub end_ms: u64,
    pub word: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TranscriptSegment {
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
    #[serde(default)]
    pub words: Vec<WordTimestamp>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct KeepRange {
    pub start_ms: u64,
    pub end_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct BlurRegion {
    pub id: String,
    pub x_pct: f32,
    pub y_pct: f32,
    pub w_pct: f32,
    pub h_pct: f32,
    pub start_ms: u64,
    pub end_ms: u64,
    pub strength: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TimelineMarker {
    pub id: String,
    pub time_ms: u64,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ZoomKeyframe {
    pub id: String,
    pub start_ms: u64,
    pub end_ms: u64,
    pub scale: f32,
    pub x_pct: f32,
    pub y_pct: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct ClipEditPlan {
    pub keep_ranges: Vec<KeepRange>,
    pub aspect_ratio: String,
    pub crop_mode: String,
    pub speed: f64,
    pub voice_enhance: bool,
    pub blur_regions: Vec<BlurRegion>,
    pub filter_preset: String,
    pub brightness: f32,
    pub contrast: f32,
    pub saturation: f32,
    pub fade_in_sec: f32,
    pub fade_out_sec: f32,
    pub flip_h: bool,
    pub rotate_deg: u16,
    pub watermark_text: String,
    pub watermark_position: String,
    pub audio_gain_db: f32,
    pub mute_audio: bool,
    pub markers: Vec<TimelineMarker>,
    pub backdrop_preset: String,
    pub backdrop_color: String,
    pub backdrop_padding: u8,
    pub backdrop_radius: u8,
    pub zoom_keyframes: Vec<ZoomKeyframe>,
}

impl Default for ClipEditPlan {
    fn default() -> Self {
        Self {
            keep_ranges: Vec::new(),
            aspect_ratio: "original".to_string(),
            crop_mode: "blur_bg".to_string(),
            speed: 1.0,
            voice_enhance: false,
            blur_regions: Vec::new(),
            filter_preset: "none".to_string(),
            brightness: 0.0,
            contrast: 1.0,
            saturation: 1.0,
            fade_in_sec: 0.0,
            fade_out_sec: 0.0,
            flip_h: false,
            rotate_deg: 0,
            watermark_text: String::new(),
            watermark_position: "top_right".to_string(),
            audio_gain_db: 0.0,
            mute_audio: false,
            markers: Vec::new(),
            backdrop_preset: "none".to_string(),
            backdrop_color: "#0f172a".to_string(),
            backdrop_padding: 8,
            backdrop_radius: 16,
            zoom_keyframes: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClipRecord {
    pub id: String,
    pub title: String,
    pub notes: String,
    pub tags: String,
    pub file_path: String,
    pub thumb_path: Option<String>,
    pub markdown_path: Option<String>,
    pub duration_ms: i64,
    pub file_size_bytes: i64,
    pub transcript_text: String,
    pub transcript_segments: Vec<TranscriptSegment>,
    pub transcript_status: String,
    #[serde(default)]
    pub edits: ClipEditPlan,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClipSummary {
    pub id: String,
    pub title: String,
    pub tags: String,
    pub thumb_path: Option<String>,
    pub duration_ms: i64,
    pub file_size_bytes: i64,
    pub transcript_status: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct NewClipInput {
    pub id: String,
    pub title: String,
    pub notes: String,
    pub tags: String,
    pub file_path: String,
    pub thumb_path: Option<String>,
    pub markdown_path: Option<String>,
    pub duration_ms: i64,
    pub file_size_bytes: i64,
}

#[derive(Debug, Clone)]
pub struct DeletedClipPaths {
    pub file_path: String,
    pub thumb_path: Option<String>,
    pub markdown_path: Option<String>,
}

pub struct Database {
    conn: Mutex<Connection>,
}

impl Database {
    pub fn open(db_path: &Path) -> Result<Self, String> {
        let conn = Connection::open(db_path)
            .map_err(|e| format!("Failed to open SQLite database {}: {}", db_path.display(), e))?;
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.init()?;
        Ok(db)
    }

    pub fn reopen(&self, db_path: &Path) -> Result<(), String> {
        let new_conn = Connection::open(db_path)
            .map_err(|e| format!("Failed to open SQLite database {}: {}", db_path.display(), e))?;
        {
            let mut guard = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
            *guard = new_conn;
        }
        self.init()
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self, String> {
        let conn = Connection::open_in_memory()
            .map_err(|e| format!("Failed to open in-memory database: {}", e))?;
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.init()?;
        Ok(db)
    }

    fn init(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.execute_batch(
            "PRAGMA journal_mode=WAL;
             PRAGMA foreign_keys=ON;
             CREATE TABLE IF NOT EXISTS clips (
                 id TEXT PRIMARY KEY,
                 title TEXT NOT NULL,
                 notes TEXT NOT NULL DEFAULT '',
                 tags TEXT NOT NULL DEFAULT '',
                 file_path TEXT NOT NULL,
                 thumb_path TEXT,
                 markdown_path TEXT,
                 duration_ms INTEGER NOT NULL DEFAULT 0,
                 file_size_bytes INTEGER NOT NULL DEFAULT 0,
                 transcript_text TEXT NOT NULL DEFAULT '',
                 transcript_segments_json TEXT NOT NULL DEFAULT '[]',
                 transcript_status TEXT NOT NULL DEFAULT 'none',
                 edits_json TEXT NOT NULL DEFAULT '{}',
                 created_at TEXT NOT NULL,
                 updated_at TEXT NOT NULL
             );
             CREATE VIRTUAL TABLE IF NOT EXISTS clips_fts USING fts5(
                 clip_id UNINDEXED,
                 title,
                 notes,
                 tags,
                 transcript_text
             );
             CREATE TABLE IF NOT EXISTS app_settings (
                 key TEXT PRIMARY KEY,
                 value TEXT NOT NULL
             );",
        )
        .map_err(|e| format!("Failed to initialize database schema: {}", e))?;

        let has_edits_col = {
            let mut stmt = conn
                .prepare("PRAGMA table_info(clips)")
                .map_err(|e| format!("Failed to inspect clips schema: {}", e))?;
            let cols = stmt
                .query_map([], |row| row.get::<_, String>(1))
                .map_err(|e| format!("Failed to read clips columns: {}", e))?;
            let found = cols.filter_map(Result::ok).any(|name| name == "edits_json");
            found
        };
        if !has_edits_col {
            conn.execute(
                "ALTER TABLE clips ADD COLUMN edits_json TEXT NOT NULL DEFAULT '{}'",
                [],
            )
            .map_err(|e| format!("Failed to migrate edits_json column: {}", e))?;
        }
        Ok(())
    }

    pub fn insert_clip(&self, input: NewClipInput) -> Result<ClipRecord, String> {
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let tx = conn
            .unchecked_transaction()
            .map_err(|e| format!("Failed to start transaction: {}", e))?;

        tx.execute(
            "INSERT INTO clips (
                id, title, notes, tags, file_path, thumb_path, markdown_path,
                duration_ms, file_size_bytes, transcript_text, transcript_segments_json,
                transcript_status, created_at, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, '', '[]', 'none', ?10, ?10)",
            params![
                input.id,
                input.title,
                input.notes,
                input.tags,
                input.file_path,
                input.thumb_path,
                input.markdown_path,
                input.duration_ms,
                input.file_size_bytes,
                now
            ],
        )
        .map_err(|e| format!("Failed to insert clip: {}", e))?;

        tx.execute(
            "INSERT INTO clips_fts (clip_id, title, notes, tags, transcript_text)
             VALUES (?1, ?2, ?3, ?4, '')",
            params![input.id, input.title, input.notes, input.tags],
        )
        .map_err(|e| format!("Failed to index clip in FTS5: {}", e))?;

        tx.commit()
            .map_err(|e| format!("Failed to commit clip insert: {}", e))?;

        Ok(ClipRecord {
            id: input.id,
            title: input.title,
            notes: input.notes,
            tags: input.tags,
            file_path: input.file_path,
            thumb_path: input.thumb_path,
            markdown_path: input.markdown_path,
            duration_ms: input.duration_ms,
            file_size_bytes: input.file_size_bytes,
            transcript_text: String::new(),
            transcript_segments: Vec::new(),
            transcript_status: "none".to_string(),
            edits: ClipEditPlan::default(),
            created_at: now.clone(),
            updated_at: now,
        })
    }

    pub fn set_markdown_path(&self, id: &str, markdown_path: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.execute(
            "UPDATE clips SET markdown_path = ?1 WHERE id = ?2",
            params![markdown_path, id],
        )
        .map_err(|e| format!("Failed to update markdown path: {}", e))?;
        Ok(())
    }

    pub fn list_clips(
        &self,
        query: Option<&str>,
        tag: Option<&str>,
    ) -> Result<Vec<ClipSummary>, String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let trimmed_query = query.map(str::trim).filter(|q| !q.is_empty());
        let trimmed_tag = tag.map(str::trim).filter(|t| !t.is_empty());

        let mut rows_out = Vec::new();
        let row_mapper = |row: &rusqlite::Row<'_>| {
            Ok(ClipSummary {
                id: row.get(0)?,
                title: row.get(1)?,
                tags: row.get(2)?,
                thumb_path: row.get(3)?,
                duration_ms: row.get(4)?,
                file_size_bytes: row.get(5)?,
                transcript_status: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        };

        if let Some(q) = trimmed_query {
            let fts_query = build_fts_query(q);
            let mut stmt = conn
                .prepare(
                    "SELECT c.id, c.title, c.tags, c.thumb_path, c.duration_ms,
                            c.file_size_bytes, c.transcript_status, c.created_at, c.updated_at
                     FROM clips c
                     INNER JOIN clips_fts f ON f.clip_id = c.id
                     WHERE clips_fts MATCH ?1
                     ORDER BY c.created_at DESC",
                )
                .map_err(|e| format!("Failed to prepare FTS query: {}", e))?;
            let iter = stmt
                .query_map(params![fts_query], row_mapper)
                .map_err(|e| format!("Failed to execute FTS query: {}", e))?;
            for item in iter {
                rows_out.push(item.map_err(|e| format!("Row decode error: {}", e))?);
            }
        } else {
            let mut stmt = conn
                .prepare(
                    "SELECT id, title, tags, thumb_path, duration_ms,
                            file_size_bytes, transcript_status, created_at, updated_at
                     FROM clips
                     ORDER BY created_at DESC",
                )
                .map_err(|e| format!("Failed to prepare clip list query: {}", e))?;
            let iter = stmt
                .query_map([], row_mapper)
                .map_err(|e| format!("Failed to execute clip list query: {}", e))?;
            for item in iter {
                rows_out.push(item.map_err(|e| format!("Row decode error: {}", e))?);
            }
        }

        if let Some(target_tag) = trimmed_tag {
            let needle = target_tag.to_lowercase();
            rows_out.retain(|clip| {
                clip.tags
                    .split(',')
                    .any(|t| t.trim().eq_ignore_ascii_case(&needle))
            });
        }

        Ok(rows_out)
    }

    pub fn get_clip(&self, id: &str) -> Result<Option<ClipRecord>, String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let record = conn
            .query_row(
                "SELECT id, title, notes, tags, file_path, thumb_path, markdown_path,
                        duration_ms, file_size_bytes, transcript_text, transcript_segments_json,
                        transcript_status, edits_json, created_at, updated_at
                 FROM clips WHERE id = ?1",
                params![id],
                |row| {
                    let segments_json: String = row.get(10)?;
                    let transcript_segments: Vec<TranscriptSegment> =
                        serde_json::from_str(&segments_json).unwrap_or_default();
                    let edits_json: String = row.get(12)?;
                    let edits: ClipEditPlan = serde_json::from_str(&edits_json).unwrap_or_default();
                    Ok(ClipRecord {
                        id: row.get(0)?,
                        title: row.get(1)?,
                        notes: row.get(2)?,
                        tags: row.get(3)?,
                        file_path: row.get(4)?,
                        thumb_path: row.get(5)?,
                        markdown_path: row.get(6)?,
                        duration_ms: row.get(7)?,
                        file_size_bytes: row.get(8)?,
                        transcript_text: row.get(9)?,
                        transcript_segments,
                        transcript_status: row.get(11)?,
                        edits,
                        created_at: row.get(13)?,
                        updated_at: row.get(14)?,
                    })
                },
            )
            .optional()
            .map_err(|e| format!("Failed to fetch clip {}: {}", id, e))?;

        Ok(record)
    }

    pub fn update_clip_meta(
        &self,
        id: &str,
        title: &str,
        notes: &str,
        tags: &str,
    ) -> Result<ClipRecord, String> {
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let tx = conn
            .unchecked_transaction()
            .map_err(|e| format!("Failed to start transaction: {}", e))?;

        let updated = tx
            .execute(
                "UPDATE clips SET title = ?1, notes = ?2, tags = ?3, updated_at = ?4 WHERE id = ?5",
                params![title, notes, tags, now, id],
            )
            .map_err(|e| format!("Failed to update clip metadata: {}", e))?;

        if updated == 0 {
            return Err(format!("Clip not found: {}", id));
        }

        let transcript_text: String = tx
            .query_row(
                "SELECT transcript_text FROM clips WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| format!("Failed to read clip transcript: {}", e))?;

        sync_fts_row(&tx, id, title, notes, tags, &transcript_text)?;
        tx.commit()
            .map_err(|e| format!("Failed to commit metadata update: {}", e))?;
        drop(conn);

        self.get_clip(id)?
            .ok_or_else(|| format!("Clip disappeared after update: {}", id))
    }

    pub fn update_transcript(
        &self,
        id: &str,
        segments: &[TranscriptSegment],
        status: &str,
    ) -> Result<ClipRecord, String> {
        let now = Utc::now().to_rfc3339();
        let segments_json = serde_json::to_string(segments)
            .map_err(|e| format!("Failed to serialize transcript segments: {}", e))?;
        let full_text = segments
            .iter()
            .map(|s| s.text.trim())
            .filter(|t| !t.is_empty())
            .collect::<Vec<_>>()
            .join(" ");

        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let tx = conn
            .unchecked_transaction()
            .map_err(|e| format!("Failed to start transaction: {}", e))?;

        let updated = tx
            .execute(
                "UPDATE clips
                 SET transcript_text = ?1, transcript_segments_json = ?2,
                     transcript_status = ?3, updated_at = ?4
                 WHERE id = ?5",
                params![full_text, segments_json, status, now, id],
            )
            .map_err(|e| format!("Failed to update clip transcript: {}", e))?;

        if updated == 0 {
            return Err(format!("Clip not found: {}", id));
        }

        let (title, notes, tags): (String, String, String) = tx
            .query_row(
                "SELECT title, notes, tags FROM clips WHERE id = ?1",
                params![id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .map_err(|e| format!("Failed to read clip metadata: {}", e))?;

        sync_fts_row(&tx, id, &title, &notes, &tags, &full_text)?;
        tx.commit()
            .map_err(|e| format!("Failed to commit transcript update: {}", e))?;
        drop(conn);

        self.get_clip(id)?
            .ok_or_else(|| format!("Clip disappeared after transcript update: {}", id))
    }

    pub fn update_clip_edits(&self, id: &str, edits: &ClipEditPlan) -> Result<ClipRecord, String> {
        let now = Utc::now().to_rfc3339();
        let edits_json = serde_json::to_string(edits)
            .map_err(|e| format!("Failed to serialize clip edits: {}", e))?;
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let updated = conn
            .execute(
                "UPDATE clips SET edits_json = ?1, updated_at = ?2 WHERE id = ?3",
                params![edits_json, now, id],
            )
            .map_err(|e| format!("Failed to save clip edits: {}", e))?;
        if updated == 0 {
            return Err(format!("Clip not found: {}", id));
        }
        drop(conn);
        self.get_clip(id)?
            .ok_or_else(|| format!("Clip disappeared after edits update: {}", id))
    }

    pub fn get_setting(&self, key: &str) -> Result<Option<String>, String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.query_row(
            "SELECT value FROM app_settings WHERE key = ?1",
            params![key],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to read setting {}: {}", key, e))
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.execute(
            "INSERT INTO app_settings (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )
        .map_err(|e| format!("Failed to save setting {}: {}", key, e))?;
        Ok(())
    }

    pub fn load_performance_settings(&self) -> Result<PerformanceSettings, String> {
        let Some(raw) = self.get_setting("performance_settings")? else {
            return Ok(PerformanceSettings::default());
        };
        Ok(serde_json::from_str(&raw).unwrap_or_default())
    }

    pub fn save_performance_settings(&self, settings: &PerformanceSettings) -> Result<(), String> {
        let json = serde_json::to_string(settings)
            .map_err(|e| format!("Failed to serialize performance settings: {}", e))?;
        self.set_setting("performance_settings", &json)
    }

    pub fn load_cached_hardware_profile(&self) -> Result<Option<HardwareProfile>, String> {
        let Some(raw) = self.get_setting("hardware_profile_v2")? else {
            return Ok(None);
        };
        Ok(serde_json::from_str(&raw).ok())
    }

    pub fn save_cached_hardware_profile(&self, hw: &HardwareProfile) -> Result<(), String> {
        let json = serde_json::to_string(hw)
            .map_err(|e| format!("Failed to serialize hardware profile: {}", e))?;
        self.set_setting("hardware_profile_v2", &json)
    }

    pub fn delete_clip(&self, id: &str) -> Result<DeletedClipPaths, String> {
        let conn = self.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        let tx = conn
            .unchecked_transaction()
            .map_err(|e| format!("Failed to start transaction: {}", e))?;

        let paths = tx
            .query_row(
                "SELECT file_path, thumb_path, markdown_path FROM clips WHERE id = ?1",
                params![id],
                |row| {
                    Ok(DeletedClipPaths {
                        file_path: row.get(0)?,
                        thumb_path: row.get(1)?,
                        markdown_path: row.get(2)?,
                    })
                },
            )
            .optional()
            .map_err(|e| format!("Failed to load clip paths for deletion: {}", e))?
            .ok_or_else(|| format!("Clip not found: {}", id))?;

        tx.execute("DELETE FROM clips_fts WHERE clip_id = ?1", params![id])
            .map_err(|e| format!("Failed to remove clip from FTS index: {}", e))?;
        tx.execute("DELETE FROM clips WHERE id = ?1", params![id])
            .map_err(|e| format!("Failed to delete clip row: {}", e))?;

        tx.commit()
            .map_err(|e| format!("Failed to commit clip deletion: {}", e))?;
        Ok(paths)
    }
}

fn sync_fts_row(
    tx: &rusqlite::Transaction<'_>,
    id: &str,
    title: &str,
    notes: &str,
    tags: &str,
    transcript_text: &str,
) -> Result<(), String> {
    tx.execute("DELETE FROM clips_fts WHERE clip_id = ?1", params![id])
        .map_err(|e| format!("Failed to clear old FTS entry: {}", e))?;
    tx.execute(
        "INSERT INTO clips_fts (clip_id, title, notes, tags, transcript_text)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![id, title, notes, tags, transcript_text],
    )
    .map_err(|e| format!("Failed to insert updated FTS entry: {}", e))?;
    Ok(())
}

// Wrap user terms in double quotes with prefix matching so FTS5 never fails on punctuation.
pub fn build_fts_query(raw: &str) -> String {
    raw.split_whitespace()
        .filter_map(|token| {
            let cleaned: String = token
                .chars()
                .filter(|c| c.is_alphanumeric() || *c == '_' || *c == '-')
                .collect();
            if cleaned.is_empty() {
                None
            } else {
                Some(format!("\"{}\"*", cleaned))
            }
        })
        .collect::<Vec<_>>()
        .join(" AND ")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_input(id: &str, title: &str, tags: &str) -> NewClipInput {
        NewClipInput {
            id: id.to_string(),
            title: title.to_string(),
            notes: "Initial repro note".to_string(),
            tags: tags.to_string(),
            file_path: format!("D:\\data\\clips\\{}.mp4", id),
            thumb_path: None,
            markdown_path: None,
            duration_ms: 4200,
            file_size_bytes: 1024,
        }
    }

    #[test]
    fn crud_and_fts_search_roundtrip() {
        let db = Database::open_in_memory().expect("in-memory db");
        db.insert_clip(sample_input("clip-1", "Checkout Bug Repro", "bug,ui"))
            .expect("insert clip-1");
        db.insert_clip(sample_input("clip-2", "Login Flow Demo", "demo,auth"))
            .expect("insert clip-2");

        let all = db.list_clips(None, None).expect("list all");
        assert_eq!(all.len(), 2);

        let by_tag = db.list_clips(None, Some("auth")).expect("filter tag");
        assert_eq!(by_tag.len(), 1);
        assert_eq!(by_tag[0].id, "clip-2");

        db.update_transcript(
            "clip-1",
            &[TranscriptSegment {
                start_ms: 0,
                end_ms: 2500,
                text: "Clicking submit triggers unhandled null pointer".to_string(),
                words: Vec::new(),
            }],
            "manual",
        )
        .expect("update transcript");

        let fts_hit = db
            .list_clips(Some("null pointer"), None)
            .expect("fts transcript search");
        assert_eq!(fts_hit.len(), 1);
        assert_eq!(fts_hit[0].id, "clip-1");

        let updated = db
            .update_clip_meta("clip-1", "Checkout Crash", "Fixed check", "bug,payments")
            .expect("update meta");
        assert_eq!(updated.title, "Checkout Crash");

        let after_rename = db
            .list_clips(Some("payments"), None)
            .expect("fts updated tag");
        assert_eq!(after_rename.len(), 1);

        let deleted = db.delete_clip("clip-1").expect("delete clip-1");
        assert!(deleted.file_path.ends_with("clip-1.mp4"));
        assert_eq!(db.list_clips(None, None).expect("list remaining").len(), 1);
        assert!(db
            .list_clips(Some("payments"), None)
            .expect("fts after delete")
            .is_empty());
    }

    #[test]
    fn persists_performance_settings() {
        let db = Database::open_in_memory().expect("in-memory db");
        assert_eq!(
            db.load_performance_settings().expect("default settings"),
            PerformanceSettings::default()
        );

        let custom = PerformanceSettings {
            profile: "studio".to_string(),
            video_encoder: "h264_nvenc".to_string(),
            whisper_model: "small".to_string(),
            whisper_device: "cpu".to_string(),
            reduced_effects: true,
        };
        db.save_performance_settings(&custom).expect("save settings");
        assert_eq!(
            db.load_performance_settings().expect("reload settings"),
            custom
        );
    }

    #[test]
    fn persists_clip_edit_plan() {
        let db = Database::open_in_memory().expect("in-memory db");
        db.insert_clip(sample_input("clip-edit", "Edit Test", "demo"))
            .expect("insert");
        let plan = ClipEditPlan {
            keep_ranges: vec![
                KeepRange {
                    start_ms: 0,
                    end_ms: 1500,
                },
                KeepRange {
                    start_ms: 2000,
                    end_ms: 4000,
                },
            ],
            aspect_ratio: "9:16".to_string(),
            crop_mode: "blur_bg".to_string(),
            speed: 1.25,
            voice_enhance: true,
            blur_regions: vec![BlurRegion {
                id: "b1".to_string(),
                x_pct: 10.0,
                y_pct: 20.0,
                w_pct: 30.0,
                h_pct: 15.0,
                start_ms: 500,
                end_ms: 1400,
                strength: 12,
            }],
            filter_preset: "vivid".to_string(),
            brightness: 0.05,
            contrast: 1.1,
            saturation: 1.2,
            fade_in_sec: 0.5,
            fade_out_sec: 0.5,
            flip_h: true,
            rotate_deg: 90,
            watermark_text: "@clipcontext".to_string(),
            watermark_position: "bottom_right".to_string(),
            audio_gain_db: 3.0,
            mute_audio: false,
            markers: vec![TimelineMarker {
                id: "m1".to_string(),
                time_ms: 1000,
                label: "Key moment".to_string(),
            }],
            backdrop_preset: "ocean_slate".to_string(),
            backdrop_color: "#0f172a".to_string(),
            backdrop_padding: 8,
            backdrop_radius: 16,
            zoom_keyframes: vec![ZoomKeyframe {
                id: "z1".to_string(),
                start_ms: 500,
                end_ms: 1500,
                scale: 1.5,
                x_pct: 50.0,
                y_pct: 40.0,
            }],
        };
        let saved = db.update_clip_edits("clip-edit", &plan).expect("save edits");
        assert_eq!(saved.edits, plan);
    }

    #[test]
    fn caches_hardware_profile_roundtrip() {
        let db = Database::open_in_memory().expect("in-memory db");
        assert!(db.load_cached_hardware_profile().expect("empty").is_none());
        let hw = HardwareProfile {
            logical_cores: 8,
            total_ram_gb: 16.0,
            cpu_arch: "x86_64".to_string(),
            available_encoders: vec!["libx264".to_string()],
            preferred_encoder: "libx264".to_string(),
            recommended_tier: "balanced".to_string(),
            cuda_whisper_ready: false,
            cached_whisper_models: vec!["small".to_string()],
        };
        db.save_cached_hardware_profile(&hw).expect("save hw");
        assert_eq!(
            db.load_cached_hardware_profile().expect("reload hw"),
            Some(hw)
        );
    }
}
