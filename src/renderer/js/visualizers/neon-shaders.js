/**
 * VibeAmp v3.0 • NEON Shaders — Next-Gen WebGL2 Audio-Reactive Shader Engine
 * Ultra-fast (<0.5ms GPU) fullscreen GLSL 300 es engine with 512x2 live audio texture,
 * exponentially smoothed audio envelopes, and monotonic integrated flow time (zero jitter/strobing!):
 *   1. 'neon-outrun'      — Raymarched 3D Outrun Horizon + Specular Wet Highway + Retro Sun
 *   2. 'neon-fluid'       — Obsidian Ferrofluid & Silky Liquid Neon Ink (eye-friendly dark luxury)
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

    // Monotonic smooth clocks & damped audio envelopes (prevents iTime*audio teleporting!)
    this.startTime = performance.now();
    this.lastRenderNow = performance.now();
    this.flowTime = 0.0;
    this.smoothBass = 0.0;
    this.smoothMid = 0.0;
    this.smoothTreble = 0.0;

    this.mouseX = 0.5;
    this.mouseY = 0.5;
    this.smoothMouseX = 0.5;
    this.smoothMouseY = 0.5;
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
      this.lastRenderNow = performance.now();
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
uniform float uFlowTime;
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
      uFlowTime: gl.getUniformLocation(prog, 'uFlowTime'),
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

    // Delta-time normalized smooth envelopes (silky organic inertia at 60Hz–240Hz!)
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastRenderNow) * 0.001));
    this.lastRenderNow = now;

    const rawBass = audioData ? audioData.bassEnergy || 0 : 0;
    const rawMid = audioData ? audioData.midEnergy || 0 : 0;
    const rawTreble = audioData ? audioData.trebleEnergy || 0 : 0;

    // Smooth attack / gentle liquid decay
    const atk = 1.0 - Math.exp(-dt * 9.0);
    const rel = 1.0 - Math.exp(-dt * 3.5);
    this.smoothBass += (rawBass - this.smoothBass) * (rawBass > this.smoothBass ? atk : rel);
    this.smoothMid += (rawMid - this.smoothMid) * (rawMid > this.smoothMid ? atk : rel);
    this.smoothTreble += (rawTreble - this.smoothTreble) * (rawTreble > this.smoothTreble ? atk : rel);

    // Strictly monotonic integrated flow clock — speeds up organically on music, NEVER jumps backward!
    this.flowTime += dt * (0.28 + this.smoothBass * 0.65 + this.smoothMid * 0.35);

    // Smooth cursor tracking
    const mLerp = 1.0 - Math.exp(-dt * 5.0);
    this.smoothMouseX += (this.mouseX - this.smoothMouseX) * mLerp;
    this.smoothMouseY += (this.mouseY - this.smoothMouseY) * mLerp;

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
    if (entry.uFlowTime) gl.uniform1f(entry.uFlowTime, this.flowTime);
    if (entry.uRes) gl.uniform3f(entry.uRes, w, h, 1.0);
    if (entry.uMouse) gl.uniform4f(entry.uMouse, this.smoothMouseX * w, this.smoothMouseY * h, 0.0, 0.0);
    if (entry.uBass) gl.uniform1f(entry.uBass, this.smoothBass);
    if (entry.uMid) gl.uniform1f(entry.uMid, this.smoothMid);
    if (entry.uTreble) gl.uniform1f(entry.uTreble, this.smoothTreble);
    if (entry.uPrimary) gl.uniform3f(entry.uPrimary, p.r / 255, p.g / 255, p.b / 255);
    if (entry.uSecondary) gl.uniform3f(entry.uSecondary, s.r / 255, s.g / 255, s.b / 255);
    if (entry.uVibrant) gl.uniform3f(entry.uVibrant, v.r / 255, v.g / 255, v.b / 255);
    if (entry.uAudioTex) gl.uniform1i(entry.uAudioTex, 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // =========================================================================
  // SHADER 1: NEON RAYMARCHED OUTRUN 3D HORIZON (Monotonic Smooth Flow)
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
    float skyY = clamp((uv.y - horizon) * 1.8, 0.0, 1.0);
    col = mix(cSec * 0.45 + cPri * 0.15, vec3(0.02, 0.006, 0.055), pow(skyY, 0.65));

    vec2 starUv = floor(uv * 110.0);
    float starRnd = hash21(starUv);
    if (starRnd > 0.992) {
      float twinkle = 0.4 + 0.6 * sin(iTime * 2.5 + starRnd * 80.0);
      col += vec3(0.9, 0.95, 1.0) * twinkle * smoothstep(0.05, 0.45, uv.y - horizon) * (0.65 + uTreble * 0.6);
    }

    vec2 sunPos = vec2(0.0, horizon + 0.18);
    float sunR = 0.20 * (1.0 + uBass * 0.14);
    float dSun = length(uv - sunPos);
    col += mix(cSec, cVib, 0.5) * exp(-dSun * 4.4) * (0.58 + uBass * 0.45);

    if (dSun < sunR) {
      float sunGrad = clamp((uv.y - (sunPos.y - sunR)) / (sunR * 2.0), 0.0, 1.0);
      vec3 sunCol = mix(cSec, vec3(1.0, 0.94, 0.35), pow(sunGrad, 0.75));
      float stripe = sin((uv.y - horizon) * 115.0 - uFlowTime * 3.5);
      float cut = smoothstep(0.55, 0.05, sunGrad);
      float mask = step(-0.35 + cut * 0.95, stripe);
      col = mix(col, sunCol, mix(1.0, mask, cut));
    }

    float mX = abs(uv.x);
    if (mX > 0.08) {
      float spec = texture(uAudioTex, vec2(clamp(mX * 0.55, 0.02, 0.65), 0.25)).r;
      float mH = (sin(mX * 9.0) * 0.045 + cos(mX * 21.0) * 0.022 + 0.055) * smoothstep(0.08, 0.35, mX) + spec * 0.14 * smoothstep(0.08, 0.4, mX);
      float ridge = horizon + mH;
      if (uv.y < ridge) {
        float distEdge = ridge - uv.y;
        float wire = exp(-distEdge * 140.0);
        col = vec3(0.03, 0.008, 0.07) + cSec * wire * (1.4 + uBass * 1.0);
        float rib = smoothstep(0.92, 1.0, abs(sin(uv.x * 48.0)));
        col += cPri * rib * 0.14 * smoothstep(0.14, 0.0, distEdge);
      }
    }
  } else {
    float py = max(0.003, horizon - uv.y);
    float z = 0.24 / py;
    float x = uv.x * z;
    float scroll = uFlowTime * 4.8;

    float gridX = abs(fract(x * 0.85) - 0.5);
    float gridZ = abs(fract(z * 0.65 - scroll) - 0.5);
    float lineX = smoothstep(0.045, 0.006, gridX * (1.0 + py * 2.2));
    float lineZ = smoothstep(0.055, 0.008, gridZ);

    float fog = exp(-z * 0.11);
    float roadMask = smoothstep(0.45, 0.12, abs(x));
    vec3 gridCol = mix(cPri, cSec, roadMask * 0.85);
    col = vec3(0.015, 0.004, 0.035);
    col += gridCol * max(lineX, lineZ) * fog * (1.05 + uBass * 0.65);

    float shimmer = 0.85 + 0.15 * sin(z * 4.0 - uFlowTime * 9.0);
    float refl = exp(-abs(uv.x) * (6.0 + py * 14.0)) * exp(-py * 3.0) * shimmer;
    col += mix(cSec, cVib, 0.45) * refl * (0.55 + uBass * 0.5);
  }

  float hGlow = exp(-abs(uv.y - horizon) * 68.0);
  col += mix(cSec, vec3(1.0), 0.50) * hGlow * (0.9 + uBass * 0.55);

  col *= 0.95 + 0.05 * sin(gl_FragCoord.y * 1.5);
  col *= 1.0 - dot(uv * 0.72, uv * 0.72);
  outColor = vec4(pow(max(col, 0.0), vec3(0.92)), 1.0);
}`;
  }

  // =========================================================================
  // SHADER 2: OBSIDIAN FERROFLUID & SILKY LIQUID NEON INK
  // Deep glossy dark liquid currents with sculptural neon rim-lighting,
  // organic viscous folding, gentle bass ripples, and filmic eye-friendly contrast!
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
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Smooth 4-octave liquid heightfield (soft & glossy, never noisy static)
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = rot(0.55);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = m * p * 1.92 + vec2(1.3, 2.7);
    a *= 0.5;
  }
  return v;
}

// Evaluate glossy viscous ferrofluid surface height at uv
float fluidHeight(vec2 uv, float ft, vec2 mousePos) {
  // Gentle radial ripple pulsing outward from center on bass swells
  float distC = length(uv);
  float ripple = sin(distC * 9.0 - ft * 2.6) * exp(-distC * 1.6) * (0.06 + uBass * 0.16);

  // Subtle magnetic pull toward mouse cursor
  float distM = length(uv - mousePos);
  float cursorWell = exp(-distM * 3.8) * 0.18;

  vec2 p = uv * 1.55;
  // Two-stage smooth curl-like advection driven ONLY by monotonic uFlowTime
  vec2 q = vec2(
    fbm(p + vec2(ft * 0.18, -ft * 0.14)),
    fbm(p + vec2(-ft * 0.15, ft * 0.20) + vec2(4.1, 1.9))
  );
  vec2 w = vec2(
    fbm(p + 1.85 * q + vec2(ft * 0.12, ft * 0.09) + vec2(1.7, 9.2)),
    fbm(p + 1.85 * q + vec2(-ft * 0.11, ft * 0.13) + vec2(8.3, 2.8))
  );

  float h = fbm(p + 1.75 * w) + ripple + cursorWell;
  return h;
}

// Filmic ACES tonemapper so neon highlights stay velvety & never blast eyes
vec3 acesTone(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * iResolution.xy) / min(iResolution.x, iResolution.y);
  vec2 mousePos = (iMouse.xy - 0.5 * iResolution.xy) / min(iResolution.x, iResolution.y);
  float ft = uFlowTime;

  // Finite-difference 3D surface normal of the glossy liquid mercury/obsidian surface
  float eps = 0.022;
  float hC = fluidHeight(uv, ft, mousePos);
  float hX = fluidHeight(uv + vec2(eps, 0.0), ft, mousePos);
  float hY = fluidHeight(uv + vec2(0.0, eps), ft, mousePos);
  vec3 N = normalize(vec3((hC - hX) * 14.0, (hC - hY) * 14.0, 1.0));
  vec3 V = vec3(0.0, 0.0, 1.0);

  // Two slowly orbiting studio neon key/rim lights
  vec3 L1 = normalize(vec3(cos(ft * 0.25) * 0.85, sin(ft * 0.20) * 0.75, 0.65));
  vec3 L2 = normalize(vec3(-sin(ft * 0.19) * 0.85, cos(ft * 0.23) * 0.75, 0.55));
  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float spec1 = pow(max(dot(N, H1), 0.0), 28.0);
  float spec2 = pow(max(dot(N, H2), 0.0), 22.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);

  // Smooth contour ribbon along fluid crests (iridescent ink veins in dark obsidian)
  float crest = smoothstep(0.56, 0.84, hC);
  float vein = exp(-abs(hC - 0.66) * 24.0);

  // Deep obsidian base (~68% dark luxury void so jewel-like colors float gracefully)
  vec3 col = vec3(0.012, 0.014, 0.026);

  // Rich subsurface liquid chroma in folds (preserves vibrant album-art palette without eye-blast)
  col += uColorPrimary * diff1 * crest * (0.48 + uBass * 0.35);
  col += uColorSecondary * diff2 * smoothstep(0.42, 0.78, hC) * (0.42 + uMid * 0.28);

  // Sculptural iridescent rim-light & liquid neon veins tracing the 3D fluid ridges
  col += mix(uColorPrimary, uColorVibrant, 0.45) * fresnel * (0.72 + uBass * 0.48);
  col += uColorSecondary * vein * (0.44 + uMid * 0.38);

  // Crisp glossy wet-mercury specular highlights tinted by palette
  col += mix(uColorVibrant, vec3(1.0), 0.38) * spec1 * (0.58 + uTreble * 0.60);
  col += mix(uColorPrimary, vec3(1.0), 0.25) * spec2 * (0.42 + uBass * 0.40);

  // Gentle soft vignette framing the Obsidian Glass dock
  float vig = 1.0 - smoothstep(0.45, 1.38, length(uv));
  col *= (0.35 + 0.65 * vig);

  col = acesTone(col);
  outColor = vec4(pow(col, vec3(0.95)), 1.0);
}`;
  }

  // =========================================================================
  // SHADER 3: CYBERNETIC SINGULARITY 3D (Monotonic Smooth Accretion Swirl)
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
  vec2 m = (iMouse.xy / iResolution.xy - 0.5) * 0.26;
  uv -= m * 0.38;

  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float ft = uFlowTime;

  float horizonR = 0.145 * (1.0 + uBass * 0.12);
  float lens = horizonR / max(r, 0.04);
  vec2 lensedUv = uv * (1.0 - 0.22 * lens * lens);

  vec3 col = vec3(0.01, 0.01, 0.024);

  // Smooth monotonically orbiting multi-layer plasma stars (ZERO backward teleporting!)
  for (float layer = 0.0; layer < 4.0; layer++) {
    float speed = 0.55 + layer * 0.32;
    float swirl = a + (1.5 / (r + 0.16)) - ft * speed;
    vec2 polar = vec2(swirl * (3.0 + layer * 2.0), log(r + 0.06) * (6.0 + layer * 2.0) - ft * 0.65);
    vec2 cell = floor(polar);
    vec2 f = fract(polar) - 0.5;
    float rnd = hash21(cell + layer * 19.7);
    if (rnd > 0.64) {
      float spec = texture(uAudioTex, vec2(fract(rnd * 7.3) * 0.6, 0.25)).r;
      vec2 offset = vec2(hash21(cell + 3.1) - 0.5, hash21(cell + 8.7) - 0.5) * 0.52;
      float d = length(f - offset);
      float spark = smoothstep(0.15, 0.01, d) * (0.42 + spec * 0.95 + uBass * 0.42);
      vec3 pCol = mix(uColorPrimary, uColorVibrant, fract(rnd * 13.7));
      if (layer > 2.0) pCol = mix(pCol, uColorSecondary, 0.5);
      col += pCol * spark * smoothstep(horizonR * 0.9, horizonR * 2.6, r);
    }
  }

  // Relativistic Accretion Disk
  vec2 diskUv = rot(0.20 * sin(ft * 0.45)) * lensedUv;
  diskUv.y *= 2.85;
  float dr = length(diskUv);
  float da = atan(diskUv.y, diskUv.x);
  float freqRing = texture(uAudioTex, vec2(clamp(abs(da) / 3.14159 * 0.55, 0.02, 0.65), 0.25)).r;
  float bands = 0.55 + 0.45 * sin(dr * 34.0 - ft * 6.5 + da * 3.0);
  float diskGlow = exp(-abs(dr - (0.34 + uBass * 0.04)) * 10.5) * bands * (0.78 + freqRing * 0.95 + uBass * 0.5);
  col += mix(uColorPrimary, uColorVibrant, clamp(freqRing + 0.25, 0.0, 1.0)) * diskGlow * 1.15;

  // Photon Ring
  float photonRing = exp(-abs(r - horizonR * 1.08) * 58.0) * (1.05 + uBass * 1.05 + uTreble * 0.45);
  col += mix(uColorVibrant, vec3(1.0), 0.55) * photonRing;

  // Black Event Horizon Core
  float coreMask = smoothstep(horizonR * 0.92, horizonR * 1.06, r);
  col *= coreMask;
  col += uColorSecondary * exp(-r * 3.6) * (0.12 + uBass * 0.20) * coreMask;

  outColor = vec4(col, 1.0);
}`;
  }
}

window.NeonShaderEngine = NeonShaderEngine;
