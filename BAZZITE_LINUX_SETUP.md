# VibeAmp • Bazzite Linux Setup & User Guide

> **Audiophile Desktop Audio Visualizer & Media HUD on Bazzite Linux**  
> *Native Wayland, PipeWire Audio Capture, and MPRIS2 Media Integration*

---

## 1. Quick Start: Running the Prebuilt Standalone Linux Release

A standalone native Linux x64 package is pre-compiled and ready in the repository:

📦 **Archive**: `releases/VibeAmp_v2.1_linux_x64.tar.gz` (105 MB)

### Step 1: Extract the Archive
Open terminal on your Bazzite machine (or inside Ptyxis / Konsole):
```bash
# Extract the tarball
tar -xzf VibeAmp_v2.1_linux_x64.tar.gz

# Enter directory
cd vibeamp-2.1.0/   # or linux-unpacked/
```

### Step 2: Ensure Executable Permissions & Launch
```bash
chmod +x vibeamp
./vibeamp
```

---

## 2. Desktop Mode & Wayland Optimizations

Bazzite runs **Wayland** by default on both KDE Plasma and GNOME editions. VibeAmp automatically enables Chromium Wayland and PipeWire WebRTC capturers.

If you want to pass explicit Wayland flags or customize the launcher:

```bash
# Launch with native Wayland windowing
./vibeamp --ozone-platform=wayland --enable-features=WebRTCPipeWireCapturer

# Or if you prefer XWayland (for classic window positioning/snapping)
./vibeamp --ozone-platform=x11
```

---

## 3. System Audio Capture on PipeWire

Bazzite uses **PipeWire** and **WirePlumber** for system-wide low-latency audio.

1. When VibeAmp launches, it requests loopback audio through the **XDG Desktop Portal**.
2. A system prompt will appear: **"Share screen or window audio"**.
3. Select your screen or audio output, and check **"Include audio"**.
4. The visualizers, VU meters, and spectrum analyzer will immediately begin reacting to your system audio (Spotify, Steam games, YouTube, VLC, browser, etc.).

> **Tip**: If you prefer direct microphone or line-in input, click `⚙` (Settings) > **Layouts & Audio** > choose **Microphone / Line-In**.

---

## 4. Media Tracking & Controls (MPRIS2)

On Bazzite Linux, VibeAmp connects to the **MPRIS2 (Media Player Remote Interfacing Specification)** D-Bus protocol.

* **Supported Players**: Spotify, Firefox, Chrome/Brave, VLC, Amberol, MPV, Rhythmbox, Strawberry, Cider, and any MPRIS2-compliant player.
* **Metadata Sync**: Song title, artist, album, album artwork, and play/pause status are automatically displayed in the Media HUD.
* **Transport Controls**: The Play/Pause, Next, and Previous buttons in VibeAmp control your active Linux media player via `playerctl`.

> **Note**: Bazzite includes `playerctl` out-of-the-box. If missing in a minimal custom container, install it with:
> ```bash
> ujust install-playerctl
> # or in Fedora / Distrobox:
> sudo dnf install -y playerctl
> ```

---

## 5. Adding VibeAmp to Steam / Steam Deck Gaming Mode

Because Bazzite is built for gaming and handhelds, you can easily run VibeAmp alongside your games or in Steam Big Picture:

### In Desktop Mode:
1. Open **Steam**.
2. Click **Games** > **Add a Non-Steam Game to My Library...**
3. Click **Browse** and select `vibeamp` from your extracted folder.
4. Right-click **VibeAmp** in Steam > **Properties**:
   * **Target**: `"/path/to/vibeamp"`
   * **Start In**: `"/path/to/extracted/folder"`
   * **Launch Options**: `--ozone-platform=wayland --enable-features=WebRTCPipeWireCapturer`
5. Set custom icon from `build/icon.png`.

---

## 6. Building Directly on Bazzite (AppImage / Source)

If you have the source repository on your Bazzite machine:

### Running from Source:
```bash
# Inside Bazzite or Distrobox:
npm install
npm start
```

### Packaging a Single-File AppImage:
```bash
npm run dist:linux
# Generates: dist/VibeAmp.AppImage
```

You can move `VibeAmp.AppImage` into `~/Applications/` and launch it directly or manage it with **Gear Lever** on Bazzite.

---
*VibeAmp • Audiophile Desktop Audio Visualizer • Linux & Bazzite Ready*
