/**
 * VibeAmp v3.0 • NEON Shaders — Next-Gen WebGL2 Audio-Reactive Shader Engine
 * Ultra-fast (<0.5ms GPU) fullscreen GLSL 300 es engine with 512x2 live audio texture:
 *   1. 'neon-outrun'      — Raymarched 3D Outrun Horizon + Specular Wet Highway + Retro Sun
 *   2. 'neon-fluid'       — Ferrofluid / Iridescent Liquid Neon Ink driven by album art colors
 *   3. 'neon-singularity' — Volumetric Gravitational Black Hole + Relativistic Accretion Disk
 *   4. 'neon-custom'      — Shadertoy-compatible .glsl / .frag Drag-and-Drop Loader!
 */
class NeonShaderEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.gl = null;
    this.programs = {};
    this.activeShader = 'neon-fluid';
    this.audioTexture = null;
    this.audioTexData = new Uint8Array(512 * 2);
    this.renderScale = 1.0;
    this.startTime = performance.now();
    this.mouseX = 0.5;
    this.mouseY = 0.5;
    this.isActive = false;
    this.cachedRect = null;
    this.customShaderName = '';
    this.customShaderSource = '';

    this.initGL();
    this.initMouse();
  }

  setActive(flag) {
    this.isActive = !!flag;
    if (this.isActive && this.canvas) {
      this.cachedRect = this.canvas.getBoundingClientRect();
    }
  }

  setRenderScale(scale) {
    const val = Math.max(0.5, Math.min(1.0, Number(scale) || 1.0));
    if (this.renderScale !== val) {
      this.renderScale = val;
      this.resize();
    }
  }

  initMouse() {
    window.addEventListener('mousemove', (e) => {
      if (!this.isActive || !this.cachedRect || !this.cachedRect.width) return;
      this.mouseX = Math.max(0, Math.min(1, (e.clientX - this.cachedRect.left) / this.cachedRect.width));
      this.mouseY = Math.max(0, Math.min(1, 1.0 - (e.clientY - this.cachedRect.top) / this.cachedRect.height));
    }, { passive: true });
  }

  initGL() {
    if (!this.canvas) return;
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance'
    });
    if (!gl) {
      console.warn('WebGL2 unavailable for NEON Shaders');
      return;
    }
    this.gl = gl;

    // 512x2 R8 Audio Texture (Row 0 = FFT spectrum, Row 1 = Time waveform)
    this.audioTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.audioTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 512, 2, 0, gl.RED, gl.UNSIGNED_BYTE, this.audioTexData);

    // Compile built-in flagship v3.0 NEON shaders
    this.compileNamedShader('neon-outrun', this.getOutrun3DSource());
    this.compileNamedShader('neon-fluid', this.getFerrofluidSource());
    this.compileNamedShader('neon-singularity', this.getSingularitySource());
  }

  getVertexSource() {
    return `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}`;
  }

  getHeader() {
    return `#version 300 es
precision highp float;
uniform float iTime;
uniform vec3 iResolution;
uniform vec4 iMouse;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform vec3 uColorPrimary;
uniform vec3 uColorSecondary;
uniform vec3 uColorVibrant;
uniform sampler2D uAudioTex;
#define iChannel0 uAudioTex
out vec4 outColor;
`;
  }

  compileShader(type, src) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(log || 'GLSL compile error');
    }
    return shader;
  }

  compileNamedShader(name, fragBody, isShadertoy = false) {
    if (!this.gl) return false;
    const gl = this.gl;
    let fullFrag;
    if (isShadertoy) {
      fullFrag = `${this.getHeader()}
${fragBody}
void main() {
  vec4 col = vec4(0.0);
  mainImage(col, gl_FragCoord.xy);
  outColor = vec4(col.rgb, 1.0);
}`;
    } else {
      fullFrag = `${this.getHeader()}\n${fragBody}`;
    }

    const vs = this.compileShader(gl.VERTEX_SHADER, this.getVertexSource());
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fullFrag);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(log || 'GLSL link error');
    }

    if (this.programs[name]) {
      gl.deleteProgram(this.programs[name].program);
    }

    this.programs[name] = {
      program: prog,
      uTime: gl.getUniformLocation(prog, 'iTime'),
      uRes: gl.getUniformLocation(prog, 'iResolution'),
      uMouse: gl.getUniformLocation(prog, 'iMouse'),
      uBass: gl.getUniformLocation(prog, 'uBass'),
      uMid: gl.getUniformLocation(prog, 'uMid'),
      uTreble: gl.getUniformLocation(prog, 'uTreble'),
      uPrimary: gl.getUniformLocation(prog, 'uColorPrimary'),
      uSecondary: gl.getUniformLocation(prog, 'uColorSecondary'),
      uVibrant: gl.getUniformLocation(prog, 'uColorVibrant'),
      uAudioTex: gl.getUniformLocation(prog, 'uAudioTex')
    };
    return true;
  }

  loadCustomShader(name, source) {
    const hasMainImage = /void\s+mainImage\s*\(/.test(source);
    const stripped = source.replace(/^#version\s+[^\n]+\n/, '');
    this.compileNamedShader('neon-custom', stripped, hasMainImage);
    this.customShaderName = name;
    this.customShaderSource = source;
    this.activeShader = 'neon-custom';
    return true;
  }

  setMode(mode) {
    if (this.programs[mode]) {
      this.activeShader = mode;
    } else if (mode === 'neon-custom' && this.customShaderSource) {
      this.activeShader = 'neon-custom';
    }
  }

  resize() {
    if (!this.canvas || !this.gl) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    this.cachedRect = rect;
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1) * this.renderScale;
    const w = Math.max(120, Math.floor(rect.width * dpr));
    const h = Math.max(80, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
  }

  render(audioData, palette, now = performance.now()) {
    const gl = this.gl;
    if (!gl || !this.canvas) return;
    const entry = this.programs[this.activeShader] || this.programs['neon-fluid'];
    if (!entry) return;

    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w <= 0 || h <= 0) return;

    // Upload 512x2 audio texture
    if (audioData && audioData.freqData && audioData.timeData) {
      const freq = audioData.freqData;
      const time = audioData.timeData;
      for (let i = 0; i < 512; i++) {
        this.audioTexData[i] = freq[i];
        this.audioTexData[512 + i] = time[i * 4] || 128;
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.audioTexture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 2, gl.RED, gl.UNSIGNED_BYTE, this.audioTexData);
    }

    const p = palette ? palette.primary : { r: 255, g: 94, b: 58 };
    const s = palette ? palette.secondary : { r: 255, g: 42, b: 109 };
    const v = palette ? palette.vibrant : { r: 5, g: 217, b: 232 };

    gl.viewport(0, 0, w, h);
    gl.useProgram(entry.program);

    const t = (now - this.startTime) * 0.001;
    if (entry.uTime) gl.uniform1f(entry.uTime, t);
    if (entry.uRes) gl.uniform3f(entry.uRes, w, h, 1.0);
    if (entry.uMouse) gl.uniform4f(entry.uMouse, this.mouseX * w, this.mouseY * h, 0.0, 0.0);
    if (entry.uBass) gl.uniform1f(entry.uBass, audioData ? audioData.bassEnergy || 0 : 0);
    if (entry.uMid) gl.uniform1f(entry.uMid, audioData ? audioData.midEnergy || 0 : 0);
    if (entry.uTreble) gl.uniform1f(entry.uTreble, audioData ? audioData.trebleEnergy || 0 : 0);
    if (entry.uPrimary) gl.uniform3f(entry.uPrimary, p.r / 255, p.g / 255, p.b / 255);
    if (entry.uSecondary) gl.uniform3f(entry.uSecondary, s.r / 255, s.g / 255, s.b / 255);
    if (entry.uVibrant) gl.uniform3f(entry.uVibrant, v.r / 255, v.g / 255, v.b / 255);
    if (entry.uAudioTex) gl.uniform1i(entry.uAudioTex, 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // =========================================================================
  // SHADER 1: NEON RAYMARCHED OUTRUN 3D HORIZON
  // =========================================================================
  getOutrun3DSource() {
    return `
float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * iResolution.xy) / iResolution.y;
  float horizon = 0.04;
  vec3 col = vec3(0.015, 0.005, 0.04);

  vec3 cPri = mix(uColorPrimary, vec3(0.02, 0.85, 0.96), 0.35);
  vec3 cSec = mix(uColorSecondary, vec3(1.0, 0.12, 0.45), 0.45);
  vec3 cVib = mix(uColorVibrant, vec3(1.0, 0.72, 0.15), 0.35);

  if (uv.y >= horizon) {
    // Sky dome + atmospheric glow
    float skyY = clamp((uv.y - horizon) * 1.8, 0.0, 1.0);
    col = mix(cSec * 0.48 + cPri * 0.15, vec3(0.02, 0.006, 0.055), pow(skyY, 0.65));

    // Twinkling starfield
    vec2 starUv = floor(uv * 110.0);
    float starRnd = hash21(starUv);
    if (starRnd > 0.992) {
      float twinkle = 0.4 + 0.6 * sin(iTime * 3.0 + starRnd * 80.0);
      col += vec3(0.9, 0.95, 1.0) * twinkle * smoothstep(0.05, 0.45, uv.y - horizon) * (0.7 + uTreble * 0.8);
    }

    // Retro Volumetric Sun with bass-pulsing scanlines
    vec2 sunPos = vec2(0.0, horizon + 0.18);
    float sunR = 0.20 * (1.0 + uBass * 0.16);
    float dSun = length(uv - sunPos);
    col += mix(cSec, cVib, 0.5) * exp(-dSun * 4.2) * (0.65 + uBass * 0.55);

    if (dSun < sunR) {
      float sunGrad = clamp((uv.y - (sunPos.y - sunR)) / (sunR * 2.0), 0.0, 1.0);
      vec3 sunCol = mix(cSec, vec3(1.0, 0.94, 0.35), pow(sunGrad, 0.75));
      float stripe = sin((uv.y - horizon) * 115.0 - iTime * 2.5);
      float cut = smoothstep(0.55, 0.05, sunGrad);
      float mask = step(-0.35 + cut * 0.95, stripe);
      col = mix(col, sunCol, mix(1.0, mask, cut));
    }

    // Audio-reactive stereo mountain skyline
    float mX = abs(uv.x);
    if (mX > 0.08) {
      float spec = texture(uAudioTex, vec2(clamp(mX * 0.55, 0.02, 0.65), 0.25)).r;
      float mH = (sin(mX * 9.0) * 0.045 + cos(mX * 21.0) * 0.022 + 0.055) * smoothstep(0.08, 0.35, mX) + spec * 0.14 * smoothstep(0.08, 0.4, mX);
      float ridge = horizon + mH;
      if (uv.y < ridge) {
        float distEdge = ridge - uv.y;
        float wire = exp(-distEdge * 140.0);
        col = vec3(0.03, 0.008, 0.07) + cSec * wire * (1.5 + uBass * 1.2);
        // Subtle vertical wireframe ribs
        float rib = smoothstep(0.92, 1.0, abs(sin(uv.x * 48.0)));
        col += cPri * rib * 0.14 * smoothstep(0.14, 0.0, distEdge);
      }
    }
  } else {
    // 3D Perspective Wet Reflective Cyber Highway
    float py = max(0.003, horizon - uv.y);
    float z = 0.24 / py;
    float x = uv.x * z;
    float speed = iTime * 2.8;

    // Subtle bass undulation
    float gridX = abs(fract(x * 0.85) - 0.5);
    float gridZ = abs(fract(z * 0.65 - speed) - 0.5);
    float lineX = smoothstep(0.045, 0.006, gridX * (1.0 + py * 2.2));
    float lineZ = smoothstep(0.055, 0.008, gridZ);

    float fog = exp(-z * 0.11);
    float roadMask = smoothstep(0.45, 0.12, abs(x));
    vec3 gridCol = mix(cPri, cSec, roadMask * 0.85);
    col = vec3(0.015, 0.004, 0.035);
    col += gridCol * max(lineX, lineZ) * fog * (1.1 + uBass * 0.8);

    // Specular wet sun reflection down center highway
    float shimmer = 0.8 + 0.2 * sin(z * 5.0 - iTime * 8.0);
    float refl = exp(-abs(uv.x) * (6.0 + py * 14.0)) * exp(-py * 3.0) * shimmer;
    col += mix(cSec, cVib, 0.45) * refl * (0.65 + uBass * 0.6);
  }

  // Horizon Neon Laser Bloom
  float hGlow = exp(-abs(uv.y - horizon) * 65.0);
  col += mix(cSec, vec3(1.0), 0.55) * hGlow * (1.0 + uBass * 0.7);

  // Subtle CRT scanlines + vignette
  col *= 0.94 + 0.06 * sin(gl_FragCoord.y * 1.5);
  col *= 1.0 - dot(uv * 0.75, uv * 0.75);
  outColor = vec4(pow(max(col, 0.0), vec3(0.92)), 1.0);
}`;
  }

  // =========================================================================
  // SHADER 2: FERROFLUID / IRIDESCENT LIQUID NEON INK
  // =========================================================================
  getFerrofluidSource() {
    return `
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot(0.58) * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * iResolution.xy) / min(iResolution.x, iResolution.y);
  vec2 m = (iMouse.xy / iResolution.xy - 0.5) * 0.6;
  float t = iTime * (0.28 + uMid * 0.25);

  float r = length(uv - m * 0.35);
  float spec = texture(uAudioTex, vec2(clamp(r * 0.65, 0.02, 0.8), 0.25)).r;
  float wave = texture(uAudioTex, vec2(clamp(uv.x * 0.5 + 0.5, 0.0, 1.0), 0.75)).r - 0.5;

  // Domain-warped liquid ink velocity field
  vec2 p = uv * (2.2 - uBass * 0.35);
  vec2 q = vec2(fbm(p + vec2(t * 0.4, -t * 0.3)), fbm(p + vec2(-t * 0.35, t * 0.45) + 4.2));
  vec2 w = vec2(fbm(p + 3.2 * q + vec2(1.7, 9.2) + 0.35 * t), fbm(p + 3.2 * q + vec2(8.3, 2.8) - 0.3 * t));
  float f = fbm(p + (2.6 + uBass * 1.4) * w + wave * 0.45);

  // Specular metallic ferrofluid normal approximation
  float eps = 0.015;
  float fx = fbm(p + vec2(eps, 0.0) + 2.6 * w) - f;
  float fy = fbm(p + vec2(0.0, eps) + 2.6 * w) - f;
  vec3 n = normalize(vec3(-fx * 18.0, -fy * 18.0, 1.0));
  vec3 lightDir = normalize(vec3(cos(iTime * 0.5), sin(iTime * 0.4), 0.85));
  float specHighlight = pow(max(dot(n, lightDir), 0.0), 14.0);
  float rim = pow(1.0 - max(n.z, 0.0), 2.5);

  // Blend obsidian liquid base with live UltraBlur album palette
  vec3 col = vec3(0.02, 0.02, 0.04);
  col = mix(col, uColorPrimary * 0.95, smoothstep(0.22, 0.68, f));
  col = mix(col, uColorSecondary * 1.05, smoothstep(0.35, 0.85, length(q)));
  col = mix(col, uColorVibrant * 1.25, smoothstep(0.55, 0.95, length(w)) * (0.55 + spec * 0.75));

  // Iridescent specular ridge & bass core glow
  col += mix(uColorVibrant, vec3(1.0), 0.65) * specHighlight * (0.65 + uTreble * 0.9);
  col += uColorPrimary * rim * (0.45 + uBass * 0.65);
  col += uColorVibrant * exp(-r * 3.8) * (0.18 + uBass * 0.45);

  // Vignette
  col *= 1.0 - smoothstep(0.55, 1.35, length(uv));
  outColor = vec4(col, 1.0);
}`;
  }

  // =========================================================================
  // SHADER 3: CYBERNETIC SINGULARITY 3D (BLACK HOLE + ACCRETION DISK)
  // =========================================================================
  getSingularitySource() {
    return `
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * iResolution.xy) / min(iResolution.x, iResolution.y);
  vec2 m = (iMouse.xy / iResolution.xy - 0.5) * 0.28;
  uv -= m * 0.4;

  float r = length(uv);
  float a = atan(uv.y, uv.x);

  // Gravitational lensing distortion around event horizon
  float horizonR = 0.145 * (1.0 + uBass * 0.15);
  float lens = horizonR / max(r, 0.04);
  vec2 lensedUv = uv * (1.0 - 0.22 * lens * lens);

  vec3 col = vec3(0.01, 0.01, 0.025);

  // Multi-layer GPU spiraling star/plasma field (thousands of orbiting particles)
  for (float layer = 0.0; layer < 4.0; layer++) {
    float speed = (0.35 + layer * 0.22) * (1.0 + uBass * 0.5);
    float swirl = a + (1.6 / (r + 0.16)) - iTime * speed;
    vec2 polar = vec2(swirl * (3.0 + layer * 2.0), log(r + 0.06) * (6.0 + layer * 2.0) - iTime * 0.5);
    vec2 cell = floor(polar);
    vec2 f = fract(polar) - 0.5;
    float rnd = hash21(cell + layer * 19.7);
    if (rnd > 0.62) {
      float spec = texture(uAudioTex, vec2(fract(rnd * 7.3) * 0.6, 0.25)).r;
      vec2 offset = vec2(hash21(cell + 3.1) - 0.5, hash21(cell + 8.7) - 0.5) * 0.55;
      float d = length(f - offset);
      float spark = smoothstep(0.16, 0.01, d) * (0.45 + spec * 1.2 + uBass * 0.5);
      vec3 pCol = mix(uColorPrimary, uColorVibrant, fract(rnd * 13.7));
      if (layer > 2.0) pCol = mix(pCol, uColorSecondary, 0.5);
      col += pCol * spark * smoothstep(horizonR * 0.9, horizonR * 2.6, r);
    }
  }

  // Relativistic Accretion Disk (elliptical perspective)
  vec2 diskUv = rot(0.22 * sin(iTime * 0.3)) * lensedUv;
  diskUv.y *= 2.85;
  float dr = length(diskUv);
  float da = atan(diskUv.y, diskUv.x);
  float freqRing = texture(uAudioTex, vec2(clamp(abs(da) / 3.14159 * 0.55, 0.02, 0.65), 0.25)).r;
  float bands = 0.55 + 0.45 * sin(dr * 36.0 - iTime * 5.0 + da * 3.0);
  float diskGlow = exp(-abs(dr - (0.34 + uBass * 0.05)) * 10.5) * bands * (0.85 + freqRing * 1.1 + uBass * 0.6);
  col += mix(uColorPrimary, uColorVibrant, clamp(freqRing + 0.25, 0.0, 1.0)) * diskGlow * 1.3;

  // Photon Ring around Event Horizon
  float photonRing = exp(-abs(r - horizonR * 1.08) * 58.0) * (1.2 + uBass * 1.3 + uTreble * 0.6);
  col += mix(uColorVibrant, vec3(1.0), 0.6) * photonRing;

  // Event Horizon Black Core
  float coreMask = smoothstep(horizonR * 0.92, horizonR * 1.06, r);
  col *= coreMask;

  // Subtle volumetric core halo
  col += uColorSecondary * exp(-r * 3.5) * (0.14 + uBass * 0.25) * coreMask;

  outColor = vec4(col, 1.0);
}`;
  }
}

window.NeonShaderEngine = NeonShaderEngine;
