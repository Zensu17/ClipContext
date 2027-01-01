# Changelog

All notable changes to ClipContext are documented here.

## [1.0.0] - Initial Public Release

### Added
- **Universal CPU & GPU Engine:** Parallel FFmpeg encoder probing across `h264_nvenc` → `h264_qsv` → `h264_amf` → `h264_mf` (Windows Media Foundation) → `libx264`, `-hwaccel auto` decode with deterministic GPU→CPU fallback, `BELOW_NORMAL_PRIORITY_CLASS` background processing, CUDA compute cascade (`int8_float16` → `float16` → `int8` → `float32`), thread pinning (`OMP_NUM_THREADS`/`MKL_NUM_THREADS`), and Eco `tiny` Whisper default on ≤ 4.5 GB RAM.
- **Subtitle Studio (24 × 22 × 10):** 24 studio presets (`Viral`, `Boxed`, `Minimal`, `Dev`), 22 modern fonts, and 10 live/FFmpeg `.ass` animations (`none`, `fade`, `pop`, `bounce_pop`, `slide_up`, `karaoke`, `word_highlight`, `word_reveal`, `typewriter`, `glow_pulse`) with accurate `PlayResY=1080` preview and vertical drag positioning.
- **Non-Destructive Video Editor:** Text-based cutting from transcript rows, Screen Studio Backdrop (6 gradients + custom solid hex color, padding, corner radius), Auto-Zoom keyframes (`1.25x–2.0x`), Privacy Blur boxes, Auto-Remove Silence, Aspect Ratio framing (`16:9`, `9:16`, `1:1`, `4:5`), Studio Voice Polish, Color Grading, Flip/Rotate, Audio Gain/Mute, Watermark, and Waveform Timeline (`S`, `I`, `O`, `M`, Undo/Redo).
- **`Notes & AI` Context Hub:** Auto-syncs Title, Tags, and Notes to local Markdown (`.md`) files and `Ctrl+K` SQLite FTS5 search, powers `Copy for AI`, and supports 1-click `AI Auto-Fill Notes & Tags`.
- **Unified Header & Feature Guide:** Language selection unified inside Settings; single **Guide** modal includes full feature documentation and the Interactive Tour launcher.
- **Standalone 11-Tool MCP Server & AI Plugin:** Modular installer (`scripts/install.ps1`) deploys a self-contained runtime to `%LOCALAPPDATA%\ClipContext\mcp-server\dist\index.js` independent of the cloned source repository.
- **Full HD SFX Web Showcase & Playground:** Proportional landing page with Full HD SFX intro & demo videos (zero dubbing), interactive Before/After drag slider, Desktop 5-tab deep-dive, Hardware Tier Estimator, complete 11-tool MCP reference, and FAQ accordion.
- **Windows Installers:** Lightweight native `ClipContext_1.0.0_x64-setup.exe` (`2.68 MB`) and `ClipContext_1.0.0_x64_en-US.msi` (`3.64 MB`).
