/**
 * VibeAmp v3.0 • Local LAN Smart Lighting Bridge (Zero External Dependencies)
 * Streams live UltraBlur RGB + Bass brightness pulses over local network to:
 *  - WLED (UDP WARLS/DRGB port 21324 or HTTP JSON API)
 *  - Govee LAN Control (UDP port 4003 JSON command)
 *  - Philips Hue (Local Bridge HTTP PUT)
 * 100% local LAN, zero cloud telemetry, zero CPU overhead when disabled.
 */
const dgram = require('dgram');
const http = require('http');

class SmartLightsBridge {
  constructor() {
    this.config = {
      enabled: false,
      protocol: 'wled', // 'wled' | 'govee' | 'hue'
      host: '',
      port: 21324,
      hueApiKey: '',
      hueGroupId: '1',
      brightness: 0.85,
      bassReactivity: 0.5
    };
    this.udpSocket = null;
    this.lastSendTime = 0;
    this.minIntervalMs = 66; // ~15 FPS LAN throttle
    this.lastR = -1;
    this.lastG = -1;
    this.lastB = -1;
    this.lastBri = -1;
  }

  setConfig(nextConfig = {}) {
    this.config = { ...this.config, ...nextConfig };
    if (!this.config.enabled) {
      this.close();
    } else if (!this.udpSocket && (this.config.protocol === 'wled' || this.config.protocol === 'govee')) {
      try {
        this.udpSocket = dgram.createSocket('udp4');
        this.udpSocket.on('error', () => {});
      } catch (e) {}
    }
    return this.config;
  }

  pushColor({ r = 255, g = 94, b = 58, bass = 0 }) {
    if (!this.config.enabled || !this.config.host) return;
    const now = Date.now();
    if (now - this.lastSendTime < this.minIntervalMs) return;

    const baseBri = Math.max(0.08, Math.min(1.0, this.config.brightness || 0.85));
    const react = Math.max(0, Math.min(1.0, this.config.bassReactivity || 0.5));
    const dynBri = Math.min(1.0, baseBri * (1.0 - react * 0.45 + Math.min(1, bass) * react * 0.65));

    const rr = Math.max(0, Math.min(255, Math.round(r * dynBri)));
    const gg = Math.max(0, Math.min(255, Math.round(g * dynBri)));
    const bb = Math.max(0, Math.min(255, Math.round(b * dynBri)));
    const bri255 = Math.max(1, Math.min(254, Math.round(dynBri * 254)));

    // Dirty check to skip redundant LAN packets
    if (
      Math.abs(rr - this.lastR) < 3 &&
      Math.abs(gg - this.lastG) < 3 &&
      Math.abs(bb - this.lastB) < 3 &&
      Math.abs(bri255 - this.lastBri) < 4
    ) {
      return;
    }

    this.lastSendTime = now;
    this.lastR = rr;
    this.lastG = gg;
    this.lastB = bb;
    this.lastBri = bri255;

    const host = this.config.host.trim();
    if (!host) return;

    try {
      if (this.config.protocol === 'wled') {
        this.sendWLED(host, Number(this.config.port) || 21324, rr, gg, bb);
      } else if (this.config.protocol === 'govee') {
        this.sendGovee(host, Number(this.config.port) || 4003, rr, gg, bb, Math.round(dynBri * 100));
      } else if (this.config.protocol === 'hue') {
        this.sendHue(host, this.config.hueApiKey, this.config.hueGroupId || '1', rr, gg, bb, bri255);
      }
    } catch (e) {}
  }

  sendWLED(host, port, r, g, b) {
    if (!this.udpSocket) {
      this.udpSocket = dgram.createSocket('udp4');
      this.udpSocket.on('error', () => {});
    }
    // WLED DNRGB/DRGB simple solid color packet via UDP Realtime (protocol 2 = DRGB, timeout 2s)
    // Broadcast 60 LEDs with same color (fast 182-byte UDP datagram, zero TCP overhead)
    const ledCount = 60;
    const buf = Buffer.alloc(2 + ledCount * 3);
    buf[0] = 2; // DRGB
    buf[1] = 2; // 2 sec timeout back to normal WLED mode
    for (let i = 0; i < ledCount; i++) {
      const off = 2 + i * 3;
      buf[off] = r;
      buf[off + 1] = g;
      buf[off + 2] = b;
    }
    this.udpSocket.send(buf, port, host, () => {});
  }

  sendGovee(host, port, r, g, b, briPct) {
    if (!this.udpSocket) {
      this.udpSocket = dgram.createSocket('udp4');
      this.udpSocket.on('error', () => {});
    }
    const payload = Buffer.from(JSON.stringify({
      msg: {
        cmd: 'colorwc',
        data: {
          color: { r, g, b },
          colorTemInKelvin: 0
        }
      }
    }));
    this.udpSocket.send(payload, port, host, () => {});
  }

  sendHue(host, apiKey, groupId, r, g, b, bri) {
    if (!apiKey) return;
    // Convert RGB -> CIE xy
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const X = rn * 0.664511 + gn * 0.154324 + bn * 0.162028;
    const Y = rn * 0.283881 + gn * 0.668433 + bn * 0.047685;
    const Z = rn * 0.000088 + gn * 0.072310 + bn * 0.986039;
    const sum = X + Y + Z || 1;
    const x = +(X / sum).toFixed(4);
    const y = +(Y / sum).toFixed(4);

    const body = JSON.stringify({ on: true, bri, xy: [x, y], transitiontime: 1 });
    const req = http.request({
      hostname: host,
      port: 80,
      path: `/api/${encodeURIComponent(apiKey)}/groups/${encodeURIComponent(groupId)}/action`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      },
      timeout: 400
    }, (res) => res.resume());
    req.on('error', () => {});
    req.write(body);
    req.end();
  }

  testPulse() {
    const prev = this.config.enabled;
    this.config.enabled = true;
    this.lastSendTime = 0;
    this.lastR = -1;
    this.pushColor({ r: 5, g: 217, b: 232, bass: 1.0 });
    this.config.enabled = prev;
    return true;
  }

  close() {
    if (this.udpSocket) {
      try { this.udpSocket.close(); } catch (e) {}
      this.udpSocket = null;
    }
  }
}

module.exports = SmartLightsBridge;
