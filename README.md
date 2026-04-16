<div align="center">

<img src="version_tauri/src-tauri/icons/128x128@2x.png" width="96" height="96" alt="Nolith Icon" />

# Nolith — Focus & Recharge

A minimal Pomodoro timer with guided breathing meditation, available as a static web app and a native desktop app.

**Focus deeply. Breathe intentionally. Recharge fully.**

[![Tauri](https://img.shields.io/badge/Tauri-v2-blue?logo=tauri&logoColor=white)](https://v2.tauri.app/)
[![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)]()
[![License](https://img.shields.io/badge/license-MIT-green)]()

</div>

---

## Features

- **Pomodoro Focus Timer** — Customizable work sessions with mission tracking
- **Guided Breathing** — 4-7-8 Relaxing, Box Breathing, 5-5 Calm techniques
- **Mission Management** — Tag, filter, drag-to-reorder, and track time per mission
- **Sound Synthesis** — Ambient soundscapes generated via Web Audio API (zero audio files)
- **Session History** — Track completed sessions and total focus time
- **Desktop Widget** — Floating pill widget for quick timer & mission visibility
- **Lock Mode** — Full-screen breathing overlay after focus session completes
- **Native Notifications** — System-level alerts via Tauri
- **3 Color Themes** — Ocean (dark blue), Dawn (warm light), Forest (dark green-gray)
- **Keyboard Shortcuts** — Space (play/pause), R (reset), 1/2/3 (switch themes)

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) ≥ 18
- [Rust](https://www.rust-lang.org/tools/install) ≥ 1.70
- [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/)

### Development

```bash
cd version_tauri
npm run dev
```

> No `npm install` required — the project uses zero Node.js dependencies.

### Build

```bash
cd version_tauri
npm run build
```

Output bundles:
- **macOS:** `src-tauri/target/release/bundle/macos/Nolith.app`
- **DMG:** `src-tauri/target/release/bundle/dmg/Nolith_0.1.0_aarch64.dmg`
- **Windows:** `.exe` / `.msi` (cross-compile or build on Windows)
- **Linux:** `.deb` / `.AppImage`

### Web Version

Open `version_html/index.html` directly in a browser. No server required.

## Design Decisions

| Decision | Rationale |
|---|---|
| Vanilla JS, no framework | Zero build overhead, instant loads, minimal bundle |
| IIFE pattern | Clean encapsulation without module bundler |
| Web Audio API synthesis | No audio file dependencies, fully offline |
| CSS custom properties | Runtime theming without JS style manipulation |
| `localStorage` persistence | No backend needed for user data |

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `Space` | Start / Pause focus timer or skip breathe phase |
| `R` | Reset focus timer |
| `1` | Switch to Ocean theme |
| `2` | Switch to Dawn theme |
| `3` | Switch to Forest theme |

## Breathing Techniques

| Technique | Pattern | Best For |
|---|---|---|
| **4-7-8 Relaxing** | Inhale 4s → Hold 7s → Exhale 8s | Calming down, pre-sleep |
| **Box Breathing** | Inhale 4s → Hold 4s → Exhale 4s → Hold 4s | Focus, stress relief |
| **5-5 Calm** | Inhale 5s → Exhale 5s | Quick relaxation |

## License

MIT License. See [LICENSE](LICENSE) for details.

## Acknowledgments

- Built with [Tauri v2](https://v2.tauri.app/) — Rust-powered desktop framework
- Breathing techniques inspired by [Dr. Andrew Weil's 4-7-8 method](https://www.drweil.com/videos-video/videos/the-4-7-8-breath-health-benefits-demonstration/)
- Pomodoro Technique by Francesco Cirillo
