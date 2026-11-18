const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');
const { EventEmitter } = require('events');

/**
 * Cross-Platform Media Bridge
 * - Windows: Windows Media Transport Controls (SMTC) via WinRT PowerShell worker
 * - Linux: MPRIS2 via playerctl streaming follower and D-Bus integration
 */
class MediaBridge extends EventEmitter {
  constructor() {
    super();
    this.workerProcess = null;
    this.currentTrack = null;
    this.isRunning = false;
    this.buffer = '';
    this.reconnectTimer = null;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;

    if (process.platform === 'win32') {
      this.startWindowsSMTC();
    } else if (process.platform === 'linux') {
      this.startLinuxMPRIS();
    } else {
      console.log('[MediaBridge] Media tracking active (Windows SMTC / Linux MPRIS).');
    }
  }

  // ==========================================
  // WINDOWS SMTC (WinRT via PowerShell)
  // ==========================================
  startWindowsSMTC() {
    try {
      const userDataDir = app ? app.getPath('userData') : path.join(__dirname, '../../');
      if (!fs.existsSync(userDataDir)) {
        fs.mkdirSync(userDataDir, { recursive: true });
      }

      const scriptDestPath = path.join(userDataDir, 'smtc-worker.ps1');
      const sourceScriptPath = path.join(__dirname, 'smtc-worker.ps1');

      let scriptContent = '';
      if (fs.existsSync(sourceScriptPath)) {
        scriptContent = fs.readFileSync(sourceScriptPath, 'utf8');
      }

      if (scriptContent) {
        fs.writeFileSync(scriptDestPath, scriptContent, 'utf8');
      }

      const targetScript = fs.existsSync(scriptDestPath) ? scriptDestPath : sourceScriptPath;

      this.workerProcess = spawn('powershell.exe', [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        targetScript
      ], {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe']
      });

      this.workerProcess.stdout.setEncoding('utf8');
      this.workerProcess.stdout.on('data', (data) => {
        this.buffer += data;
        const lines = this.buffer.split('\n');
        this.buffer = lines.pop(); // keep partial trailing line

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('{')) continue;
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.type === 'track_update') {
              this.currentTrack = parsed;
              this.emit('track', parsed);
            } else if (parsed.type === 'no_session') {
              this.currentTrack = null;
              this.emit('no-track');
            }
          } catch (err) {
            // Ignore non-json lines
          }
        }
      });

      this.workerProcess.stderr.on('data', (err) => {
        console.error('SMTC PowerShell stderr:', err.toString());
      });

      this.workerProcess.on('exit', () => {
        this.isRunning = false;
      });
    } catch (e) {
      console.error('Failed to spawn SMTC PowerShell process:', e);
    }
  }

  // ==========================================
  // LINUX MPRIS (playerctl streaming follower)
  // ==========================================
  startLinuxMPRIS() {
    this.pollLinuxMPRIS();
  }

  pollLinuxMPRIS() {
    if (!this.isRunning) return;

    // Format: status \t playerName \t title \t artist \t album \t artUrl
    const format = '{{status}}\t{{playerName}}\t{{title}}\t{{artist}}\t{{album}}\t{{mpris:artUrl}}';

    try {
      this.workerProcess = spawn('playerctl', ['metadata', '--format', format, '--follow'], {
        stdio: ['ignore', 'pipe', 'pipe']
      });

      this.workerProcess.stdout.setEncoding('utf8');
      this.workerProcess.stdout.on('data', (data) => {
        const lines = data.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const parts = trimmed.split('\t');
          if (parts.length >= 4) {
            const status = parts[0] || 'Playing';
            const playerName = parts[1] || 'Media Player';
            const title = parts[2] || '';
            const artist = parts[3] || '';
            const album = parts[4] || '';
            const rawArt = parts[5] || '';

            if (title || artist) {
              const thumbnail = this.resolveLinuxArtUrl(rawArt);
              const track = {
                type: 'track_update',
                title: title.trim(),
                artist: artist.trim(),
                albumTitle: album.trim(),
                albumArtist: artist.trim(),
                genres: '',
                trackNumber: 1,
                status: status.trim().toLowerCase() === 'paused' ? 'Paused' : 'Playing',
                sourceApp: playerName.trim(),
                hasThumbnail: !!thumbnail,
                thumbnail: thumbnail
              };
              this.currentTrack = track;
              this.emit('track', track);
            } else {
              this.currentTrack = null;
              this.emit('no-track');
            }
          }
        }
      });

      this.workerProcess.stderr.on('data', () => {
        // Catch "No players found" without crashing
      });

      this.workerProcess.on('error', (err) => {
        if (err.code === 'ENOENT') {
          console.warn('[MediaBridge] "playerctl" command not found. On Bazzite/Linux, install playerctl or run via Flatpak/AppImage.');
        }
      });

      this.workerProcess.on('exit', () => {
        // Player closed or no player active; emit no-track and retry
        if (this.isRunning) {
          if (this.currentTrack) {
            this.currentTrack = null;
            this.emit('no-track');
          }
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            this.pollLinuxMPRIS();
          }, 2000);
        }
      });
    } catch (e) {
      console.warn('Failed to start playerctl stream on Linux:', e);
      if (this.isRunning) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => this.pollLinuxMPRIS(), 3000);
      }
    }
  }

  resolveLinuxArtUrl(artUrl) {
    if (!artUrl) return '';
    const cleanUrl = artUrl.trim();
    if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://') || cleanUrl.startsWith('data:')) {
      return cleanUrl;
    }
    if (cleanUrl.startsWith('file://')) {
      try {
        const filePath = decodeURIComponent(cleanUrl.replace(/^file:\/\//, ''));
        if (fs.existsSync(filePath)) {
          const ext = path.extname(filePath).toLowerCase().replace('.', '') || 'jpeg';
          const mime = (ext === 'png') ? 'image/png' : (ext === 'webp') ? 'image/webp' : 'image/jpeg';
          const buffer = fs.readFileSync(filePath);
          return `data:${mime};base64,${buffer.toString('base64')}`;
        }
      } catch (e) {
        console.warn('Failed to read local album art:', e);
      }
    }
    return cleanUrl;
  }

  async sendCommand(action) {
    const act = (action || '').toLowerCase();

    if (process.platform === 'win32') {
      const actionMap = {
        play: 'TryPlayAsync',
        pause: 'TryPauseAsync',
        toggle: 'TryTogglePlayPauseAsync',
        next: 'TrySkipNextAsync',
        previous: 'TrySkipPreviousAsync'
      };

      const method = actionMap[act];
      if (!method) return false;

      const cmdScript = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' }
Function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(500) | Out-Null
    $netTask.Result
}
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media, ContentType = WindowsRuntime] | Out-Null
try {
    $asyncOp = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()
    $manager = Await $asyncOp ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
    $sessions = $manager.GetSessions()
    $session = $null
    if ($sessions.Count -gt 0) {
        foreach ($s in $sessions) {
            if ($s.SourceAppUserModelId -like "*spotify*") {
                $session = $s
                break
            }
        }
        if ($null -eq $session) { $session = $sessions[0] }
    }
    if ($session -ne $null) {
        $task = $session.${method}()
        $task.GetAwaiter().GetResult() | Out-Null
    }
} catch {}
`;

      spawn('powershell.exe', [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        cmdScript
      ], { windowsHide: true });

      return true;
    } else if (process.platform === 'linux') {
      const linuxActionMap = {
        play: 'play',
        pause: 'pause',
        toggle: 'play-pause',
        next: 'next',
        previous: 'previous'
      };
      const cmd = linuxActionMap[act] || 'play-pause';
      try {
        spawn('playerctl', [cmd], { stdio: 'ignore' });
        return true;
      } catch (err) {
        console.warn('Failed to send playerctl command:', err);
        return false;
      }
    }

    return false;
  }

  stop() {
    this.isRunning = false;
    clearTimeout(this.reconnectTimer);
    if (this.workerProcess) {
      try {
        this.workerProcess.kill();
      } catch {}
      this.workerProcess = null;
    }
  }
}

module.exports = new MediaBridge();
