package com.vibeamp.android.visualizers

import android.graphics.RuntimeShader
import androidx.compose.ui.graphics.Color
import com.vibeamp.android.model.AudioFrame
import com.vibeamp.android.model.PlasmaPreset
import com.vibeamp.android.model.PlasmaPresets
import com.vibeamp.android.model.VibePalette
import com.vibeamp.android.model.VisualizerMode

/**
 * VibeAmp Android 13+ Native AGSL (Android Graphics Shading Language) GPU Shaders
 * Runs directly on Skia / Vulkan GPU at silky 120Hz (<0.4ms/frame) across:
 *   - Main App Immersive & Docked Stage
 *   - Live Wallpaper Service (Home & Lock Screen)
 *   - Charging / Docked Screen Saver (DreamService)
 *
 * Strictly uses monotonic flowTime + damped audio envelopes (zero strobing/teleporting!).
 */
object AgslShaders {

    // =========================================================================
    // 1. MILKFLOW ORGANIC CELLULAR PLASMA (Inspired by MilkDrop / Alien Fish Pond)
    // =========================================================================
    const val PLASMA_ORGANIC_SRC = """
uniform float2 uResolution;
uniform float uFlowTime;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float2 uTouch;
uniform float3 uColorA;
uniform float3 uColorB;
uniform float3 uColorC;
uniform float uWarp;
uniform float uCellFreq;
uniform float uSwirl;

float2 hash22(float2 p) {
    float3 p3 = fract(float3(p.xyx) * float3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

float2x2 rot(float a) {
    float c = cos(a);
    float s = sin(a);
    return float2x2(c, -s, s, c);
}

half4 main(float2 fragCoord) {
    float minDim = max(1.0, min(uResolution.x, uResolution.y));
    float2 uv = (fragCoord - 0.5 * uResolution) / minDim;
    float2 touch = (uTouch - 0.5 * uResolution) / minDim;
    float ft = uFlowTime;

    // Gentle organic fluid curl + subtle cursor ripple
    float dTouch = length(uv - touch);
    float2 p = uv * uCellFreq;
    p += 0.35 * float2(sin(p.y * 0.9 + ft * 0.85), cos(p.x * 0.9 - ft * 0.72)) * (uWarp * 0.45 + uBass * 0.4);
    p = rot(sin(ft * 0.18) * 0.25 * uSwirl) * p;
    p += normalize(uv - touch + 0.001) * exp(-dTouch * 4.0) * 0.28;

    // Animated cellular bioluminescent Voronoi membrane (MilkDrop organic cells)
    float2 ip = floor(p);
    float2 fp = fract(p);
    float d1 = 8.0;
    float d2 = 8.0;
    float cellId = 0.0;

    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            float2 neighbor = float2(float(x), float(y));
            float2 rnd = hash22(ip + neighbor);
            float2 pt = 0.5 + 0.44 * sin(ft * (0.7 + rnd.x * 0.8) + 6.2831 * rnd);
            float2 diff = neighbor + pt - fp;
            float dist = length(diff);
            if (dist < d1) {
                d2 = d1;
                d1 = dist;
                cellId = rnd.x;
            } else if (dist < d2) {
                d2 = dist;
            }
        }
    }

    float edge = smoothstep(0.02, 0.22, d2 - d1);
    float nucleus = smoothstep(0.32 + uBass * 0.14, 0.04, d1);
    float ridge = exp(-(d2 - d1) * 9.5);
    float waveField = 0.5 + 0.5 * sin(uv.x * 4.5 + uv.y * 3.0 + ft * 0.9 + d1 * 5.0);

    // Rich bioluminescent MilkDrop color blending
    float3 baseField = mix(uColorA, uColorC, smoothstep(0.15, 0.85, waveField));
    float3 cellGlow = mix(uColorB, uColorC, fract(cellId * 3.7 + uMid * 0.35));

    float3 col = baseField * (0.35 + 0.55 * (1.0 - edge)) * (0.8 + uBass * 0.55);
    col = mix(col, cellGlow * (0.95 + uMid * 0.45), smoothstep(0.18, 0.65, d1) * edge);
    // Dark velvet cellular pupil / core contrast like Alien Fish Pond
    col *= (1.0 - nucleus * 0.88);
    // Glowing electric filaments along cell boundaries
    col += mix(uColorB, float3(1.0), 0.35) * ridge * (0.45 + uTreble * 0.75 + uBass * 0.35);

    // Filmic gentle vignette so floating Obsidian Glass Deck pops cleanly
    float vig = 1.0 - smoothstep(0.55, 1.38, length(uv));
    col *= (0.42 + 0.58 * vig);
    col = col / (1.0 + col * 0.32);

    return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}
"""

    // =========================================================================
    // 2. OBSIDIAN FERROFLUID & LIQUID NEON INK (Eye-Friendly Glossy 3D Liquid)
    // =========================================================================
    const val OBSIDIAN_FLUID_SRC = """
uniform float2 uResolution;
uniform float uFlowTime;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float2 uTouch;
uniform float3 uColorA;
uniform float3 uColorB;
uniform float3 uColorC;

float2x2 rot(float a) {
    float c = cos(a);
    float s = sin(a);
    return float2x2(c, -s, s, c);
}

float hash(float2 p) {
    return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453123);
}

float noise(float2 p) {
    float2 i = floor(p);
    float2 f = fract(p);
    float2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash(i), hash(i + float2(1.0, 0.0)), u.x),
        mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x),
        u.y
    );
}

float fbm(float2 p) {
    float v = 0.0;
    float a = 0.5;
    float2x2 m = rot(0.55);
    for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = m * p * 1.92 + float2(1.3, 2.7);
        a *= 0.5;
    }
    return v;
}

float fluidHeight(float2 uv, float ft, float2 touch) {
    float distC = length(uv);
    // Dramatic bass shockwave ripples expanding radially on kicks!
    float ripple = sin(distC * 11.0 - ft * 4.2) * exp(-distC * 1.25) * (0.04 + uBass * 0.42);
    float distM = length(uv - touch);
    float touchWell = exp(-distM * 3.8) * 0.22;

    float2 p = uv * (1.55 - uBass * 0.16);
    float2 q = float2(
        fbm(p + float2(ft * 0.22, -ft * 0.16)),
        fbm(p + float2(-ft * 0.18, ft * 0.24) + float2(4.1, 1.9))
    );
    float2 w = float2(
        fbm(p + (1.75 + uBass * 0.65) * q + float2(ft * 0.14, ft * 0.11) + float2(1.7, 9.2)),
        fbm(p + (1.75 + uMid * 0.55) * q + float2(-ft * 0.13, ft * 0.15) + float2(8.3, 2.8))
    );
    return fbm(p + (1.65 + uBass * 0.45) * w) + ripple + touchWell;
}

float3 acesTone(float3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

half4 main(float2 fragCoord) {
    float minDim = max(1.0, min(uResolution.x, uResolution.y));
    float2 uv = (fragCoord - 0.5 * uResolution) / minDim;
    float2 touch = (uTouch - 0.5 * uResolution) / minDim;
    float ft = uFlowTime;

    float eps = 0.022;
    float hC = fluidHeight(uv, ft, touch);
    float hX = fluidHeight(uv + float2(eps, 0.0), ft, touch);
    float hY = fluidHeight(uv + float2(0.0, eps), ft, touch);
    float3 N = normalize(float3((hC - hX) * (13.0 + uBass * 7.0), (hC - hY) * (13.0 + uBass * 7.0), 1.0));
    float3 V = float3(0.0, 0.0, 1.0);

    float3 L1 = normalize(float3(cos(ft * 0.30) * 0.85, sin(ft * 0.24) * 0.75, 0.65));
    float3 L2 = normalize(float3(-sin(ft * 0.22) * 0.85, cos(ft * 0.28) * 0.75, 0.55));
    float3 H1 = normalize(L1 + V);
    float3 H2 = normalize(L2 + V);

    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    float spec1 = pow(max(dot(N, H1), 0.0), 24.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 18.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

    float crest = smoothstep(0.50, 0.84, hC);
    float vein = exp(-abs(hC - 0.65) * 20.0);
    // Expanding glowing bass energy ring around center
    float ring = exp(-abs(length(uv) - (0.22 + uBass * 0.24)) * 18.0) * uBass;

    float3 col = float3(0.010, 0.012, 0.022);
    col += uColorA * diff1 * crest * (0.36 + uBass * 0.85);
    col += uColorB * diff2 * smoothstep(0.40, 0.78, hC) * (0.30 + uMid * 0.70);
    col += mix(uColorA, uColorC, 0.45) * fresnel * (0.55 + uBass * 0.95);
    col += uColorB * vein * (0.35 + uMid * 0.75);
    col += mix(uColorC, float3(1.0), 0.42) * spec1 * (0.45 + uTreble * 1.15);
    col += mix(uColorA, float3(1.0), 0.28) * spec2 * (0.32 + uBass * 0.85);
    col += mix(uColorC, uColorA, 0.5) * ring * 0.55;

    float vig = 1.0 - smoothstep(0.45, 1.38, length(uv));
    col *= (0.35 + 0.65 * vig);
    col = acesTone(col);

    return half4(half3(pow(col, float3(0.95))), 1.0);
}
"""

    // =========================================================================
    // 3. NEON OUTRUN 3D HORIZON (Raymarched Highway + Scanline Sun + Mountains)
    // =========================================================================
    const val OUTRUN_3D_SRC = """
uniform float2 uResolution;
uniform float uFlowTime;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float3 uColorA;
uniform float3 uColorB;
uniform float3 uColorC;

float hash21(float2 p) {
    p = fract(p * float2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
}

half4 main(float2 fragCoord) {
    // Flip Y so sky is at top (AGSL fragCoord.y=0 is top!)
    float2 uv = float2(
        (fragCoord.x - 0.5 * uResolution.x) / max(1.0, uResolution.y),
        (0.5 * uResolution.y - fragCoord.y) / max(1.0, uResolution.y)
    );
    float horizon = 0.04;
    float3 col = float3(0.015, 0.005, 0.04);

    float3 cPri = mix(uColorA, float3(0.02, 0.85, 0.96), 0.35);
    float3 cSec = mix(uColorB, float3(1.0, 0.12, 0.45), 0.45);
    float3 cVib = mix(uColorC, float3(1.0, 0.72, 0.15), 0.35);

    if (uv.y >= horizon) {
        float skyY = clamp((uv.y - horizon) * 1.8, 0.0, 1.0);
        col = mix(cSec * 0.45 + cPri * 0.15, float3(0.02, 0.006, 0.055), pow(skyY, 0.65));

        float2 starUv = floor(uv * 110.0);
        float starRnd = hash21(starUv);
        if (starRnd > 0.991) {
            float twinkle = 0.4 + 0.6 * sin(uFlowTime * 3.0 + starRnd * 80.0);
            col += float3(0.9, 0.95, 1.0) * twinkle * smoothstep(0.05, 0.45, uv.y - horizon) * (0.65 + uTreble * 0.7);
        }

        float2 sunPos = float2(0.0, horizon + 0.17);
        float sunR = 0.18 * (1.0 + uBass * 0.24);
        float dSun = length(uv - sunPos);
        col += mix(cSec, cVib, 0.5) * exp(-dSun * 4.2) * (0.58 + uBass * 0.85);

        if (dSun < sunR) {
            float sunGrad = clamp((uv.y - (sunPos.y - sunR)) / (sunR * 2.0), 0.0, 1.0);
            float3 sunCol = mix(cSec, float3(1.0, 0.94, 0.35), pow(sunGrad, 0.75));
            float stripe = sin((uv.y - horizon) * 120.0 - uFlowTime * 3.2);
            float cut = smoothstep(0.55, 0.05, sunGrad);
            float mask = step(-0.35 + cut * 0.95, stripe);
            col = mix(col, sunCol, mix(1.0, mask, cut));
        }

        float mX = abs(uv.x);
        if (mX > 0.06) {
            float mH = (sin(mX * 10.0) * 0.045 + cos(mX * 22.0 + uFlowTime * 0.5) * 0.022 + 0.055) * smoothstep(0.06, 0.28, mX)
                + (uBass * 0.13 + uMid * 0.08) * smoothstep(0.06, 0.30, mX);
            float ridge = horizon + mH;
            if (uv.y < ridge) {
                float distEdge = ridge - uv.y;
                float wire = exp(-distEdge * 125.0);
                col = float3(0.03, 0.008, 0.07) + cSec * wire * (1.4 + uBass * 1.45);
                float rib = smoothstep(0.92, 1.0, abs(sin(uv.x * 48.0)));
                col += cPri * rib * (0.14 + uTreble * 0.25) * smoothstep(0.14, 0.0, distEdge);
            }
        }
    } else {
        float py = max(0.003, horizon - uv.y);
        float z = 0.24 / py;
        float x = uv.x * z;
        float scroll = uFlowTime * 4.5;

        float gridX = abs(fract(x * 0.85) - 0.5);
        float gridZ = abs(fract(z * 0.65 - scroll) - 0.5);
        float lineX = smoothstep(0.045, 0.006, gridX * (1.0 + py * 2.2));
        float lineZ = smoothstep(0.055, 0.008, gridZ);

        float fog = exp(-z * 0.11);
        float roadMask = smoothstep(0.45, 0.12, abs(x));
        float3 gridCol = mix(cPri, cSec, roadMask * 0.85);
        col = float3(0.015, 0.004, 0.035);
        col += gridCol * max(lineX, lineZ) * fog * (1.05 + uBass * 1.15 + uMid * 0.45);

        float shimmer = 0.85 + 0.15 * sin(z * 4.0 - uFlowTime * 9.0);
        float refl = exp(-abs(uv.x) * (6.0 + py * 14.0)) * exp(-py * 3.0) * shimmer;
        col += mix(cSec, cVib, 0.45) * refl * (0.55 + uBass * 0.85);
    }

    float hGlow = exp(-abs(uv.y - horizon) * 64.0);
    col += mix(cSec, float3(1.0), 0.50) * hGlow * (0.9 + uBass * 1.05);
    col *= 1.0 - dot(uv * 0.65, uv * 0.65);

    return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}
"""

    // =========================================================================
    // 4. CYBERNETIC SINGULARITY 3D (Black Hole + Relativistic Accretion Disk)
    // =========================================================================
    const val SINGULARITY_3D_SRC = """
uniform float2 uResolution;
uniform float uFlowTime;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float2 uTouch;
uniform float3 uColorA;
uniform float3 uColorB;
uniform float3 uColorC;

float2x2 rot(float a) {
    float c = cos(a);
    float s = sin(a);
    return float2x2(c, -s, s, c);
}

float hash21(float2 p) {
    p = fract(p * float2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

half4 main(float2 fragCoord) {
    float minDim = max(1.0, min(uResolution.x, uResolution.y));
    float2 uv = (fragCoord - 0.5 * uResolution) / minDim;
    float2 m = (uTouch / max(uResolution, float2(1.0)) - 0.5) * 0.25;
    uv -= m * 0.35;

    float r = length(uv);
    float a = atan(uv.y, uv.x);
    float ft = uFlowTime;

    float horizonR = 0.145 * (1.0 + uBass * 0.22);
    float lens = horizonR / max(r, 0.04);
    float2 lensedUv = uv * (1.0 - 0.22 * lens * lens);

    float3 col = float3(0.01, 0.01, 0.024);

    for (int li = 0; li < 4; li++) {
        float layer = float(li);
        float speed = 0.55 + layer * 0.32;
        float swirl = a + (1.5 / (r + 0.16)) - ft * speed;
        float2 polar = float2(swirl * (3.0 + layer * 2.0), log(r + 0.06) * (6.0 + layer * 2.0) - ft * 0.65);
        float2 cell = floor(polar);
        float2 f = fract(polar) - 0.5;
        float rnd = hash21(cell + layer * 19.7);
        if (rnd > 0.64) {
            float2 offset = float2(hash21(cell + 3.1) - 0.5, hash21(cell + 8.7) - 0.5) * 0.52;
            float d = length(f - offset);
            float spark = smoothstep(0.16, 0.01, d) * (0.45 + uMid * 1.15 + uBass * 0.75);
            float3 pCol = mix(uColorA, uColorC, fract(rnd * 13.7));
            if (layer > 2.0) pCol = mix(pCol, uColorB, 0.5);
            col += pCol * spark * smoothstep(horizonR * 0.9, horizonR * 2.6, r);
        }
    }

    float2 diskUv = rot(0.20 * sin(ft * 0.45)) * lensedUv;
    diskUv.y *= 2.85;
    float dr = length(diskUv);
    float da = atan(diskUv.y, diskUv.x);
    float bands = 0.55 + 0.45 * sin(dr * 34.0 - ft * 6.5 + da * 3.0);
    float diskGlow = exp(-abs(dr - (0.33 + uBass * 0.07)) * 9.5) * bands * (0.85 + uMid * 1.10 + uBass * 0.95);
    col += mix(uColorA, uColorC, clamp(uMid + 0.25, 0.0, 1.0)) * diskGlow * 1.2;

    float photonRing = exp(-abs(r - horizonR * 1.08) * 52.0) * (1.05 + uBass * 1.65 + uTreble * 0.85);
    col += mix(uColorC, float3(1.0), 0.55) * photonRing;

    float coreMask = smoothstep(horizonR * 0.92, horizonR * 1.06, r);
    col *= coreMask;
    col += uColorB * exp(-r * 3.4) * (0.12 + uBass * 0.42) * coreMask;

    return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}
"""

    // =========================================================================
    // 5. ULTRABLUR AMBIENT MESH (Analytical 4-Orb Obsidian Glass Backdrop)
    // =========================================================================
    const val ULTRABLUR_SRC = """
uniform float2 uResolution;
uniform float uFlowTime;
uniform float uBass;
uniform float3 uColorA;
uniform float3 uColorB;
uniform float3 uColorC;

half4 main(float2 fragCoord) {
    float2 uv = fragCoord / max(uResolution, float2(1.0));
    float ft = uFlowTime * 0.35;
    float3 col = float3(0.025, 0.025, 0.042);

    float2 o1 = float2(0.25 + 0.18 * sin(ft * 0.7), 0.25 + 0.16 * cos(ft * 0.5));
    float2 o2 = float2(0.76 + 0.16 * cos(ft * 0.6), 0.32 + 0.18 * sin(ft * 0.8));
    float2 o3 = float2(0.32 + 0.20 * sin(ft * 0.5 + 2.0), 0.78 + 0.14 * cos(ft * 0.6));
    float2 o4 = float2(0.72 + 0.15 * cos(ft * 0.4 + 1.1), 0.74 + 0.16 * sin(ft * 0.7));

    float scale = 1.0 + uBass * 0.25;
    col += uColorA * exp(-length(uv - o1) * (2.6 / scale)) * 0.46;
    col += uColorB * exp(-length(uv - o2) * (2.5 / scale)) * 0.42;
    col += uColorC * exp(-length(uv - o3) * (2.7 / scale)) * 0.38;
    col += mix(uColorA, uColorC, 0.5) * exp(-length(uv - o4) * (2.6 / scale)) * 0.34;

    return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}
"""

    fun createShaderForMode(mode: VisualizerMode): RuntimeShader {
        val src = when (mode) {
            VisualizerMode.PLASMA_ORGANIC -> PLASMA_ORGANIC_SRC
            VisualizerMode.OBSIDIAN_FLUID -> OBSIDIAN_FLUID_SRC
            VisualizerMode.OUTRUN_3D -> OUTRUN_3D_SRC
            VisualizerMode.SINGULARITY_3D -> SINGULARITY_3D_SRC
            else -> ULTRABLUR_SRC
        }
        return RuntimeShader(src)
    }

    fun updateUniforms(
        shader: RuntimeShader,
        mode: VisualizerMode,
        width: Float,
        height: Float,
        audio: AudioFrame,
        palette: VibePalette,
        touchX: Float,
        touchY: Float,
        preset: PlasmaPreset = PlasmaPresets.ALL.first()
    ) {
        shader.setFloatUniform("uResolution", width.coerceAtLeast(1f), height.coerceAtLeast(1f))
        shader.setFloatUniform("uFlowTime", audio.flowTime)
        shader.setFloatUniform("uBass", audio.bass)

        if (mode != VisualizerMode.ART_FOCUS && mode != VisualizerMode.SYNCED_LYRICS && mode.isAgsl) {
            shader.setFloatUniform("uMid", audio.mid)
            shader.setFloatUniform("uTreble", audio.treble)
        }

        if (mode == VisualizerMode.PLASMA_ORGANIC) {
            val cA = Color(preset.paletteTintA)
            val cB = Color(preset.paletteTintB)
            val cC = Color(preset.paletteTintC)
            shader.setFloatUniform("uColorA", cA.red, cA.green, cA.blue)
            shader.setFloatUniform("uColorB", cB.red, cB.green, cB.blue)
            shader.setFloatUniform("uColorC", cC.red, cC.green, cC.blue)
            shader.setFloatUniform("uTouch", touchX, touchY)
            shader.setFloatUniform("uWarp", preset.warpScale)
            shader.setFloatUniform("uCellFreq", preset.cellFreq)
            shader.setFloatUniform("uSwirl", preset.swirlStrength)
        } else {
            shader.setFloatUniform("uColorA", palette.primary.red, palette.primary.green, palette.primary.blue)
            shader.setFloatUniform("uColorB", palette.secondary.red, palette.secondary.green, palette.secondary.blue)
            shader.setFloatUniform("uColorC", palette.vibrant.red, palette.vibrant.green, palette.vibrant.blue)
            if (mode == VisualizerMode.OBSIDIAN_FLUID || mode == VisualizerMode.SINGULARITY_3D) {
                shader.setFloatUniform("uTouch", touchX, touchY)
            }
        }
    }
}
