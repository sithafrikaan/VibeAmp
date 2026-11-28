package com.vibeamp.android.visualizers

import android.graphics.RuntimeShader
import com.vibeamp.android.model.AudioFrame
import com.vibeamp.android.model.PlasmaPreset
import com.vibeamp.android.model.PlasmaPresets
import com.vibeamp.android.model.VibePalette
import com.vibeamp.android.model.VisualizerMode

/**
 * VibeAmp Android 13+ Native AGSL (Android Graphics Shading Language) GPU Shaders
 * Lean, pruned beta shader set (<0.3ms/frame on Skia/Vulkan GPU):
 *  - PLASMA_ORGANIC_SRC : Audio-reactive MilkDrop cellular warp backing Live Wallpaper MilkDrop mode
 *  - ULTRABLUR_SRC      : Analytical 4-orb Obsidian Glass ambient backdrop for Art / Spectrum / Lyrics / Docked
 */
object AgslShaders {

    // =========================================================================
    // 1. MILKDROP CELLULAR WARP (Live Wallpaper Native GPU Shader)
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

    float dTouch = length(uv - touch);
    float2 p = uv * uCellFreq;
    p += 0.35 * float2(sin(p.y * 0.9 + ft * 0.85), cos(p.x * 0.9 - ft * 0.72)) * (uWarp * 0.45 + uBass * 0.45);
    p = rot(sin(ft * 0.18) * 0.25 * uSwirl) * p;
    p += normalize(uv - touch + 0.001) * exp(-dTouch * 4.0) * 0.28;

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
    float nucleus = smoothstep(0.32 + uBass * 0.16, 0.04, d1);
    float ridge = exp(-(d2 - d1) * 9.5);
    float waveField = 0.5 + 0.5 * sin(uv.x * 4.5 + uv.y * 3.0 + ft * 0.9 + d1 * 5.0);

    float3 baseField = mix(uColorA, uColorC, smoothstep(0.15, 0.85, waveField));
    float3 cellGlow = mix(uColorB, uColorC, fract(cellId * 3.7 + uMid * 0.35));

    float3 col = baseField * (0.35 + 0.55 * (1.0 - edge)) * (0.8 + uBass * 0.60);
    col = mix(col, cellGlow * (0.95 + uMid * 0.50), smoothstep(0.18, 0.65, d1) * edge);
    col *= (1.0 - nucleus * 0.88);
    col += mix(uColorB, float3(1.0), 0.35) * ridge * (0.45 + uTreble * 0.80 + uBass * 0.40);

    float vig = 1.0 - smoothstep(0.55, 1.38, length(uv));
    col *= (0.42 + 0.58 * vig);
    col = col / (1.0 + col * 0.32);

    return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}
"""

    // =========================================================================
    // 2. ULTRABLUR AMBIENT MESH (Analytical 4-Orb Obsidian Glass Backdrop)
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

    fun createMilkWarpShader(): RuntimeShader = RuntimeShader(PLASMA_ORGANIC_SRC)

    fun updateMilkWarpUniforms(
        shader: RuntimeShader,
        width: Float,
        height: Float,
        audio: AudioFrame,
        palette: VibePalette,
        touchX: Float,
        touchY: Float
    ) {
        shader.setFloatUniform("uResolution", width.coerceAtLeast(1f), height.coerceAtLeast(1f))
        shader.setFloatUniform("uFlowTime", audio.flowTime)
        shader.setFloatUniform("uBass", (audio.bass * 1.45f).coerceAtMost(1.35f))
        shader.setFloatUniform("uMid", (audio.mid * 1.45f).coerceAtMost(1.35f))
        shader.setFloatUniform("uTreble", (audio.treble * 1.45f).coerceAtMost(1.35f))
        shader.setFloatUniform("uColorA", palette.primary.red, palette.primary.green, palette.primary.blue)
        shader.setFloatUniform("uColorB", palette.vibrant.red, palette.vibrant.green, palette.vibrant.blue)
        shader.setFloatUniform("uColorC", palette.tertiary.red, palette.tertiary.green, palette.tertiary.blue)
        shader.setFloatUniform("uTouch", touchX, touchY)
        shader.setFloatUniform("uWarp", 2.35f + audio.bass * 0.9f)
        shader.setFloatUniform("uCellFreq", 3.6f)
        shader.setFloatUniform("uSwirl", 1.45f)
    }

    fun createShaderForMode(mode: VisualizerMode): RuntimeShader {
        return RuntimeShader(ULTRABLUR_SRC)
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
        shader.setFloatUniform("uColorA", palette.primary.red, palette.primary.green, palette.primary.blue)
        shader.setFloatUniform("uColorB", palette.secondary.red, palette.secondary.green, palette.secondary.blue)
        shader.setFloatUniform("uColorC", palette.vibrant.red, palette.vibrant.green, palette.vibrant.blue)
    }
}
