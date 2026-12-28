<div align="center">

<img src="src/renderer/assets/icon.png" alt="VibeAmp Logo" width="96" height="96" />

# VibeAmp

### Audiophile Audio Visualizer, 10-Band EQ & Obsidian Glass Media HUD

**Zero-latency MilkDrop 2 (500+ classic Winamp presets), hardware-accelerated OLED visualizers, synchronized karaoke lyrics, and studio-grade audio DSP — for Windows, Linux, and Native Android.**

[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20Linux%20%7C%20Android%2013%E2%80%9317-05D9E8?style=for-the-badge)](https://github.com/sithafrikaan/VibeAmp/releases)
[![Android](https://img.shields.io/badge/Android-v3.1.0%20Native%20Kotlin-3DDC84?style=for-the-badge&logo=android&logoColor=white)](android/)
[![Desktop](https://img.shields.io/badge/Desktop-v3.0.0%20NEON-FF5E3A?style=for-the-badge&logo=electron&logoColor=white)](src/)
[![MilkDrop](https://img.shields.io/badge/MilkDrop%202-500%2B%20Winamp%20Presets-A855F7?style=for-the-badge)](#visualizer-suite)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20On--Device-00E676?style=for-the-badge)](#privacy-guarantee)
[![License](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](LICENSE)

<br />

[Visual Gallery](#-visual-gallery) •
[Visualizer Suite](#-visualizer-suite) •
[Android v3.1](#-vibeamp-android-v310-native) •
[Desktop v3.0](#-vibeamp-desktop-v300-neon) •
[Supported Apps](#-works-with-your-favorite-music-apps) •
[Privacy](#-privacy-guarantee) •
[Build from Source](#-building-from-source)

</div>

---

## ✨ Visual Gallery

> Every screenshot below is captured live from **VibeAmp Desktop (Windows)** and **VibeAmp Android (Samsung S24 Ultra)** reacting in real time to Spotify system audio.

### Flagship Showcase — Desktop & Mobile

<table>
  <tr>
    <td align="center" width="25%">
      <img src="docs/screenshots/desktop-milkdrop.jpg" alt="VibeAmp Desktop MilkDrop 2" width="100%" /><br />
      <b>Desktop • MilkDrop 2</b><br />
      <sub><i>Flexi - alien fish pond</i> + Obsidian Glass Deck & Stereo VU</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/android-halo-art.jpg" alt="VibeAmp Android Halo Ring" width="100%" /><br />
      <b>Android • Art (Halo Ring)</b><br />
      <sub>64-bar radial spectrum, circular art & beat shockwaves</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/android-spectrum-neon.jpg" alt="VibeAmp Android Cyber Neon Spectrum" width="100%" /><br />
      <b>Android • Studio Spectrum</b><br />
      <sub>24-band LED analyzer, peak hold & glass floor reflection</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/android-scope.jpg" alt="VibeAmp Android CRT Scope" width="100%" /><br />
      <b>Android • CRT Oscilloscope</b><br />
      <sub>Trigger-locked phosphor beam + floating Obsidian Deck</sub>
    </td>
  </tr>
</table>

### Landscape MilkDrop 2, Dynamic Album Art & Synced Karaoke Lyrics

<table>
  <tr>
    <td align="center" width="52%">
      <img src="docs/screenshots/android-milkdrop-landscape.jpg" alt="VibeAmp Android Landscape MilkDrop 2" width="100%" /><br />
      <b>Horizontal MilkDrop 2 • Desk Stand Mode</b><br />
      <sub>Real Butterchurn WebGL2 presets behind a compact auto-hiding landscape console</sub>
    </td>
    <td align="center" width="24%">
      <img src="docs/screenshots/android-art-focus.jpg" alt="VibeAmp Android Classic Art Focus" width="100%" /><br />
      <b>Classic Art + UltraBlur</b><br />
      <sub>Dynamic cover-art palette & subwoofer pulse</sub>
    </td>
    <td align="center" width="24%">
      <img src="docs/screenshots/android-lyrics.jpg" alt="VibeAmp Android Synced Lyrics" width="100%" /><br />
      <b>Synced Karaoke Lyrics</b><br />
      <sub>Auto-scrolling LRCLIB lyrics with tap-to-seek</sub>
    </td>
  </tr>
</table>

---

## 🎨 Visualizer Suite

VibeAmp ships a tightly curated, zero-filler lineup engineered for **60–120Hz OLED & high-refresh displays**:

| Visualizer | Engine | Highlights |
|---|---|---|
| **MilkDrop 2** | Butterchurn WebGL2 | **500+ authentic classic Winamp presets** (*Flexi*, *Geiss*, *Martin*, *Rovastar* + bespoke *Antigravity - Cybernetic Singularity*), live search, persistent favorites, **Shuffle toggle**, preset lock, and configurable auto-cycle timer (`1m` / `3m` / `10m`). |
| **Art** *(Halo Ring / Classic)* | Native GPU Canvas + AGSL | One-tap toggle between **Halo Ring** (64-bar mirrored radial spectrum orbiting pulsing circular album art with beat-triggered shockwaves & orbiting light comets) and **Classic Art** (subwoofer-pulsing cover art over UltraBlur). |
| **Aurora** | Native Zero-GC Canvas | **6 layered volumetric Northern Lights silk ribbons** sculpted live by 24 FFT frequency bands with glowing top filaments & a treble-twinkling OLED starfield. |
| **Spectrum** | Native Hardware Canvas | **24-band Studio LED analyzer** with logarithmic frequency scaling, gravity-physics white peak caps, LED segment slits, and frosted glass floor reflection. |
| **Scope** | Native Hardware Canvas | **Studio CRT Oscilloscope** with rising-edge zero-crossing trigger lock, 5-tap Gaussian low-pass smoothing, and multi-pass glowing phosphor persistence trail. |
| **Lyrics** | LRCLIB Auto-Sync | **Real-time synchronized karaoke lyrics** with smart fuzzy matching, auto-scrolling active line highlight, and **tap any line to seek** directly to that moment in Spotify/YTM/Local playback. |

---

## 📱 VibeAmp Android (`v3.1.0` Native)

Written 100% natively in **Kotlin + Jetpack Compose + AGSL Shaders + WebGL2 + Media3** (~5.6 MB minified APK, Android 13–17):

### Zero-Fiddle Setup & Local Music Library *(New in v3.1)*
- **20-Second First-Run Setup Wizard**: Auto-detects installed streaming apps on your phone (using Play-Store-compliant `<queries>`, zero `QUERY_ALL_PACKAGES`), walks through one-time Audio & Media Sync with live green checkmarks, and lets you link your offline Music folder once.
- **SAF Local Music Folder Library (`OpenDocumentTree`)**: Pick your exact `Music/` folder once — zero broad storage permissions, zero WhatsApp voice notes or ringtones mixed in. Recursively scans `.flac`, `.mp3`, `.wav`, `.m4a`, `.ogg`, `.opus`, `.aac`, `.alac`, and `.aiff` files with ID3/FLAC tags, disk caching (`<5ms` cold load), search, **Play All / Shuffle All**, and **embedded album art extraction**.
- **Quick-Launch Streaming Strip**: Jump straight into your installed music apps (Spotify, YouTube Music, Apple Music, TIDAL, Plexamp, etc.) in one tap from the Deck.

### Android System Superpowers
- **10-Band Audiophile System EQ**: Real-time `DynamicsProcessing` hardware DSP (10-Band or 3-Band toggle, Preamp, glowing spline curve + ghost live FFT, studio presets).
- **Live Wallpaper Mode**: Audio-reactive **MilkDrop**, **Art (Halo Ring)**, **Aurora**, or **Spectrum** right on your Home & Lock Screen — switches live from Settings and drops to **0% GPU** when hidden.
- **Charging Stand / Always-On Screen Saver (`DreamService`)**: Runs the **real 500+ preset Butterchurn MilkDrop 2 engine** (or Art Halo / Aurora / Spectrum) behind a nightstand-dim, AMOLED burn-in-safe drifting digital clock & Now Playing overlay.
- **Floating Ghost Mini-Bar (Android Picture-in-Picture)**: Float live MilkDrop 2 or any visualizer over Spotify, browsers, or chats.
- **Jetpack Glance Home Screen Widget** & **Android Auto / Car Dock** media browsing for SomaFM Live Radio & Local Lossless files.
- **Full Customization & Persistence**:
  - **4 Distinct Player Card Styles**: *Obsidian Glass*, *Winamp Retro* (neon green LCD & beveled chassis), *Sony ES Gold* (brushed champagne hi-fi), and *OLED Stealth*.
  - **7 Color Themes**: *Dynamic Art* (luminance-lifted from cover art), *Spectral Mood*, *Cyber Neon*, *Deep Emerald*, *Midnight Vapor*, *Solar Flare*, and *Nordic Ice*.
  - **Immersive Auto-Hide HUD** (`Off` / `3s` / `5s` / `8s` / `15s`), **Compact Landscape Mode**, **Docked Split-Screen with draggable divider**, **Vibe Log & 14-Day Heatmap**, and **Local LAN Smart Lights** (WLED UDP / Govee / Philips Hue).

---

## 🖥️ VibeAmp Desktop (`v3.0.0 NEON`)

Built for **Windows 10/11** and **Linux (SteamOS / Bazzite / PipeWire)** with Electron + WebGL2 + Butterchurn:
- **True System Loopback Audio**: Windows **WASAPI Loopback** & Linux **PipeWire / PulseAudio** capture — visualizes *any* sound playing on your PC with zero virtual audio cables.
- **Native Media Integration**: Windows **SMTC** & Linux **MPRIS** real-time track metadata, high-res cover art, timeline scrubbing, and transport controls.
- **Obsidian Glass Side-Panel & Immersive Modes**: Designed to live permanently docked on an ultrawide/vertical side monitor or full-bleed across a second display.
- **Studio Suite**: 500+ MilkDrop 2 presets, custom WebGL2 shaders, 10-Band Parametric EQ, Synced LRCLIB Lyrics, Local Lossless Player, SomaFM Radio, Vibe Log analytics, and Local LAN Smart Lights.

> Deep technical documentation: [VIBEAMP_DOCUMENTATION.md](VIBEAMP_DOCUMENTATION.md) • [VIBEAMP_UI_DESIGN_SYSTEM.md](VIBEAMP_UI_DESIGN_SYSTEM.md) • [BAZZITE_LINUX_SETUP.md](BAZZITE_LINUX_SETUP.md)

---

## 🎧 Works With Your Favorite Music Apps

VibeAmp links automatically via native OS Media Sessions and system audio mix — **no login, no API keys, no account required**:

| Streaming | Hi-Res & Self-Hosted | Local & Radio |
|---|---|---|
| Spotify • YouTube Music • Apple Music • Amazon Music • SoundCloud • Deezer • Pandora | TIDAL • Qobuz • Plexamp • Bandcamp • Neutron • HiBy • USB Audio Player Pro | Built-in **FLAC/MP3 Folder Library** • Poweramp • VLC • Samsung Music • foobar2000 • **SomaFM Live Radio** • Pocket Casts • Podcast Addict |

---

## 🔒 Privacy Guarantee

> [!IMPORTANT]
> **VibeAmp is 100% local and on-device — zero recording, zero tracking, zero cloud accounts.**
> - **Never records audio**: Live audio frequencies (FFT/PCM) are read purely in memory to animate visualizers and immediately discarded.
> - **Never reads personal notifications**: Android Notification Access is used exclusively to bind `MediaSessionManager` for active music track titles, cover art, and play/skip buttons — all texts, emails, and personal alerts are completely ignored.
> - **Transparent in-app disclosures**: Every permission is explained in plain English *before* Android's system dialog appears.
> - **Local-only storage**: Settings, favorite presets, Vibe Log history, and your local music index never leave your device. Network access is used strictly for optional LRCLIB lyrics, SomaFM radio streams, and your own local Wi-Fi smart lights.

---

## 🛠️ Building from Source

### Desktop (Windows / Linux)
Requires **Node.js 18+**:
```bash
npm install
npm start            # Run locally in Electron
npm run dist         # Build portable Windows .exe -> dist/
npm run dist:linux   # Build Linux AppImage -> dist/
```

### Android (`android/`)
Requires **JDK 17–21** and **Android SDK (API 35, `minSdk = 33`)**:
```bash
cd android
./gradlew assembleDebug       # Debug APK
./gradlew assembleRelease     # R8-minified Release APK -> android/app/build/outputs/apk/release/
```
On Windows PowerShell:
```powershell
cd android
.\gradlew.bat assembleDebug assembleRelease
```

---

## 📦 Branches & Release Map

| Branch / Tag | Description |
|---|---|
| `main` / `release/android-3.1` / `v3.1.0-android` | **Latest**: VibeAmp Desktop v3.0 NEON + Native Android **v3.1.0** (First-Run Setup Wizard, App Auto-Discovery & SAF Local Music Library) |
| `release/android` / `v3.0.6-android-beta` | Native Android **v3.0** performance-audited beta baseline |
| `release/v3.0` / `v3.0.0` | Desktop **v3.0.0 NEON** (Hyper-Performance Pass + 10-Band EQ + WebGL2) |
| `release/v2.1` / `v2.1.0` | Preserved Desktop **v2.1.0** stable baseline |

---

<div align="center">

Made with obsession for music & visuals • Released under the [MIT License](LICENSE)

</div>
