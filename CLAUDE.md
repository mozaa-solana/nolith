# CLAUDE.md — Breathe App (gdg-breath)

## Project Overview

**Breathe — Focus & Recharge**: A Pomodoro timer combined with guided breathing meditation, built as a static web app.

- **Three versions**: `version_html/` (web), `version_macos/` (native macOS), `version_tauri/` (cross-platform via Tauri v2)
- **Deployment**: Firebase Hosting (web), native app bundles (Tauri)
- **No frontend build tools**: Pure HTML/CSS/JS, no frameworks, no bundlers (Tauri handles Rust backend)

## Architecture

```
version_html/
├── index.html          # Single-page HTML structure
├── css/style.css       # All styles (~1900 lines)
├── js/app.js           # Application logic (~1200 lines), wrapped in IIFE
├── data/mock.js        # Static config & constants (techniques, themes, presets)
├── firebase.json       # Firebase Hosting config
└── deploy-firebase.sh  # Deployment script

version_tauri/
├── src/                # Frontend (same structure as version_html)
│   ├── index.html      # Main UI + Widget UI (?w=1 query param)
│   ├── css/style.css   # All styles
│   ├── js/app.js       # Application logic (~1380 lines), IIFE pattern
│   └── data/mock.js    # Static config & constants
├── src-tauri/          # Rust backend (Tauri v2)
│   ├── src/lib.rs      # Core logic (~250 lines): windows, commands, state
│   ├── src/main.rs     # Entry point
│   ├── Cargo.toml      # Rust dependencies
│   ├── tauri.conf.json # App config: windows, bundle, security
│   ├── capabilities/   # Permission definitions
│   │   └── default.json
│   ├── icons/          # App icons (icns, ico, png)
│   └── gen/            # Generated schemas
└── package.json        # npm scripts: dev, build
```

## Conventions

### Code Style
- **No comments** in code unless explicitly requested
- Vanilla JavaScript only — no frameworks, no TypeScript
- IIFE pattern for encapsulation (`(function() { 'use strict'; ... })()`)
- State managed via a single `state` object (`app.js:11-45`)
- DOM references centralized in `dom` object (`app.js:53-123`)
- Data/config separated into `data/mock.js`
- CSS custom properties (variables) defined in `:root` for theming
- `localStorage` for persistence (sessions, tasks, theme, preferences)

### Patterns
- `$()` and `$$()` shorthand for `querySelector` / `querySelectorAll`
- Event listeners attached after DOM references are defined
- Sound synthesis via Web Audio API — no audio file dependencies
- Page navigation: show/hide sections with `.active` class and fade animations
- Focus → Breathe flow: auto-transition when focus timer completes

### Tauri-Specific Patterns (version_tauri only)
- Widget window (`?w=1` query param): 280x44px, always_on_top, no decorations
- Lock mode: Fullscreen breathing overlay after focus timer completes
- State sync: Rust `AppSharedState` with `Mutex` for widget updates
- Invoke commands: `get_widget_state`, `set_focus_timer`, `show_widget`, `hide_widget`
- Native notifications via `tauri-plugin-notification`
- Event listeners: `focus-timer-complete`, `breathe-session-complete`, `main-window-restored`

### File Responsibilities
- `data/mock.js`: `BREATHING_TECHNIQUES`, `THEME_CONFIGS`, `FOCUS_PRESETS`, `SESSION_DURATIONS`, `PARTICLE_COUNT`
- `js/app.js`: All logic — navigation, timer, breathe engine, sound synth, history, tasks, notifications, keyboard shortcuts
- `css/style.css`: All styling — themes via CSS variables, animations, responsive breakpoints

## Key Features

| Feature | Location |
|---|---|
| Focus Timer (Pomodoro) | `app.js:534-577` |
| Breathe Engine | `app.js:325-474` |
| Sound Synthesizer (Web Audio) | `app.js:628-809` |
| History & Stats | `app.js:869-1020` |
| Mission Management | `app.js:1045-1164` |
| Theme System (3 themes) | `mock.js:24-76` |
| Notifications | `app.js:1194-1212` |
| Keyboard Shortcuts | `app.js:1214-1236` |
| Widget Mode (Tauri) | `app.js:1255-1297` |
| Lock Mode (Tauri) | `app.js:202-226` |

## Tauri Commands (lib.rs)

| Command | Description |
|---|---|
| `get_widget_state` | Returns current widget state (icon, time, mission) |
| `set_widget_state` | Updates widget display data |
| `set_focus_timer` | Sets focus timer end timestamp |
| `clear_focus_timer` | Clears focus timer |
| `set_breathe_session_timer` | Sets breathe session end timestamp |
| `clear_breathe_session_timer` | Clears breathe session timer |
| `set_mission_name` | Updates mission name for widget |
| `show_widget` | Shows widget window, hides main |
| `hide_widget` | Hides widget, restores main window |
| `sync_widget_position` | Positions widget on monitor |

## Keyboard Shortcuts

- **Space**: Start/Pause focus timer or skip breathe
- **R**: Reset focus timer
- **1/2/3**: Switch themes (Ocean/Dawn/Forest)

## Themes

Three color schemes defined as CSS variable maps:
- **ocean** (default): Dark blue, `#1282A2` accent
- **dawn**: Light warm, `#E8845C` accent
- **forest**: Dark green-gray, `#7D98A1` accent

## Breathing Techniques

- **4-7-8 Relaxing**: Inhale 4s → Hold 7s → Exhale 8s
- **Box Breathing** (4-4-4-4): Inhale 4s → Hold 4s → Exhale 4s → Hold 4s
- **5-5 Calm**: Inhale 5s → Exhale 5s

## Running Locally

**Web version**: Open `version_html/index.html` directly in a browser. No server required for core functionality.

**Tauri version**:
```bash
cd version_tauri
npm run dev    # Development mode with hot reload
npm run build  # Build native app bundle
```

## Deployment

```bash
cd version_html
# Set project ID in .firebaserc first
bash deploy-firebase.sh
```

## Important Notes

- Do not add external dependencies or npm packages
- Do not use ES modules or import/export syntax
- All audio is synthesized — never add audio files
- Maintain separation between config (`data/mock.js`) and logic (`js/app.js`)
- Keep the IIFE pattern; do not expose globals beyond what `mock.js` defines
