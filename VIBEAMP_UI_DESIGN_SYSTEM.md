# VibeAmp • UI & Visual Interface Design System Specification

> **Architectural & Aesthetic Blueprint for the Obsidian Glass Desktop Ecosystem**  
> *A comprehensive reference for building harmonious companion applications, visual docks, and media utilities within the VibeAmp visual ecosystem.*

---

## 1. Design Ethos & Visual Philosophy

The **VibeAmp Visual Ecosystem** bridges vintage high-fidelity audio hardware nostalgia (Winamp 2.x, Sony ES audio decks, Pioneer VU meters) with ultra-modern luxury glassmorphism (Apple Music, Plexamp, macOS Sequoia).

### Core Aesthetic Principles

1. **Obsidian Glass Layering**: UI surfaces are never flat solid colors; they are dark, translucent obsidian glass surfaces layered over a live, audio-reactive ambient canvas (*UltraBlur*).
2. **Dynamic Chromatic Adaptation**: The entire UI dynamically inherits its accent colors, glow rings, and VU meter highlights from the currently playing album artwork (or active audio spectrum).
3. **Hardware Tactility with Modern Geometry**: Tactile hardware elements (LED VU segments, CRT scopes, toggle pills, precision sliders) are rendered with modern sub-pixel geometry, glowing gradients, and rounded pill containers.
4. **Spatial Fluidity & Multi-State Adaptability**: Applications seamlessly morph between stacked vertical docks, wide side-by-side workstations, distraction-free immersive visuals, and compact 48px floating PIP pills.
5. **Kinetic Typography & Non-Obtrusive HUDs**: Information glides smoothly with hardware-accelerated transforms, zero ugly native scrollbars, and edge dissolve masks.

---

## 2. Design Tokens & Visual Hierarchy

### 2.1. Color System & Surface Stacking

```css
:root {
  /* 1. Base Backgrounds & Canvas */
  --bg-base:          #07070b;                     /* Deepest void canvas */
  --bg-surface:       rgba(14, 14, 22, 0.78);      /* Primary modal / drawer glass */
  --bg-surface-hover: rgba(28, 28, 42, 0.90);      /* Active element hover highlight */
  --bg-card:          rgba(22, 22, 34, 0.85);      /* Foreground cards & modules */
  --bg-glass:         rgba(255, 255, 255, 0.05);   /* Sub-pixel translucent glass */
  --bg-overlay:       rgba(0, 0, 0, 0.40);         /* Grouped container inset */

  /* 2. Glass Borders & Separation */
  --border-subtle:    rgba(255, 255, 255, 0.09);   /* Standard glass perimeter */
  --border-accent:    rgba(255, 255, 255, 0.18);   /* Focused / active border */

  /* 3. Dynamic Audio & Theme Accents (Modulated by UltraBlur) */
  --accent-primary:   #ff5e3a;                     /* Primary neon glow / button fill */
  --accent-secondary: #ff2a6d;                     /* Secondary neon / gradient stop */
  --accent-tertiary:  #05d9e8;                     /* Electric cyan / complementary */
  --accent-vibrant:   #ffaa00;                     /* Molten amber highlight / badge dot */
  --accent-glow:      rgba(255, 94, 58, 0.35);     /* Soft atmospheric shadow glow */

  /* 4. Typography Colors */
  --text-primary:     #ffffff;                     /* Headers, track titles, active items */
  --text-secondary:   rgba(245, 245, 247, 0.72);   /* Subtitles, labels, secondary icons */
  --text-muted:       rgba(245, 245, 247, 0.45);   /* Metadata timestamps, captions */
}
```

### 2.2. Typography System

| Style | Font Family | Size | Weight | Letter-Spacing | Usage |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Brand Badge** | Sans-Serif (Inter) | `11px` | `800` (Extrabold) | `+0.10em` | App logo, uppercase badges |
| **Stage Title** | Sans-Serif (Inter) | `17px`–`18px` | `700` (Bold) | `-0.01em` | Track title, modal hero headings |
| **Section Header**| Sans-Serif (Inter) | `12px` | `700` (Bold) | `+0.04em` | Drawer headings, category titles |
| **Standard Body** | Sans-Serif (Inter) | `11px`–`12px` | `500` (Medium) | `+0.01em` | UI descriptions, settings subtext |
| **HUD Monospace** | Monospace / Mono | `9px`–`10px` | `700` (Bold) | `+0.05em` | VU dB meters, BPM badges, bitrates |
| **Kinetic Lyrics**| Sans-Serif (Inter) | `18px`–`22px` | `700` (Bold) | `+0.02em` | Synchronized studio teleprompter |

### 2.3. Spatial Metrics, Radii & Elevations

* **Corner Radii Scale**:
  * `--radius-sm: 8px` (Buttons, input fields, VU meters, pills)
  * `--radius-md: 14px` (Cards, drawers, album art cards, transport panels)
  * `--radius-lg: 20px` (Modals, stage containers, theme preview cards)
  * `--radius-full: 9999px` (Capsule pills, floating mini-bar, transport circular buttons)
* **Backdrop Blur Levels**:
  * `backdrop-filter: blur(24px)` (Header titlebar & transport decks)
  * `backdrop-filter: blur(30px)` (Full slide-in modal drawers & theme studio)
  * `backdrop-filter: blur(55px) saturate(1.8)` (Background ambient UltraBlur projection)
* **Shadow Elevations**:
  * Level 1 (Buttons): `0 2px 8px rgba(0, 0, 0, 0.40)`
  * Level 2 (Cards): `0 8px 32px rgba(0, 0, 0, 0.55), 0 0 20px var(--accent-glow)`
  * Level 3 (Modals): `0 24px 60px rgba(0, 0, 0, 0.85), 0 0 40px var(--accent-glow)`

---

## 3. Master Layout Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. DOCK HEADER (44px)                                      [-][+][X] │
│ [✦ VIBEAMP]  (MilkDrop) (Spectrum) (Grid) (Matrix) (Art)  (•128 BPM) [✨][⚙] │
├─────────────────────────────────────────────────────────────────────────────┤
│ 2. VISUALIZER STAGE AREA                                                    │
│                                                                             │
│   • Butterchurn WebGL / 2D Canvas / Album Art Subwoofer / Kinetic Lyrics    │
│   • Top HUD Toolbar: (Preset Name) [⭐] [<] [>] [🔀] [⏱️ 1m] [🔒] [🔍]      │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│ 3. INTERACTIVE LAYOUT SPLITTER (8px)  ━━━━━━━ [  ══  ] ━━━━━━━ (Drag / Reset)│
├─────────────────────────────────────────────────────────────────────────────┤
│ 4. MEDIA TRANSPORT DECK & HUD                                               │
│ ┌─────────────────────────────────────────────────────────────────────────┐ │
│ │ [ART]  Track Title (Marquee)                [WASAPI 192kHz • BITPERFECT]│ │
│ │ 80px   Artist Name • Album Title                                        │ │
│ │                                                                         │ │
│ │              [⏮️ Prev]      ( ⏯️ PLAY / PAUSE )      [⏭️ Next]           │ │
│ │                                                                         │ │
│ │ L [▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▯▯▯▯▯▯▯▯▯▯]              -6.2 dB │ │
│ │ R [▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▯▯▯▯▯▯▯▯▯▯]              -6.2 dB │ │
│ └─────────────────────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────────────────┤
│ 5. FOOTER STATUS BAR (24px)                                                 │
│ [Space] Next Preset  [P] Presets  [L] Lyrics  [G] Vibe Log  [V] Layout    60 FPS │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Detailed Component Breakdown

### 4.1. Top Titlebar / Dock Header (`.dock-header`)
* **Height**: Fixed `44px` height with `-webkit-app-region: drag` for window positioning.
* **Left Cluster**:
  * **Brand Pill**: Glowing neon icon (`var(--accent-vibrant)`) + uppercase title (`VIBEAMP`).
  * **Mode Pill Switcher**: Capsule group (`padding: 2px; border-radius: 9999px; background: rgba(0,0,0,0.4)`) containing mode buttons (`MilkDrop`, `Spectrum`, `Grid`, `Matrix`, `Art`). Active pill highlights with `--bg-surface-hover` and white text.
  * **Pomodoro / BPM Pill**: Live pulsing metronome indicator showing real-time tempo (`• 125 BPM`) or pomodoro countdown.
* **Right Cluster** (`-webkit-app-region: no-drag`):
  * Action icon buttons: Theme Studio (`✨`), Vibe Log (`📊`), Settings (`⚙`), Pin Window Always-On-Top (`📌`), Minimize (`−`), Maximize (`□`), Close (`✕`).

---

### 4.2. Visualizer Stage Area (`#visualizer-stage`)
* **Dynamic Layering**:
  * Underneath: `#ultrablur-canvas` rendering ambient Gaussian color orbs.
  * Stage Layer: `#canvas-butterchurn` (WebGL) and `#canvas-2d` (Context2D hardware accelerated).
  * Focus Overlay: `.art-focus-view` with a **subwoofer-pulsing album art card** (`transform: scale(1.0 + bass * 0.12)`).
  * Lyrics Overlay: `.lyrics-stage-view` with zero-scrollbar gradient mask and smooth teleprompter glide.
* **Floating Stage HUD (`.preset-hud`)**:
  * Frosted pill bar pinned to top edge:
  * `[Preset Badge]` with clickable name (`[P]`) ➔ `[⭐ Fav]` ➔ `[< Prev]` ➔ `[> Next]` ➔ `[🔀 Random]` ➔ `[⏱️ Auto-Cycle: Off / 1m / 3m / 10m]` ➔ `[🔒 Lock]`.

---

### 4.3. Interactive Layout Resizer Splitter (`#layout-splitter`)
* **Role**: Allows users to dynamically resize the visualizer stage vs. transport deck proportions by dragging.
* **Dock Mode**:
  * `height: 10px; width: 100%; cursor: row-resize; margin: -5px 0;`
  * Displays a horizontal 36px pill handle that glows and widens to 54px with `var(--accent-primary)` on hover.
* **Side-by-Side Mode**:
  * `width: 10px; height: 100%; cursor: col-resize; margin: 0 -5px;`
  * Displays a vertical 36px pill handle that glows and extends to 54px on hover.
* **Interactions**:
  * Live drag calculates proportional flex percentages (`--dock-stage-ratio`, `--split-stage-ratio`) without frame drops.
  * Double-clicking resets proportions back to factory default.
  * Proportions automatically persist in `localStorage`.

---

### 4.4. Transport Deck & Media HUD (`#deck-section`)
* **Track Info Module**:
  * `80px × 80px` rounded album artwork with sub-pixel shadow.
  * Offline Vinyl Disc Animation fallback when no online metadata exists.
  * Marquee auto-scrolling track title if string exceeds card width.
  * Stream / Format Badge: Pill tag showing `SPOTIFY`, `WEB STREAM`, `WASAPI 192.0 KHZ 24-BIT BITPERFECT`.
* **Transport Controls**:
  * Circular frosted buttons (`Previous`, `Next`) flanking a large centerpiece `48px` white Play/Pause circle.
* **Modular Stereo VU Meters (`.vu-meter-panel`)**:
  * Clickable to toggle between **Segmented LED Micro-Blocks** (vintage hi-fi green/yellow/red blocks) and **Classic Smooth Gradient**.
  * Hardware-accelerated GPU transforms for RMS bar width and Peak hold indicators (`transform: scaleX(...)`, `transform: translateX(...)`).
  * Right-aligned high-precision dB readouts (`-∞ dB` to `0.0 dB`).

---

## 5. The 4 Modular Layout Paradigms

```css
/* 1. Vertical Dock Layout (Default) */
#app-container.layout-dock .app-content {
  flex-direction: column;
}
#app-container.layout-dock .visualizer-stage {
  flex: var(--dock-stage-ratio, 1.1);
  min-height: 120px;
}
#app-container.layout-dock .deck-section {
  flex: var(--dock-deck-ratio, 0.9);
  min-height: 160px;
}

/* 2. Side-by-Side Split Layout (Wide Monitor) */
#app-container.layout-split .app-content {
  flex-direction: row;
}
#app-container.layout-split .visualizer-stage {
  flex: var(--split-stage-ratio, 1.25);
  height: 100%;
  border-right: 1px solid var(--border-subtle);
  padding-top: 44px;
}
#app-container.layout-split .deck-section {
  flex: var(--split-deck-ratio, 0.85);
  height: 100%;
  padding: 60px 24px 20px 24px;
}

/* 3. Immersive Fullscreen Mode */
#app-container.layout-immersive .visualizer-stage {
  position: absolute;
  top: 0; left: 0; width: 100%; height: 100%;
}
#app-container.layout-immersive .deck-section {
  position: absolute;
  bottom: 24px; left: 50%;
  transform: translateX(-50%) translateY(20px);
  width: min(580px, 92vw);
  border-radius: var(--radius-lg);
  background: rgba(12, 12, 20, 0.82);
  backdrop-filter: blur(30px);
  opacity: 0;
  transition: all 0.35s ease;
}
#app-container.layout-immersive:hover .deck-section,
#app-container.layout-immersive.user-active .deck-section {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* 4. Ghost Mini-Bar PIP Mode */
#app-container.layout-mini {
  border-radius: 24px;
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.75), 0 0 20px var(--accent-glow);
}
#app-container.layout-mini .visualizer-stage,
#app-container.layout-mini .deck-section,
#app-container.layout-mini .layout-splitter {
  display: none !important;
}
```

---

## 6. Drawer, Modal & Card Systems

### 6.1. Slide-In Glass Drawers (`.drawer-modal`)
* **Behavior**: Pinned to the right edge with `width: 320px; transform: translateX(100%); backdrop-filter: blur(30px)`.
* **Transitions**: Slides in with `transform: translateX(0)` using cubic bezier easing `cubic-bezier(0.2, 0.8, 0.2, 1)`.
* **Drawers Available**:
  1. **Preset Browser Drawer**: Search input, All / Favorites tabs, 500+ preset list items with author tags and instant search filter.
  2. **Settings Drawer**: Category tabs (Appearance, Layout & Audio, Productivity & BPM, Privacy & Discord), descriptive subtext beneath every option, range sliders, and toggle switches.
  3. **Vibe Log Drawer**: Time filter tabs (*Session*, *Today*, *Week*, *All-Time*), Audio DNA charts, Heavy Rotation tracks, and summary card trigger button.

---

### 6.2. Kinetic Lyrics Teleprompter Sheet (`.drawer-sheet`)
* **Structure**: Slides up from the bottom of the stage with `height: 60%`.
* **Zero Scrollbar Dissolve**:
  ```css
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    black 14%,
    black 86%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    black 14%,
    black 86%,
    transparent 100%
  );
  ```
* **Typography**: Bold `20px` glowing white text, line-height `1.8`, continuous smooth pacing interpolation with 4-second interactive wheel override.

---

### 6.3. Audio DNA Poster Card Generator Modal (`#modal-vibe-card`)
* **Canvas Output**: 1200×1200 high-resolution export poster.
* **3 Master Themes**:
  1. **Obsidian Glass**: Dark frosted glass, glowing neon badges, blurred background orbs.
  2. **Cyber Neon**: Terminal aesthetic, glowing cyan borders, magenta typography, monospace stats.
  3. **Vintage Japanese Vinyl**: Warm cream jacket (`#f4efe6`), black typography, vertical Japanese Obi strip (`VIBEAMP • オーディオ レコード`).
* **Actions**: One-click **Copy to Clipboard** (`navigator.clipboard.write`) and **Save PNG File**.

---

## 7. Sister Project Implementation Blueprint

When creating new companion utilities or applications designed to integrate into the VibeAmp ecosystem, implement this minimal structural template:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="styles/vibeamp-ecosystem.css">
</head>
<body>
  <div id="app-container" class="layout-dock">
    <!-- 1. Ambient Background Light -->
    <canvas id="ultrablur-canvas"></canvas>
    <div class="ultrablur-overlay"></div>

    <div class="app-content">
      <!-- 2. Frameless Dock Header -->
      <header class="dock-header">
        <div class="dock-header-left">
          <div class="brand-badge">
            <svg class="brand-icon" viewBox="0 0 24 24">...</svg>
            <span>PROJECT_NAME</span>
          </div>
          <nav class="mode-pill-group">
            <button class="mode-pill active">View 1</button>
            <button class="mode-pill">View 2</button>
          </nav>
        </div>
        <div class="dock-header-right">
          <button class="win-btn" id="btn-settings">⚙</button>
          <button class="win-btn" id="btn-close">✕</button>
        </div>
      </header>

      <!-- 3. Primary Workspace Stage -->
      <main class="visualizer-stage" id="main-stage">
        <!-- Interactive Stage Content -->
      </main>

      <!-- 4. Interactive Resizer Splitter -->
      <div class="layout-splitter" id="layout-splitter">
        <div class="splitter-grip"></div>
      </div>

      <!-- 5. Secondary Utility / HUD Deck -->
      <section class="deck-section" id="deck-section">
        <!-- Status Cards, Controls, VU Meters -->
      </section>

      <!-- 6. Footer Status Strip -->
      <footer class="dock-footer">
        <div class="shortcuts-legend">
          <span><kbd>Space</kbd> Action</span>
          <span><kbd>V</kbd> Layout</span>
        </div>
        <span class="fps-badge">60 FPS</span>
      </footer>
    </div>
  </div>
</body>
</html>
```

---
*VibeAmp UI & Design System Specification • Obsidian Glass Desktop Standard • 2026*
