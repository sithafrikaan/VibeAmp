/**
 * VibeAmp • Lightweight Zero-Dependency Discord Rich Presence (RPC) Client
 * Uses native Windows named pipe IPC (\\\\?\\pipe\\discord-ipc-0) with built-in privacy guardrails.
 */
const net = require('net');
const EventEmitter = require('events');

class DiscordRPC extends EventEmitter {
  constructor(clientId = '123456789012345678') { // Standard or generic client ID
    super();
    this.clientId = clientId;
    this.socket = null;
    this.isConnected = false;
    this.isEnabled = false;
    this.isGhostMode = false;
    this.whitelistOnly = true;

    this.approvedApps = [
      'spotify',
      'apple music',
      'tidal',
      'vlc',
      'foobar2000',
      'musicbee',
      'aimp',
      'itunes',
      'winamp',
      'qobuz',
      'deezer'
    ];

    this.currentActivity = null;
  }

  setSettings({ isEnabled, isGhostMode, whitelistOnly }) {
    if (isEnabled !== undefined) this.isEnabled = isEnabled;
    if (isGhostMode !== undefined) this.isGhostMode = isGhostMode;
    if (whitelistOnly !== undefined) this.whitelistOnly = whitelistOnly;

    if (!this.isEnabled || this.isGhostMode) {
      this.clearActivity();
    }
  }

  connect() {
    if (this.socket || !this.isEnabled) return;

    for (let i = 0; i < 10; i++) {
      const pipePath = `\\\\?\\pipe\\discord-ipc-${i}`;
      try {
        const socket = net.createConnection(pipePath, () => {
          this.socket = socket;
          this.isConnected = true;
          this.sendHandshake();
        });

        socket.on('error', () => {
          this.disconnect();
        });

        socket.on('close', () => {
          this.disconnect();
        });

        break;
      } catch (e) {}
    }
  }

  sendHandshake() {
    if (!this.socket) return;
    const payload = JSON.stringify({ v: 1, client_id: this.clientId });
    this.sendRaw(0, payload);
  }

  sendRaw(op, data) {
    if (!this.socket || !this.isConnected) return;
    const json = Buffer.from(data);
    const header = Buffer.alloc(8);
    header.writeInt32LE(op, 0);
    header.writeInt32LE(json.length, 4);
    this.socket.write(Buffer.concat([header, json]));
  }

  updateTrack(track) {
    if (!this.isEnabled || this.isGhostMode) {
      this.clearActivity();
      return;
    }

    if (!track || !track.title) {
      this.clearActivity();
      return;
    }

    // Privacy Guardrail: Filter out browser streams or games if whitelistOnly is active
    if (this.whitelistOnly && track.sourceApp) {
      const src = track.sourceApp.toLowerCase();
      const isApproved = this.approvedApps.some(app => src.includes(app));
      if (!isApproved) {
        // Suppress private browser/stream audio
        this.clearActivity();
        return;
      }
    }

    if (!this.isConnected) {
      this.connect();
    }

    const payload = JSON.stringify({
      cmd: 'SET_ACTIVITY',
      args: {
        pid: process.pid,
        activity: {
          details: track.title.slice(0, 128),
          state: (track.artist || 'Listening on VibeAmp').slice(0, 128),
          timestamps: { start: Math.floor(Date.now() / 1000) },
          assets: {
            large_image: 'vibeamp_icon',
            large_text: 'VibeAmp • Visualizer Dock'
          }
        }
      },
      nonce: String(Date.now())
    });

    this.sendRaw(1, payload);
  }

  clearActivity() {
    if (!this.isConnected || !this.socket) return;
    const payload = JSON.stringify({
      cmd: 'SET_ACTIVITY',
      args: { pid: process.pid, activity: null },
      nonce: String(Date.now())
    });
    this.sendRaw(1, payload);
  }

  disconnect() {
    if (this.socket) {
      try { this.socket.destroy(); } catch {}
      this.socket = null;
    }
    this.isConnected = false;
  }
}

module.exports = DiscordRPC;
