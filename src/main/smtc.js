const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');
const { EventEmitter } = require('events');

/**
 * VibeAmp v3.0 • Ultra-Lean Cross-Platform Media Bridge
 * - Windows: Dirty-checked WinRT SMTC PowerShell worker with stdin command pipe & timeline sync
 * - Linux: MPRIS2 via playerctl streaming follower + position/seek support
 */
class MediaBridge extends EventEmitter {
  constructor() {
    super();
    this.workerProcess = null;
    this.currentTrack = null;
    this.activeSessions = [];
    this.preferredApp = '';
    this.isRunning = false;
    this.buffer = '';
    this.reconnectTimer = null;
    this.linuxPositionTimer = null;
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
  // WINDOWS SMTC (Dirty-Checked WinRT Worker + Stdin Command Pipe)
  // ==========================================
  startWindowsSMTC() {
    try {
      const userDataDir = app ? app.getPath('userData') : path.join(__dirname, '../../');
      if (!fs.existsSync(userDataDir)) {
        fs.mkdirSync(userDataDir, { recursive: true });
      }

      const scriptDestPath = path.join(userDataDir, 'smtc-worker.ps1');
      const sourceScriptPath = path.join(__dirname, 'smtc-worker.ps1');

      if (fs.existsSync(sourceScriptPath)) {
        const scriptContent = fs.readFileSync(sourceScriptPath, 'utf8');
        if (scriptContent) {
          fs.writeFileSync(scriptDestPath, scriptContent, 'utf8');
        }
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
        this.buffer = lines.pop();

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('{')) continue;
          try {
            const parsed = JSON.parse(trimmed);
            if (Array.isArray(parsed.sessions)) {
              this.activeSessions = parsed.sessions;
            }

            if (parsed.type === 'track_update') {
              parsed.receivedAt = Date.now();
              this.currentTrack = parsed;
              this.emit('track', parsed);
            } else if (parsed.type === 'timeline_update') {
              if (this.currentTrack) {
                this.currentTrack.status = parsed.status || this.currentTrack.status;
                this.currentTrack.position = typeof parsed.position === 'number' ? parsed.position : this.currentTrack.position;
                this.currentTrack.duration = typeof parsed.duration === 'number' ? parsed.duration : this.currentTrack.duration;
                this.currentTrack.receivedAt = Date.now();
              }
              this.emit('timeline', {
                status: parsed.status,
                position: parsed.position || 0,
                duration: parsed.duration || 0,
                sessions: this.activeSessions,
                receivedAt: Date.now()
              });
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
        this.workerProcess = null;
        if (this.isRunning) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => this.startWindowsSMTC(), 2500);
        }
      });

      if (this.preferredApp) {
        this.writeWorkerStdin(`prefer:${this.preferredApp}`);
      }
    } catch (e) {
      console.error('Failed to spawn SMTC PowerShell process:', e);
    }
  }

  writeWorkerStdin(cmd) {
    if (this.workerProcess && this.workerProcess.stdin && !this.workerProcess.stdin.destroyed) {
      try {
        this.workerProcess.stdin.write(`${cmd}\n`);
        return true;
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  // ==========================================
  // LINUX MPRIS (playerctl streaming follower + timeline)
  // ==========================================
  startLinuxMPRIS() {
    this.pollLinuxMPRIS();
  }

  pollLinuxMPRIS() {
    if (!this.isRunning) return;

    // Format: status \t playerName \t title \t artist \t album \t artUrl \t lengthUs
    const format = '{{status}}\t{{playerName}}\t{{title}}\t{{artist}}\t{{album}}\t{{mpris:artUrl}}\t{{mpris:length}}';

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
            const lengthUs = parseInt(parts[6] || '0', 10) || 0;
            const durationSec = lengthUs > 0 ? Math.round((lengthUs / 1000000) * 100) / 100 : 0;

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
                position: 0,
                duration: durationSec,
                sessions: [playerName.trim()],
                receivedAt: Date.now(),
                hasThumbnail: !!thumbnail,
                thumbnail: thumbnail
              };
              this.currentTrack = track;
              this.emit('track', track);
              this.fetchLinuxPosition();
            } else {
              this.currentTrack = null;
              this.emit('no-track');
            }
          }
        }
      });

      this.workerProcess.stderr.on('data', () => {});

      this.workerProcess.on('error', (err) => {
        if (err.code === 'ENOENT') {
          console.warn('[MediaBridge] "playerctl" not found. Install playerctl for Linux MPRIS support.');
        }
      });

      this.workerProcess.on('exit', () => {
        if (this.isRunning) {
          if (this.currentTrack) {
            this.currentTrack = null;
            this.emit('no-track');
          }
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => this.pollLinuxMPRIS(), 2000);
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

  fetchLinuxPosition() {
    if (process.platform !== 'linux') return;
    try {
      const p = spawn('playerctl', ['position'], { stdio: ['ignore', 'pipe', 'ignore'] });
      let out = '';
      p.stdout.on('data', d => { out += d.toString(); });
      p.on('close', () => {
        const pos = parseFloat(out.trim());
        if (!isNaN(pos) && this.currentTrack) {
          this.currentTrack.position = pos;
          this.currentTrack.receivedAt = Date.now();
          this.emit('timeline', {
            status: this.currentTrack.status,
            position: pos,
            duration: this.currentTrack.duration || 0,
            receivedAt: Date.now()
          });
        }
      });
    } catch (e) {}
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
      } catch (e) {}
    }
    return cleanUrl;
  }

  setPreferredApp(appFilter = '') {
    this.preferredApp = String(appFilter || '').trim().toLowerCase();
    if (process.platform === 'win32') {
      this.writeWorkerStdin(`prefer:${this.preferredApp}`);
    }
    return this.preferredApp;
  }

  getActiveSessions() {
    return this.activeSessions || [];
  }

  async seek(seconds) {
    const sec = Math.max(0, Number(seconds) || 0);
    if (process.platform === 'win32') {
      return this.writeWorkerStdin(`seek:${sec.toFixed(2)}`);
    } else if (process.platform === 'linux') {
      try {
        spawn('playerctl', ['position', String(sec.toFixed(2))], { stdio: 'ignore' });
        return true;
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  async sendCommand(action) {
    const act = (action || '').toLowerCase();

    if (process.platform === 'win32') {
      if (['play', 'pause', 'toggle', 'next', 'previous'].includes(act)) {
        // Instant (<20ms) stdin pipe to persistent worker — zero powershell.exe spawning!
        return this.writeWorkerStdin(act);
      }
      return false;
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
        return false;
      }
    }

    return false;
  }

  stop() {
    this.isRunning = false;
    clearTimeout(this.reconnectTimer);
    clearInterval(this.linuxPositionTimer);
    if (this.workerProcess) {
      try {
        if (this.workerProcess.stdin && !this.workerProcess.stdin.destroyed) {
          this.workerProcess.stdin.end();
        }
        this.workerProcess.kill();
      } catch {}
      this.workerProcess = null;
    }
  }
}

module.exports = new MediaBridge();
