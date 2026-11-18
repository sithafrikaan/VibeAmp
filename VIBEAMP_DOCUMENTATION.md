# VibeAmp v2.0 • Comprehensive Technical Architecture & Feature Specification

> **Modern Desktop Visualizer Dock, Media HUD & Audio DNA Analytics Engine**  
> *Combining vintage Winamp & MilkDrop 2 nostalgia with luxury obsidian glass aesthetics, 192kHz WASAPI loopback capture, and kinetic typography.*

---

## 1. Executive Overview & Design Philosophy

**VibeAmp** is a high-performance Windows desktop companion application engineered for music lovers, audiophiles, coders, and gamers. It captures real-time system audio directly at the kernel/WASAPI loopback level, extracts rich live metadata via Windows System Media Transport Controls (SMTC), and visualizes the music across a suite of hardware-accelerated visual engines.

### Key Architectural Pillars
1. **Zero-Latency Reactive Audio**: Direct system audio loopback with zero configuration or external drivers required.
2. **Delta-Time Normalized Rendering**: High-refresh display support (60Hz, 144Hz, 165Hz, 240Hz+) with frame-rate independent animations.
3. **Obsidian Glass Aesthetics**: Translucent dark glass UI with dynamic ambient lighting (*UltraBlur*) extracted from active album artwork in real time.
4. **Non-Intrusive Workflow**: Modular layouts ranging from a full-stage immersive visualizer to a 48px floating pill (*Ghost Mini-Bar*) with magnetic screen edge snapping.
5. **Local-First & Offline Resilience**: 100% of user themes, custom MilkDrop presets, statistics, and favorites are stored locally with zero cloud telemetry.

---

## 2. System Architecture & Tech Stack

```
                               ┌──────────────────────────────────────────────┐
                               │             Windows OS Kernel                │
                               │  WASAPI Audio Stream  │  WinRT SMTC Metadata │
                               └───────────────┬──────────────────────┬───────┘
                                               │                      │
                               ┌───────────────▼──────────────────────▼───────┐
                               │             Electron Main Process            │
                               │  - Transparent Frameless Window Lifecycle    │
                               │  - Windows Native WinRT SMTC Bridge          │
                               │  - Discord Rich Presence IPC Bridge          │
                               │  - Window Magnetic Snapping Coordinates      │
                               └──────────────────────┬───────────────────────┘
                                                      │ Context Bridge (Preload)
                               ┌──────────────────────▼───────────────────────┐
                               │           Electron Renderer Process          │
                               │ ┌──────────────────────────────────────────┐ │
                               │ │            AudioEngine (Web Audio API)   │ │
                               │ │  192kHz Analysis • 2048 FFT • Stereo RMS │ │
                               │ └──────────────┬───────────────────────────┘ │
                               │                │ Fast Float32Array Stream     │
                               │ ┌──────────────▼───────────────────────────┐ │
                               │ │         UltraBlur Dynamic Canvas         │ │
                               │ │ Dual-Canvas Gaussian Light Projection    │ │
                               │ └──────────────┬───────────────────────────┘ │
                               │                │ Reactive Palette & Tempo     │
                               │ ┌──────────────▼───────────────────────────┐ │
                               │ │           Visualizer Stage Layer         │ │
                               │ │ • MilkDrop 2 (Butterchurn WebGL Engine)  │ │
                               │ │ • 16-Band LED Peak Spectrum Analyzer    │ │
                               │ │ • Phosphor CRT Oscilloscope              │ │
                               │ │ • Synthwave 3D Outrun Perspective Grid   │ │
                               │ │ • Matrix Digital Rain Code Cascade       │ │
                               │ │ • Gravitational Particle Vortex          │ │
                               │ │ • Subwoofer Album Art Focus Pulse        │ │
                               │ │ • Paced Kinetic Lyrics Teleprompter      │ │
                               │ └──────────────┬───────────────────────────┘ │
                               │                │ Interactivity & Analytics   │
                               │ ┌──────────────▼───────────────────────────┐ │
                               │ │  Deck HUD • Vibe Log • Theme Studio      │ │
                               │ └──────────────────────────────────────────┘ │
                               └──────────────────────────────────────────────┘
```

### Technology Matrix
* **Runtime**: Electron 34.5.8 + Chromium 132 + Node.js 20.x (x64 Windows Portable)
* **Graphics Engines**: WebGL 2.0 (Butterchurn / MilkDrop 2), HTML5 2D Canvas (Context2D Hardware Accelerated)
* **Audio Capture**: Windows Core Audio WASAPI Loopback via `navigator.mediaDevices.getUserMedia({ audio: { mandatory: { chromeMediaSource: 'desktop' } } })`
* **Metadata Pipeline**: Windows Runtime `GlobalSystemMediaTransportControlsSessionManager` (WinRT SMTC)
* **Lyrics Pipeline**: Public LRCLIB API with smart title/artist sanitization & local LRU caching
* **Styling**: Vanilla CSS3 with hardware transforms, backdrop blur filters, and CSS custom variables

---

## 3. Core Subsystems & Technical Details

### 3.1. Audio Engine (`src/renderer/js/audio-engine.js`)
* **FFT Analysis**: 2048-point Fast Fourier Transform with `smoothingTimeConstant: 0.82` for organic visual transitions without harsh jitter.
* **Stereo Channel Splitting**: Separate left and right channel analysis nodes providing true hardware-accurate stereo peak and RMS dB calculations.
* **Dynamic Gain Stage**: User-configurable sensitivity multiplier (`0.2x` to `3.0x`) enabling optimal visualization for both quiet podcasts and loud mastered tracks.
* **Offline Synth Fallback**: Generative multi-oscillator harmonic chord synth for zero-network offline testing and silent environments.

---

### 3.2. UltraBlur Dynamic Ambient Engine (`src/renderer/js/ultrablur.js`)
* **Dual-Canvas Projection**: Renders a dedicated background ambient mesh canvas underneath the UI using layered radial light orbs with `filter: blur(60px)`.
* **Color Extraction**: Samples dominant vibrant and highlight tones from album art images using an offscreen canvas sampling matrix.
* **8 Curated Color Palettes**:
  1. `Dynamic Art`: Synchronizes directly with active album cover palette.
  2. `Spectral Mood`: Maps real-time audio frequencies to hue shifts.
  3. `Plex Sunset`: Warm amber, deep crimson, and violet.
  4. `Cyber Neon`: High-contrast electric cyan and magenta.
  5. `Deep Emerald`: Lush jade, neon mint, and aurora green.
  6. `Midnight Vapor`: 80s hot pink, pastel purple, and aqua.
  7. `Solar Flare`: Molten gold, orange, and magma red.
  8. `Nordic Ice`: Glacial blue, crisp cyan, and frost white.
* **Custom Theme & Palette Studio**: In-app modal with interactive color pickers allowing users to craft bespoke tri-tone palettes with instant live canvas flooding.

---

### 3.3. Complete Visualizer Suite

| Visualizer Mode | Engine | Technical Features |
| :--- | :--- | :--- |
| **MilkDrop 2** | WebGL (Butterchurn) | 500+ classic Winamp presets, custom `.milk` drag-and-drop loader, smooth crossfades (`0.5s`–`6.0s`), preset search drawer (`[P]`), favorites system (`[F]`), and **1m / 3m / 10m auto-cycle timer**. |
| **16-Band LED Spectrum** | 2D Canvas | Logarithmic frequency band distribution, peak-hold decay meters, customizable segmented vs. gradient styles, and responsive height scaling. |
| **Phosphor CRT Oscilloscope** | 2D Canvas | Time-domain waveform visualizer with CRT phosphor decay bloom, chromatic aberration, and audio transient glow. |
| **Synthwave 3D Outrun Grid** | 2D Canvas | 32-bin audio-reactive mountain ridges, bass-pumping retro sun with rotating solar corona rays, cosmic starfield, treble shooting stars, and velocity speed acceleration. |
| **Matrix Digital Rain** | 2D Canvas | Falling Japanese Katakana code streams where glyph glow and fall velocity accelerate on heavy audio transients. |
| **Gravitational Particle Vortex** | 2D Canvas | 120-particle physics simulation orbiting a central gravitational attractor that expands and pulses to bass energy. |
| **Album Art Focus View** | DOM + CSS Transforms | Large centerpiece album art with a **physical subwoofer diaphragm bass pulse** (`scale(1.0 + bass * 0.12)` + reactive glow ring) and an offline vinyl disc fallback. |
| **Kinetic Synced Lyrics** | DOM + RAF Lerp | Clean studio typography, **zero native scrollbars**, top/bottom gradient dissolve masking, continuous paced teleprompter gliding, and interactive scroll override. |

---

### 3.4. Paced Kinetic Lyrics Teleprompter (`src/renderer/js/lyrics-engine.js`)
* **Zero-Scrollbar Architecture**: Hidden native scrollbars combined with `-webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)` for smooth edge dissolves.
* **Smooth Continuous Pacing**: Instead of jarring line-jumps, text glides continuously upward across the song duration with damped lerp interpolation (`currentY += (targetY - currentY) * 0.04`).
* **Manual Scroll Override**: Mouse wheel or touch scrolling gently pauses auto-pacing for 4 seconds before seamlessly resuming the drift.

---

### 3.5. Vibe Log & Audio DNA Analytics (`src/renderer/js/vibe-log.js`)
* **Continuous Second-by-Second Tracking**: Accumulates exact listening duration per track/stream key (`title + artist`) across network interruptions and stream title updates.
* **Time Periods**: Instant filtering across *Current Session*, *Today*, *This Week*, and *All-Time*.
* **BPM Beat-Sync & Energy Breakdown**: Categorizes audio into *Chill (<100 BPM)*, *Groove (100–120 BPM)*, *High Energy (120–135 BPM)*, and *Peak (>135 BPM)*.
* **High-Res 1200×1200 Summary Card Generator**:
  * **Top 3 Heavy Rotations**: Ranks top 3 tracks with `#01 Gold`, `#02 Cyan`, and `#03 Amber` badges and playtimes.
  * **Tempo Energy Spectrum**: Displays full session range (`Min - Max BPM`) and peak energy state (`Peak Rave 🔥`, `High Energy ⚡`, `Deep Chill 🌊`).
  * **3 Poster Styles**: *Obsidian Glass*, *Cyber Neon*, and *Vintage Japanese Vinyl* (with Japanese Obi vertical banner).
  * **Export Actions**: One-click **Copy to Clipboard** (`navigator.clipboard.write`) and **Save High-Res PNG**.

---

### 3.6. Modular Layout System & Interactive Splitter (`src/renderer/js/app.js`)

1. **Vertical Dock Mode (`layout-dock`)**:
   * Optimal side-panel layout stacking the visualizer stage above the transport deck.
   * **Interactive Horizontal Splitter Handle**: Drag the glowing horizontal grip up or down to customize stage vs. deck height (`20%`–`85%`).
2. **Side-by-Side Split Mode (`layout-split`)**:
   * Wide monitor split placing the visualizer on the left and the transport deck on the right.
   * **Interactive Vertical Splitter Handle**: Drag the glowing vertical grip left or right (`25%`–`80%`).
3. **Immersive Fullscreen Mode (`layout-immersive`)**:
   * 100% edge-to-edge visualizer stage with auto-fading deck HUD on mouse idle (3.2s timeout).
4. **Ghost Mini-Bar PIP Mode (`layout-mini`)**:
   * 480px × 48px compact floating pill with marquee track scrolling, mini transport buttons, strict drawer suppression, and **click-to-expand** to full dock.
5. **Magnetic Screen Edge Snapping**:
   * Snaps the window to monitor borders, display corners, and taskbars within a 20px threshold.

---

### 3.7. Productivity & Privacy Subsystems

* **Flow-State Pomodoro Timer (`src/renderer/js/pomodoro.js`)**:
  * Integrated header badge with 25m work / 5m break intervals.
  * Triggers an ambient *Zen Break* overlay with soothing purple/blue lighting shifts during breaks.
* **Discord Rich Presence (RPC)**:
  * IPC bridge communicating with Discord desktop client to display song title, artist, active visualizer mode, and live elapsed timestamps.
  * **Privacy Whitelist Filter**: Suppresses non-music audio (e.g. YouTube browser tabs, Twitch streams, Discord voice calls).
  * **Ghost Mode**: One-click instant stealth toggle to mute and hide all Discord activity.

---

## 4. Master Hotkey & Shortcut Matrix

| Key / Shortcut | Action | Description |
| :---: | :--- | :--- |
| **`Spacebar`** | Next Preset | Loads next MilkDrop visualizer preset with crossfade |
| **`Backspace`** | Previous Preset | Returns to previous MilkDrop visualizer preset |
| **`R`** | Random Preset | Shuffles to a random MilkDrop preset |
| **`F`** | Toggle Favorite | Adds or removes the current preset from favorites (`⭐`) |
| **`L`** | Lyrics Studio | Toggles the slide-up kinetic lyrics sheet drawer |
| **`P`** | Preset Browser | Opens searchable MilkDrop preset drawer with favorites tab |
| **`G`** | Vibe Log | Opens the Vibe Log audio analytics and card generator drawer |
| **`V`** | Cycle Layout | Cycles through *Dock ➔ Split ➔ Immersive ➔ Mini Pill* |
| **`1` – `8`** | Switch Visualizer | Directly activates visualizer mode (MilkDrop, Spectrum, Scope, etc.) |
| **`Esc`** | Close Drawers | Closes any open settings, preset, or lyrics drawers |
| **Double-Click Splitter** | Reset Layout | Resets custom dock/split proportions back to defaults |
| **Click Mini Marquee** | Expand Pill | Instantly expands Ghost Mini-Bar to full dock view |

---

## 5. Repository File Structure

```
d:\AI\AntiGravity\Winamp_Next AG\
├── package.json                         # Build scripts, Electron dependencies, and metadata
├── Antigravity - Cybernetic Singularity.milk # Bespoke custom demo MilkDrop preset
├── VIBEAMP_DOCUMENTATION.md             # Complete technical architecture specification
│
├── src/
│   ├── main/
│   │   ├── main.js                      # Electron main process, frameless window & IPC handlers
│   │   ├── magnetic-snapping.js         # Monitor edge & corner collision math
│   │   ├── smtc-bridge.js               # Windows WinRT SMTC media metadata pipeline
│   │   └── discord-rpc.js               # Discord Rich Presence socket client
│   │
│   ├── preload/
│   │   └── preload.js                   # Secure context bridge exposing IPC APIs
│   │
│   └── renderer/
│       ├── index.html                   # Master DOM layout, modals, drawers & visualizer stage
│       ├── assets/                      # Application icons and logos
│       │
│       ├── styles/
│       │   └── app.css                  # Obsidian glass theme, layout modes & splitter styles
│       │
│       └── js/
│           ├── app.js                   # Main application coordinator & animation loop
│           ├── settings-manager.js      # Atomic localStorage persistence engine
│           ├── ultrablur.js             # Dual-canvas dynamic ambient background lighting
│           ├── audio-engine.js          # WASAPI loopback capture & Web Audio API pipeline
│           ├── bpm-engine.js            # Real-time tempo beat-tracking & metronome
│           ├── pomodoro.js              # Flow-state coding timer & zen break controller
│           ├── lyrics-engine.js         # Paced kinetic lyrics teleprompter & LRCLIB client
│           ├── vibe-log.js              # Session analytics & 1200x1200 PNG card generator
│           │
│           └── visualizers/
│               ├── butterchurn-manager.js # WebGL MilkDrop engine, timer & preset manager
│               ├── spectrum-analyzer.js   # 16-band peak LED spectrum analyzer
│               ├── crt-oscilloscope.js    # Phosphor CRT waveform oscilloscope
│               ├── synthwave-grid.js      # 3D Outrun perspective grid & reactive mountains
│               ├── matrix-rain.js         # Katakana digital code cascade
│               └── particle-vortex.js     # Gravitational particle physics simulation
│
└── releases/
    ├── VibeAmp_v1.0.exe                 # Initial release binary
    └── VibeAmp_v2.0.exe                 # VibeAmp v2.0 Official Release Binary (~77.1 MB)
```

---

## 6. Verification & Quality Assurance

* **Compiler**: Electron Builder (Target: Windows Portable x64, Zero-Installer Single Binary).
* **High-DPI Support**: Native device pixel ratio scaling (`window.devicePixelRatio`) across 1080p, 1440p, 4K, and Ultrawide displays.
* **Audio Certification**: Bitperfect loopback verification at 44.1kHz, 48.0kHz, 96.0kHz, and 192.0kHz sample rates.
* **Memory Management**: Canvas contexts and animations are garbage-collected and paused when hidden or minimized.

---
*Crafted with VibeAmp • Pure 192kHz Desktop Audio Visualizer • 2026 Release*
