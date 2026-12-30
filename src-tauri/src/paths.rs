use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LibraryConfig {
    pub data_dir: String,
    pub configured: bool,
}

#[derive(Debug, Clone)]
pub struct AppPaths {
    pub root: PathBuf,
    pub clips_dir: PathBuf,
    pub thumbs_dir: PathBuf,
    pub exports_dir: PathBuf,
    pub markdown_dir: PathBuf,
    pub db_path: PathBuf,
}

impl AppPaths {
    pub fn from_root(root: PathBuf) -> Result<Self, String> {
        let clips_dir = root.join("clips");
        let thumbs_dir = root.join("thumbs");
        let exports_dir = root.join("exports");
        let markdown_dir = root.join("markdown");
        let db_path = root.join("clipcontext.db");

        for dir in [&root, &clips_dir, &thumbs_dir, &exports_dir, &markdown_dir] {
            fs::create_dir_all(dir)
                .map_err(|e| format!("Failed to create directory {}: {}", dir.display(), e))?;
        }

        Ok(Self {
            root,
            clips_dir,
            thumbs_dir,
            exports_dir,
            markdown_dir,
            db_path,
        })
    }

    pub fn resolve() -> Result<Self, String> {
        let root = if let Ok(custom) = std::env::var("CLIPCONTEXT_DATA_DIR") {
            let trimmed = custom.trim();
            if !trimmed.is_empty() {
                PathBuf::from(trimmed)
            } else {
                configured_or_default_dir()?
            }
        } else {
            configured_or_default_dir()?
        };

        Self::from_root(root)
    }
}

fn configured_or_default_dir() -> Result<PathBuf, String> {
    if let Some(cfg) = load_library_config() {
        let trimmed = cfg.data_dir.trim();
        if !trimmed.is_empty() {
            return Ok(PathBuf::from(trimmed));
        }
    }
    default_library_dir()
}

pub fn config_file_path() -> Result<PathBuf, String> {
    Ok(default_library_dir()?.join("library-config.json"))
}

pub fn load_library_config() -> Option<LibraryConfig> {
    let path = config_file_path().ok()?;
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str(&raw).ok()
}

pub fn save_library_config(dir: &Path) -> Result<(), String> {
    let cfg_path = config_file_path()?;
    if let Some(parent) = cfg_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create config dir {}: {}", parent.display(), e))?;
    }
    let payload = LibraryConfig {
        data_dir: dir.to_string_lossy().to_string(),
        configured: true,
    };
    let json = serde_json::to_string_pretty(&payload)
        .map_err(|e| format!("Failed to serialize library config: {}", e))?;
    fs::write(&cfg_path, json)
        .map_err(|e| format!("Failed to write library config: {}", e))
}

pub fn is_library_configured() -> bool {
    if let Ok(custom) = std::env::var("CLIPCONTEXT_DATA_DIR") {
        if !custom.trim().is_empty() {
            return true;
        }
    }
    load_library_config().map(|c| c.configured).unwrap_or(false)
}

pub fn default_library_dir() -> Result<PathBuf, String> {
    if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
        let trimmed = local_app_data.trim();
        if !trimmed.is_empty() {
            return Ok(PathBuf::from(trimmed).join("ClipContext"));
        }
    }
    if let Ok(home) = std::env::var("HOME") {
        let trimmed = home.trim();
        if !trimmed.is_empty() {
            return Ok(PathBuf::from(trimmed).join(".local/share/ClipContext"));
        }
    }
    Err("Could not determine local data directory. Set CLIPCONTEXT_DATA_DIR.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn from_root_creates_all_library_subdirectories() {
        let temp = std::env::temp_dir().join(format!("clipctx-paths-{}", uuid::Uuid::new_v4()));
        let paths = AppPaths::from_root(temp.clone()).expect("create library dirs");
        assert!(paths.clips_dir.is_dir());
        assert!(paths.thumbs_dir.is_dir());
        assert!(paths.exports_dir.is_dir());
        assert!(paths.markdown_dir.is_dir());
        assert_eq!(paths.db_path, temp.join("clipcontext.db"));
        let _ = fs::remove_dir_all(&temp);
    }
}
