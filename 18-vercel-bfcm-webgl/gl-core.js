// WebGL2 core utilities, 3D matrix math, pure isotropic HDR multi-pass Bloom pipeline,
// and razor-sharp procedural brand billboard textures matching Vercel BFCM 2026.

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

// Column-major 4x4 matrix math
export function mat4Identity(out = new Float32Array(16)) {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

export function mat4Perspective(fovRad, aspect, near, far, out = new Float32Array(16)) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4LookAt(eye, target, up, out = new Float32Array(16)) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}

export function mat4Multiply(a, b, out = new Float32Array(16)) {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
    out[i * 4 + 0] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
    out[i * 4 + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
    out[i * 4 + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
    out[i * 4 + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
  }
  return out;
}

export function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`Shader compile error:\n${log}\n---\n${src}`);
  }
  return sh;
}

export function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error:\n${log}`);
  }
  return prog;
}

export function getUniforms(gl, prog, names) {
  const map = {};
  for (const name of names) {
    map[name] = gl.getUniformLocation(prog, name);
  }
  return map;
}

// =========================================================================
// Pure Isotropic Multi-pass HDR Bloom & Filmic Tone-Mapping Pipeline
// (No diagonal slant smearing — clean circular optical bloom!)
// =========================================================================

const QUAD_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 uv = vec2((gl_VertexID & 1) << 1, (gl_VertexID & 2));
  vUv = uv;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uThreshold;
out vec4 fragColor;
void main() {
  vec3 c = texture(uTex, vUv).rgb;
  float lum = max(c.r, max(c.g, c.b));
  float knee = 0.22;
  float soft = lum - uThreshold + knee;
  soft = clamp(soft, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-5);
  float contrib = max(soft, lum - uThreshold) / max(lum, 1e-4);
  fragColor = vec4(c * contrib, 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 fragColor;
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.2270270270;
  vec2 d1 = uDir * 1.3846153846;
  vec2 d2 = uDir * 3.2307692308;
  sum += (texture(uTex, vUv + d1).rgb + texture(uTex, vUv - d1).rgb) * 0.3162162162;
  sum += (texture(uTex, vUv + d2).rgb + texture(uTex, vUv - d2).rgb) * 0.0702702703;
  fragColor = vec4(sum, 1.0);
}`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom1;
uniform sampler2D uBloom2;
uniform sampler2D uBloom3;
uniform float uBloomStrength;
uniform float uExposure;
uniform float uTime;
out vec4 fragColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 filmicToneMap(vec3 x) {
  x *= uExposure;
  vec3 a = x * (2.51 * x + 0.03);
  vec3 b = x * (2.43 * x + 0.59) + 0.14;
  return clamp(a / b, 0.0, 1.0);
}

void main() {
  vec3 base = texture(uScene, vUv).rgb;
  vec3 b1 = texture(uBloom1, vUv).rgb;
  vec3 b2 = texture(uBloom2, vUv).rgb;
  vec3 b3 = texture(uBloom3, vUv).rgb;

  vec3 hdr = base + (b1 * 0.44 + b2 * 0.48 + b3 * 0.54) * uBloomStrength;
  vec3 mapped = filmicToneMap(hdr);
  mapped = pow(mapped, vec3(1.0 / 2.15));

  // Subtle 8-bit anti-banding dither on dark gradients
  float dither = (hash12(gl_FragCoord.xy + fract(uTime) * 17.0) - 0.5) / 160.0;
  mapped = clamp(mapped + dither, 0.0, 1.0);

  fragColor = vec4(mapped, 1.0);
}`;

export class HDRBloomPipeline {
  constructor(gl) {
    this.gl = gl;
    this.useFloat = !!gl.getExtension('EXT_color_buffer_float');
    this.internalFormat = this.useFloat ? gl.RGBA16F : gl.RGBA8;
    this.type = this.useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    this.quadVao = gl.createVertexArray();

    this.brightProg = createProgram(gl, QUAD_VS, BRIGHT_FS);
    this.brightU = getUniforms(gl, this.brightProg, ['uTex', 'uThreshold']);

    this.blurProg = createProgram(gl, QUAD_VS, BLUR_FS);
    this.blurU = getUniforms(gl, this.blurProg, ['uTex', 'uDir']);

    this.compProg = createProgram(gl, QUAD_VS, COMPOSITE_FS);
    this.compU = getUniforms(gl, this.compProg, [
      'uScene', 'uBloom1', 'uBloom2', 'uBloom3',
      'uBloomStrength', 'uExposure', 'uTime'
    ]);

    this.targets = {};
    this.width = 0;
    this.height = 0;
  }

  _makeTarget(w, h) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.internalFormat, w, h, 0, gl.RGBA, this.type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  }

  _destroyTargets() {
    const gl = this.gl;
    for (const key of Object.keys(this.targets)) {
      const t = this.targets[key];
      if (!t) continue;
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
    }
    this.targets = {};
  }

  resize(w, h) {
    w = Math.max(2, Math.floor(w));
    h = Math.max(2, Math.floor(h));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this._destroyTargets();

    const w2 = Math.max(2, w >> 1), h2 = Math.max(2, h >> 1);
    const w4 = Math.max(2, w >> 2), h4 = Math.max(2, h >> 2);
    const w8 = Math.max(2, w >> 3), h8 = Math.max(2, h >> 3);

    this.targets = {
      scene: this._makeTarget(w, h),
      b1a: this._makeTarget(w2, h2),
      b1b: this._makeTarget(w2, h2),
      b2a: this._makeTarget(w4, h4),
      b2b: this._makeTarget(w4, h4),
      b3a: this._makeTarget(w8, h8),
      b3b: this._makeTarget(w8, h8),
    };
  }

  beginScene() {
    const gl = this.gl;
    const sc = this.targets.scene;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sc.fbo);
    gl.viewport(0, 0, sc.w, sc.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  _drawQuad() {
    const gl = this.gl;
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  _blurPass(src, dst, dx, dy) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
    gl.viewport(0, 0, dst.w, dst.h);
    gl.useProgram(this.blurProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(this.blurU.uTex, 0);
    gl.uniform2f(this.blurU.uDir, dx / src.w, dy / src.h);
    this._drawQuad();
  }

  endAndComposite(time, { threshold = 0.26, bloomStrength = 0.65, exposure = 1.08 } = {}) {
    const gl = this.gl;
    const T = this.targets;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    // 1. Bright extract into b1a
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.b1a.fbo);
    gl.viewport(0, 0, T.b1a.w, T.b1a.h);
    gl.useProgram(this.brightProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, T.scene.tex);
    gl.uniform1i(this.brightU.uTex, 0);
    gl.uniform1f(this.brightU.uThreshold, threshold);
    this._drawQuad();

    // 2. Clean 3-level isotropic Gaussian pyramid
    this._blurPass(T.b1a, T.b1b, 1.25, 0);
    this._blurPass(T.b1b, T.b1a, 0, 1.25);

    this._blurPass(T.b1a, T.b2a, 1.65, 0);
    this._blurPass(T.b2a, T.b2b, 0, 1.65);
    this._blurPass(T.b2b, T.b2a, 1.9, 0);
    this._blurPass(T.b2a, T.b2b, 0, 1.9);

    this._blurPass(T.b2b, T.b3a, 2.3, 0);
    this._blurPass(T.b3a, T.b3b, 0, 2.3);
    this._blurPass(T.b3b, T.b3a, 2.8, 0);
    this._blurPass(T.b3a, T.b3b, 0, 2.8);

    // 3. Composite to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.compProg);

    const bind = (unit, loc, tex) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(loc, unit);
    };
    bind(0, this.compU.uScene, T.scene.tex);
    bind(1, this.compU.uBloom1, T.b1a.tex);
    bind(2, this.compU.uBloom2, T.b2b.tex);
    bind(3, this.compU.uBloom3, T.b3b.tex);

    gl.uniform1f(this.compU.uBloomStrength, bloomStrength);
    gl.uniform1f(this.compU.uExposure, exposure);
    gl.uniform1f(this.compU.uTime, time);

    this._drawQuad();
    gl.bindVertexArray(null);
  }

  destroy() {
    const gl = this.gl;
    this._destroyTargets();
    gl.deleteVertexArray(this.quadVao);
    gl.deleteProgram(this.brightProg);
    gl.deleteProgram(this.blurProg);
    gl.deleteProgram(this.compProg);
  }
}

// =========================================================================
// High-DPI Procedural 3D Brand Billboard Textures (1:1 BFCM 2026 signs)
// =========================================================================

export function createBrandBillboardTextures(gl) {
  const specs = [
    { id: 'sonos',     w: 512, h: 164 },
    { id: 'cozey',     w: 440, h: 160 },
    { id: 'khaite',    w: 420, h: 148 },
    { id: 'crocs',     w: 512, h: 176 },
    { id: 'fabletics', w: 660, h: 184 },
    { id: 'ua',        w: 280, h: 180 },
  ];

  const textures = {};

  for (const spec of specs) {
    const canvas = document.createElement('canvas');
    canvas.width = spec.w;
    canvas.height = spec.h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, spec.w, spec.h);

    const isSkyline = spec.id === 'crocs' || spec.id === 'fabletics' || spec.id === 'ua';

    // Very subtle dark box backlight matching reference frames
    const grd = ctx.createRadialGradient(
      spec.w * 0.5, spec.h * 0.5, 6,
      spec.w * 0.5, spec.h * 0.5, spec.w * 0.48
    );
    grd.addColorStop(0, 'rgba(255,255,255,0.055)');
    grd.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, spec.w, spec.h);

    // Razor-thin subtle frame border (matches sec_29 & sec_33 — never thick neon boxes!)
    if (spec.id !== 'ua') {
      ctx.strokeStyle = isSkyline ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = isSkyline ? 1.5 : 2;
      ctx.strokeRect(3, 3, spec.w - 6, spec.h - 6);
    }

    ctx.fillStyle = '#f8f8fa';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255,255,255,0.45)';
    ctx.shadowBlur = 10;

    if (spec.id === 'sonos') {
      ctx.font = '700 76px "Inter", "Helvetica Neue", Arial, sans-serif';
      const chars = 'SONOS'.split('');
      const spacing = 82;
      const startX = spec.w * 0.5 - ((chars.length - 1) * spacing) * 0.5;
      chars.forEach((ch, i) => ctx.fillText(ch, startX + i * spacing, spec.h * 0.54));
    } else if (spec.id === 'cozey') {
      ctx.font = '700 84px "Inter", "Helvetica Neue", Arial, sans-serif';
      ctx.fillText('cozey', spec.w * 0.5, spec.h * 0.52);
    } else if (spec.id === 'khaite') {
      ctx.font = '500 62px "Georgia", "Times New Roman", serif';
      const chars = 'KHAITE'.split('');
      const spacing = 52;
      const startX = spec.w * 0.5 - ((chars.length - 1) * spacing) * 0.5;
      chars.forEach((ch, i) => ctx.fillText(ch, startX + i * spacing, spec.h * 0.54));
    } else if (spec.id === 'crocs') {
      ctx.font = '900 100px "Arial Rounded MT Bold", "Helvetica Neue", Arial, sans-serif';
      ctx.fillText('crocs', spec.w * 0.48, spec.h * 0.53);
      ctx.font = '600 16px "Inter", Arial, sans-serif';
      ctx.fillText('TM', spec.w * 0.84, spec.h * 0.34);
    } else if (spec.id === 'fabletics') {
      ctx.save();
      ctx.translate(76, spec.h * 0.5);
      ctx.beginPath();
      ctx.moveTo(-24, -28);
      ctx.lineTo(36, -28);
      ctx.lineTo(25, -10);
      ctx.lineTo(-13, -10);
      ctx.lineTo(-19, 2);
      ctx.lineTo(14, 2);
      ctx.lineTo(4, 18);
      ctx.lineTo(-25, 18);
      ctx.lineTo(-33, 34);
      ctx.lineTo(-49, 34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.font = '700 50px "Inter", "Helvetica Neue", Arial, sans-serif';
      const chars = 'FABLETICS'.split('');
      const spacing = 48;
      const startX = 166;
      chars.forEach((ch, i) => ctx.fillText(ch, startX + i * spacing, spec.h * 0.54));
    } else if (spec.id === 'ua') {
      // Crisp interlocking Under Armour emblem on dark rooftop (no heavy white rectangle!)
      ctx.save();
      ctx.translate(spec.w * 0.5, spec.h * 0.5);
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 18;

      ctx.beginPath();
      ctx.moveTo(-54, -38);
      ctx.bezierCurveTo(-44, 6, 44, 6, 54, -38);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-54, 38);
      ctx.bezierCurveTo(-44, -6, 44, -6, 54, 38);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.ellipse(0, 0, 21, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);

    textures[spec.id] = { tex, aspect: spec.w / spec.h };
  }

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  return textures;
}
