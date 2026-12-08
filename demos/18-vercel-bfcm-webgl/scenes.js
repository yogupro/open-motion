// Unified 3D WebGL2 scene engine for Vercel BFCM 2026 — 1:1 5fps-verified choreography.
// Zero mouse-hover tilt. Every 3D scene is driven directly by GSAP ScrollTrigger + Lenis
// section progress in exact pixel-lockstep with the flowing DOM sections:
//   1. Global Traffic World Map -> Deep NA Dive -> Vertical City Rods Morph (00.0–04.0s)
//   2. San Jose Oblique Network + Vertical Pillars + Horizon Flip & Roll Exit (04.0–07.8s)
//   3. Total Requests River + 5-Stream Split + Firewall Cell-Igniting Shield + Cache Orbs (07.8–22.2s)
//   4. 360° Needle Warp Burst -> Pulsing Full-Screen Laser Rays -> Single Central Orb Collapse (22.4–27.0s)
//   5. Orb-to-Boulevard Expansion -> SONOS/cozey/KHAITE High-Speed Flythrough -> UA Tower Flyover -> Aerial Skyline (27.2–37.0s)

import { loadWorldPoints, loadSanJosePoints, loadSanJoseBeams } from './geo-data.js';
import {
  clamp, lerp, smoothstep, smootherstep,
  mat4Perspective, mat4LookAt, mat4Multiply,
  createProgram, getUniforms, HDRBloomPipeline, createBrandBillboardTextures
} from './gl-core.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =========================================================================
// SHADERS
// =========================================================================

// 1. World Map Dot Shader — Co-registered on the EXACT same y=0 ground plane as San Jose!
// California (-0.615, 0.175) maps to (-0.55, 0, -0.50) at scale S = 15.2 so ONE single camera
// dives smoothly from full global top-down view straight into the 3D oblique US network.
const WORLD_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in float aInten;
layout(location = 2) in vec2 aSeed;

uniform mat4 uVP;
uniform float uTime;
uniform float uDpr;
uniform float uOpacity;
uniform float uDissolve; // 0..1 spatial West-to-East dissolve as detailed US network sharpens in
uniform float uAurora;   // 0..1 subtle violet/lavender tint on Midwest/East US dots during dive

out float vAlpha;
out float vSoft;
out vec3 vColor;

void main() {
  // Unified y=0 ground plane co-registered to San Jose California hotspot (-0.55, 0, -0.50)
  vec3 wp = vec3(
    (aPos.x * 1.7778 + 1.09335) * 15.2 - 0.55,
    0.0,
    (-aPos.y + 0.175) * 15.2 - 0.50
  );

  float wave = 0.5 + 0.5 * sin(uTime * (1.35 + aSeed.y * 2.6) + aSeed.x * 6.2831);
  float burst = pow(wave, 8.0) * smoothstep(0.36, 0.94, aInten);

  vec4 clip = uVP * vec4(wp, 1.0);
  gl_Position = clip;

  float viewDist = max(0.85, clip.w);
  // Natural perspective scale: exact 1.0x at Hero (D0 = 38.0), enlarging smoothly to big luminous bokeh as camera dives!
  float zoomScale = pow(38.0 / viewDist, 0.78);
  float baseSize = mix(1.55, 5.1, pow(aInten, 1.48)) + burst * 2.6;
  float sz = baseSize * zoomScale * uDpr;
  gl_PointSize = clamp(sz, 1.1, 38.0 * uDpr);

  // Focused subtle violet/lavender glow on Midwest/Great-Lakes patch (REF 03.4–03.9s: West/Texas/East stay crisp white!)
  vec2 usMid = vec2(-0.46, 0.21);
  float dUS = length((aPos - usMid) * vec2(4.4, 5.2));
  float auroraMask = exp(-dUS * dUS * 2.4) * uAurora * smoothstep(0.28, 0.85, aInten);

  vec2 usEast = vec2(-0.37, 0.16);
  float dEast = length((aPos - usEast) * vec2(3.8, 4.4));
  float coolMask = exp(-dEast * dEast * 2.8) * uAurora * 0.42;

  // West Coast dissolves first as detailed sjGeo sharpens in; big Midwest/East bokeh dots sweep off-right (REF 3.7-3.95s)!
  float eastLag = smoothstep(-0.62, -0.34, aPos.x) * 0.44;
  float localFade = 1.0 - smoothstep(eastLag, eastLag + 0.56, uDissolve);
  float nearFade = smoothstep(1.2, 3.0, clip.w);

  float lum = mix(0.24, 1.82, pow(aInten, 1.52)) + burst * 1.05;
  vec3 col = vec3(lum);
  col = mix(col, vec3(0.84, 0.52, 1.24) * lum * 1.18, clamp(auroraMask * 0.72, 0.0, 0.72));
  col = mix(col, vec3(0.78, 0.86, 1.18) * lum * 1.06, clamp(coolMask * 0.42, 0.0, 0.42));

  vColor = col;
  vAlpha = uOpacity * localFade * nearFade * mix(0.42, 1.0, pow(aInten, 0.72));
  vSoft = mix(0.28, 0.65, aInten) + clamp((zoomScale - 1.0) * 0.11, 0.0, 0.28);
}`;

const SOFT_POINT_FS = `#version 300 es
precision highp float;
in float vAlpha;
in float vSoft;
in vec3 vColor;
out vec4 fragColor;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * mix(6.2, 2.3, clamp(vSoft, 0.0, 1.0)));
  float edge = smoothstep(1.0, 0.10, r2);
  float a = core * edge * vAlpha;
  fragColor = vec4(vColor * a, a);
}`;

// 2. San Jose / Continental US Ground Map Shader (shares exact y=0 plane & unified camera with World Map!)
const SANJOSE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aXZ;
layout(location = 1) in float aInten;
layout(location = 2) in vec2 aSeed;

uniform mat4 uVP;
uniform float uTime;
uniform float uDpr;
uniform float uOpacity;
uniform float uFocalDist;
uniform float uScatter; // 0..1 during 07.4–07.8s dissolves edge into descending snow sparks!

out float vAlpha;
out float vSoft;
out vec3 vColor;

void main() {
  vec3 wp = vec3(aXZ.x, 0.0, aXZ.y);
  // During flip exit (07.4–07.8s), part of the cloud rains softly downward as sparks into Scene 3
  if (uScatter > 0.001) {
    float drop = uScatter * uScatter * (1.2 + aSeed.x * 4.5);
    wp.y -= drop * step(0.55, aSeed.y);
    wp.x += (aSeed.x - 0.5) * uScatter * 1.4;
  }

  vec4 clip = uVP * vec4(wp, 1.0);
  gl_Position = clip;

  float viewDist = max(0.35, clip.w);
  float coc = smoothstep(1.2, 6.4, abs(viewDist - uFocalDist));

  float twinkle = 0.88 + 0.12 * sin(uTime * (2.0 + aSeed.y * 3.0) + aSeed.x * 6.2831);
  float pulse = pow(0.5 + 0.5 * sin(uTime * 2.4 + aSeed.x * 19.0), 10.0) * smoothstep(0.45, 0.9, aInten);

  float sharpSz = mix(1.9, 6.4, pow(aInten, 1.22)) * (5.3 / viewDist);
  float bokehSz = sharpSz + coc * (9.5 + aInten * 7.0);
  gl_PointSize = clamp(bokehSz * uDpr, 1.35, 38.0 * uDpr);

  float energy = 1.0 / (1.0 + coc * 1.22);
  // Subtle San Jose / SFO1 hotspot focal glow on the West Coast anchor (matching REF 4.15-4.35s)
  float dSJ = length((aXZ - vec2(-0.55, -0.42)) * vec2(1.15, 1.35));
  float sjHot = exp(-dSJ * dSJ * 2.4) * smoothstep(0.25, 0.85, aInten);
  float lum = (mix(0.48, 2.45, pow(aInten, 1.22)) + pulse * 1.15 + sjHot * 0.85) * twinkle * energy;

  float distFade = smoothstep(38.0, 11.0, viewDist);
  vColor = vec3(lum);
  vAlpha = uOpacity * distFade * mix(0.58, 1.0, aInten);
  vSoft = mix(0.22, 0.90, coc);
}`;

// 2b. Unified True 3D World-Space Vertical Light Pillars (+Y perpendicular to y=0 ground plane!)
// Used for BOTH zooming US hubs AND settled San Jose pillars through the EXACT same camera matrix!
const BEAM_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;   // x in [-1,1], y in [0,1]
layout(location = 1) in vec2 aBaseXZ;   // world x, z on y=0 ground plane
layout(location = 2) in vec3 aBeamMeta; // strength, height3D, phase

uniform mat4 uVP;
uniform vec2 uInvRes;
uniform float uDpr;
uniform float uRise;    // 0..1 smooth upward elongation during dive
uniform float uOpacity;

out vec2 vUv;
out float vStrength;
out float vPhase;
out float vDist;

void main() {
  float h = aBeamMeta.y * uRise * 2.35;
  vec4 baseClip = uVP * vec4(aBaseXZ.x, 0.0, aBaseXZ.y, 1.0);
  vec4 topClip  = uVP * vec4(aBaseXZ.x, h,   aBaseXZ.y, 1.0);

  vec4 midClip = mix(baseClip, topClip, aCorner.y);
  float w = max(0.35, midClip.w);
  float bw = max(0.35, baseClip.w);
  float tw = max(0.35, topClip.w);

  // True 3D projected pillar axis in screen pixels for crisp 1px-1.6px width at any camera pitch/roll!
  vec2 res = 1.0 / max(uInvRes, vec2(1e-5));
  vec2 basePx = (baseClip.xy / bw) * 0.5 * res;
  vec2 topPx  = (topClip.xy  / tw) * 0.5 * res;
  vec2 axisPx = topPx - basePx;
  float axisLen = length(axisPx);
  vec2 dirPx = axisLen > 0.5 ? (axisPx / axisLen) : vec2(0.0, 1.0);
  vec2 perpPx = vec2(-dirPx.y, dirPx.x);

  float halfWidthPx = mix(0.95, 1.65, aBeamMeta.x) * uDpr;
  vec2 offsetNdc = perpPx * (aCorner.x * halfWidthPx) * uInvRes * 2.0;

  gl_Position = vec4(midClip.xy + offsetNdc * w, midClip.z, w);
  vUv = vec2(aCorner.x * 0.5 + 0.5, aCorner.y);
  // Suppress beams when seen nearly straight end-on from top-down (prevent short stubby dashes)
  float projVis = smoothstep(16.0, 52.0, axisLen);
  vStrength = aBeamMeta.x * uOpacity * projVis * smoothstep(0.0, 0.22, uRise);
  vPhase = aBeamMeta.z;
  vDist = bw;
}`;

const BEAM_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vStrength;
in float vPhase;
in float vDist;
uniform float uTime;
out vec4 fragColor;

void main() {
  float dx = abs(vUv.x - 0.5) * 2.0;
  float core = exp(-dx * dx * 9.5);
  float vFade = smoothstep(1.0, 0.08, vUv.y) * smoothstep(0.0, 0.025, vUv.y);
  float baseDot = exp(-vUv.y * 28.0) * 0.65;

  float p1 = fract(uTime * 0.30 + vPhase);
  float bead = exp(-pow((vUv.y - p1) * 28.0, 2.0)) * 0.68;

  float distFade = smoothstep(26.0, 5.2, vDist) * smoothstep(1.1, 2.6, vDist);
  float inten = core * (vFade * 0.18 + baseDot + bead * vFade) * vStrength * distFade;
  fragColor = vec4(vec3(inten * 0.88), inten);
}`;

// 3. Unified Twisting 3D Silk-Ribbon Particle Stream (14,000 micro-stars across 2 intertwined silk ribbons!)
// Reproduces REF rainbow_river.png & rainbow_split.png:
//   - Scene 3 (River): Flat twisting 3D silk ribbons -> blazing narrow edge-on pinch waists & wide face-on silk sheets
//   - Scene 4 (5-Split): Broad stadium lantern arcs aligned dead-center on 45%/3%/3%/38%/11% with clean dark text band
//   - Scene 5 (Firewall): Funnel onto triangular shield with amber deflection burst
//   - Scene 6 (Cache): Calm silky braided core feeding the weeping-willow Edge Cache branches
const STREAM_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aData;   // x: laneIdx (0..4), y: yPhase (0..1), z: uRib (-1..1 across ribbon), w: ribbonId (0 or 1)
layout(location = 1) in vec4 aStrand; // x: speed, y: threadJitter, z: dustJitterX, w: dustJitterZ
layout(location = 2) in vec3 aRand;   // x: sizeRand, y: brightRand, z: isBlocked

uniform mat4 uVP;
uniform float uTime;
uniform float uDpr;
uniform float uOpacity;
uniform float uCamY;
uniform float uVortex; // 0..1 right at end of Cache (22.3s–22.4s): funnels river smoothly into center tunnel portal!

out float vAlpha;
out float vSoft;
out vec3 vColor;

void main() {
  // Continuous vertical world coordinate spanning Y = +3.8 down to Y = -19.6 (23.4 units)
  float cycle = fract(aData.y + uTime * aStrand.x);
  float y = 3.8 - cycle * 23.4;

  float laneIdx = aData.x;
  float uRib    = aData.z; // Coherent cross-ribbon position in [-1, 1] (quantized to sleek silk threads!)
  float ribId   = aData.w; // 0.0 = Primary ribbon sheet, 1.0 = Intertwined secondary ribbon sheet

  // Smooth transition from twisting Silk River (Scene 3) -> calmer silky core in Cache (Scene 6)
  // Always keep edge0 < edge1 for strict GLSL ES 3.00 compliance (zero Metal/ANGLE UB!)
  float cacheZone = 1.0 - smoothstep(-12.6, -10.4, y);

  // Flowing S-curve spine matching REF rainbow_river.png (gentle sinuous wave, calmer in Cache!)
  float spineAmp = mix(1.0, 0.20, cacheZone);
  float spineX = (0.18 * sin(y * 0.86 + uTime * 0.44)
                + 0.08 * sin(y * 1.72 - uTime * 0.70)) * spineAmp;
  // Secondary intertwined silk sheet weaves tightly with primary sheet so BOTH pinch together into blazing waists!
  float ribOffX = (ribId > 0.5 ? 1.0 : -1.0) * 0.055 * sin(y * 1.12 - uTime * 0.46 + 0.35) * mix(1.0, 0.40, cacheZone);

  // Scene 4: Broad rounded stadium/lantern bow spanning y = -1.6 -> -8.05 so ALL 5 lanes finish merging
  // cleanly back into ONE single twisted silk river 1.8 units ABOVE the Firewall shield (matches REF ref_fw_rainbow_045s.png!)
  float openBow  = 1.0 - smoothstep(-4.10, -1.55, y);
  float closeBow = smoothstep(-8.05, -6.35, y);
  float splitEnv = pow(max(0.0, openBow * closeBow), 0.72);

  // 5 proportional lanes aligned DEAD-CENTER on the 5 DOM columns at eyeZ = 6.15 (19.6%, 34.8%, 50%, 65.2%, 80.4%)!
  float laneX = (laneIdx - 2.0) * 1.34;
  float laneSway = (0.14 * sin(y * 0.96 + laneIdx * 1.75 + uTime * 0.42)
                  + 0.06 * cos(y * 1.88 - laneIdx * 1.15 - uTime * 0.58)) * splitEnv;

  // COHERENT 3D TWISTING SILK RIBBON GEOMETRY:
  // Tight 0.32 rad inter-ribbon phase keeps BOTH ribbons pinching edge-on together into razor-bright silk waists!
  float riverTwist = y * 1.16 - uTime * 0.42 + ribId * 0.32;
  float splitTwist = y * 1.12 - uTime * 0.42 + laneIdx * 1.45 + ribId * 0.42;
  float twist = mix(riverTwist, splitTwist, splitEnv);

  // Ribbon half-width: expressive silk in River, proportional per lane in 5-Split, calmer in Cache!
  float laneWidth = (laneIdx == 1.0 || laneIdx == 2.0) ? 0.095
                  : (laneIdx == 4.0) ? 0.165
                  : 0.255;
  float ribW = mix(0.36, laneWidth, splitEnv);
  ribW = mix(ribW, 0.20, cacheZone);

  // Subtle cross-ribbon silk fold ripple when seen face-on
  float fold = sin(uRib * 2.4 + y * 0.9 - uTime * 0.4) * 0.042 * ribW;
  float localR = uRib * ribW;
  float strandX = cos(twist) * localR + fold + aStrand.z;
  float strandZ = sin(twist) * localR * 1.15 + aStrand.w;

  // When seen edge-on (|cos(twist)| -> 0), all 14 threads fold together -> blazing bright silk pinch waist!
  float edgeOn = 1.0 - abs(cos(twist));
  float causticBoost = 1.0 + edgeOn * edgeOn * 0.95 + pow(abs(uRib), 2.0) * 0.32;

  float x = mix(spineX + ribOffX, laneX + laneSway, splitEnv) + strandX;
  float z = strandZ;

  // Scene 5: Firewall interception at y = -9.85 (matches REF ref_fw_rainbow_045s.png!)
  // River gently flares into a landing cone across the central shield cluster, allowed traffic flows straight through,
  // and blocked particles halt/splash tightly RIGHT AT their exact (x, z) impact point on y = fwY (no giant sideways explosion!)
  float fwY = -9.85;
  float fwFlare = exp(-pow((y - fwY) * 0.68, 2.0));
  x *= (1.0 + fwFlare * 0.95);
  z *= (1.0 + fwFlare * 1.15);

  float isBlocked = aRand.z;
  float belowFw = max(0.0, fwY - y);
  float hitProximity = exp(-pow((y - fwY) * 3.2, 2.0));

  float blockedAlpha = 1.0;
  vec3 col = vec3(1.0);

  if (isBlocked > 0.5) {
    if (y < fwY) {
      // Tight, crisp local deflection splash right at the particle's ACTUAL landing point (x, fwY, z)!
      float tBounce = clamp(belowFw * 3.8, 0.0, 1.0);
      float splashAng = uRib * 6.28 + aData.x * 2.1 + aRand.x * 6.28;
      float splashRad = tBounce * (0.06 + aRand.y * 0.16);
      x += cos(splashAng) * splashRad;
      z += sin(splashAng) * splashRad;
      y = fwY + sin(tBounce * 3.14159) * (0.04 + aRand.x * 0.06);
      blockedAlpha = (1.0 - tBounce) * (1.0 - tBounce);
      col = mix(vec3(1.95, 1.25, 0.45), vec3(1.45, 0.52, 0.08), tBounce);
    } else if (hitProximity > 0.08) {
      col = mix(vec3(1.0), vec3(1.65, 0.94, 0.30), hitProximity * 0.85);
    }
  } else {
    // Allowed traffic passes cleanly through the shield with subtle warm refraction right at y = fwY
    col = mix(vec3(1.0), vec3(1.24, 0.96, 0.68), hitProximity * 0.48);
    float belowCache = 1.0 - smoothstep(-16.6, -13.2, y);
    x *= mix(1.0, 0.82, belowCache);
  }

  // Crystal-clean pure-black horizontal corridor right across the 5 stat labels at y ~ -5.55 (matches rainbow_split.png!)
  float textBandFade = 1.0 - 0.97 * exp(-pow((y + 5.55) * 1.25, 2.0)) * smoothstep(0.35, 0.80, splitEnv);

  // Seam 3 Weld (22.3–22.4s): Right after Cache orbs clear top, pull lone vertical river smoothly into a glowing central vortex portal!
  if (uVortex > 0.001) {
    float relY = y - uCamY;
    float pull = uVortex * uVortex;
    x = mix(x, x * (0.28 + 0.35 * abs(relY)), pull);
    y = mix(y, uCamY + relY * (1.0 - pull * 0.72), pull);
    z = mix(z, -2.5 * pull, pull);
  }

  vec4 clip = uVP * vec4(x, y, z, 1.0);
  gl_Position = clip;

  float viewDist = max(0.5, clip.w);
  float twinkle = 0.72 + 0.28 * sin(uTime * (2.4 + aRand.x * 3.2) + aStrand.y * 28.0 + aRand.y * 19.0);
  // Crisp luminous starlight micro-dust (1.1..3.1px) with subtle boost on blazing ribbon folds!
  float sz = mix(1.15, 3.25, pow(aRand.x, 2.0)) * (5.9 / viewDist) * uDpr;
  if (isBlocked > 0.5 && belowFw > 0.0) sz *= 1.38;
  gl_PointSize = clamp(sz, 1.05, 13.0 * uDpr);

  float cycleFade = smoothstep(0.0, 0.04, cycle) * (1.0 - smoothstep(0.94, 1.0, cycle));
  float camBand = 1.0 - smoothstep(2.4, 5.6, abs(y - uCamY));

  float lum = mix(0.42, 1.58, pow(aRand.y, 1.55)) * twinkle * causticBoost;
  vColor = col * lum;
  vAlpha = uOpacity * blockedAlpha * cycleFade * camBand * textBandFade;
  vSoft = mix(0.24, 0.50, aRand.x);
}`;

// 4a. Firewall Triangular Shield Plane — Exact Front-to-Back Lattice + 8 Stochastic Raindrop Double-Ring Ripples!
// Shares the EXACT same 8-channel stochastic impact coordinates (hx, hz, dur, ph) as FIREWALL_IMPACT_VS:
// Each arriving blocked packet triggers a crisp golden starburst -> expanding DOUBLE concentric ripple rings
// -> local hexagonal/triangular wireframe edge & 6-point vertex ignition as the wave crosses the shield!
const FIREWALL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
uniform mat4 uVP;
uniform float uPlaneY;
out vec2 vPlaneXZ;

void main() {
  vec2 xz = aPos * 4.8;
  vPlaneXZ = xz;
  gl_Position = uVP * vec4(xz.x, uPlaneY, xz.y, 1.0);
}`;

const FIREWALL_FS = `#version 300 es
precision highp float;
in vec2 vPlaneXZ;
uniform float uTime;
uniform float uOpacity;
out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

// Shared vertex-snapped impact landing coordinate on the triangular shield (IDENTICAL in FIREWALL_IMPACT_VS!)
// Snaps every impact to an EXACT integer lattice vertex (iu, iv) so every ripple bursts from a real 6-point
// vertex star and simultaneously ignites the surrounding 6-sided hexagon perimeter like REF 16.53-16.73s!
vec2 fwImpactPos(float ch, float slot) {
  float h1 = hash21(vec2(ch * 13.7 + 1.1, slot * 7.3 + 2.3));
  float h2 = hash21(vec2(ch * 29.1 + 3.7, slot * 11.9 + 5.1));
  // Skewed lattice integer coordinates clustered organically around the river footprint
  float iu = floor((h1 * 2.0 - 1.0) * 2.35 + 0.5); // -2 .. +2
  float iv = floor((h2 * 2.0 - 1.0) * 2.95 + 0.5); // -3 .. +3
  // Shift iu slightly so center cluster stays symmetric around (0,0) in Euclidean XZ
  float pX = (iu - floor(iv * 0.5)) + iv * 0.5;
  float pY = iv * 0.8660254;
  // Invert p = vec2(xz.y, xz.x) * 2.35 -> xz = vec2(pY, pX) / 2.35
  return vec2(pY, pX) / 2.35;
}

void main() {
  // Rotate 90° so lattice has crisp front-to-back vertical lines + ±60° diagonals (matches REF ref_fw_rainbow_045s.png!)
  vec2 p = vec2(vPlaneXZ.y, vPlaneXZ.x) * 2.35;
  float r = length(vPlaneXZ);

  // Equilateral triangular lattice coordinates (u, v) for crisp wireframes & 6-point vertex stars
  float invSqrt3 = 0.57735027;
  vec2 skew = vec2(p.x - p.y * invSqrt3, p.y * 2.0 * invSqrt3);
  vec2 f = fract(skew);
  float upper = step(1.0, f.x + f.y);

  // Exact distance to nearest of the 3 edges of this equilateral triangle cell
  float e1 = upper < 0.5 ? f.x : (1.0 - f.x);
  float e2 = upper < 0.5 ? f.y : (1.0 - f.y);
  float e3 = upper < 0.5 ? (1.0 - f.x - f.y) : (f.x + f.y - 1.0);
  float edgeDist = min(e1, min(e2, e3));

  // Ultra-delicate hair-thin silver wireframe + crisp 6-point intersection stars
  float wire = 1.0 - smoothstep(0.0, 0.022, edgeDist);
  float wireHalo = 1.0 - smoothstep(0.0, 0.075, edgeDist);
  float dVert = min(length(f), min(length(f - vec2(1.0, 0.0)), min(length(f - vec2(0.0, 1.0)), length(f - vec2(1.0, 1.0)))));
  float vertexStar = exp(-dVert * dVert * 290.0);

  // 5 asynchronous stochastic vertex-snapped impact channels (2-3 crisp translucent amber double-rings active at once!)
  float doubleRing = 0.0;
  float impactFlash = 0.0;
  float waveHeat = 0.0;
  float cellGlow = 0.0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float dur = 0.88 + fi * 0.135;
    float ph  = fract(fi * 0.413 + 0.17);
    float raw = uTime / dur + ph;
    float slot = floor(raw);
    float age  = fract(raw); // 0.0 = exact millisecond packet struck this exact lattice vertex!

    // Stochastic gate so impacts breathe naturally (never overcrowded whiteout!)
    float gate = hash21(vec2(fi * 19.3, slot * 5.9));
    if (gate < 0.22) continue;
    float str = mix(0.68, 1.08, smoothstep(0.22, 0.98, gate));

    vec2 center = fwImpactPos(fi, slot);
    float d = length(vPlaneXZ - center);

    // 1. Crisp golden starburst right on the struck lattice vertex (age 0.00..0.22 -> REF t=16.53s!)
    float flashEnv = smoothstep(0.0, 0.026, age) * exp(-age * 10.5) * str;
    impactFlash += exp(-d * d * 54.0) * flashEnv * 1.15;

    // 2. Delicate translucent DOUBLE concentric raindrop ripple rings (outer crest r1 + crisp inner echo r2!)
    float fade1 = smoothstep(0.0, 0.05, age) * (1.0 - smoothstep(0.56, 0.96, age)) * str;
    float r1 = pow(age, 0.78) * 0.76;
    float crest1 = exp(-pow((d - r1) * 38.0, 2.0)) * fade1;

    float age2 = max(0.0, age - 0.12);
    float fade2 = smoothstep(0.12, 0.18, age) * (1.0 - smoothstep(0.50, 0.90, age)) * str;
    float r2 = pow(age2, 0.82) * 0.58;
    float crest2 = exp(-pow((d - r2) * 42.0, 2.0)) * fade2 * 0.78;

    doubleRing += (crest1 + crest2);

    // 3. When expanding ring crosses the 6 hexagon edges around the struck vertex (r ~ 0.36..0.44), they glow crisp gold!
    float sweepBand = exp(-pow((d - r1) * 14.0, 2.0)) * fade1
                    + exp(-pow((d - r2) * 16.0, 2.0)) * fade2 * 0.6;
    waveHeat += sweepBand * 0.92 + exp(-d * d * 18.0) * flashEnv * 0.95;

    // Whisper-soft translucent amber wash strictly inside the active ripple (never opaque!)
    float inside = (1.0 - smoothstep(max(0.02, r1 * 0.55), max(0.05, r1 + 0.06), d)) * fade1 * (1.0 - age * 0.72);
    cellGlow += inside * 0.11;
  }

  // Subtle warm atmospheric glow right where the central river rains onto the shield
  float riverCore = exp(-r * r * 2.5) * (0.34 + 0.06 * sin(uTime * 2.7));
  float planeMask = 1.0 - smoothstep(1.25, 3.85, r);

  vec3 silverCol = vec3(0.74, 0.78, 0.85);
  vec3 amberDeep = vec3(1.05, 0.36, 0.04);
  vec3 amberRich = vec3(1.42, 0.66, 0.16); // Rich fiery amber-orange (matches REF ref_fw_15fps.png, no pale blowout!)
  vec3 coreGold  = vec3(1.65, 1.05, 0.42);

  float localHeat = clamp(waveHeat + riverCore * 0.45, 0.0, 1.15);
  vec3 wireCol = mix(silverCol * 0.28, amberRich, clamp(localHeat * 0.90, 0.0, 1.0));
  vec3 starCol = mix(silverCol * 0.86, coreGold, clamp(localHeat * 0.82, 0.0, 1.0));

  vec3 col = wireCol * wire * (0.52 + localHeat * 1.45)
           + amberRich * wireHalo * clamp(waveHeat, 0.0, 1.0) * 0.42
           + starCol * vertexStar * (0.82 + localHeat * 1.15)
           + amberRich * doubleRing * 0.46
           + coreGold * impactFlash * 0.72
           + amberDeep * (cellGlow + riverCore * 0.10);

  col *= planeMask * uOpacity;
  float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);
  fragColor = vec4(col, alpha);
}`;

// 4b. Firewall Causally-Locked Incoming Blocked Packets + Tight Deflection Sparks!
// Shares the EXACT same vertex-snapped fwImpactPos(ch, slot) + 5-channel stochastic gate as FIREWALL_FS!
const FIREWALL_IMPACT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aMeta;  // x: ch (0..4), y: role (0=falling packet, 1=splash spark), z: seedA, w: seedB

uniform mat4 uVP;
uniform float uPlaneY;
uniform float uTime;
uniform float uDpr;
uniform float uOpacity;

out float vAlpha;
out float vSoft;
out vec3 vColor;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

vec2 fwImpactPos(float ch, float slot) {
  float h1 = hash21(vec2(ch * 13.7 + 1.1, slot * 7.3 + 2.3));
  float h2 = hash21(vec2(ch * 29.1 + 3.7, slot * 11.9 + 5.1));
  float iu = floor((h1 * 2.0 - 1.0) * 2.35 + 0.5);
  float iv = floor((h2 * 2.0 - 1.0) * 2.95 + 0.5);
  float pX = (iu - floor(iv * 0.5)) + iv * 0.5;
  float pY = iv * 0.8660254;
  return vec2(pY, pX) / 2.35;
}

void main() {
  float ch = aMeta.x;
  float isSplash = aMeta.y;
  float dur = 0.88 + ch * 0.135;
  float ph  = fract(ch * 0.413 + 0.17);
  float raw = uTime / dur + ph;
  float slot = floor(raw);
  float age  = fract(raw);

  vec3 pos = vec3(0.0);
  float alpha = 0.0;
  vec3 col = vec3(1.0);
  float sz = 2.4;

  if (isSplash < 0.5) {
    // Gate matches FIREWALL_FS next slot (slot + 1.0)
    float gate = hash21(vec2(ch * 19.3, (slot + 1.0) * 5.9));
    if (gate >= 0.22) {
      float lag = aMeta.z * 0.06;
      float u = clamp((age - lag) / max(0.01, 1.0 - lag), 0.0, 1.0);
      vec2 targetXZ = fwImpactPos(ch, slot + 1.0);
      vec2 startXZ = targetXZ * 0.22 + vec2((aMeta.w - 0.5) * 0.16, (aMeta.z - 0.5) * 0.12);
      vec2 xz = mix(startXZ, targetXZ, pow(u, 1.35));
      float y = uPlaneY + (1.0 - u) * 3.1;
      pos = vec3(xz.x, y, xz.y);

      float heat = smoothstep(0.62, 1.0, u);
      col = mix(vec3(1.10, 1.12, 1.18), vec3(1.65, 0.96, 0.34), heat);
      alpha = smoothstep(0.0, 0.15, u) * (1.0 - smoothstep(0.96, 1.0, u)) * mix(1.0, 0.62, aMeta.z);
      sz = mix(3.1, 1.8, aMeta.z) * (1.0 + heat * 0.28);
    }
  } else {
    // Gate matches FIREWALL_FS current slot
    float gate = hash21(vec2(ch * 19.3, slot * 5.9));
    if (gate >= 0.22) {
      vec2 hitXZ = fwImpactPos(ch, slot);
      float sAge = clamp(age / 0.40, 0.0, 1.0);
      float ang = aMeta.z * 6.28318 + slot * 2.1;
      float spd = 0.08 + aMeta.w * 0.20;
      vec2 xz = hitXZ + vec2(cos(ang), sin(ang)) * spd * pow(sAge, 0.65);
      float hop = sin(sAge * 3.14159) * (0.04 + aMeta.w * 0.09);
      pos = vec3(xz.x, uPlaneY + hop, xz.y);

      col = mix(vec3(1.75, 1.08, 0.42), vec3(1.25, 0.42, 0.05), sAge);
      alpha = smoothstep(0.0, 0.04, sAge) * (1.0 - sAge) * (1.0 - sAge) * step(age, 0.42);
      sz = mix(2.8, 1.3, sAge);
    }
  }

  vec4 clip = uVP * vec4(pos, 1.0);
  gl_Position = clip;

  float viewDist = max(0.5, clip.w);
  gl_PointSize = clamp(sz * (5.9 / viewDist) * uDpr, 1.0, 10.0 * uDpr);
  vColor = col;
  vAlpha = uOpacity * alpha;
  vSoft = isSplash > 0.5 ? 0.42 : 0.32;
}`;

// 5a. Edge Cache Nodes Shader — Stochastic Poisson Impact Physics + Photographic Starlight PSF!
// Uses the EXACT same hash-gated slot schedule as CACHE_BRANCH_VS so each node rests nearly dark
// when idle and blooms with a velvety attack & gentle decay ONLY when a real particle lands on it!
const CACHE_ORB_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPosSize; // x, y, z, baseSize
layout(location = 1) in vec4 aDurs;    // 3 irrational slot durations (s) + nodeId
layout(location = 2) in vec4 aPhases;  // 3 channel phases + baseIdle

uniform mat4 uVP;
uniform float uTime;
uniform float uDpr;
uniform float uOpacity;

out float vAlpha;
out vec3 vColor;
out float vHit;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

// Evaluates ONE stochastic channel shared identically with CACHE_BRANCH_VS:
// Only slots with hash > 0.40 emit a particle & trigger a bloom when u wraps 1.0 -> 0.0!
float slotBloom(float t, float dur, float ph, float nodeId, float chId) {
  float raw = t / dur + ph;
  float slot = floor(raw);
  float age  = fract(raw); // 0.0 = exact moment previous slot's particle arrived!

  // Previous slot (just impacted at age = 0.0): velvety 0.14s rise + silky ~0.85s decay all the way to 0!
  float hPrev = hash21(vec2(nodeId * 17.3 + chId * 5.7, slot - 1.0));
  float prevStr = smoothstep(0.40, 0.96, hPrev);
  float ageSec = age * dur;
  // Smooth organic bell-tail peaking ~0.07s after contact, fading smoothly to near-zero by ~1.1s
  float decay = smoothstep(0.0, 0.08, ageSec) * exp(-ageSec * 2.55) * 1.45;
  float prevGlow = prevStr * decay;

  // Current slot (approaching particle merging into orb's halo over last 0.18s before arrival!)
  float hCurr = hash21(vec2(nodeId * 17.3 + chId * 5.7, slot));
  float currStr = smoothstep(0.40, 0.96, hCurr);
  float remSec = (1.0 - age) * dur;
  float preGlow = currStr * (1.0 - smoothstep(0.0, 0.20, remSec)) * 0.62;

  return prevGlow + preGlow;
}

void main() {
  vec3 wp = aPosSize.xyz;
  vec4 clip = uVP * vec4(wp, 1.0);
  gl_Position = clip;

  float viewDist = max(0.5, clip.w);
  float nodeId = aDurs.w;

  float hit = slotBloom(uTime, aDurs.x, aPhases.x, nodeId, 0.0)
            + slotBloom(uTime, aDurs.y, aPhases.y, nodeId, 1.0) * 0.92
            + slotBloom(uTime, aDurs.z, aPhases.z, nodeId, 2.0) * 0.84;
  hit = min(hit, 1.55);

  // Idle nodes fade almost dark (whisper-soft ember ~0.04..0.08), blooming naturally when hit!
  float breath = 0.5 + 0.5 * sin(uTime * 0.9 + nodeId * 2.3);
  float idle = aPhases.w * (0.04 + 0.03 * breath);
  float energy = idle + hit;

  float sz = aPosSize.w * (0.34 + pow(clamp(energy, 0.0, 1.55), 0.72) * 0.92) * (5.6 / viewDist) * uDpr;
  gl_PointSize = clamp(sz, 6.0 * uDpr, 54.0 * uDpr);

  float lum = idle * 1.2 + hit * 1.55;
  vColor = vec3(lum);
  vAlpha = uOpacity * smoothstep(0.015, 0.10, energy);
  vHit = clamp(hit, 0.0, 1.35);
}`;

// Photographic lens starlight PSF: crisp tiny pinpoint center + velvety atmospheric fog halo (zero chalky disc!)
const CACHE_ORB_FS = `#version 300 es
precision highp float;
in float vAlpha;
in vec3 vColor;
in float vHit;
out vec4 fragColor;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float pinpoint = exp(-r2 * 44.0) * (1.35 + vHit * 0.75);
  float innerGlow = exp(-r2 * 10.5) * (0.36 + vHit * 0.34);
  float softHalo  = exp(-r2 * 2.8)  * (0.11 + vHit * 0.22);
  float edge = smoothstep(1.0, 0.10, r2);
  float a = (pinpoint + innerGlow + softHalo) * edge * vAlpha;
  fragColor = vec4(vColor * a, a);
}`;

// 5b. Edge Cache Stochastic Branching Particles — Exact Same Hash-Gated Slot Schedule!
// Peels seamlessly off the central river at river-matched downward speed, gently decelerates
// along a fluidly-swaying weeping-willow Bézier arc, and merges smoothly into the blooming Cache Node!
const CACHE_BRANCH_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aNodeDrop; // target node (nx, ny, nz), dropH
layout(location = 1) in vec4 aSlotInfo; // dur, phase, nodeId, chId
layout(location = 2) in vec4 aStyle;    // baseSize, brightness, lagFrac, spreadSeed

uniform mat4 uVP;
uniform float uTime;
uniform float uDpr;
uniform float uOpacity;

out float vAlpha;
out float vSoft;
out vec3 vColor;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

void main() {
  float dur    = aSlotInfo.x;
  float ph     = aSlotInfo.y;
  float nodeId = aSlotInfo.z;
  float chId   = aSlotInfo.w;
  float lag    = aStyle.z;

  float raw  = uTime / dur + ph - lag;
  float slot = floor(raw);
  float u    = fract(raw);

  // EXACT same stochastic gate as CACHE_ORB_VS: silent slots produce ZERO particles & ZERO orb flash!
  float h = hash21(vec2(nodeId * 17.3 + chId * 5.7, slot));
  float str = smoothstep(0.40, 0.96, h);
  if (str < 0.01) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vColor = vec3(0.0);
    vSoft = 0.5;
    return;
  }

  // Per-slot organic micro-variation so consecutive particles flow like fluid currents, NOT rigid wires!
  float h2 = hash21(vec2(nodeId * 31.1 + aStyle.w * 19.3, slot * 3.7));
  float h3 = hash21(vec2(nodeId * 11.7 + aStyle.w * 29.1, slot * 5.3));

  // Ease-out curve: peels off central river at river-matched downward speed, gently decelerates into orb!
  float t = 1.0 - pow(1.0 - u, 1.85);
  float omt = 1.0 - t;

  vec3 node = aNodeDrop.xyz;
  float dropH = aNodeDrop.w * (0.90 + h2 * 0.22);
  float side = node.x >= 0.0 ? 1.0 : -1.0;

  float startX = side * (0.03 + h3 * 0.14);
  float startZ = (h2 - 0.5) * 0.24;

  vec3 P0 = vec3(startX, node.y + dropH, startZ);
  vec3 P1 = vec3(startX + side * (0.04 + h2 * 0.06), node.y + dropH * (0.38 + h3 * 0.12), mix(startZ, node.z, 0.22));
  vec3 P2 = vec3(node.x * (0.52 + h3 * 0.12), node.y + dropH * (0.05 + h2 * 0.07), mix(startZ, node.z, 0.74));
  vec3 P3 = node;

  vec3 pos = omt * omt * omt * P0
           + 3.0 * omt * omt * t * P1
           + 3.0 * omt * t * t * P2
           + t * t * t * P3;

  // Gentle mid-flight fluid sway that converges strictly to 0 at P3 so particle lands dead-center in orb!
  float archEnv = sin(t * 3.14159);
  pos.x += (aStyle.w - 0.5) * 0.18 * archEnv;
  pos.y += (h2 - 0.5) * 0.12 * archEnv;

  vec4 clip = uVP * vec4(pos, 1.0);
  gl_Position = clip;

  float viewDist = max(0.5, clip.w);
  // Seamless detach from river -> delicate pinpoint travel -> soft absorption merge into blooming orb!
  float enterFade  = smoothstep(0.0, 0.14, u);
  float absorbFade = 1.0 - smoothstep(0.90, 1.0, u);
  float mergeGlow  = 1.0 + smoothstep(0.76, 0.94, u) * 0.45;

  // Match the exact fine delicate dust scale of the central river (NOT oversized beads!)
  float sz = aStyle.x * (5.9 / viewDist) * uDpr * mix(0.85, 1.15, str);
  gl_PointSize = clamp(sz, 1.1, 9.0 * uDpr);

  float lum = aStyle.y * (0.45 + 0.75 * str) * mergeGlow;
  vColor = vec3(lum);
  vAlpha = uOpacity * enterFade * absorbFade * smoothstep(0.02, 0.25, str);
  vSoft = mix(0.32, 0.58, u);
}`;

// 6. True 3D Curved Cylindrical Warp Tunnel (16-segment tubes riding the cylinder wall past the camera!)
const WARP_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;   // x: -1..1 tube cross-width, y: 0..1 segmented along length (16 segs!)
layout(location = 1) in vec4 aStreak; // x: angle around cylinder, y: cylRadius, z: zPhase (0..1), w: speed
layout(location = 2) in vec3 aStyle;  // x: worldWidth, y: worldLen, z: brightness

uniform mat4 uVP;
uniform vec2 uOriginShift;
uniform float uTime;
uniform float uScrollDrive;
uniform float uSpeedMul;
uniform float uLenMul;
uniform float uExitCut;     // 0 -> 1 sweeps tunnel-end cutoff forward so tubes fly past camera leaving exit orb!
uniform float uCurveAmp;
uniform float uCurvePhase;
uniform float uOpacity;

out vec2 vUv;
out float vBright;

// Smooth 3D curved tunnel centerline (shared identically by tubes AND guide rails!)
vec2 tunnelCenter(float z, float phase, float amp) {
  float d = max(0.0, 2.5 - z); // distance ahead of camera
  float bendX = sin(d * 0.055 + phase) * 0.0016 * d * d + 0.00055 * d * d;
  float bendY = cos(d * 0.042 + phase * 0.7) * 0.0012 * d * d + 0.00145 * d * d;
  return vec2(bendX, bendY) * amp;
}

void main() {
  // LINEAR constant-velocity Z travel from z = -54 straight PAST camera z = +16!
  // Linear Z creates true hyperbolic 1/(-z) perspective acceleration -> unmistakable flying-through-tunnel feel!
  float zProg = fract(aStreak.z + uTime * aStreak.w * uSpeedMul + uScrollDrive * (0.65 + aStreak.w * 0.55));
  float len = aStyle.y * uLenMul;
  float zHead = mix(-54.0, 2.5 + len + 4.0, zProg);
  float zTail = zHead - len;

  float zCur = mix(zTail, zHead, aQuad.y);
  float ang = aStreak.x;
  float rad = aStreak.y;

  vec2 cPos = uOriginShift + tunnelCenter(zCur, uCurvePhase, uCurveAmp);
  vec2 radialDir = vec2(cos(ang), sin(ang));
  // Tangent along the cylindrical wall so the ribbon lies flat on the tunnel cylinder and widens naturally in 3D perspective!
  vec2 tangentDir = vec2(-radialDir.y, radialDir.x);

  float w = aStyle.x;
  vec3 pos = vec3(
    cPos.x + radialDir.x * rad + tangentDir.x * aQuad.x * w,
    cPos.y + radialDir.y * rad + tangentDir.y * aQuad.x * w,
    zCur
  );

  gl_Position = uVP * vec4(pos, 1.0);
  vUv = vec2(aQuad.x * 0.5 + 0.5, aQuad.y);

  // Fade in smoothly from deep tunnel portal (z = -54..-40), NEVER fade out early near camera!
  float deepFade = smoothstep(-54.0, -34.0, zCur);

  // TRUE TUNNEL EXIT CLEAR-OUT (26.5s–26.9s):
  // Cutoff plane sweeps forward from z = -54 -> z = +8 so back empties while front tubes blast off the 4 corners!
  float cutZ = mix(-56.0, 8.0, uExitCut);
  float exitMask = smoothstep(cutZ - 5.0, cutZ + 5.0, zCur) * (1.0 - smoothstep(0.95, 1.0, uExitCut));

  float surge = 1.0 + sin(clamp(uExitCut * 2.2, 0.0, 1.0) * 3.14159) * 0.45;
  vBright = aStyle.z * deepFade * surge * exitMask * uOpacity;
}`;

const WARP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vBright;
out vec4 fragColor;

void main() {
  float dx = abs(vUv.x - 0.5) * 2.0;
  float across = exp(-dx * dx * 9.5);
  // Bright crisp neon tube head at front (vUv.y ~ 0.92), long glowing continuous body fading smoothly toward rear tail
  float along = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
  float headBoost = 1.0 + exp(-pow((vUv.y - 0.92) * 14.0, 2.0)) * 0.85;
  float v = across * along * headBoost * vBright;
  fragColor = vec4(vec3(v), v);
}`;

// 6b. 40 Curved Cylindrical Fiber-Optic Tunnel Guide Rails (shared exact centerline curve!)
const RAIL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aRail; // x: angle, y: radius, z: zCoord (-52..+3)
uniform mat4 uVP;
uniform vec2 uOriginShift;
uniform float uCurveAmp;
uniform float uCurvePhase;
uniform float uExitCut;
uniform float uOpacity;
out float vAlpha;

vec2 tunnelCenter(float z, float phase, float amp) {
  float d = max(0.0, 2.5 - z);
  float bendX = sin(d * 0.055 + phase) * 0.0016 * d * d + 0.00055 * d * d;
  float bendY = cos(d * 0.042 + phase * 0.7) * 0.0012 * d * d + 0.00145 * d * d;
  return vec2(bendX, bendY) * amp;
}

void main() {
  float z = aRail.z;
  vec2 cPos = uOriginShift + tunnelCenter(z, uCurvePhase, uCurveAmp);
  vec3 pos = vec3(
    cPos.x + cos(aRail.x) * aRail.y,
    cPos.y + sin(aRail.x) * aRail.y,
    z
  );
  gl_Position = uVP * vec4(pos, 1.0);
  float cutZ = mix(-56.0, 6.0, uExitCut);
  float exitMask = smoothstep(cutZ - 6.0, cutZ + 4.0, z) * (1.0 - smoothstep(0.92, 1.0, uExitCut));
  float fade = smoothstep(-52.0, -26.0, z) * smoothstep(3.0, -2.0, z);
  vAlpha = fade * exitMask * uOpacity;
}`;

const RAIL_FS = `#version 300 es
precision highp float;
in float vAlpha;
out vec4 fragColor;
void main() {
  fragColor = vec4(vec3(vAlpha), vAlpha);
}`;

// Volumetric Glow Portal / Central Orb / Vanishing Horizon Flare
const GLOW_QUAD_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
uniform mat4 uVP;
uniform vec3 uCenter;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec2 uSize;
out vec2 vUv;

void main() {
  vec3 wp = uCenter + uRight * (aPos.x * uSize.x) + uUp * (aPos.y * uSize.y);
  gl_Position = uVP * vec4(wp, 1.0);
  vUv = aPos * 0.5 + 0.5;
}`;

const GLOW_QUAD_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uColor;
uniform float uIntensity;
uniform float uSharpness;
out vec4 fragColor;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * uSharpness);
  float halo = exp(-r2 * 2.6) * 0.38;
  float edge = smoothstep(1.0, 0.05, r2);
  float v = (core + halo) * edge * uIntensity;
  fragColor = vec4(uColor * v, v);
}`;

// 7. City Shaders
const CITY_SOLID_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uVP;
void main() {
  gl_Position = uVP * vec4(aPos, 1.0);
}`;

const CITY_SOLID_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() {
  fragColor = vec4(0.0, 0.0, 0.0, 1.0);
}`;

const CITY_LINE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in float aBright;
uniform mat4 uVP;
uniform float uOpacity;
uniform float uFogFar;
out float vAlpha;

void main() {
  vec4 clip = uVP * vec4(aPos, 1.0);
  gl_Position = clip;
  float dist = max(0.1, clip.w);
  float fog = smoothstep(uFogFar, 10.0, dist);
  vAlpha = aBright * fog * uOpacity;
}`;

const CITY_LINE_FS = `#version 300 es
precision highp float;
in float vAlpha;
out vec4 fragColor;
void main() {
  fragColor = vec4(vec3(vAlpha), vAlpha);
}`;

const CITY_WIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aMeta;
uniform mat4 uVP;
uniform float uTime;
uniform float uDpr;
uniform float uOpacity;
uniform float uFogFar;
out float vAlpha;
out float vSoft;
out vec3 vColor;

void main() {
  vec4 clip = uVP * vec4(aPos, 1.0);
  gl_Position = clip;
  float dist = max(0.5, clip.w);
  float fog = smoothstep(uFogFar, 14.0, dist);
  float twinkle = 0.65 + 0.35 * sin(uTime * 1.9 + aMeta.y * 6.2831);
  float sz = clamp((58.0 / dist) * uDpr, 1.4, 5.2 * uDpr);
  gl_PointSize = sz;
  float lum = aMeta.x * twinkle * 1.35;
  vColor = vec3(lum);
  vAlpha = fog * uOpacity;
  vSoft = 0.38;
}`;

// Sweeping horizontal crosswalk bars & blazing longitudinal twin-lane traffic speed-ribbons (sec_29 & sec_33!)
const ROAD_BAR_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec4 aBar;   // x: cx, y: halfWidthX, z: zPhase, w: halfLenZ
uniform mat4 uVP;
uniform float uTime;
uniform float uOpacity;
uniform float uSpeed;
out vec2 vUv;
out float vAlpha;
out float vMode;

void main() {
  float prog = fract(aBar.z + uTime * uSpeed);
  float isLongi = step(0.5, aBar.w);
  float z = isLongi > 0.5
    ? mix(-96.0, 2.0, prog)
    : mix(-88.0, -10.0, prog);
  vec3 wp = vec3(aBar.x + aQuad.x * aBar.y, 0.04, z + aQuad.y * aBar.w);
  vec4 clip = uVP * vec4(wp, 1.0);
  gl_Position = clip;
  vUv = aQuad * 0.5 + 0.5;
  float fade = smoothstep(0.0, 0.14, prog) * smoothstep(1.0, 0.78, prog);
  vAlpha = fade * uOpacity;
  vMode = isLongi;
}`;

const ROAD_BAR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vAlpha;
in float vMode;
out vec4 fragColor;
void main() {
  float dy = abs(vUv.y - 0.5) * 2.0;
  float dx = abs(vUv.x - 0.5) * 2.0;
  float v;
  if (vMode > 0.5) {
    float across = exp(-dx * dx * 10.0);
    float along = smoothstep(1.0, 0.18, dy);
    v = across * along * vAlpha * 1.32;
  } else {
    float bar = exp(-dy * dy * 15.0) * smoothstep(1.0, 0.82, dx);
    v = bar * vAlpha * 1.48;
  }
  fragColor = vec4(vec3(v), v);
}`;

// Textured 3D Brand Billboard Shader
const BILLBOARD_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
uniform mat4 uVP;
uniform vec3 uPos;
uniform vec2 uSize;
uniform float uYaw;
out vec2 vUv;

void main() {
  float c = cos(uYaw);
  float s = sin(uYaw);
  vec3 local = vec3(aQuad.x * uSize.x, aQuad.y * uSize.y, 0.0);
  vec3 rot = vec3(local.x * c - local.z * s, local.y, local.x * s + local.z * c);
  gl_Position = uVP * vec4(uPos + rot, 1.0);
  vUv = aQuad + 0.5;
}`;

const BILLBOARD_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uOpacity;
uniform float uGlowBoost;
out vec4 fragColor;

void main() {
  vec4 t = texture(uTex, vUv);
  float lum = max(t.r, max(t.g, t.b));
  vec3 col = t.rgb * mix(1.0, uGlowBoost, smoothstep(0.28, 0.9, lum));
  fragColor = vec4(col * uOpacity, uOpacity);
}`;

// =========================================================================
// MAIN ENGINE CLASS
// =========================================================================

export class BFCMSceneEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.bloom = null;
    this.disposed = false;
    this.width = 1;
    this.height = 1;
    this.dpr = 1;

    this._initGL();
  }

  _initGL() {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.bloom = new HDRBloomPipeline(gl);
    this.brandTextures = createBrandBillboardTextures(gl);

    this._compilePrograms();
    this._buildWorldGeometry();
    this._buildSanJoseGeometry();
    this._buildStreamGeometry();
    this._buildFirewallGeometry();
    this._buildCacheGeometry();
    this._buildWarpGeometry();
    this._buildCityGeometry();
    this._buildUnitQuad();

    this.cityDepthRb = null;
    this.cityDepthW = 0;
    this.cityDepthH = 0;
  }

  _ensureSceneDepth(w, h) {
    const gl = this.gl;
    if (this.cityDepthRb && this.cityDepthW === w && this.cityDepthH === h) return;
    if (this.cityDepthRb) gl.deleteRenderbuffer(this.cityDepthRb);
    const rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloom.targets.scene.fbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.cityDepthRb = rb;
    this.cityDepthW = w;
    this.cityDepthH = h;
  }

  _compilePrograms() {
    const gl = this.gl;
    this.progs = {
      world:     { p: createProgram(gl, WORLD_VS, SOFT_POINT_FS) },
      sanjose:   { p: createProgram(gl, SANJOSE_VS, SOFT_POINT_FS) },
      beam:      { p: createProgram(gl, BEAM_VS, BEAM_FS) },
      stream:    { p: createProgram(gl, STREAM_VS, SOFT_POINT_FS) },
      firewall:    { p: createProgram(gl, FIREWALL_VS, FIREWALL_FS) },
      fwImpact:    { p: createProgram(gl, FIREWALL_IMPACT_VS, SOFT_POINT_FS) },
      cacheOrb:    { p: createProgram(gl, CACHE_ORB_VS, CACHE_ORB_FS) },
      cacheBranch: { p: createProgram(gl, CACHE_BRANCH_VS, SOFT_POINT_FS) },
      warp:        { p: createProgram(gl, WARP_VS, WARP_FS) },
      warpRail:  { p: createProgram(gl, RAIL_VS, RAIL_FS) },
      glowQuad:  { p: createProgram(gl, GLOW_QUAD_VS, GLOW_QUAD_FS) },
      citySolid: { p: createProgram(gl, CITY_SOLID_VS, CITY_SOLID_FS) },
      cityLine:  { p: createProgram(gl, CITY_LINE_VS, CITY_LINE_FS) },
      cityWin:   { p: createProgram(gl, CITY_WIN_VS, SOFT_POINT_FS) },
      roadBar:   { p: createProgram(gl, ROAD_BAR_VS, ROAD_BAR_FS) },
      billboard: { p: createProgram(gl, BILLBOARD_VS, BILLBOARD_FS) },
    };

    this.progs.world.u     = getUniforms(gl, this.progs.world.p,     ['uVP', 'uTime', 'uDpr', 'uOpacity', 'uDissolve', 'uAurora']);
    this.progs.sanjose.u   = getUniforms(gl, this.progs.sanjose.p,   ['uVP', 'uTime', 'uDpr', 'uOpacity', 'uFocalDist', 'uScatter']);
    this.progs.beam.u      = getUniforms(gl, this.progs.beam.p,      ['uVP', 'uInvRes', 'uDpr', 'uRise', 'uTime', 'uOpacity']);
    this.progs.stream.u    = getUniforms(gl, this.progs.stream.p,    ['uVP', 'uTime', 'uDpr', 'uOpacity', 'uCamY', 'uVortex']);
    this.progs.firewall.u    = getUniforms(gl, this.progs.firewall.p,    ['uVP', 'uPlaneY', 'uTime', 'uOpacity']);
    this.progs.fwImpact.u    = getUniforms(gl, this.progs.fwImpact.p,    ['uVP', 'uPlaneY', 'uTime', 'uDpr', 'uOpacity']);
    this.progs.cacheOrb.u    = getUniforms(gl, this.progs.cacheOrb.p,    ['uVP', 'uTime', 'uDpr', 'uOpacity']);
    this.progs.cacheBranch.u = getUniforms(gl, this.progs.cacheBranch.p, ['uVP', 'uTime', 'uDpr', 'uOpacity']);
    this.progs.warp.u      = getUniforms(gl, this.progs.warp.p,      ['uVP', 'uOriginShift', 'uTime', 'uScrollDrive', 'uSpeedMul', 'uLenMul', 'uExitCut', 'uCurveAmp', 'uCurvePhase', 'uOpacity']);
    this.progs.warpRail.u  = getUniforms(gl, this.progs.warpRail.p,  ['uVP', 'uOriginShift', 'uCurveAmp', 'uCurvePhase', 'uExitCut', 'uOpacity']);
    this.progs.glowQuad.u  = getUniforms(gl, this.progs.glowQuad.p,  ['uVP', 'uCenter', 'uRight', 'uUp', 'uSize', 'uColor', 'uIntensity', 'uSharpness']);
    this.progs.citySolid.u = getUniforms(gl, this.progs.citySolid.p, ['uVP']);
    this.progs.cityLine.u  = getUniforms(gl, this.progs.cityLine.p,  ['uVP', 'uOpacity', 'uFogFar']);
    this.progs.cityWin.u   = getUniforms(gl, this.progs.cityWin.p,   ['uVP', 'uTime', 'uDpr', 'uOpacity', 'uFogFar']);
    this.progs.roadBar.u   = getUniforms(gl, this.progs.roadBar.p,   ['uVP', 'uTime', 'uOpacity', 'uSpeed']);
    this.progs.billboard.u = getUniforms(gl, this.progs.billboard.p, ['uVP', 'uPos', 'uSize', 'uYaw', 'uTex', 'uOpacity', 'uGlowBoost']);
  }

  _buildUnitQuad() {
    const gl = this.gl;
    const q = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, q, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.unitQuad = { vao, buf };

    const bq = new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]);
    const bVao = gl.createVertexArray(), bBuf = gl.createBuffer();
    gl.bindVertexArray(bVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bBuf);
    gl.bufferData(gl.ARRAY_BUFFER, bq, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.billboardQuad = { vao: bVao, buf: bBuf };
  }

  _buildWorldGeometry() {
    const gl = this.gl;
    const raw = loadWorldPoints();
    const count = raw.length / 3;
    const rand = mulberry32(101);
    const data = new Float32Array(count * 5);
    const worldBeams = [];

    for (let i = 0; i < count; i++) {
      const x = raw[i * 3 + 0];
      const y = raw[i * 3 + 1];
      const inten = raw[i * 3 + 2];
      data[i * 5 + 0] = x;
      data[i * 5 + 1] = y;
      data[i * 5 + 2] = inten;
      data[i * 5 + 3] = rand();
      data[i * 5 + 4] = rand();

      // Select ~28 bright continental US hubs on the EXACT same unified y=0 ground plane for true-3D dive rays!
      if (x > -0.64 && x < -0.28 && y > 0.10 && y < 0.30 && inten > 0.74 && rand() < 0.085) {
        const gx = (x * 1.7778 + 1.09335) * 15.2 - 0.55;
        const gz = (-y + 0.175) * 15.2 - 0.50;
        worldBeams.push(gx, gz, inten * 0.9, 1.2 + rand() * 1.5, rand());
      }
    }

    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);
    this.worldGeo = { vao, vbo, count };

    // Unified true-3D world-space beam VAO (exact same attribute layout as sjBeams!)
    const corner = new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]);
    const rVao = gl.createVertexArray(), rQ = gl.createBuffer(), rI = gl.createBuffer();
    gl.bindVertexArray(rVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, rQ);
    gl.bufferData(gl.ARRAY_BUFFER, corner, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, rI);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(worldBeams), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 20, 8); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    this.worldBeams = { vao: rVao, qBuf: rQ, iBuf: rI, count: worldBeams.length / 5 };
  }

  _buildSanJoseGeometry() {
    const gl = this.gl;
    const raw = loadSanJosePoints();
    const count = raw.length / 3;
    const rand = mulberry32(202);
    const data = new Float32Array(count * 5);
    for (let i = 0; i < count; i++) {
      data[i * 5 + 0] = raw[i * 3 + 0];
      data[i * 5 + 1] = raw[i * 3 + 1];
      data[i * 5 + 2] = raw[i * 3 + 2];
      data[i * 5 + 3] = rand();
      data[i * 5 + 4] = rand();
    }
    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);
    this.sjGeo = { vao, vbo, count };

    const beamsRaw = loadSanJoseBeams();
    const totalBeams = beamsRaw.length / 3;
    const chosen = [];
    for (let i = 0; i < totalBeams; i++) {
      if (i % 5 === 1 || i % 5 === 3) continue;
      chosen.push(
        beamsRaw[i * 3 + 0],
        beamsRaw[i * 3 + 1],
        beamsRaw[i * 3 + 2],
        0.95 + rand() * 1.45,
        rand()
      );
    }
    const bCount = chosen.length / 5;
    const corner = new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]);
    const bVao = gl.createVertexArray(), qBuf = gl.createBuffer(), iBuf = gl.createBuffer();
    gl.bindVertexArray(bVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
    gl.bufferData(gl.ARRAY_BUFFER, corner, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, iBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(chosen), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 20, 8); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    this.sjBeams = { vao: bVao, qBuf, iBuf, count: bCount };
  }

  _buildStreamGeometry() {
    const gl = this.gl;
    const count = 14000;
    const rand = mulberry32(303);

    // 14 crisp silk threads per twisting ribbon sheet (edge-concentrated cosine spacing -> authentic silk-fold caustics!)
    const threadCount = 14;
    const threadU = [];
    const threadSpeed = [];
    for (let t = 0; t < threadCount; t++) {
      // Cosine distribution places slightly more threads near the folded ribbon edges (-1 & +1) just like curved silk!
      const frac = (t + 0.5) / threadCount;
      threadU.push(-Math.cos(frac * Math.PI));
      threadSpeed.push(0.060 + (rand() - 0.5) * 0.008);
    }

    // 11 floats per particle: aData(4: lane, yPhase, uRib, ribId) + aStrand(4: speed, tJit, jx, jz) + aRand(3)
    const data = new Float32Array(count * 11);

    for (let i = 0; i < count; i++) {
      const r = rand();
      let lane = 0;
      let blocked = 0.0;
      if (r < 0.45)      { lane = 0; blocked = rand() < 0.01 ? 1.0 : 0.0; }
      else if (r < 0.48) { lane = 1; blocked = rand() < 0.05 ? 1.0 : 0.0; }
      else if (r < 0.51) { lane = 2; blocked = rand() < 0.12 ? 1.0 : 0.0; }
      else if (r < 0.89) { lane = 3; blocked = rand() < 0.34 ? 1.0 : 0.0; }
      else               { lane = 4; blocked = rand() < 0.18 ? 1.0 : 0.0; }

      // For slender 3% lanes (1 & 2), lock to just 2 delicate inner threads; wide lanes span all 14 silk threads!
      const tIdx = (lane === 1 || lane === 2)
        ? (rand() < 0.5 ? 5 : 8)
        : Math.floor(rand() * threadCount);
      const ribId = rand() < 0.58 ? 0.0 : 1.0;

      // Ultra-tight dust jitter around its parent silk thread so strands read as flowing gossamer filaments!
      const jx = (rand() + rand() - 1.0) * 0.020;
      const jz = (rand() + rand() - 1.0) * 0.024;

      const off = i * 11;
      data[off + 0]  = lane;
      data[off + 1]  = rand();
      data[off + 2]  = threadU[tIdx];
      data[off + 3]  = ribId;
      data[off + 4]  = threadSpeed[tIdx] + (rand() - 0.5) * 0.003;
      data[off + 5]  = rand();
      data[off + 6]  = jx;
      data[off + 7]  = jz;
      data[off + 8]  = rand();
      data[off + 9]  = rand();
      data[off + 10] = blocked;
    }

    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 44, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 44, 16);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 44, 32);
    gl.bindVertexArray(null);
    this.streamGeo = { vao, vbo, count };
  }

  _buildFirewallGeometry() {
    const gl = this.gl;
    this.firewallPlaneY = -9.85;
    const rand = mulberry32(505);
    const data = [];

    // 5 stochastic vertex-snapped impact channels shared identically with FIREWALL_FS:
    for (let ch = 0; ch < 5; ch++) {
      // 1 lead falling packet + 2 delicate trailing sparks
      data.push(ch, 0.0, 0.0, rand());
      data.push(ch, 0.0, 0.45, rand());
      data.push(ch, 0.0, 0.88, rand());
      // 6 tight micro-deflection splash sparks bursting locally on impact
      for (let k = 0; k < 6; k++) {
        data.push(ch, 1.0, (k / 6.0) + (rand() - 0.5) * 0.12, rand());
      }
    }

    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.bindVertexArray(null);
    this.fwImpactGeo = { vao, vbo, count: data.length / 4 };
  }

  _buildCacheGeometry() {
    const gl = this.gl;
    const rand = mulberry32(619);

    // Organic asymmetric 20-node Edge Cache layout directly matching rainbow_12s.png (clusters + gaps + varied reach!)
    // [nx, ny, nz, baseSize, dropH]
    const nodes = [
      // Left curtain (10 nodes)
      [-0.86, -12.68,  0.12, 26, 1.42],
      [-0.84, -12.98, -0.18, 22, 1.48],
      [-0.72, -13.38,  0.22, 26, 1.46],
      [-0.92, -13.68, -0.12, 24, 1.58],
      [-0.90, -14.16,  0.25, 30, 1.66],
      [-0.96, -14.58, -0.18, 24, 1.72],
      [-1.28, -14.94,  0.16, 30, 1.94],
      [-1.12, -15.48, -0.14, 26, 1.88],
      [-1.16, -15.80,  0.12, 24, 1.90],
      [-0.58, -15.96,  0.28, 30, 1.54],
      // Right curtain (10 nodes, organic asymmetric heights & reach!)
      [ 0.88, -12.84,  0.15, 28, 1.44],
      [ 1.24, -13.14, -0.14, 28, 1.66],
      [ 1.08, -13.56,  0.26, 32, 1.68],
      [ 0.94, -13.86, -0.22, 24, 1.58],
      [ 1.02, -14.34,  0.18, 26, 1.72],
      [ 0.98, -14.66,  0.34, 34, 1.74],
      [ 1.34, -15.08,  0.16, 28, 1.96],
      [ 1.18, -15.50, -0.16, 26, 1.88],
      [ 1.32, -15.64,  0.24, 28, 1.94],
      [ 1.22, -16.12,  0.20, 32, 2.00],
    ];

    const orbData = [];
    const branchData = [];

    for (let i = 0; i < nodes.length; i++) {
      const [nx, ny, nz, baseSize, dropH] = nodes[i];
      const nodeId = i + 1.0;

      // 3 irrational asynchronous slot durations (1.35s .. 2.35s) SHARED identically by orb & branch particles!
      const durs = [
        1.42 + rand() * 0.58,
        1.68 + rand() * 0.64,
        1.94 + rand() * 0.62,
      ];
      const phases = [
        rand(),
        (rand() * 0.35 + 0.31) % 1.0,
        (rand() * 0.35 + 0.67) % 1.0,
      ];
      const baseIdle = 0.55 + rand() * 0.45;

      // Orb record: 12 floats = aPosSize(4) + aDurs(4: dur0,dur1,dur2,nodeId) + aPhases(4: ph0,ph1,ph2,baseIdle)
      orbData.push(
        nx, ny, nz, baseSize,
        durs[0], durs[1], durs[2], nodeId,
        phases[0], phases[1], phases[2], baseIdle
      );

      // Emit delicate river-matched branch sparks locked to the EXACT same 3 stochastic channels!
      for (let c = 0; c < 3; c++) {
        const dur = durs[c];
        const ph = phases[c];

        // 1 lead request particle (arrives at exact u = 1.0 -> triggers orb bloom!)
        branchData.push(
          nx, ny, nz, dropH,
          dur, ph, nodeId, c,
          1.95 + rand() * 0.85, 0.95 + rand() * 0.40, 0.0, rand()
        );

        // 1 whisper-fine companion dust mote trailing slightly behind along the same fluid current
        const lag = 0.045 + rand() * 0.065;
        branchData.push(
          nx, ny, nz, dropH,
          dur, ph, nodeId, c,
          1.35 + rand() * 0.65, 0.55 + rand() * 0.35, lag, rand()
        );
      }
    }

    // Cache Orbs VAO (stride 48 bytes = 12 floats)
    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(orbData), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 48, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 48, 16);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, 32);
    gl.bindVertexArray(null);
    this.cacheGeo = { vao, vbo, count: nodes.length };

    // Cache Branch Particles VAO (stride 48 bytes = 12 floats: aNodeDrop(4) + aSlotInfo(4) + aStyle(4))
    const bVao = gl.createVertexArray(), bVbo = gl.createBuffer();
    gl.bindVertexArray(bVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(branchData), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 48, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 48, 16);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, 32);
    gl.bindVertexArray(null);
    this.cacheBranches = { vao: bVao, vbo: bVbo, count: branchData.length / 12 };
  }

  _buildWarpGeometry() {
    const gl = this.gl;
    const rand = mulberry32(707);

    // 16-segment subdivided ribbon mesh along length (so curved tubes NEVER pop at near-plane and bend smoothly!)
    const segs = 16;
    const ribbonVerts = new Float32Array((segs + 1) * 4);
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      ribbonVerts[s * 4 + 0] = -1; ribbonVerts[s * 4 + 1] = t;
      ribbonVerts[s * 4 + 2] =  1; ribbonVerts[s * 4 + 3] = t;
    }
    const vertCount = (segs + 1) * 2;

    const makeLayer = (count, opts) => {
      const inst = new Float32Array(count * 7);
      for (let i = 0; i < count; i++) {
        const off = i * 7;
        inst[off + 0] = opts.evenAngle
          ? (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.14
          : rand() * Math.PI * 2;
        inst[off + 1] = opts.minR + Math.pow(rand(), opts.rPow) * opts.maxR;
        inst[off + 2] = opts.evenZ ? (i / count) : rand();
        inst[off + 3] = opts.minSpd + rand() * opts.spdRange;
        inst[off + 4] = opts.minW + rand() * opts.wRange;
        inst[off + 5] = opts.minLen + rand() * opts.lenRange;
        inst[off + 6] = opts.minB + rand() * opts.bRange;
      }
      const vao = gl.createVertexArray(), qBuf = gl.createBuffer(), iBuf = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
      gl.bufferData(gl.ARRAY_BUFFER, ribbonVerts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, iBuf);
      gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 28, 16); gl.vertexAttribDivisor(2, 1);
      gl.bindVertexArray(null);
      return { vao, qBuf, iBuf, count, vertCount };
    };

    // Layer A: 2,400 needle-fine cylindrical starfield streaks for the brief 22.4s tunnel entry burst
    this.warpBurst = makeLayer(2400, {
      minR: 1.6, maxR: 8.5, rPow: 1.25,
      minSpd: 0.45, spdRange: 0.45,
      minW: 0.008, wRange: 0.012,
      minLen: 4.5, lenRange: 7.5,
      minB: 0.40, bRange: 0.95,
    });

    // Layer B: 44 long continuous neon light tubes riding strictly along the cylindrical tunnel wall (R = 2.4..3.1)
    // Even 360° angles with uncorrelated random Z phases so tubes surround all 4 walls simultaneously!
    this.warpLasers = makeLayer(44, {
      evenAngle: true, evenZ: false,
      minR: 2.35, maxR: 0.80, rPow: 1.0,
      minSpd: 0.22, spdRange: 0.16,
      minW: 0.065, wRange: 0.075,
      minLen: 15.0, lenRange: 14.0,
      minB: 0.85, bRange: 1.15,
    });

    // Layer C: 28 secondary fine tunnel wall tracer filaments riding the SAME cylinder wall (R = 2.25..2.85)
    this.warpInner = makeLayer(28, {
      evenAngle: true, evenZ: false,
      minR: 2.15, maxR: 0.65, rPow: 1.0,
      minSpd: 0.30, spdRange: 0.18,
      minW: 0.022, wRange: 0.028,
      minLen: 10.0, lenRange: 10.0,
      minB: 0.52, bRange: 0.72,
    });

    // Layer D: 40 curved cylindrical fiber-optic tunnel guide rails defining the exact 3D tunnel wall!
    const railCount = 40;
    const rSegs = 28;
    const railVerts = [];
    for (let r = 0; r < railCount; r++) {
      const ang = (r / railCount) * Math.PI * 2;
      const rad = 2.65;
      for (let s = 0; s < rSegs; s++) {
        const z0 = lerp(-52.0, 3.0, s / rSegs);
        const z1 = lerp(-52.0, 3.0, (s + 1) / rSegs);
        railVerts.push(ang, rad, z0, ang, rad, z1);
      }
    }
    const rVao = gl.createVertexArray(), rVbo = gl.createBuffer();
    gl.bindVertexArray(rVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, rVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(railVerts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.warpRails = { vao: rVao, vbo: rVbo, count: railVerts.length / 3 };
  }

  _buildCityGeometry() {
    const gl = this.gl;
    const rand = mulberry32(909);

    const solidPos = [];
    const lineData = [];
    const winData = [];

    const pushBox = (cx, cz, w, d, h, edgeBright = 0.16, winDensity = 0.42) => {
      const x0 = cx - w * 0.5, x1 = cx + w * 0.5;
      const z0 = cz - d * 0.5, z1 = cz + d * 0.5;
      const y0 = 0.0, y1 = h;

      const addQuad = (a, b, c, dd) => solidPos.push(...a, ...b, ...c, ...a, ...c, ...dd);
      const v000 = [x0, y0, z0], v100 = [x1, y0, z0], v101 = [x1, y0, z1], v001 = [x0, y0, z1];
      const v010 = [x0, y1, z0], v110 = [x1, y1, z0], v111 = [x1, y1, z1], v011 = [x0, y1, z1];
      addQuad(v001, v101, v111, v011);
      addQuad(v100, v000, v010, v110);
      addQuad(v000, v001, v011, v010);
      addQuad(v101, v100, v110, v111);
      addQuad(v011, v111, v110, v010);

      const ex0 = x0 - 0.012, ex1 = x1 + 0.012;
      const ez0 = z0 - 0.012, ez1 = z1 + 0.012;
      const ey1 = y1 + 0.012;
      const addEdge = (ax, ay, az, bx, by, bz, br) => lineData.push(ax, ay, az, br, bx, by, bz, br);
      addEdge(ex0, y0, ez0, ex0, ey1, ez0, edgeBright * 0.65);
      addEdge(ex1, y0, ez0, ex1, ey1, ez0, edgeBright * 0.65);
      addEdge(ex1, y0, ez1, ex1, ey1, ez1, edgeBright);
      addEdge(ex0, y0, ez1, ex0, ey1, ez1, edgeBright);
      addEdge(ex0, ey1, ez0, ex1, ey1, ez0, edgeBright * 0.80);
      addEdge(ex1, ey1, ez0, ex1, ey1, ez1, edgeBright * 0.90);
      addEdge(ex1, ey1, ez1, ex0, ey1, ez1, edgeBright * 1.10);
      addEdge(ex0, ey1, ez1, ex0, ey1, ez0, edgeBright * 0.90);

      const floors = Math.floor(h / 0.48);
      const colsX = Math.max(2, Math.floor(w / 0.48));
      const colsZ = Math.max(2, Math.floor(d / 0.48));
      for (let f = 1; f < floors; f++) {
        const wy = f * 0.48;
        for (let c = 0; c < colsX; c++) {
          if (rand() < winDensity) {
            winData.push(lerp(x0 + 0.18, x1 - 0.18, (c + 0.5) / colsX), wy, z1 + 0.025, 0.25 + Math.pow(rand(), 1.8) * 0.95, rand());
          }
        }
        const sideX = cx < 0 ? x1 + 0.025 : x0 - 0.025;
        for (let c = 0; c < colsZ; c++) {
          if (rand() < winDensity * 1.15) {
            winData.push(sideX, wy, lerp(z0 + 0.18, z1 - 0.18, (c + 0.5) / colsZ), 0.25 + Math.pow(rand(), 1.8) * 0.95, rand());
          }
        }
      }
    };

    // Boulevard canyon walls (Scene 8)
    pushBox(-6.4, -5.5,  3.2, 6.2, 13.5, 0.18, 0.28);
    pushBox( 6.4, -6.0,  3.2, 6.2, 13.0, 0.18, 0.28);
    pushBox(-5.8, -14.5, 3.0, 5.4, 12.2, 0.22, 0.36); // SONOS
    pushBox( 5.4, -21.0, 2.8, 5.2, 11.2, 0.22, 0.36); // cozey
    pushBox(-5.2, -31.0, 2.8, 4.8, 7.6,  0.22, 0.34); // KHAITE
    pushBox( 5.4, -31.5, 2.8, 5.0, 9.2,  0.20, 0.34);

    // Towering slender twin hero skyscrapers (Scene 9: crocs & FABLETICS)
    pushBox(-7.4, -62.0, 3.4, 3.6, 27.5, 0.20, 0.58); // crocs
    pushBox( 7.8, -61.0, 3.8, 3.8, 27.0, 0.20, 0.58); // FABLETICS

    // Dense sprawling dark Manhattan skyline (~185 slender towers)
    for (let gx = -7; gx <= 7; gx++) {
      for (let gz = 0; gz < 17; gz++) {
        const cx = gx * 4.8 + (rand() - 0.5) * 1.1;
        const cz = -7.0 - gz * 6.4 + (rand() - 0.5) * 1.3;
        if (Math.abs(cx) < 4.5) continue;
        if (Math.hypot(cx + 7.4, cz + 62.0) < 4.4) continue;
        if (Math.hypot(cx - 7.8, cz + 61.0) < 4.6) continue;
        if (Math.hypot(cx + 5.8, cz + 14.5) < 4.2) continue;
        if (Math.hypot(cx - 5.4, cz + 21.0) < 4.2) continue;

        const w = 1.9 + rand() * 1.7;
        const d = 1.9 + rand() * 1.8;
        let h = 4.2 + rand() * 11.5;
        if (Math.abs(cx) < 11.0 && cz < -34.0) h += rand() * 6.5;
        if (Math.abs(cx) > 20.0) h *= 0.8;
        h = Math.min(h, 19.5);
        pushBox(cx, cz, w, d, h, 0.08 + rand() * 0.10, 0.24 + rand() * 0.28);
      }
    }

    // Center Under Armour tower (flyover landmark at 30.8s & foreground center in aerial Scene 9!)
    const uaSolid = [], uaLine = [], uaWin = [];
    {
      const cx = 0.0, cz = -46.0, w = 2.4, d = 2.6, h = 11.8;
      const x0 = cx - w * 0.5, x1 = cx + w * 0.5, z0 = cz - d * 0.5, z1 = cz + d * 0.5;
      const addQ = (a, b, c, dd) => uaSolid.push(...a, ...b, ...c, ...a, ...c, ...dd);
      addQ([x0,0,z1],[x1,0,z1],[x1,h,z1],[x0,h,z1]);
      addQ([x1,0,z0],[x0,0,z0],[x0,h,z0],[x1,h,z0]);
      addQ([x0,0,z0],[x0,0,z1],[x0,h,z1],[x0,h,z0]);
      addQ([x1,0,z1],[x1,0,z0],[x1,h,z0],[x1,h,z1]);
      addQ([x0,h,z1],[x1,h,z1],[x1,h,z0],[x0,h,z0]);
      const addE = (ax,ay,az,bx,by,bz,br) => uaLine.push(ax,ay,az,br,bx,by,bz,br);
      addE(x0,0,z1, x0,h,z1, 0.22); addE(x1,0,z1, x1,h,z1, 0.22);
      addE(x0,0,z0, x0,h,z0, 0.16); addE(x1,0,z0, x1,h,z0, 0.16);
      addE(x0,h,z1, x1,h,z1, 0.28); addE(x1,h,z1, x1,h,z0, 0.22);
      addE(x1,h,z0, x0,h,z0, 0.18); addE(x0,h,z0, x0,h,z1, 0.22);
      for (let f = 1; f < 22; f++) {
        for (let c = 0; c < 4; c++) {
          if (rand() < 0.36) uaWin.push(lerp(x0+0.18, x1-0.18, (c+0.5)/4), f*0.5, z1+0.025, 0.35+rand()*0.75, rand());
        }
      }
    }

    // Converging longitudinal street lines + twin highway lanes flanking UA tower
    for (let i = 0; i < 84; i++) {
      const lx = (rand() - 0.5) * 6.4;
      const centerWeight = Math.pow(1.0 - Math.abs(lx) / 3.5, 1.3);
      lineData.push(lx, 0.03, 8.0, 0.22 + centerWeight * 0.65, lx, 0.03, -104.0, 0.55 + centerWeight * 1.45);
    }
    for (let gz = 0; gz < 44; gz++) {
      const cz = 4.0 - gz * 2.1;
      winData.push(-3.65, 0.72, cz, 1.15, rand());
      winData.push( 3.65, 0.72, cz, 1.15, rand());
    }
    for (let gz = 0; gz < 20; gz++) {
      const cz = -16.0 - gz * 4.6;
      lineData.push(-4.2, 0.035, cz, 0.52, 4.2, 0.035, cz, 0.52);
    }
    for (const ax of [-12.0, 12.0, -19.5, 19.5]) {
      for (let k = -1; k <= 1; k++) {
        lineData.push(ax + k * 0.42, 0.03, -8.0, 0.24, ax + k * 0.42, 0.03, -102.0, 0.24);
      }
    }

    const sVao = gl.createVertexArray(), sVbo = gl.createBuffer();
    gl.bindVertexArray(sVao); gl.bindBuffer(gl.ARRAY_BUFFER, sVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(solidPos), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    const lVao = gl.createVertexArray(), lVbo = gl.createBuffer();
    gl.bindVertexArray(lVao); gl.bindBuffer(gl.ARRAY_BUFFER, lVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineData), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);

    const wVao = gl.createVertexArray(), wVbo = gl.createBuffer();
    gl.bindVertexArray(wVao); gl.bindBuffer(gl.ARRAY_BUFFER, wVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(winData), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);

    const uaSVao = gl.createVertexArray(), uaSVbo = gl.createBuffer();
    gl.bindVertexArray(uaSVao); gl.bindBuffer(gl.ARRAY_BUFFER, uaSVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uaSolid), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    const uaLVao = gl.createVertexArray(), uaLVbo = gl.createBuffer();
    gl.bindVertexArray(uaLVao); gl.bindBuffer(gl.ARRAY_BUFFER, uaLVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uaLine), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);

    const uaWVao = gl.createVertexArray(), uaWVbo = gl.createBuffer();
    gl.bindVertexArray(uaWVao); gl.bindBuffer(gl.ARRAY_BUFFER, uaWVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uaWin), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);

    // 12 crisp horizontal crosswalk bars + 68 blazing longitudinal twin-lane traffic speed ribbons
    const hBars = 12;
    const lRibbons = 68;
    const barCount = hBars + lRibbons;
    const barQuad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const barInst = new Float32Array(barCount * 4);
    for (let i = 0; i < hBars; i++) {
      barInst[i * 4 + 0] = 0.0;
      barInst[i * 4 + 1] = 3.25;
      barInst[i * 4 + 2] = i / hBars;
      barInst[i * 4 + 3] = 0.065 + (i % 2) * 0.028;
    }
    for (let i = 0; i < lRibbons; i++) {
      const idx = (hBars + i) * 4;
      // Twin-lane distribution flanking center UA tower (x ~ ±1.9..±3.4) + center highway
      const side = (i % 2 === 0 ? 1 : -1);
      const laneX = i < 40
        ? side * (1.55 + rand() * 1.85)
        : ((rand() + rand()) - 1.0) * 1.5;
      barInst[idx + 0] = laneX;
      barInst[idx + 1] = 0.048 + rand() * 0.055;
      barInst[idx + 2] = rand();
      barInst[idx + 3] = 4.8 + rand() * 9.5;
    }

    const rbVao = gl.createVertexArray(), rbQ = gl.createBuffer(), rbI = gl.createBuffer();
    gl.bindVertexArray(rbVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, rbQ);
    gl.bufferData(gl.ARRAY_BUFFER, barQuad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, rbI);
    gl.bufferData(gl.ARRAY_BUFFER, barInst, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.bindVertexArray(null);

    this.cityGeo = {
      sVao, sVbo, sCount: solidPos.length / 3,
      lVao, lVbo, lCount: lineData.length / 4,
      wVao, wVbo, wCount: winData.length / 5,
      uaSVao, uaSVbo, uaSCount: uaSolid.length / 3,
      uaLVao, uaLVbo, uaLCount: uaLine.length / 4,
      uaWVao, uaWVbo, uaWCount: uaWin.length / 5,
      rbVao, rbQ, rbI, rbCount: barCount,
    };

    // Exact 3D Billboard layout for BOTH Boulevard cruise AND High-Speed Flythrough (30.0–31.0s!)
    this.cityBillboards = [
      { id: 'sonos',     pos: [-2.10, 4.15, -13.2], width: 1.55, yaw: 0.0, group: 'street' },
      { id: 'cozey',     pos: [ 2.15, 3.80, -20.2], width: 1.40, yaw: 0.0, group: 'street' },
      { id: 'khaite',    pos: [-1.85, 2.35, -29.8], width: 1.24, yaw: 0.0, group: 'street' },
      { id: 'crocs',     pos: [-7.40, 28.35, -59.8], width: 4.15, yaw: 0.0, group: 'skyline' },
      { id: 'fabletics', pos: [ 7.80, 27.85, -58.8], width: 5.15, yaw: 0.0, group: 'skyline' },
      { id: 'ua',        pos: [ 0.00, 12.60, -44.5], width: 1.95, yaw: 0.0, group: 'ua' },
    ];
  }

  resize(cssWidth, cssHeight, dpr = 1) {
    this.dpr = Math.min(dpr || 1, 2);
    this.width = Math.max(2, Math.floor(cssWidth * this.dpr));
    this.height = Math.max(2, Math.floor(cssHeight * this.dpr));
    if (this.canvas.width !== this.width || this.canvas.height !== this.height) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
    this.bloom.resize(this.width, this.height);
    this._ensureSceneDepth(this.width, this.height);
  }

  _drawGlowSprite(vp, eye, target, center, sizeX, sizeY, color, intensity, sharpness = 5.5) {
    const gl = this.gl;
    let fx = target[0] - eye[0], fy = target[1] - eye[1], fz = target[2] - eye[2];
    let fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, ry = 0, rz = fx;
    let rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl; rz /= rl;
    let ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx;

    const p = this.progs.glowQuad;
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uVP, false, vp);
    gl.uniform3f(p.u.uCenter, center[0], center[1], center[2]);
    gl.uniform3f(p.u.uRight, rx, ry, rz);
    gl.uniform3f(p.u.uUp, ux, uy, uz);
    gl.uniform2f(p.u.uSize, sizeX, sizeY);
    gl.uniform3f(p.u.uColor, color[0], color[1], color[2]);
    gl.uniform1f(p.u.uIntensity, intensity);
    gl.uniform1f(p.u.uSharpness, sharpness);
    gl.bindVertexArray(this.unitQuad.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Master render driven by DOM-locked ScrollTrigger channel progress `ch`:
  //   ch.earthToSJ  (0..1: Hero World Map -> unified 3D dive & pitch -> San Jose -> horizon flip & roll exit)
  //   ch.streamSpan (0..1: continuous vertical river -> 5-split -> Firewall -> Cache, lockstep with DOM!)
  //   ch.warp       (0..1: 22.4s burst -> Inside BFCM curved tunnel -> 26.8s exit clear-out to portal orb!)
  //   ch.city       (0..1: orb expansion -> boulevard -> 30.0s flythrough -> 30.8s UA flyover -> skyline -> ghost fade!)
  render(ch, time) {
    if (this.disposed || !this.gl) return;
    const gl = this.gl;
    const aspect = this.width / Math.max(1, this.height);

    this.bloom.beginScene();

    const isFirewall  = smoothstep(0.42, 0.52, ch.streamSpan) * (1.0 - smoothstep(0.64, 0.74, ch.streamSpan));
    const isWarpBurst = smoothstep(0.01, 0.08, ch.warp) * (1.0 - smoothstep(0.14, 0.22, ch.warp));
    const isInside    = smoothstep(0.16, 0.24, ch.warp) * (1.0 - smoothstep(0.92, 1.0, ch.warp));
    const isCity      = smoothstep(0.01, 0.08, ch.city) * (1.0 - smoothstep(0.88, 1.0, ch.city));

    const bloomOpts = {
      threshold: lerp(0.26, 0.20, isFirewall),
      bloomStrength: 0.62 + isFirewall * 0.30 + isWarpBurst * 0.14 + isInside * 0.18 + isCity * 0.12,
      exposure: 1.08,
    };

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    // =====================================================================
    // SCENES 1 & 2 UNIFIED: GLOBAL WORLD MAP -> LOGARITHMIC 3D DIVE & PITCH ->
    // CO-REGISTERED US/SAN JOSE NETWORK -> HORIZON FLIP & CLOCKWISE ROLL EXIT!
    // Both layers share the EXACT same y=0 ground plane and ONE single 3D camera!
    // =====================================================================
    const e = ch.earthToSJ;
    if (e < 0.998) {
      // Single continuous camera dive: d = 0 (flat Hero top-down) -> d = 1 (San Jose settled oblique)
      const d = smootherstep(0.04, 0.48, e);
      const flipT = smootherstep(0.70, 0.97, e);

      const D0 = 38.0;    // Exact match to Hero framing (2.50 * 15.2)
      const D1 = 5.107;   // Exact match to San Jose resting distance hypot(1.65, 4.85)
      const D  = D0 * Math.pow(D1 / D0, d);

      // Pitch smoothly from straight top-down (90°) -> oblique San Jose (~18.8°)
      const pitchT = smootherstep(0.30, 0.96, d);
      const pitch  = lerp(Math.PI * 0.5 - 0.001, Math.atan2(1.65, 4.85), pitchT);

      // Mapbox-exact logarithmic pan factor keeps North America gliding linearly on screen
      const k = (D - D1) / (D0 - D1);
      // Mid-dive gentle arc so detailed US enters upper-left while huge Eastern world dots sweep off-right!
      const midBias = Math.sin(Math.PI * smootherstep(0.42, 1.0, d));

      const tgtX = lerp(0.0, 16.06892, k) + midBias * 1.10;
      const tgtZ = lerp(0.0, 2.768, k) + midBias * 0.85 + lerp(0.0, -2.60, flipT);
      const tgtY = lerp(0.0, -0.05, pitchT) + lerp(0.0, 0.95, flipT);

      const eyeX = lerp(0.0, 16.06892, k) + midBias * 1.10;
      const eyeY = lerp(0.0, -0.05, pitchT) + D * Math.sin(pitch) + lerp(0.0, -2.35, flipT);
      const eyeZ = lerp(0.0, 2.768, k) + midBias * 0.85 + D * Math.cos(pitch) + lerp(0.0, 1.50, flipT);

      // Singularity-free camera up vector across full 90° top-down -> oblique -> horizon flip!
      let fx = tgtX - eyeX, fy = tgtY - eyeY, fz = tgtZ - eyeZ;
      const fl = Math.hypot(fx, fy, fz) || 1.0;
      fx /= fl; fy /= fl; fz /= fl;
      // cross([1,0,0], forward) = [0, -fz, fy]: (0,0,-1) at top-down, (0,1,0) at horizontal!
      let ux = 0.0, uy = -fz, uz = fy;
      const ul = Math.hypot(ux, uy, uz) || 1.0;
      uy /= ul; uz /= ul;

      // Subtle clockwise dive roll (pillars gently lean top-right like REF 3.7-4.0s) + flip roll exit!
      const roll = -midBias * 0.062 - flipT * flipT * 0.24;
      const upVec = [Math.sin(roll), uy * Math.cos(roll), uz * Math.cos(roll)];

      const proj = mat4Perspective((42 * Math.PI) / 180, aspect, 0.08, 220);
      const view = mat4LookAt([eyeX, eyeY, eyeZ], [tgtX, tgtY, tgtZ], upVec);
      const vp = mat4Multiply(proj, view);

      // 1a. Coarse Global Dot World Map (West dissolves into sjGeo while big Midwest/East dots sweep off-right!)
      const worldOp = 1.0 - smoothstep(0.88, 0.99, d);
      if (worldOp > 0.005) {
        const dissolve = smoothstep(0.60, 0.98, d);
        const aurora = smoothstep(0.24, 0.54, d) * (1.0 - smoothstep(0.90, 0.99, d));

        const pr = this.progs.world;
        gl.useProgram(pr.p);
        gl.uniformMatrix4fv(pr.u.uVP, false, vp);
        gl.uniform1f(pr.u.uTime, time);
        gl.uniform1f(pr.u.uDpr, this.dpr);
        gl.uniform1f(pr.u.uOpacity, worldOp);
        gl.uniform1f(pr.u.uDissolve, dissolve);
        gl.uniform1f(pr.u.uAurora, aurora);
        gl.bindVertexArray(this.worldGeo.vao);
        gl.drawArrays(gl.POINTS, 0, this.worldGeo.count);
      }

      // 1b. Delicate true-3D vertical hairline rays rising from zooming US world hubs (REF 3.70-3.95s!)
      const wBeamOp = smoothstep(0.58, 0.72, d) * (1.0 - smoothstep(0.84, 0.96, d)) * 0.65;
      if (wBeamOp > 0.005 && this.worldBeams.count > 0) {
        const bm = this.progs.beam;
        gl.useProgram(bm.p);
        gl.uniformMatrix4fv(bm.u.uVP, false, vp);
        gl.uniform2f(bm.u.uInvRes, 1.0 / this.width, 1.0 / this.height);
        gl.uniform1f(bm.u.uDpr, this.dpr);
        gl.uniform1f(bm.u.uRise, smootherstep(0.56, 0.80, d));
        gl.uniform1f(bm.u.uTime, time);
        gl.uniform1f(bm.u.uOpacity, wBeamOp);
        gl.bindVertexArray(this.worldBeams.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.worldBeams.count);
      }

      // 2a. Detailed Co-Registered US / San Jose Highway Network (EXACT same y=0 plane & vp!)
      const sjEnter = smootherstep(0.54, 0.80, d);
      const sjExit  = 1.0 - smoothstep(0.88, 0.998, e);
      const sjOp    = sjEnter * sjExit;
      if (sjOp > 0.005) {
        const scatter = smoothstep(0.79, 0.985, e);
        const focalDist = lerp(D, 5.25, smoothstep(0.72, 1.0, d));

        const sj = this.progs.sanjose;
        gl.useProgram(sj.p);
        gl.uniformMatrix4fv(sj.u.uVP, false, vp);
        gl.uniform1f(sj.u.uTime, time);
        gl.uniform1f(sj.u.uDpr, this.dpr);
        gl.uniform1f(sj.u.uOpacity, sjOp);
        gl.uniform1f(sj.u.uFocalDist, focalDist);
        gl.uniform1f(sj.u.uScatter, scatter);
        gl.bindVertexArray(this.sjGeo.vao);
        gl.drawArrays(gl.POINTS, 0, this.sjGeo.count);

        // 2b. Unified True-3D Vertical Light Pillars rising out of the detailed US map!
        const sjBeamOp = smoothstep(0.54, 0.72, d) * (1.0 - smoothstep(0.20, 0.58, flipT)) * sjExit;
        if (sjBeamOp > 0.005) {
          const bm = this.progs.beam;
          gl.useProgram(bm.p);
          gl.uniformMatrix4fv(bm.u.uVP, false, vp);
          gl.uniform2f(bm.u.uInvRes, 1.0 / this.width, 1.0 / this.height);
          gl.uniform1f(bm.u.uDpr, this.dpr);
          gl.uniform1f(bm.u.uRise, smootherstep(0.54, 0.86, d));
          gl.uniform1f(bm.u.uTime, time);
          gl.uniform1f(bm.u.uOpacity, sjBeamOp);
          gl.bindVertexArray(this.sjBeams.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.sjBeams.count);
        }
      }
    }

    // =====================================================================
    // SCENES 3, 4, 5, 6: CONTINUOUS PARTICLE WORLD -> VORTEX FUNNEL INTO WARP (SEAM 2 & 3 WELDED!)
    // =====================================================================
    if (ch.streamSpan > 0.001 && ch.streamSpan < 0.998) {
      const s = ch.streamSpan;
      const enter = smoothstep(0.02, 0.11, s);
      const exitFade = 1.0 - smoothstep(0.955, 0.998, s);
      const opacity = enter * exitFade;

      // Vortex funnel right after Cache orbs scroll completely off top (s = 0.90..0.99 -> ignites Warp Burst!)
      const vortex = smootherstep(0.90, 0.99, s);

      let camY;
      if (s < 0.157) {
        camY = lerp(4.6, 0.20, s / 0.157);
      } else if (s < 0.367) {
        camY = lerp(0.20, -5.55, (s - 0.157) / (0.367 - 0.157));
      } else if (s < 0.566) {
        camY = lerp(-5.55, -9.65, (s - 0.367) / (0.566 - 0.367));
      } else if (s < 0.762) {
        camY = lerp(-9.65, -14.35, (s - 0.566) / (0.762 - 0.566));
      } else {
        camY = lerp(-14.35, -19.0, (s - 0.762) / (1.0 - 0.762));
      }

      const fwTilt = smoothstep(0.42, 0.53, s) * (1.0 - smoothstep(0.62, 0.72, s));
      // Grazing ~29° oblique angle matches REF ref_fw_hd12.png shield perspective & elliptical ripple ratio!
      const eyeY = camY + fwTilt * 2.85;
      const eyeZ = lerp(6.15, 5.05, fwTilt) - vortex * 1.8;
      const tgtY = camY - fwTilt * 0.18;

      const proj = mat4Perspective((44 * Math.PI) / 180, aspect, 0.1, 60);
      const view = mat4LookAt([0.0, eyeY, eyeZ], [0.0, tgtY, 0.0], [0, 1, 0]);
      const vp = mat4Multiply(proj, view);

      const fwVis = smoothstep(0.40, 0.49, s) * (1.0 - smoothstep(0.66, 0.76, s));
      if (fwVis > 0.005) {
        const fw = this.progs.firewall;
        gl.useProgram(fw.p);
        gl.uniformMatrix4fv(fw.u.uVP, false, vp);
        gl.uniform1f(fw.u.uPlaneY, this.firewallPlaneY);
        gl.uniform1f(fw.u.uTime, time);
        gl.uniform1f(fw.u.uOpacity, fwVis * opacity);
        gl.bindVertexArray(this.unitQuad.vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        const fi = this.progs.fwImpact;
        gl.useProgram(fi.p);
        gl.uniformMatrix4fv(fi.u.uVP, false, vp);
        gl.uniform1f(fi.u.uPlaneY, this.firewallPlaneY);
        gl.uniform1f(fi.u.uTime, time);
        gl.uniform1f(fi.u.uDpr, this.dpr);
        gl.uniform1f(fi.u.uOpacity, fwVis * opacity);
        gl.bindVertexArray(this.fwImpactGeo.vao);
        gl.drawArrays(gl.POINTS, 0, this.fwImpactGeo.count);
      }

      const st = this.progs.stream;
      gl.useProgram(st.p);
      gl.uniformMatrix4fv(st.u.uVP, false, vp);
      gl.uniform1f(st.u.uTime, time);
      gl.uniform1f(st.u.uDpr, this.dpr);
      gl.uniform1f(st.u.uOpacity, opacity);
      gl.uniform1f(st.u.uCamY, camY);
      gl.uniform1f(st.u.uVortex, vortex);
      gl.bindVertexArray(this.streamGeo.vao);
      gl.drawArrays(gl.POINTS, 0, this.streamGeo.count);

      // Subtle growing portal core right inside the vortex just before Warp Burst ignites!
      if (vortex > 0.15) {
        this._drawGlowSprite(
          vp, [0.0, eyeY, eyeZ], [0.0, tgtY, 0.0],
          [0.0, camY, -2.0], 1.15 * vortex, 1.15 * vortex,
          [1.0, 1.0, 1.0], vortex * exitFade * 1.15, 5.2
        );
      }

      // Edge Cache: weeping-willow branching particles peel off the central river and ignite their target Cache Nodes!
      // Both branches and nodes naturally enter from below after Firewall & scroll cleanly off top before Warp Burst!
      const cacheVis = smoothstep(0.56, 0.66, s) * (1.0 - smoothstep(0.86, 0.92, s));
      if (cacheVis > 0.005) {
        const cb = this.progs.cacheBranch;
        gl.useProgram(cb.p);
        gl.uniformMatrix4fv(cb.u.uVP, false, vp);
        gl.uniform1f(cb.u.uTime, time);
        gl.uniform1f(cb.u.uDpr, this.dpr);
        gl.uniform1f(cb.u.uOpacity, cacheVis);
        gl.bindVertexArray(this.cacheBranches.vao);
        gl.drawArrays(gl.POINTS, 0, this.cacheBranches.count);

        const co = this.progs.cacheOrb;
        gl.useProgram(co.p);
        gl.uniformMatrix4fv(co.u.uVP, false, vp);
        gl.uniform1f(co.u.uTime, time);
        gl.uniform1f(co.u.uDpr, this.dpr);
        gl.uniform1f(co.u.uOpacity, cacheVis);
        gl.bindVertexArray(this.cacheGeo.vao);
        gl.drawArrays(gl.POINTS, 0, this.cacheGeo.count);
      }
    }

    // =====================================================================
    // SCENE 7: TRUE 3D CURVED CYLINDRICAL WARP TUNNEL -> FORWARD EXIT CLEAR-OUT -> PORTAL ORB!
    // =====================================================================
    if (ch.warp > 0.002 && ch.warp < 0.998) {
      const w = ch.warp;
      // 7a. Brief 22.4s tunnel-entry starfield burst (w = 0.0 .. 0.17)
      const burstVis = smoothstep(0.00, 0.04, w) * (1.0 - smoothstep(0.09, 0.17, w));

      // 7b. Curved 3D cylindrical tunnel (w = 0.10 .. 0.96): scroll drives camera FORWARD through tunnel!
      const tunnelVis = smoothstep(0.08, 0.16, w) * (1.0 - smoothstep(0.94, 0.99, w));
      // Exit clear-out sweeps from back of tunnel to camera (tubes FLY PAST edges — ZERO backward shrinking!)
      const exitCut = smootherstep(0.70, 0.94, w);

      // Gentle curve unwinds straight as you approach the tunnel mouth (exitCut -> 1)
      const curveAmp = (1.0 - exitCut * 0.92);
      const curvePhase = w * 3.4 + time * 0.35;
      // Scroll directly drives forward flight velocity through the tunnel!
      const scrollDrive = w * 3.2;

      const rightShift = smoothstep(0.14, 0.28, w) * (1.0 - exitCut);
      const ox = rightShift * 0.24;
      const oy = -rightShift * 0.04;

      const fov = lerp(62, 70, burstVis) + exitCut * 4.0;
      const proj = mat4Perspective((fov * Math.PI) / 180, aspect, 0.12, 80);
      const view = mat4LookAt([0, 0, 2.5], [0, 0, -10], [0, 1, 0]);
      const vp = mat4Multiply(proj, view);

      // 7a. Entry starfield burst
      if (burstVis > 0.005) {
        const wp = this.progs.warp;
        gl.useProgram(wp.p);
        gl.uniformMatrix4fv(wp.u.uVP, false, vp);
        gl.uniform2f(wp.u.uOriginShift, 0.0, 0.0);
        gl.uniform1f(wp.u.uTime, time);
        gl.uniform1f(wp.u.uScrollDrive, scrollDrive * 0.6);
        gl.uniform1f(wp.u.uSpeedMul, 1.35);
        gl.uniform1f(wp.u.uLenMul, 1.15);
        gl.uniform1f(wp.u.uExitCut, 0.0);
        gl.uniform1f(wp.u.uCurveAmp, 0.0);
        gl.uniform1f(wp.u.uCurvePhase, 0.0);
        gl.uniform1f(wp.u.uOpacity, burstVis * 1.05);
        gl.bindVertexArray(this.warpBurst.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, this.warpBurst.vertCount, this.warpBurst.count);

        this._drawGlowSprite(
          vp, [0, 0, 2.5], [0, 0, -10],
          [0.0, 0.0, -14.0], 1.45, 1.45,
          [1.0, 1.0, 1.0], burstVis * 1.35, 5.0
        );
      }

      // 7b. Curved 3D cylindrical tunnel guide rails + wall-hugging neon light tubes!
      if (tunnelVis > 0.005) {
        // Subtle 40 curved cylinder guide rails (gives instant unmistakable 3D tunnel depth!)
        const wr = this.progs.warpRail;
        gl.useProgram(wr.p);
        gl.uniformMatrix4fv(wr.u.uVP, false, vp);
        gl.uniform2f(wr.u.uOriginShift, ox, oy);
        gl.uniform1f(wr.u.uCurveAmp, curveAmp);
        gl.uniform1f(wr.u.uCurvePhase, curvePhase);
        gl.uniform1f(wr.u.uExitCut, exitCut);
        gl.uniform1f(wr.u.uOpacity, tunnelVis * 0.095);
        gl.bindVertexArray(this.warpRails.vao);
        gl.drawArrays(gl.LINES, 0, this.warpRails.count);

        // Primary 44 long cylindrical neon tubes rushing straight past the camera
        const wp = this.progs.warp;
        gl.useProgram(wp.p);
        gl.uniformMatrix4fv(wp.u.uVP, false, vp);
        gl.uniform2f(wp.u.uOriginShift, ox, oy);
        gl.uniform1f(wp.u.uTime, time);
        gl.uniform1f(wp.u.uScrollDrive, scrollDrive);
        gl.uniform1f(wp.u.uSpeedMul, 0.82);
        gl.uniform1f(wp.u.uLenMul, 1.15);
        gl.uniform1f(wp.u.uExitCut, exitCut);
        gl.uniform1f(wp.u.uCurveAmp, curveAmp);
        gl.uniform1f(wp.u.uCurvePhase, curvePhase);
        gl.uniform1f(wp.u.uOpacity, tunnelVis * 1.18);
        gl.bindVertexArray(this.warpLasers.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, this.warpLasers.vertCount, this.warpLasers.count);

        // Secondary 28 fine cylinder wall tracer tubes
        gl.uniform1f(wp.u.uSpeedMul, 1.10);
        gl.uniform1f(wp.u.uLenMul, 0.95);
        gl.uniform1f(wp.u.uOpacity, tunnelVis * 0.85);
        gl.bindVertexArray(this.warpInner.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, this.warpInner.vertCount, this.warpInner.count);

        // Luminous vanishing portal at the deep end of the curved tunnel
        const deepD = 42.0;
        const pBx = (Math.sin(deepD * 0.055 + curvePhase) * 0.0016 * deepD * deepD + 0.00055 * deepD * deepD) * curveAmp;
        const pBy = (Math.cos(deepD * 0.042 + curvePhase * 0.7) * 0.0012 * deepD * deepD + 0.00145 * deepD * deepD) * curveAmp;
        this._drawGlowSprite(
          vp, [0, 0, 2.5], [0, 0, -10],
          [ox + pBx * 0.45, oy + pBy * 0.45, -24.0], 3.4, 3.0,
          [0.95, 0.97, 1.0], tunnelVis * (1.0 - exitCut * 0.5) * 0.88, 3.8
        );
      }

      // 26.8–27.1s: Blazing Tunnel-Exit Portal Orb right dead-center (seamlessly hands off to Boulevard vanishing light!)
      const orbVis = smoothstep(0.68, 0.88, w) * (1.0 - smoothstep(0.96, 1.0, w));
      if (orbVis > 0.005) {
        this._drawGlowSprite(
          vp, [0, 0, 2.5], [0, 0, -10],
          [0.0, 0.0, -12.5], 1.10, 1.05,
          [1.0, 1.0, 1.0], orbVis * 1.75, 5.4
        );
      }
    }

    // =====================================================================
    // SCENES 8 & 9: ORB-TO-BOULEVARD STAGGERED EMERGENCE -> HIGH-SPEED FLYTHROUGH -> UA FLYOVER -> SKYLINE
    // =====================================================================
    if (ch.city > 0.002 && ch.city < 0.998) {
      const c = ch.city;
      // Staggered emergence straight out of the glowing exit orb (27.0s–27.6s, matching part_b.png 1:1!):
      //   1. Orb & downward street speed-fan appear first (c = 0.00..0.08)
      //   2. Dark canyon skyscrapers & glittering window dots fade up (c = 0.03..0.11)
      //   3. SONOS materializes (0.04..0.11), then cozey & KHAITE & crosswalk bars (0.07..0.15)
      const roadFanIn   = smootherstep(0.00, 0.08, c);
      const cityWallIn  = smootherstep(0.03, 0.12, c);
      const barIn       = smootherstep(0.07, 0.15, c);

      // Smooth steady camera -> early seamless crane arc UP OVER UA tower (zero dark wall frame! Seam 5 welded!)
      const hoverCrawl  = smootherstep(0.00, 0.28, c);
      // 0.28..0.43: HIGH-SPEED DRIVE-THROUGH past giant SONOS -> cozey -> KHAITE (30.0–30.6s!)
      const rocketRush  = smootherstep(0.28, 0.43, c);
      // 0.35..0.49: Start rising smoothly right as KHAITE passes so we soar OVER the glowing UA rooftop (zero dark wall!)
      const uaSwoop     = smootherstep(0.35, 0.49, c);
      // 0.45..0.57: Pull back & high up into full Aerial Skyline (unobstructed crocs + FABLETICS + UA!)
      const skylinePull = smootherstep(0.45, 0.57, c);
      // 0.57..0.96: Majestic Aerial Skyline drift (31.0–34.5s)
      const aerialDrift = smoothstep(0.57, 0.96, c);

      const ghostFade = 1.0 - smoothstep(0.76, 0.87, c) * 0.84;
      const finalOut  = 1.0 - smoothstep(0.91, 0.998, c);
      const cityOpacity = cityWallIn * ghostFade * finalOut;
      const roadOpacity = roadFanIn * ghostFade * finalOut;

      const eyeY = lerp(2.05, 2.25, hoverCrawl)
                 + lerp(0.0, 0.55, rocketRush)
                 + lerp(0.0, 15.8, uaSwoop)
                 + lerp(0.0, 11.2, skylinePull)
                 + aerialDrift * 1.1;

      const eyeZ = lerp(2.4, -3.4, hoverCrawl)
                 - rocketRush * 23.5
                 - uaSwoop * 4.0
                 + skylinePull * 16.5
                 - aerialDrift * 3.6;

      const tgtY = lerp(2.15, 2.40, hoverCrawl)
                 + lerp(0.0, 6.2, uaSwoop)
                 + lerp(0.0, 6.6, skylinePull);

      const tgtZ = lerp(-56.0, -68.0, skylinePull);

      const fov = 50.0 + rocketRush * 7.0 - skylinePull * 13.0;
      const proj = mat4Perspective((fov * Math.PI) / 180, aspect, 0.3, 200);
      const view = mat4LookAt([0.0, eyeY, eyeZ], [0.0, tgtY, tgtZ], [0, 1, 0]);
      const vp = mat4Multiply(proj, view);

      const uaAppear = smoothstep(0.33, 0.41, c);
      const fogFar = lerp(90.0, 148.0, skylinePull);

      // 1. Pure obsidian solid building occluders
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clearDepth(1.0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);

      const cs = this.progs.citySolid;
      gl.useProgram(cs.p);
      gl.uniformMatrix4fv(cs.u.uVP, false, vp);
      gl.bindVertexArray(this.cityGeo.sVao);
      gl.drawArrays(gl.TRIANGLES, 0, this.cityGeo.sCount);
      if (uaAppear > 0.04) {
        gl.bindVertexArray(this.cityGeo.uaSVao);
        gl.drawArrays(gl.TRIANGLES, 0, this.cityGeo.uaSCount);
      }

      // 2. Additive glowing streets, delicate building hairlines, and glittering window pinpoints
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);

      const cl = this.progs.cityLine;
      gl.useProgram(cl.p);
      gl.uniformMatrix4fv(cl.u.uVP, false, vp);
      gl.uniform1f(cl.u.uOpacity, roadOpacity);
      gl.uniform1f(cl.u.uFogFar, fogFar);
      gl.bindVertexArray(this.cityGeo.lVao);
      gl.drawArrays(gl.LINES, 0, this.cityGeo.lCount);
      if (uaAppear > 0.04) {
        gl.uniform1f(cl.u.uOpacity, cityOpacity * uaAppear);
        gl.bindVertexArray(this.cityGeo.uaLVao);
        gl.drawArrays(gl.LINES, 0, this.cityGeo.uaLCount);
      }

      // Sweeping crosswalk bars & blazing twin-lane traffic speed ribbons
      const rb = this.progs.roadBar;
      gl.useProgram(rb.p);
      gl.uniformMatrix4fv(rb.u.uVP, false, vp);
      gl.uniform1f(rb.u.uTime, time);
      gl.uniform1f(rb.u.uOpacity, roadOpacity * lerp(0.55 + barIn * 0.45, 0.88, skylinePull));
      gl.uniform1f(rb.u.uSpeed, 0.095 + rocketRush * (1.0 - skylinePull) * 0.14);
      gl.bindVertexArray(this.cityGeo.rbVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.cityGeo.rbCount);

      const cw = this.progs.cityWin;
      gl.useProgram(cw.p);
      gl.uniformMatrix4fv(cw.u.uVP, false, vp);
      gl.uniform1f(cw.u.uTime, time);
      gl.uniform1f(cw.u.uDpr, this.dpr);
      gl.uniform1f(cw.u.uOpacity, cityOpacity);
      gl.uniform1f(cw.u.uFogFar, fogFar);
      gl.bindVertexArray(this.cityGeo.wVao);
      gl.drawArrays(gl.POINTS, 0, this.cityGeo.wCount);
      if (uaAppear > 0.04) {
        gl.uniform1f(cw.u.uOpacity, cityOpacity * uaAppear);
        gl.bindVertexArray(this.cityGeo.uaWVao);
        gl.drawArrays(gl.POINTS, 0, this.cityGeo.uaWCount);
      }

      // Central exit orb -> boulevard vanishing-point horizon glow (Seam 4 welded: matches orb center & softens into horizon!)
      const streetGlow = (1.0 - smoothstep(0.36, 0.47, c)) * ghostFade * finalOut;
      if (streetGlow > 0.01) {
        const orbY = lerp(2.10, 1.10, roadFanIn);
        const orbZ = lerp(-36.0, -72.0, roadFanIn);
        const orbW = lerp(3.4, 5.4, roadFanIn);
        const orbH = lerp(3.3, 2.3, roadFanIn);
        this._drawGlowSprite(
          vp, [0.0, eyeY, eyeZ], [0.0, tgtY, tgtZ],
          [0.0, orbY, orbZ], orbW, orbH,
          [1.0, 1.0, 1.0], streetGlow * 1.55, 5.2
        );
      }

      // 3. Staggered 3D Brand Billboards: SONOS emerges first (25+2.1s), then cozey & KHAITE (25+2.3s)!
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const bb = this.progs.billboard;
      gl.useProgram(bb.p);
      gl.uniformMatrix4fv(bb.u.uVP, false, vp);
      gl.bindVertexArray(this.billboardQuad.vao);

      for (const b of this.cityBillboards) {
        const texObj = this.brandTextures[b.id];
        if (!texObj) continue;

        let bAlpha = ghostFade * finalOut;
        if (b.id === 'sonos') {
          bAlpha *= smoothstep(0.03, 0.10, c) * (1.0 - smoothstep(0.44, 0.50, c));
        } else if (b.id === 'cozey') {
          bAlpha *= smoothstep(0.06, 0.13, c) * (1.0 - smoothstep(0.44, 0.50, c));
        } else if (b.id === 'khaite') {
          bAlpha *= smoothstep(0.08, 0.15, c) * (1.0 - smoothstep(0.44, 0.50, c));
        } else if (b.group === 'ua') {
          bAlpha *= uaAppear;
        } else {
          bAlpha *= cityWallIn;
        }
        if (bAlpha <= 0.005) continue;

        const h = b.width / texObj.aspect;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texObj.tex);
        gl.uniform1i(bb.u.uTex, 0);
        gl.uniform3f(bb.u.uPos, b.pos[0], b.pos[1], b.pos[2]);
        gl.uniform2f(bb.u.uSize, b.width, h);
        gl.uniform1f(bb.u.uYaw, b.yaw);
        gl.uniform1f(bb.u.uOpacity, bAlpha);
        gl.uniform1f(bb.u.uGlowBoost, b.group === 'skyline' ? 1.38 : 1.32);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
    }

    this.bloom.endAndComposite(time, bloomOpts);
  }

  destroy() {
    this.disposed = true;
    const gl = this.gl;
    if (!gl) return;

    this.bloom.destroy();
    if (this.cityDepthRb) gl.deleteRenderbuffer(this.cityDepthRb);

    for (const k of Object.keys(this.progs)) gl.deleteProgram(this.progs[k].p);
    for (const k of Object.keys(this.brandTextures)) gl.deleteTexture(this.brandTextures[k].tex);

    const delBuffers = [
      this.unitQuad?.buf, this.billboardQuad?.buf,
      this.worldGeo?.vbo, this.worldBeams?.qBuf, this.worldBeams?.iBuf,
      this.sjGeo?.vbo, this.sjBeams?.qBuf, this.sjBeams?.iBuf,
      this.streamGeo?.vbo, this.fwImpactGeo?.vbo, this.cacheGeo?.vbo, this.cacheBranches?.vbo,
      this.warpBurst?.qBuf, this.warpBurst?.iBuf,
      this.warpLasers?.qBuf, this.warpLasers?.iBuf,
      this.warpInner?.qBuf, this.warpInner?.iBuf,
      this.warpRails?.vbo,
      this.cityGeo?.sVbo, this.cityGeo?.lVbo, this.cityGeo?.wVbo,
      this.cityGeo?.uaSVbo, this.cityGeo?.uaLVbo, this.cityGeo?.uaWVbo,
      this.cityGeo?.rbQ, this.cityGeo?.rbI,
    ];
    for (const b of delBuffers) if (b) gl.deleteBuffer(b);

    const delVaos = [
      this.unitQuad?.vao, this.billboardQuad?.vao,
      this.worldGeo?.vao, this.worldBeams?.vao,
      this.sjGeo?.vao, this.sjBeams?.vao,
      this.streamGeo?.vao, this.fwImpactGeo?.vao, this.cacheGeo?.vao, this.cacheBranches?.vao,
      this.warpBurst?.vao, this.warpLasers?.vao, this.warpInner?.vao, this.warpRails?.vao,
      this.cityGeo?.sVao, this.cityGeo?.lVao, this.cityGeo?.wVao,
      this.cityGeo?.uaSVao, this.cityGeo?.uaLVao, this.cityGeo?.uaWVao,
      this.cityGeo?.rbVao,
    ];
    for (const v of delVaos) if (v) gl.deleteVertexArray(v);
  }
}
