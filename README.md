# VibeAmp

**Audiophile Audio Visualizer, 10-Band EQ & Obsidian Glass Media HUD for Desktop (Windows & Linux) and Native Android (Android 13–17).**

VibeAmp turns whatever you're listening to—Spotify, YouTube Music, Apple Music, Tidal, Plexamp, Poweramp, VLC, SomaFM Radio, or your own local FLAC/MP3 collection—into a zero-latency, hardware-accelerated visual experience with authentic **MilkDrop 2 (500+ classic Winamp presets)**, synchronized karaoke lyrics, and studio-grade audio tooling.

---

## Highlights

### Native Android App (`android/` — v3.1.0, Android 13+)
Built 100% natively in **Kotlin + Jetpack Compose + AGSL / WebGL2 + Media3**:
- **Zero-Fiddle First-Run Setup Wizard**: Auto-detects installed streaming apps (via Play-Store-compliant `<queries>`), walks through one-time Audio & Media Sync with live checkmarks, and optionally indexes your local Music folder via Storage Access Framework (`OpenDocumentTree`).
- **Curated Visualizer Suite**:
  - **MilkDrop 2**: Authentic Butterchurn WebGL2 engine with 500+ Winamp presets, search, persistent favorites, shuffle toggle, preset lock, and auto-cycle timer.
  - **Art**: Unified Album Art stage with a 1-tap toggle between **Halo Ring** (64-bar mirrored radial spectrum, beat shockwaves, pulsing circular art) and **Classic Art**.
  - **Aurora**: 6 layered volumetric Northern Lights silk ribbons sculpted by live FFT bands.
  - **Spectrum**: 24-band Studio LED analyzer with peak hold caps and glass floor reflection.
  - **Scope**: Rising-edge trigger-locked CRT Oscilloscope with phosphor persistence.
  - **Lyrics**: Auto-scrolling synced karaoke lyrics via LRCLIB with tap-to-seek.
- **System-Wide Audio & Media Modes**:
  - Works out of the box with Spotify, YouTube Music, Apple Music, Tidal, Amazon Music, SoundCloud, Plexamp, Poweramp, VLC, Podcasts, and more.
  - Built-in **10-Band Audiophile EQ** (`DynamicsProcessing` DSP) with 3-Band toggle & studio presets.
  - **Local Music Folder Library** (FLAC / MP3 / WAV / M4A / OGG / OPUS with embedded album art) & **SomaFM Live Radio** with Android Auto support.
  - **Live Wallpaper** (Home & Lock Screen), **Charging Stand / Screen Saver** (`DreamService` with OLED burn-in drift), **Android Picture-in-Picture (PiP)**, and **Jetpack Glance Home Widget**.
  - **4 Player Card Styles** (*Obsidian Glass*, *Winamp Retro*, *Sony ES Gold*, *OLED Stealth*), **7 Color Themes**, **Immersive Auto-Hide HUD**, **Compact Landscape Mode**, and **Local LAN Smart Lights** (WLED / Govee / Hue).

### Desktop App (`src/` — v3.0.0 NEON, Windows & Linux)
Built on **Electron + WebGL2 + Butterchurn + WASAPI / PipeWire System Loopback**:
- Real-time system audio loopback (Windows WASAPI / Linux PipeWire) with SMTC & MPRIS media integration.
- Full MilkDrop 2 preset suite, custom WebGL2 shaders, 10-Band EQ, Synced Lyrics, Local Lossless Player, SomaFM Radio, Vibe Log analytics, and Smart Lights bridge.
- See [VIBEAMP_DOCUMENTATION.md](VIBEAMP_DOCUMENTATION.md), [VIBEAMP_UI_DESIGN_SYSTEM.md](VIBEAMP_UI_DESIGN_SYSTEM.md), and [BAZZITE_LINUX_SETUP.md](BAZZITE_LINUX_SETUP.md) for deep technical docs.

---

## Privacy Guarantee

VibeAmp is **100% local and on-device**:
- **Zero audio recording** — audio frequencies are analyzed purely in memory to drive visualizers and discarded immediately.
- **Zero message/notification reading** — Android Notification Access is used strictly to bind `MediaSessionManager` for active music track metadata, album art, and play/skip controls; all personal alerts are ignored.
- **Zero telemetry or cloud accounts** — preferences, favorites, Vibe Log history, and local music indexes stay exclusively on your device. (Network access is used only for optional LRCLIB lyrics lookups, SomaFM radio streams, and your own local Wi-Fi smart lights.)

---

## Building from Source

### Desktop (Windows / Linux)
Requires **Node.js 18+**:
```bash
npm install
npm start            # Run locally in Electron
npm run dist         # Build portable Windows .exe
npm run dist:linux   # Build Linux AppImage
```

### Android (`android/`)
Requires **JDK 17–21** and **Android SDK (API 35, minSdk 33)**:
```bash
cd android
./gradlew assembleDebug       # Debug APK
./gradlew assembleRelease     # Minified Release APK -> android/app/build/outputs/apk/release/
```
On Windows PowerShell:
```powershell
cd android
.\gradlew.bat assembleDebug assembleRelease
```

---

## Branches & Release Map

| Branch / Tag | Contents |
|---|---|
| `main` / `v2.1.0` | Stable Desktop **v2.1.0** baseline (preserved for rollback) |
| `release/v3.0` / `v3.0.0` | Desktop **v3.0.0 NEON** (Hyper-Performance Pass + 10-Band EQ + WebGL2) |
| `release/android` / `v3.0.6-android-beta` | Native Android **v3.0** Beta (performance-audited baseline) |
| `release/android-3.1` / `v3.1.0-android` | Native Android **v3.1.0** (First-Run Setup Wizard, App Auto-Discovery & SAF Local Music Library) |

---

## License

Released under the [MIT License](LICENSE).
