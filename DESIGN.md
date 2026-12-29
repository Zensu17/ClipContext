# ClipContext Design System

**Design Read:** Desktop studio workbench for solo developers, in a dark studio utilitarian style, dial `ENERGY 2 / RHYTHM 2 / MOTION 1`.

## Brand Identity (MVP Placeholder)

- Wordmark: `ClipContext` in `IBM Plex Sans`, semibold, tight tracking.
- Mark: Minimal geometric shutter/frame SVG (2px strokes, active corner in `#E65A2B` dark / `#C23E14` light). Approved placeholder for MVP.

## Palette Tokens

Verified with WCAG 2.x contrast ratios (`>= 4.5:1` for normal text, `>= 3:1` for interactive boundaries).

### Dark (default)

Chosen because screen recording review and coding tools sit alongside dark code editors and terminals.

| Token | Value | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#161513` | Application background (warm charcoal) |
| `--bg-surface` | `#1F1D1A` | Panel and header surfaces (matte) |
| `--bg-elevated` | `#282521` | Inputs, selected rows, hover fills |
| `--text-primary` | `#F3F1EC` | Primary text (16.17:1 on canvas, 14.90:1 on surface) |
| `--text-secondary` | `#B5AFA6` | Metadata and labels (8.38:1 on canvas, 7.72:1 on surface) |
| `--border-subtle` | `#35312C` | Structural dividers |
| `--border-control` | `#7A736A` | Interactive control boundaries |
| `--accent` | `#E65A2B` | Recording state, active clip marker, focus ring (5.09:1 on canvas) |
| `--accent-btn-bg` | `#C84317` | Primary action button fill |
| `--accent-btn-fg` | `#FFFFFF` | Primary action button label (4.92:1 on `#C84317`) |
| `--danger` | `#E56B6F` | Destructive confirmation text |
| `--danger-btn-bg` | `#B4232C` | Destructive action button fill |
| `--danger-btn-fg` | `#FFFFFF` | Destructive button label |
| `--success` | `#75B798` | Saved/ready confirmation text |
| `--focus-ring` | `#E65A2B` | Keyboard `:focus-visible` indicator |

### Light (toggleable)

| Token | Value | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F6F4EF` | Application background (warm paper) |
| `--bg-surface` | `#FFFFFF` | Panel and header surfaces |
| `--bg-elevated` | `#ECE8DF` | Inputs, selected rows, hover fills |
| `--text-primary` | `#1B1917` | Primary text (15.95:1 on canvas) |
| `--text-secondary` | `#57524B` | Metadata and labels (7.04:1 on canvas, 7.74:1 on surface) |
| `--border-subtle` | `#DDD7CC` | Structural dividers |
| `--border-control` | `#736C64` | Interactive control boundaries |
| `--accent` | `#C23E14` | Recording state, active clip marker, focus ring (4.78:1 on canvas) |
| `--accent-btn-bg` | `#C23E14` | Primary action button fill |
| `--accent-btn-fg` | `#FFFFFF` | Primary action button label (5.26:1 on `#C23E14`) |
| `--danger` | `#9F1D26` | Destructive confirmation text |
| `--danger-btn-bg` | `#9F1D26` | Destructive action button fill |
| `--danger-btn-fg` | `#FFFFFF` | Destructive button label |
| `--success` | `#1E6B47` | Saved/ready confirmation text |
| `--focus-ring` | `#C23E14` | Keyboard `:focus-visible` indicator |

## Typography

- UI & headings: `"IBM Plex Sans", "Segoe UI", system-ui, sans-serif` (chosen for legible technical utility without default SaaS roundedness).
- Readouts only: `"IBM Plex Mono", Consolas, monospace` strictly for timestamps (`00:12.4`), clip durations, and filesystem paths. Never used for decorative headings.

## Layout & Spacing

- Two-pane desktop workbench: fixed-width library rail (`300px` on desktop, collapsible drawer below `860px`) and main review/transcript/export desk.
- Border radius: `6px` for buttons/inputs/tags, `10px` for panels and dialogs. No uniform pill rounding.
- Flat hierarchy: structural hairline dividers (`--border-subtle`) separate panes instead of nested bordered cards or heavy shadows.

## Motion & Restraint

- Dial `MOTION 1`: brief hover/focus color transitions only, disabled under `prefers-reduced-motion: reduce`.
- No glassmorphism, no glow, no gradients, no decorative emoji, no endless pulses.
- Recording indicator dot is static solid vermilion and renders only while FFmpeg capture is actively running.

## R-31 Decision Reasons

- Palette: Warm charcoal + single vermilion accent echoes physical studio recording lamps without neon-on-black defaults.
- Layout: Two-pane rail + workspace puts clip selection and active review side-by-side with zero wasted stat-card rows.
- Typography: IBM Plex Sans keeps dense controls crisp while IBM Plex Mono aligns numeric timestamps cleanly.
- Spacing: Tighter control density inside the transcript/export desk mirrors editing tools while generous padding isolates empty states.
- Status marker: Left vermilion edge bar marks the actively selected clip; no decorative colored stripes appear elsewhere.
