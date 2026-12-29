use std::fs;
use std::path::PathBuf;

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
    pub fn resolve() -> Result<Self, String> {
        let root = if let Ok(custom) = std::env::var("CLIPCONTEXT_DATA_DIR") {
            let trimmed = custom.trim();
            if !trimmed.is_empty() {
                PathBuf::from(trimmed)
            } else {
                default_data_dir()?
            }
        } else {
            default_data_dir()?
        };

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
}

fn default_data_dir() -> Result<PathBuf, String> {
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
