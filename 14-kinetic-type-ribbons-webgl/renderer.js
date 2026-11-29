// WebGL 1 3D Kinetic Typography Renderer with two-pass separable Gaussian optical bloom,
// per-character crossfade decoding, depth sorting, context-loss recovery, and Canvas 2D fallback.

import { createGlyphAtlas } from './atlas.js';
import {
  VIRTUAL_W,
  VIRTUAL_H,
  CAMERA_CX,
  CAMERA_CY,
  CAMERA_D,
  QUOTE_TEXT,
  buildRibbons,
  buildTextStream,
  sampleRibbonAtArc,
  samplePalette,
  hash01,
  hashInt,
} from './ribbons.js';

const MAX_GLYPHS = 6200;
const FLOATS_PER_VERT = 12; // x, y, z, u0, v0, u1, v1, mix, r, g, b, a
const VERTS_PER_GLYPH = 4;
const INDICES_PER_GLYPH = 6;

const BASE_CAP_HEIGHT = 11.4;

const GLYPH_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec2 aUv0;
attribute vec2 aUv1;
attribute float aMix;
attribute vec4 aColor;

uniform vec2 uViewport;
uniform vec2 uOrigin;
uniform float uScale;
uniform vec2 uCamCenter;
uniform float uCamDist;
uniform vec2 uOrbit; // (yaw, pitch) in radians

varying vec2 vUv0;
varying vec2 vUv1;
varying float vMix;
varying vec4 vColor;

void main() {
  // Orbit around the 3D center of the sculpture (slightly right of screen center).
  vec3 pivot = vec3(uCamCenter.x + 140.0, uCamCenter.y, 0.0);
  vec3 p = aPos - pivot;

  float cy = cos(uOrbit.x);
  float sy = sin(uOrbit.x);
  float cx = cos(uOrbit.y);
  float sx = sin(uOrbit.y);

  // Rotate Y (yaw) then X (pitch).
  vec3 r1 = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  vec3 r2 = vec3(r1.x, r1.y * cx - r1.z * sx, r1.y * sx + r1.z * cx);
  vec3 w = r2 + pivot;

  float denom = max(140.0, uCamDist - w.z);
  float persp = uCamDist / denom;

  float sxScr = uOrigin.x + (uCamCenter.x + (w.x - uCamCenter.x) * persp) * uScale;
  float syScr = uOrigin.y + (uCamCenter.y + (w.y - uCamCenter.y) * persp) * uScale;

  float ndcX = (sxScr / uViewport.x) * 2.0 - 1.0;
  float ndcY = 1.0 - (syScr / uViewport.y) * 2.0;

  // Map z into clip depth [-1, 1] for subtle depth ordering when orbiting.
  float ndcZ = clamp(-w.z / 1800.0, -0.98, 0.98);
  gl_Position = vec4(ndcX, ndcY, ndcZ, 1.0);

  vUv0 = aUv0;
  vUv1 = aUv1;
  vMix = aMix;
  vColor = aColor;
}
`;

const GLYPH_FS = `
precision mediump float;
uniform sampler2D uAtlas;

varying vec2 vUv0;
varying vec2 vUv1;
varying float vMix;
varying vec4 vColor;

void main() {
  float a0 = texture2D(uAtlas, vUv0).a;
  float a1 = vMix > 0.001 ? texture2D(uAtlas, vUv1).a : a0;
  float mask = mix(a0, a1, vMix);
  if (mask < 0.015) discard;
  float alpha = mask * vColor.a;
  // Slightly crisp glyph core with warm luminous body (premultiplied alpha output).
  vec3 col = vColor.rgb * alpha;
  gl_FragColor = vec4(col, alpha);
}
`;

const QUAD_VS = `
attribute vec2 aQuad;
varying vec2 vUv;
void main() {
  vUv = aQuad * 0.5 + 0.5;
  gl_Position = vec4(aQuad, 0.0, 1.0);
}
`;

const BLUR_FS = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uDir;
varying vec2 vUv;

void main() {
  vec4 sum = texture2D(uTex, vUv) * 0.227027;
  sum += texture2D(uTex, vUv + uDir * 1.384615) * 0.316216;
  sum += texture2D(uTex, vUv - uDir * 1.384615) * 0.316216;
  sum += texture2D(uTex, vUv + uDir * 3.230769) * 0.070270;
  sum += texture2D(uTex, vUv - uDir * 3.230769) * 0.070270;
  gl_FragColor = sum;
}
`;

const COMPOSITE_FS = `
precision mediump float;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uRes;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec4 sharp = texture2D(uScene, vUv);
  vec4 glow = texture2D(uBloom, vUv);

  // Subtle colored optical glow around crisp jewel-saturated glyphs on pure #000000 black.
  vec3 color = sharp.rgb * 1.02 + glow.rgb * 0.24;

  // Triangular dither (+/- 0.5 LSB) prevents 8-bit glow banding on deep black.
  vec2 px = vUv * uRes;
  float n = (hash12(px) + hash12(px + 17.3) - 1.0) / 255.0;
  float glowMask = step(0.002, max(color.r, max(color.g, color.b)));
  color = clamp(color + n * glowMask, 0.0, 1.0);

  gl_FragColor = vec4(color, 1.0);
}
`;

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const err = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('Shader compile failed: ' + err);
  }
  return s;
}

function linkProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const err = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error('Program link failed: ' + err);
  }
  return p;
}

function createRenderTarget(gl, width, height) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return { fbo, tex, width, height };
}

function destroyRenderTarget(gl, rt) {
  if (!rt) return;
  gl.deleteFramebuffer(rt.fbo);
  gl.deleteTexture(rt.tex);
}

export function createRibbonsRenderer(canvas) {
  const atlas = createGlyphAtlas(QUOTE_TEXT);
  const scrambleIndices = atlas.scrambleIndices;
  const ribbons = buildRibbons();
  const stream = buildTextStream(atlas, BASE_CAP_HEIGHT);

  // Pre-allocated dynamic batch buffers (zero per-frame allocations).
  const vertData = new Float32Array(MAX_GLYPHS * VERTS_PER_GLYPH * FLOATS_PER_VERT);
  const indexData = new Uint16Array(MAX_GLYPHS * INDICES_PER_GLYPH);
  for (let i = 0; i < MAX_GLYPHS; i++) {
    const v = i * 4;
    const o = i * 6;
    indexData[o] = v;
    indexData[o + 1] = v + 1;
    indexData[o + 2] = v + 2;
    indexData[o + 3] = v;
    indexData[o + 4] = v + 2;
    indexData[o + 5] = v + 3;
  }

  // Scratch objects reused every glyph.
  const pt = { x: 0, y: 0, z: 0, tx: 1, ty: 0, tz: 0, lum: 1, u: 0, scrX: 0 };
  const rgb = [1, 1, 1];

  let gl = null;
  let ctx2d = null;
  let isFallback2D = false;
  let contextLost = false;
  let width = 1080;
  let height = 1350;
  let dpr = 1;

  // WebGL resources
  let glyphProg = null;
  let blurProg = null;
  let compProg = null;
  let atlasTex = null;
  let vbo = null;
  let ibo = null;
  let quadVbo = null;
  let rtScene = null;
  let rtBloomA = null;
  let rtBloomB = null;
  let glyphLoc = null;
  let blurLoc = null;
  let compLoc = null;

  function initWebGL() {
    gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
    });

    if (!gl) {
      isFallback2D = true;
      ctx2d = canvas.getContext('2d', { alpha: false });
      return;
    }

    glyphProg = linkProgram(gl, GLYPH_VS, GLYPH_FS);
    blurProg = linkProgram(gl, QUAD_VS, BLUR_FS);
    compProg = linkProgram(gl, QUAD_VS, COMPOSITE_FS);

    glyphLoc = {
      aPos: gl.getAttribLocation(glyphProg, 'aPos'),
      aUv0: gl.getAttribLocation(glyphProg, 'aUv0'),
      aUv1: gl.getAttribLocation(glyphProg, 'aUv1'),
      aMix: gl.getAttribLocation(glyphProg, 'aMix'),
      aColor: gl.getAttribLocation(glyphProg, 'aColor'),
      uAtlas: gl.getUniformLocation(glyphProg, 'uAtlas'),
      uViewport: gl.getUniformLocation(glyphProg, 'uViewport'),
      uOrigin: gl.getUniformLocation(glyphProg, 'uOrigin'),
      uScale: gl.getUniformLocation(glyphProg, 'uScale'),
      uCamCenter: gl.getUniformLocation(glyphProg, 'uCamCenter'),
      uCamDist: gl.getUniformLocation(glyphProg, 'uCamDist'),
      uOrbit: gl.getUniformLocation(glyphProg, 'uOrbit'),
    };

    blurLoc = {
      aQuad: gl.getAttribLocation(blurProg, 'aQuad'),
      uTex: gl.getUniformLocation(blurProg, 'uTex'),
      uDir: gl.getUniformLocation(blurProg, 'uDir'),
    };

    compLoc = {
      aQuad: gl.getAttribLocation(compProg, 'aQuad'),
      uScene: gl.getUniformLocation(compProg, 'uScene'),
      uBloom: gl.getUniformLocation(compProg, 'uBloom'),
      uRes: gl.getUniformLocation(compProg, 'uRes'),
    };

    // Upload power-of-two glyph atlas with trilinear mipmaps.
    atlasTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, null);

    vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertData.byteLength, gl.DYNAMIC_DRAW);

    ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexData, gl.STATIC_DRAW);

    quadVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    rebuildTargets();
  }

  function rebuildTargets() {
    if (!gl || contextLost) return;
    destroyRenderTarget(gl, rtScene);
    destroyRenderTarget(gl, rtBloomA);
    destroyRenderTarget(gl, rtBloomB);
    const pw = Math.max(2, canvas.width);
    const ph = Math.max(2, canvas.height);
    const bw = Math.max(2, Math.round(pw * 0.5));
    const bh = Math.max(2, Math.round(ph * 0.5));
    rtScene = createRenderTarget(gl, pw, ph);
    rtBloomA = createRenderTarget(gl, bw, bh);
    rtBloomB = createRenderTarget(gl, bw, bh);
  }

  function resize(cssW, cssH, nextDpr) {
    width = Math.max(1, cssW);
    height = Math.max(1, cssH);
    dpr = Math.min(nextDpr || 1, 2);
    const pw = Math.max(2, Math.round(width * dpr));
    const ph = Math.max(2, Math.round(height * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
      rebuildTargets();
    }
  }

  // Fit 1080x1350 virtual sculpture inside any viewport:
  // - Exact 1:1 edge-to-edge on 4:5 portrait
  // - Anchored flush to the right edge on wider desktop/gallery frames so ribbons never cut off in mid-air
  function computeStageTransform() {
    const scale = Math.min(width / VIRTUAL_W, height / VIRTUAL_H);
    const originX = width - VIRTUAL_W * scale;
    const originY = (height - VIRTUAL_H * scale) * 0.5;
    return { scale, originX, originY };
  }

  // Build batched 3D glyph quad vertices for the current simulation time.
  function populateGlyphBatch(time, reducedMotion) {
    const totalW = stream.totalWidth;
    const len = stream.length;
    const cumPos = stream.cumPos;
    const glyphIdx = stream.glyphIdx;
    const advArr = stream.advance;
    const isLetter = stream.isLetter;
    const isSpace = stream.isSpace;
    const glyphs = atlas.glyphs;

    let count = 0;
    const isWide = (width / height) > (VIRTUAL_W / VIRTUAL_H + 0.04);

    // Emit ribbons in clean order; R11 & R12 braid draws naturally over/under.
    for (let r = 0; r < ribbons.length; r++) {
      const rib = ribbons[r];
      const arcLen = rib.arcLen;
      const totalScroll = time * rib.speed + rib.textPhase * totalW;

      // Exact invariant coordinate: character (cycle, ci) lies at s = cumPos[ci] + cycle * totalW + totalScroll.
      // As time advances, every character keeps its exact (cycle, ci) identity with zero wrap glitches.
      let cycle = Math.floor(-totalScroll / totalW);
      const qStart = -(cycle * totalW + totalScroll); // in [0, totalW)

      // Binary search first character whose cumPos >= qStart.
      let lo = 0;
      let hi = len;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (cumPos[mid] < qStart) lo = mid + 1;
        else hi = mid;
      }
      let ci = lo > 0 ? lo - 1 : 0;
      let s = cumPos[ci] + cycle * totalW + totalScroll;

      let safety = 0;
      while (s < arcLen && safety < 280 && count < MAX_GLYPHS) {
        safety++;
        const adv = advArr[ci];
        const centerS = s + adv * 0.5;

        if (centerS >= 0 && centerS <= arcLen && !isSpace[ci]) {
          sampleRibbonAtArc(rib, centerS, pt);

          // Left-edge opacity fade-in matching the delicate atmospheric emergence on left ends.
          let fadeAlpha;
          if (rib.isEdgeLeft) {
            const baseFade = 0.28 + 0.72 * smoothstep(0, 250, centerS);
            fadeAlpha = isWide ? baseFade * smoothstep(0, 95, centerS) : baseFade;
          } else {
            const fadeDist = Math.min(175, arcLen * 0.34);
            const ramp = smoothstep(0, fadeDist, centerS);
            fadeAlpha = Math.pow(ramp, 0.72);
          }

          if (fadeAlpha > 0.01) {
            const realIdx = glyphIdx[ci];
            let g0 = realIdx;
            let g1 = realIdx;
            let mixF = 0;

            if (!reducedMotion && isLetter[ci]) {
              // Stable character slot identity across scroll & wraps.
              const slotId = (Math.imul(r, 131) + Math.imul(ci, 17) + Math.imul(cycle, 997)) | 0;
              const hLock = hash01(slotId);
              const lockDist = Math.min(
                135 + hLock * 185,
                arcLen * (0.36 + hLock * 0.34)
              );

              if (centerS < lockDist) {
                const rate = 7.0 + hash01(slotId ^ 0x51a3) * 5.5;
                const phase = hash01(slotId ^ 0x2f91) * 100.0;
                const tick = time * rate + phase;
                const step = Math.floor(tick);
                const frac = tick - step;

                const curScramble = scrambleIndices[hashInt(slotId, 1, step) & 3];
                const prevScramble = scrambleIndices[hashInt(slotId, 1, step - 1) & 3];

                if (centerS > lockDist - 18) {
                  // Smooth final decode crossfade into the true letter.
                  g0 = curScramble;
                  g1 = realIdx;
                  mixF = smoothstep(lockDist - 18, lockDist, centerS);
                } else if (frac < 0.24) {
                  // Silky 1-2 frame double-exposure glyph morph between scrambled chars.
                  g0 = prevScramble;
                  g1 = curScramble;
                  mixF = frac / 0.24;
                } else {
                  g0 = curScramble;
                  g1 = curScramble;
                  mixF = 0;
                }
              }
            }

            // Evaluate cyclic spectral color along ribbon parametric coordinate u.
            const palPhase = pt.u * rib.freq + rib.p0;
            samplePalette(palPhase, rgb);

            // Depth-based luminance attenuation: deep troughs dim cleanly into dark shadow while crests glow vividly.
            const lum = pt.lum;
            const depthBright = Math.pow(Math.max(0.18, lum), 1.32);
            const alpha = Math.min(1, fadeAlpha * (0.18 + 0.86 * depthBright));

            const cr = rgb[0] * (0.32 + 0.72 * depthBright);
            const cg = rgb[1] * (0.32 + 0.72 * depthBright);
            const cb = rgb[2] * (0.32 + 0.72 * depthBright);

            const gl0 = glyphs[g0];
            const gl1 = glyphs[g1];

            // Orient glyph quad along camera-friendly 3D tangent T and perpendicular upright vector B.
            const tx = pt.tx;
            const ty = pt.ty;
            const tz = pt.tz;
            const txy = Math.hypot(tx, ty) || 1;
            const ux = -ty / txy;
            const uy = tx / txy;
            const uz = 0;

            // Gentle horizontal compression in recessed troughs (s < 0.85) matching the reference video.
            const horizSquish = 0.82 + 0.18 * smoothstep(0.62, 1.05, CAMERA_D / (CAMERA_D - pt.z));
            const halfW = gl0.quadW * BASE_CAP_HEIGHT * 0.5 * horizSquish;
            const halfH = gl0.quadH * BASE_CAP_HEIGHT * 0.5;

            const rx = tx * halfW;
            const ry = ty * halfW;
            const rz = tz * halfW;
            const bx = ux * halfH;
            const by = uy * halfH;
            const bz = uz * halfH;

            const cx = pt.x;
            const cy = pt.y;
            const cz = pt.z;

            let off = count * VERTS_PER_GLYPH * FLOATS_PER_VERT;

            // Top-left (-R - B)
            vertData[off++] = cx - rx - bx;
            vertData[off++] = cy - ry - by;
            vertData[off++] = cz - rz - bz;
            vertData[off++] = gl0.u0;
            vertData[off++] = gl0.v0;
            vertData[off++] = gl1.u0;
            vertData[off++] = gl1.v0;
            vertData[off++] = mixF;
            vertData[off++] = cr;
            vertData[off++] = cg;
            vertData[off++] = cb;
            vertData[off++] = alpha;

            // Top-right (+R - B)
            vertData[off++] = cx + rx - bx;
            vertData[off++] = cy + ry - by;
            vertData[off++] = cz + rz - bz;
            vertData[off++] = gl0.u1;
            vertData[off++] = gl0.v0;
            vertData[off++] = gl1.u1;
            vertData[off++] = gl1.v0;
            vertData[off++] = mixF;
            vertData[off++] = cr;
            vertData[off++] = cg;
            vertData[off++] = cb;
            vertData[off++] = alpha;

            // Bottom-right (+R + B)
            vertData[off++] = cx + rx + bx;
            vertData[off++] = cy + ry + by;
            vertData[off++] = cz + rz + bz;
            vertData[off++] = gl0.u1;
            vertData[off++] = gl0.v1;
            vertData[off++] = gl1.u1;
            vertData[off++] = gl1.v1;
            vertData[off++] = mixF;
            vertData[off++] = cr;
            vertData[off++] = cg;
            vertData[off++] = cb;
            vertData[off++] = alpha;

            // Bottom-left (-R + B)
            vertData[off++] = cx - rx + bx;
            vertData[off++] = cy - ry + by;
            vertData[off++] = cz - rz + bz;
            vertData[off++] = gl0.u0;
            vertData[off++] = gl0.v1;
            vertData[off++] = gl1.u0;
            vertData[off++] = gl1.v1;
            vertData[off++] = mixF;
            vertData[off++] = cr;
            vertData[off++] = cg;
            vertData[off++] = cb;
            vertData[off++] = alpha;

            count++;
          }
        }

        s += adv;
        ci++;
        if (ci >= len) {
          ci = 0;
          cycle++;
        }
      }
    }

    return count;
  }

  function renderFallback2D(time, orbitYaw, orbitPitch, reducedMotion) {
    if (!ctx2d) return;
    const { scale, originX, originY } = computeStageTransform();
    ctx2d.save();
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx2d.fillStyle = '#000000';
    ctx2d.fillRect(0, 0, width, height);

    const glyphCount = populateGlyphBatch(time, reducedMotion);
    const cy = Math.cos(orbitYaw);
    const sy = Math.sin(orbitYaw);
    const cx = Math.cos(orbitPitch);
    const sx = Math.sin(orbitPitch);
    const pivX = CAMERA_CX + 140;
    const pivY = CAMERA_CY;

    // Lightweight 2D sprite blit from pre-rendered atlas.
    for (let i = 0; i < glyphCount; i++) {
      const o0 = i * VERTS_PER_GLYPH * FLOATS_PER_VERT;
      const o2 = o0 + 2 * FLOATS_PER_VERT;
      const mx = (vertData[o0] + vertData[o2]) * 0.5;
      const my = (vertData[o0 + 1] + vertData[o2 + 1]) * 0.5;
      const mz = (vertData[o0 + 2] + vertData[o2 + 2]) * 0.5;

      const px0 = mx - pivX;
      const py0 = my - pivY;
      const rx1 = px0 * cy + mz * sy;
      const rz1 = -px0 * sy + mz * cy;
      const ry2 = py0 * cx - rz1 * sx;
      const rz2 = py0 * sx + rz1 * cx;
      const persp = CAMERA_D / Math.max(140, CAMERA_D - rz2);

      const sxScr = originX + (CAMERA_CX + (rx1 + pivX - CAMERA_CX) * persp) * scale;
      const syScr = originY + (CAMERA_CY + (ry2 + pivY - CAMERA_CY) * persp) * scale;

      const u0 = vertData[o0 + 3] * atlas.width;
      const v0 = vertData[o0 + 4] * atlas.height;
      const u1 = vertData[o2 + 3] * atlas.width;
      const v1 = vertData[o2 + 4] * atlas.height;
      const drawW = (atlas.glyphs[0].quadW * BASE_CAP_HEIGHT) * persp * scale;
      const drawH = (atlas.glyphs[0].quadH * BASE_CAP_HEIGHT) * persp * scale;

      const alpha = Math.min(1, vertData[o0 + 11]);
      if (alpha < 0.04) continue;
      ctx2d.globalAlpha = alpha;
      ctx2d.drawImage(atlas.canvas, u0, v0, u1 - u0, v1 - v0, sxScr - drawW * 0.5, syScr - drawH * 0.5, drawW, drawH);
    }
    ctx2d.restore();
  }

  function render(time, orbitYaw, orbitPitch, reducedMotion) {
    if (contextLost) return;
    if (isFallback2D) {
      renderFallback2D(time, orbitYaw, orbitPitch, reducedMotion);
      return;
    }
    if (!gl || !rtScene) return;

    const glyphCount = populateGlyphBatch(time, reducedMotion);
    const { scale, originX, originY } = computeStageTransform();

    // Pass 1: Render crisp 3D text ribbons into full-resolution Scene FBO.
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtScene.fbo);
    gl.viewport(0, 0, rtScene.width, rtScene.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (glyphCount > 0) {
      gl.useProgram(glyphProg);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.uniform1i(glyphLoc.uAtlas, 0);
      gl.uniform2f(glyphLoc.uViewport, width, height);
      gl.uniform2f(glyphLoc.uOrigin, originX, originY);
      gl.uniform1f(glyphLoc.uScale, scale);
      gl.uniform2f(glyphLoc.uCamCenter, CAMERA_CX, CAMERA_CY);
      gl.uniform1f(glyphLoc.uCamDist, CAMERA_D);
      gl.uniform2f(glyphLoc.uOrbit, orbitYaw, orbitPitch);

      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertData.subarray(0, glyphCount * VERTS_PER_GLYPH * FLOATS_PER_VERT));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);

      const stride = FLOATS_PER_VERT * 4;
      gl.enableVertexAttribArray(glyphLoc.aPos);
      gl.vertexAttribPointer(glyphLoc.aPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(glyphLoc.aUv0);
      gl.vertexAttribPointer(glyphLoc.aUv0, 2, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(glyphLoc.aUv1);
      gl.vertexAttribPointer(glyphLoc.aUv1, 2, gl.FLOAT, false, stride, 20);
      gl.enableVertexAttribArray(glyphLoc.aMix);
      gl.vertexAttribPointer(glyphLoc.aMix, 1, gl.FLOAT, false, stride, 28);
      gl.enableVertexAttribArray(glyphLoc.aColor);
      gl.vertexAttribPointer(glyphLoc.aColor, 4, gl.FLOAT, false, stride, 32);

      gl.drawElements(gl.TRIANGLES, glyphCount * INDICES_PER_GLYPH, gl.UNSIGNED_SHORT, 0);

      gl.disableVertexAttribArray(glyphLoc.aPos);
      gl.disableVertexAttribArray(glyphLoc.aUv0);
      gl.disableVertexAttribArray(glyphLoc.aUv1);
      gl.disableVertexAttribArray(glyphLoc.aMix);
      gl.disableVertexAttribArray(glyphLoc.aColor);
    }

    gl.disable(gl.BLEND);

    // Pass 2 & 3: Tight, clean separable Gaussian optical bloom at half resolution.
    gl.useProgram(blurProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.enableVertexAttribArray(blurLoc.aQuad);
    gl.vertexAttribPointer(blurLoc.aQuad, 2, gl.FLOAT, false, 0, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, rtBloomA.fbo);
    gl.viewport(0, 0, rtBloomA.width, rtBloomA.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rtScene.tex);
    gl.uniform1i(blurLoc.uTex, 0);
    gl.uniform2f(blurLoc.uDir, 1.15 / rtBloomA.width, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, rtBloomB.fbo);
    gl.viewport(0, 0, rtBloomB.width, rtBloomB.height);
    gl.bindTexture(gl.TEXTURE_2D, rtBloomA.tex);
    gl.uniform2f(blurLoc.uDir, 0, 1.15 / rtBloomB.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.disableVertexAttribArray(blurLoc.aQuad);

    // Pass 4: Composite sharp glyphs + optical bloom + 8-bit dither to screen.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(compProg);
    gl.enableVertexAttribArray(compLoc.aQuad);
    gl.vertexAttribPointer(compLoc.aQuad, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rtScene.tex);
    gl.uniform1i(compLoc.uScene, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, rtBloomB.tex);
    gl.uniform1i(compLoc.uBloom, 1);
    gl.uniform2f(compLoc.uRes, canvas.width, canvas.height);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(compLoc.aQuad);
  }

  function handleContextLost(e) {
    e.preventDefault();
    contextLost = true;
  }

  function handleContextRestored() {
    contextLost = false;
    initWebGL();
  }

  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

  initWebGL();

  function destroy() {
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
    if (!gl) return;
    destroyRenderTarget(gl, rtScene);
    destroyRenderTarget(gl, rtBloomA);
    destroyRenderTarget(gl, rtBloomB);
    if (atlasTex) gl.deleteTexture(atlasTex);
    if (vbo) gl.deleteBuffer(vbo);
    if (ibo) gl.deleteBuffer(ibo);
    if (quadVbo) gl.deleteBuffer(quadVbo);
    if (glyphProg) gl.deleteProgram(glyphProg);
    if (blurProg) gl.deleteProgram(blurProg);
    if (compProg) gl.deleteProgram(compProg);
    rtScene = rtBloomA = rtBloomB = null;
    gl = null;
  }

  return {
    resize,
    render,
    destroy,
  };
}
