// Pure WebGL2 instanced SDF vector + particle renderer with MRT Selective Orange Bloom.
// Uses 1 WebGL2 context:
//   - Attachment 0 (oScene): razor-sharp vector/particle layer (#ececeb white, #f2af98 peach, #f65821 orange)
//   - Attachment 1 (oGlow):  selective fiery orange glow ONLY for heated/active wave cells
// Result: cool white icons stay laser-crisp (zero white fog), while orange-wave icons radiate authentic AE bloom.

const MAX_SEGMENTS = 14000;
const MAX_DISCS = 14000;
const MAX_TRI_VERTS = 18000;
const MAX_RIBBON_VERTS = 60000;

// Triangle vertex layout (7 floats): [x, y, r, g, b, a, glow]
const TRI_STRIDE = 7;

// Ribbon vertex layout (10 floats): [x, y, across, halfW, feather, glow, r, g, b, a]
const RIBBON_STRIDE = 10;

// Segment instance layout (15 floats):
// [x0, y0, x1, y1, w0, w1, r0, g0, b0, a0, r1, g1, b1, a1, glow]
const SEG_STRIDE = 15;

// Disc/Ring instance layout (10 floats):
// [cx, cy, rOuter, rInner, feather, glow, r, g, b, a]
const DISC_STRIDE = 10;

const TRI_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec4 aColor;
layout(location = 2) in float aGlow;
uniform vec2 uResolution;
out vec4 vColor;
out float vGlow;
void main() {
  vec2 ndc = (aPos / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);
  vColor = aColor;
  vGlow = aGlow;
}
`;

const TRI_FRAG = `#version 300 es
precision highp float;
in vec4 vColor;
in float vGlow;
layout(location = 0) out vec4 oScene;
layout(location = 1) out vec4 oGlow;
void main() {
  float a = vColor.a;
  oScene = vec4(vColor.rgb * a, a);
  vec3 glowCol = mix(vColor.rgb, vec3(0.98, 0.20, 0.04), 0.82);
  oGlow = vec4(glowCol * a * vGlow, a * vGlow);
}
`;

const SEG_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aP01;
layout(location = 2) in vec2 aWidths;
layout(location = 3) in vec4 aColor0;
layout(location = 4) in vec4 aColor1;
layout(location = 5) in float aGlow;

uniform vec2 uResolution;

out vec2 vLocal;
out vec2 vDir;
out float vLen;
out float vW0;
out float vW1;
out vec4 vColor0;
out vec4 vColor1;
out float vGlow;

void main() {
  vec2 p0 = aP01.xy;
  vec2 p1 = aP01.zw;
  vec2 d = p1 - p0;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);

  float maxW = max(abs(aWidths.x), abs(aWidths.y));
  float pad = maxW + 2.0;

  float along = aCorner.x < 0.0 ? -pad : (len + pad);
  float across = aCorner.y * pad;

  vec2 pos = p0 + dir * along + perp * across;
  vec2 ndc = (pos / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;

  gl_Position = vec4(ndc, 0.0, 1.0);
  vLocal = pos - p0;
  vDir = dir;
  vLen = len;
  vW0 = aWidths.x;
  vW1 = aWidths.y;
  vColor0 = aColor0;
  vColor1 = aColor1;
  vGlow = aGlow;
}
`;

const SEG_FRAG = `#version 300 es
precision highp float;

in vec2 vLocal;
in vec2 vDir;
in float vLen;
in float vW0;
in float vW1;
in vec4 vColor0;
in vec4 vColor1;
in float vGlow;

layout(location = 0) out vec4 oScene;
layout(location = 1) out vec4 oGlow;

void main() {
  bool seamless = vW0 < 0.0;
  float w0 = abs(vW0);
  float w1 = abs(vW1);

  float proj = dot(vLocal, vDir);
  float t = vLen > 1e-4 ? clamp(proj / vLen, 0.0, 1.0) : 0.0;
  vec2 closest = vDir * (t * vLen);
  float dist = length(vLocal - closest);

  float w = mix(w0, w1, t);
  float aa = 0.85;
  float alpha = 1.0 - smoothstep(max(0.0, w - aa * 0.5), w + aa * 0.65, dist);
  if (seamless) {
    // Seamless butt join: avoids double-alpha bead specks on translucent curves & trails
    float endA = smoothstep(-0.5, 0.5, proj) * (1.0 - smoothstep(vLen - 0.5, vLen + 0.5, proj));
    alpha *= endA;
  }
  if (alpha < 0.002) discard;

  vec4 col = mix(vColor0, vColor1, t);
  float a = alpha * col.a;
  oScene = vec4(col.rgb * a, a);
  // Selective fiery vermilion-orange bloom only when vGlow > 0 (low green prevents yellow shift)
  vec3 glowCol = mix(col.rgb, vec3(0.98, 0.20, 0.04), 0.82);
  oGlow = vec4(glowCol * a * vGlow, a * vGlow);
}
`;

const DISC_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aGeom;   // cx, cy, rOuter, rInner
layout(location = 2) in vec2 aStyle;  // feather, glow
layout(location = 3) in vec4 aColor;

uniform vec2 uResolution;

out vec2 vOffset;
out float vROuter;
out float vRInner;
out float vFeather;
out float vGlow;
out vec4 vColor;

void main() {
  float pad = aGeom.z + max(aStyle.x, 1.2) + 1.5;
  vec2 offset = aCorner * pad;
  vec2 pos = aGeom.xy + offset;
  vec2 ndc = (pos / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;

  gl_Position = vec4(ndc, 0.0, 1.0);
  vOffset = offset;
  vROuter = aGeom.z;
  vRInner = aGeom.w;
  vFeather = max(aStyle.x, 0.85);
  vGlow = aStyle.y;
  vColor = aColor;
}
`;

const DISC_FRAG = `#version 300 es
precision highp float;

in vec2 vOffset;
in float vROuter;
in float vRInner;
in float vFeather;
in float vGlow;
in vec4 vColor;

layout(location = 0) out vec4 oScene;
layout(location = 1) out vec4 oGlow;

void main() {
  float d = length(vOffset);
  float outerA = 1.0 - smoothstep(vROuter - vFeather * 0.5, vROuter + vFeather * 0.65, d);
  float innerA = vRInner > 0.01
    ? smoothstep(vRInner - vFeather * 0.55, vRInner + vFeather * 0.55, d)
    : 1.0;
  float alpha = outerA * innerA;
  if (alpha < 0.002) discard;

  float a = alpha * vColor.a;
  oScene = vec4(vColor.rgb * a, a);
  vec3 glowCol = mix(vColor.rgb, vec3(0.98, 0.20, 0.04), 0.82);
  oGlow = vec4(glowCol * a * vGlow, a * vGlow);
}
`;

const RIBBON_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPos;
layout(location = 1) in vec4 aParams; // across, halfW, feather, glow
layout(location = 2) in vec4 aColor;

uniform vec2 uResolution;

out float vAcross;
out float vHalfW;
out float vFeather;
out float vGlow;
out vec4 vColor;

void main() {
  vec2 ndc = (aPos / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);
  vAcross = aParams.x;
  vHalfW = aParams.y;
  vFeather = aParams.z;
  vGlow = aParams.w;
  vColor = aColor;
}
`;

const RIBBON_FRAG = `#version 300 es
precision highp float;

in float vAcross;
in float vHalfW;
in float vFeather;
in float vGlow;
in vec4 vColor;

layout(location = 0) out vec4 oScene;
layout(location = 1) out vec4 oGlow;

void main() {
  float d = abs(vAcross);
  float aa = max(0.85, vFeather);
  float alpha = 1.0 - smoothstep(max(0.0, vHalfW - aa * 0.45), vHalfW + aa * 0.75, d);
  if (alpha < 0.002) discard;

  float a = alpha * vColor.a;
  oScene = vec4(vColor.rgb * a, a);
  vec3 glowCol = mix(vColor.rgb, vec3(1.0, 0.30, 0.08), 0.55);
  oGlow = vec4(glowCol * a * vGlow, a * vGlow);
}
`;

const QUAD_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexelSize;
uniform vec2 uDirection;
out vec4 fragColor;
void main() {
  vec2 stepUv = uTexelSize * uDirection;
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += texture(uTex, vUv + stepUv * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv - stepUv * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv + stepUv * 3.230769).rgb * 0.070270;
  sum += texture(uTex, vUv - stepUv * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}
`;

const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom1;
uniform sampler2D uBloom2;
uniform float uBloomStrength;
uniform vec3 uBgColor;
out vec4 fragColor;

void main() {
  vec4 scene = texture(uScene, vUv);
  vec3 b1 = texture(uBloom1, vUv).rgb;
  vec3 b2 = texture(uBloom2, vUv).rgb;

  // Premultiplied alpha composite over pure #090909 background so crisp edges stay razor-clean
  vec3 base = uBgColor * (1.0 - clamp(scene.a, 0.0, 1.0)) + scene.rgb;
  // Tight, saturated selective vermilion-orange halo added cleanly on top
  // Attenuate bloom addition inside already-opaque hot foreground cores to prevent yellow-shift
  vec3 bloomRaw = (b1 * 0.82 + b2 * 0.70) * uBloomStrength;
  float coreMask = 1.0 - clamp(scene.a, 0.0, 1.0) * 0.78;
  vec3 col = base + bloomRaw * coreMask;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`Shader compile error: ${info}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${info}`);
  }
  return prog;
}

function createTex(gl, width, height, internalFormat, format, type) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

function createFBO(gl, width, height, internalFormat, format, type) {
  const tex = createTex(gl, width, height, internalFormat, format, type);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo, tex, width, height };
}

function createMRTFBO(gl, width, height, internalFormat, format, type) {
  const texScene = createTex(gl, width, height, internalFormat, format, type);
  const texGlow = createTex(gl, width, height, internalFormat, format, type);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texScene, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, texGlow, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo, texScene, texGlow, width, height };
}

// Measured reference video palette
const COL_WHITE = [0.925, 0.925, 0.922];  // #ececeb
const COL_PEACH = [0.949, 0.686, 0.596];  // #f2af98
const COL_HOT   = [0.965, 0.345, 0.129];  // #f65821

export class WebGLVectorEngine {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      throw new Error('WebGL2 is not supported in this browser.');
    }
    this.gl = gl;

    const extColorBufFloat = gl.getExtension('EXT_color_buffer_float');
    this.useHDR = Boolean(extColorBufFloat);
    this.fboInternalFormat = this.useHDR ? gl.RGBA16F : gl.RGBA8;
    this.fboType = this.useHDR ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    this.width = 1;
    this.height = 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.bloomStrength = 1.0;

    this.triData = new Float32Array(MAX_TRI_VERTS * TRI_STRIDE);
    this.triCount = 0;

    this.segData = new Float32Array(MAX_SEGMENTS * SEG_STRIDE);
    this.segCount = 0;

    this.discData = new Float32Array(MAX_DISCS * DISC_STRIDE);
    this.discCount = 0;

    this.ribbonData = new Float32Array(MAX_RIBBON_VERTS * RIBBON_STRIDE);
    this.ribbonVertCount = 0;

    this.cx = 0;
    this.cy = 0;
    this.scale = 1;
    this.heat = 0;

    this._initPrograms();
    this._initGeometry();
    this.fbos = null;
  }

  _initPrograms() {
    const gl = this.gl;
    this.triProg = createProgram(gl, TRI_VERT, TRI_FRAG);
    this.segProg = createProgram(gl, SEG_VERT, SEG_FRAG);
    this.discProg = createProgram(gl, DISC_VERT, DISC_FRAG);
    this.ribbonProg = createProgram(gl, RIBBON_VERT, RIBBON_FRAG);
    this.blurProg = createProgram(gl, QUAD_VERT, BLUR_FRAG);
    this.compProg = createProgram(gl, QUAD_VERT, COMPOSITE_FRAG);

    this.uTriRes = gl.getUniformLocation(this.triProg, 'uResolution');
    this.uSegRes = gl.getUniformLocation(this.segProg, 'uResolution');
    this.uDiscRes = gl.getUniformLocation(this.discProg, 'uResolution');
    this.uRibbonRes = gl.getUniformLocation(this.ribbonProg, 'uResolution');

    this.uBlurTex = gl.getUniformLocation(this.blurProg, 'uTex');
    this.uBlurTexel = gl.getUniformLocation(this.blurProg, 'uTexelSize');
    this.uBlurDir = gl.getUniformLocation(this.blurProg, 'uDirection');

    this.uCompScene = gl.getUniformLocation(this.compProg, 'uScene');
    this.uCompBloom1 = gl.getUniformLocation(this.compProg, 'uBloom1');
    this.uCompBloom2 = gl.getUniformLocation(this.compProg, 'uBloom2');
    this.uCompStrength = gl.getUniformLocation(this.compProg, 'uBloomStrength');
    this.uCompBg = gl.getUniformLocation(this.compProg, 'uBgColor');
  }

  _initGeometry() {
    const gl = this.gl;
    const quadVerts = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
       1,  1,
    ]);

    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

    // Triangle VAO (subtle translucent polygon fills)
    this.triVao = gl.createVertexArray();
    gl.bindVertexArray(this.triVao);
    this.triBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.triBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.triData.byteLength, gl.DYNAMIC_DRAW);
    const triBytes = TRI_STRIDE * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, triBytes, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, triBytes, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, triBytes, 24);

    // Fullscreen quad VAO
    this.fsVao = gl.createVertexArray();
    gl.bindVertexArray(this.fsVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Segment VAO
    this.segVao = gl.createVertexArray();
    gl.bindVertexArray(this.segVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.segBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.segBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.segData.byteLength, gl.DYNAMIC_DRAW);

    const segBytes = SEG_STRIDE * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, segBytes, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, segBytes, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, segBytes, 24);
    gl.vertexAttribDivisor(3, 1);

    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, segBytes, 40);
    gl.vertexAttribDivisor(4, 1);

    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.FLOAT, false, segBytes, 56);
    gl.vertexAttribDivisor(5, 1);

    // Disc VAO
    this.discVao = gl.createVertexArray();
    gl.bindVertexArray(this.discVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.discBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.discBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.discData.byteLength, gl.DYNAMIC_DRAW);

    const discBytes = DISC_STRIDE * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, discBytes, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, discBytes, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, discBytes, 24);
    gl.vertexAttribDivisor(3, 1);

    // Ribbon VAO (non-instanced batched triangles, zero cap overlap!)
    this.ribbonVao = gl.createVertexArray();
    gl.bindVertexArray(this.ribbonVao);
    this.ribbonBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ribbonBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.ribbonData.byteLength, gl.DYNAMIC_DRAW);

    const ribBytes = RIBBON_STRIDE * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, ribBytes, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, ribBytes, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, ribBytes, 24);

    gl.bindVertexArray(null);
  }

  resize(cssWidth, cssHeight) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(cssWidth * this.dpr));
    const h = Math.max(1, Math.round(cssHeight * this.dpr));
    if (w === this.width && h === this.height && this.fbos) return;

    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this._rebuildFBOs();
  }

  _rebuildFBOs() {
    const gl = this.gl;
    if (this.fbos) {
      gl.deleteFramebuffer(this.fbos.mrt.fbo);
      gl.deleteTexture(this.fbos.mrt.texScene);
      gl.deleteTexture(this.fbos.mrt.texGlow);
      for (const k of ['b1a', 'b1b', 'b2a', 'b2b']) {
        gl.deleteFramebuffer(this.fbos[k].fbo);
        gl.deleteTexture(this.fbos[k].tex);
      }
    }
    const w = this.width;
    const h = this.height;
    const w2 = Math.max(2, w >> 1);
    const h2 = Math.max(2, h >> 1);
    const w4 = Math.max(2, w >> 2);
    const h4 = Math.max(2, h >> 2);

    const fmt = this.fboInternalFormat;
    const typ = this.fboType;
    this.fbos = {
      mrt: createMRTFBO(gl, w, h, fmt, gl.RGBA, typ),
      b1a: createFBO(gl, w2, h2, fmt, gl.RGBA, typ),
      b1b: createFBO(gl, w2, h2, fmt, gl.RGBA, typ),
      b2a: createFBO(gl, w4, h4, fmt, gl.RGBA, typ),
      b2b: createFBO(gl, w4, h4, fmt, gl.RGBA, typ),
    };
  }

  beginFrame() {
    this.triCount = 0;
    this.segCount = 0;
    this.discCount = 0;
    this.ribbonVertCount = 0;
  }

  setCell(cx, cy, scale, heat = 0) {
    this.cx = cx * this.dpr;
    this.cy = cy * this.dpr;
    this.scale = scale * this.dpr;
    this.heat = heat;
  }

  // Blend toward fiery orange #f65821 (no RGB overdrive -> prevents yellow clamping!)
  color(accent = 0, alpha = 1, glowExtra = 0) {
    const a = Math.min(1, Math.max(0, accent));
    const h = Math.min(1, Math.max(0, this.heat));

    // Cool base: white <-> peach
    const br = COL_WHITE[0] + (COL_PEACH[0] - COL_WHITE[0]) * a;
    const bg = COL_WHITE[1] + (COL_PEACH[1] - COL_WHITE[1]) * a;
    const bb = COL_WHITE[2] + (COL_PEACH[2] - COL_WHITE[2]) * a;

    // True saturated coral-orange #f65821 when hot (zero yellow shift)
    const r = br + (COL_HOT[0] - br) * h;
    const g = bg + (COL_HOT[1] - bg) * h;
    const b = bb + (COL_HOT[2] - bb) * h;

    // Glow intensity: 0 when cool white, rich velvety orange halo when hot!
    const glow = Math.min(1.6, Math.pow(h, 1.25) * 1.35 + glowExtra * h * 0.35);
    return [r, g, b, alpha, glow];
  }

  // Faint guide track color (dark grey/dim orange, zero bloom)
  track(alpha = 0.14) {
    const h = this.heat * 0.45;
    const r = 0.72 + (COL_HOT[0] - 0.72) * h;
    const g = 0.72 + (COL_HOT[1] - 0.72) * h;
    const b = 0.72 + (COL_HOT[2] - 0.72) * h;
    return [r, g, b, alpha, 0];
  }

  // Push a translucent polygon fan centered at (cx0, cy0) (works for convex & star-shaped polygons)
  fillPoly(pts, c = null, cx0 = 0, cy0 = 0) {
    const n = pts.length;
    if (n < 3) return;
    if (this.triCount + n * 3 > MAX_TRI_VERTS) return;
    const col = c || this.color(0, 0.07);
    const s = this.scale;
    const d = this.triData;
    const px = this.cx + cx0 * s;
    const py = this.cy + cy0 * s;
    const r = col[0], g = col[1], b = col[2], a = col[3], glow = (col[4] || 0) * 0.25;

    for (let i = 0; i < n; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const x1 = this.cx + p1[0] * s;
      const y1 = this.cy + p1[1] * s;
      const x2 = this.cx + p2[0] * s;
      const y2 = this.cy + p2[1] * s;

      let o = this.triCount * TRI_STRIDE;
      d[o] = px; d[o + 1] = py; d[o + 2] = r; d[o + 3] = g; d[o + 4] = b; d[o + 5] = a; d[o + 6] = glow;
      o += TRI_STRIDE;
      d[o] = x1; d[o + 1] = y1; d[o + 2] = r; d[o + 3] = g; d[o + 4] = b; d[o + 5] = a; d[o + 6] = glow;
      o += TRI_STRIDE;
      d[o] = x2; d[o + 1] = y2; d[o + 2] = r; d[o + 3] = g; d[o + 4] = b; d[o + 5] = a; d[o + 6] = glow;
      this.triCount += 3;
    }
  }

  // Push a crisp line/capsule in normalized cell coordinates [-1, 1]
  // Pass seamless=true for translucent curves/trails to eliminate joint bead specks.
  line(x0, y0, x1, y1, w0 = 0.024, w1 = w0, c0 = null, c1 = null, seamless = false) {
    if (this.segCount >= MAX_SEGMENTS) return;
    const col0 = c0 || this.color(0, 1);
    const col1 = c1 || col0;
    const s = this.scale;
    const sign = seamless ? -1 : 1;
    const o = this.segCount * SEG_STRIDE;
    const d = this.segData;
    d[o] = this.cx + x0 * s;
    d[o + 1] = this.cy + y0 * s;
    d[o + 2] = this.cx + x1 * s;
    d[o + 3] = this.cy + y1 * s;
    d[o + 4] = sign * Math.max(0.45 * this.dpr, w0 * s);
    d[o + 5] = sign * Math.max(0.45 * this.dpr, w1 * s);
    d[o + 6] = col0[0];
    d[o + 7] = col0[1];
    d[o + 8] = col0[2];
    d[o + 9] = col0[3];
    d[o + 10] = col1[0];
    d[o + 11] = col1[1];
    d[o + 12] = col1[2];
    d[o + 13] = col1[3];
    d[o + 14] = Math.max(col0[4] || 0, col1[4] || 0);
    this.segCount++;
  }

  // Push a crisp filled disc in normalized cell coordinates [-1, 1]
  dot(x, y, radius = 0.055, c = null, feather = 0.85) {
    if (this.discCount >= MAX_DISCS) return;
    const col = c || this.color(0, 1);
    const s = this.scale;
    const o = this.discCount * DISC_STRIDE;
    const d = this.discData;
    d[o] = this.cx + x * s;
    d[o + 1] = this.cy + y * s;
    d[o + 2] = Math.max(0.65 * this.dpr, radius * s);
    d[o + 3] = 0.0;
    d[o + 4] = feather * this.dpr;
    d[o + 5] = col[4] || 0;
    d[o + 6] = col[0];
    d[o + 7] = col[1];
    d[o + 8] = col[2];
    d[o + 9] = col[3];
    this.discCount++;
  }

  // Push a crisp hollow ring in normalized cell coordinates [-1, 1]
  ring(x, y, radius, thickness = 0.022, c = null, feather = 0.85) {
    if (this.discCount >= MAX_DISCS) return;
    const col = c || this.color(0, 0.5);
    const s = this.scale;
    const rOut = Math.max(0.75 * this.dpr, (radius + thickness * 0.5) * s);
    const rIn = Math.max(0.0, (radius - thickness * 0.5) * s);
    const o = this.discCount * DISC_STRIDE;
    const d = this.discData;
    d[o] = this.cx + x * s;
    d[o + 1] = this.cy + y * s;
    d[o + 2] = rOut;
    d[o + 3] = rIn;
    d[o + 4] = feather * this.dpr;
    d[o + 5] = col[4] || 0;
    d[o + 6] = col[0];
    d[o + 7] = col[1];
    d[o + 8] = col[2];
    d[o + 9] = col[3];
    this.discCount++;
  }

  polyline(pts, width = 0.024, c = null, closed = false, seamless = false) {
    const col = c || this.color(0, 1);
    const n = pts.length;
    if (n < 2) return;
    const useSeamless = seamless || (col[3] < 0.7 && n >= 16);
    for (let i = 0; i < n - 1; i++) {
      this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], width, width, col, col, useSeamless);
    }
    if (closed && n > 2) {
      this.line(pts[n - 1][0], pts[n - 1][1], pts[0][0], pts[0][1], width, width, col, col, useSeamless);
    }
  }

  // Push a zero-overlap, silky anti-aliased tapered ribbon from points [{ x, y, w, c, feather? }, ...]
  ribbon(nodes, defaultFeather = 1.15) {
    const n = nodes.length;
    if (n < 2) return;
    if (this.ribbonVertCount + (n - 1) * 6 > MAX_RIBBON_VERTS) return;

    const s = this.scale;
    const dpr = this.dpr;
    const out = this.ribbonData;

    // Precompute screen-space positions and smooth mitered normals
    const sx = new Float32Array(n);
    const sy = new Float32Array(n);
    const nx = new Float32Array(n);
    const ny = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      sx[i] = this.cx + nodes[i].x * s;
      sy[i] = this.cy + nodes[i].y * s;
    }

    let lastNx = 0, lastNy = 1;
    for (let i = 0; i < n; i++) {
      const i0 = i > 0 ? i - 1 : 0;
      const i1 = i < n - 1 ? i + 1 : n - 1;
      let tx = sx[i1] - sx[i0];
      let ty = sy[i1] - sy[i0];
      const len = Math.hypot(tx, ty);
      if (len > 1e-4) {
        tx /= len;
        ty /= len;
        lastNx = -ty;
        lastNy = tx;
      }
      nx[i] = lastNx;
      ny[i] = lastNy;
    }

    const pushVert = (px, py, across, halfW, feather, c) => {
      const o = this.ribbonVertCount * RIBBON_STRIDE;
      out[o] = px;
      out[o + 1] = py;
      out[o + 2] = across;
      out[o + 3] = halfW;
      out[o + 4] = feather;
      out[o + 5] = c[4] || 0;
      out[o + 6] = c[0];
      out[o + 7] = c[1];
      out[o + 8] = c[2];
      out[o + 9] = c[3];
      this.ribbonVertCount++;
    };

    for (let i = 0; i < n - 1; i++) {
      const n0 = nodes[i];
      const n1 = nodes[i + 1];
      const f0 = (n0.feather ?? defaultFeather) * dpr;
      const f1 = (n1.feather ?? defaultFeather) * dpr;
      const hw0 = Math.max(0.25 * dpr, n0.w * s);
      const hw1 = Math.max(0.25 * dpr, n1.w * s);
      const pad0 = hw0 + f0 * 0.9 + 0.75 * dpr;
      const pad1 = hw1 + f1 * 0.9 + 0.75 * dpr;

      const x0L = sx[i] + nx[i] * pad0,     y0L = sy[i] + ny[i] * pad0;
      const x0R = sx[i] - nx[i] * pad0,     y0R = sy[i] - ny[i] * pad0;
      const x1L = sx[i + 1] + nx[i + 1] * pad1, y1L = sy[i + 1] + ny[i + 1] * pad1;
      const x1R = sx[i + 1] - nx[i + 1] * pad1, y1R = sy[i + 1] - ny[i + 1] * pad1;

      const c0 = n0.c;
      const c1 = n1.c;

      // Triangle 1: 0L, 0R, 1L
      pushVert(x0L, y0L, +pad0, hw0, f0, c0);
      pushVert(x0R, y0R, -pad0, hw0, f0, c0);
      pushVert(x1L, y1L, +pad1, hw1, f1, c1);
      // Triangle 2: 0R, 1R, 1L
      pushVert(x0R, y0R, -pad0, hw0, f0, c0);
      pushVert(x1R, y1R, -pad1, hw1, f1, c1);
      pushVert(x1L, y1L, +pad1, hw1, f1, c1);
    }
  }

  trail(pts, wTail = 0.004, wHead = 0.036, accentHead = 0.75, maxAlpha = 0.96) {
    const n = pts.length;
    if (n < 2) return;
    for (let i = 0; i < n - 1; i++) {
      const f0 = i / (n - 1);
      const f1 = (i + 1) / (n - 1);
      const a0 = Math.pow(f0, 1.85) * maxAlpha;
      const a1 = Math.pow(f1, 1.85) * maxAlpha;
      const w0 = wTail + (wHead - wTail) * Math.pow(f0, 1.25);
      const w1 = wTail + (wHead - wTail) * Math.pow(f1, 1.25);
      const c0 = this.color(accentHead * f0, a0, f0 * 0.35);
      const c1 = this.color(accentHead * f1, a1, f1 * 0.35);
      this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w0, w1, c0, c1, true);
    }
  }

  arc(cx, cy, radius, aStart, aEnd, width = 0.024, c = null, steps = 26) {
    const col = c || this.color(0, 1);
    let px = cx + Math.cos(aStart) * radius;
    let py = cy + Math.sin(aStart) * radius;
    for (let i = 1; i <= steps; i++) {
      const a = aStart + ((aEnd - aStart) * i) / steps;
      const nx = cx + Math.cos(a) * radius;
      const ny = cy + Math.sin(a) * radius;
      this.line(px, py, nx, ny, width, width, col, col);
      px = nx;
      py = ny;
    }
  }

  endFrame() {
    const gl = this.gl;
    if (!this.fbos) return;

    const { mrt, b1a, b1b, b2a, b2b } = this.fbos;

    // 1. Render primitives into MRT (oScene + oGlow)
    gl.bindFramebuffer(gl.FRAMEBUFFER, mrt.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    if (this.triCount > 0) {
      gl.useProgram(this.triProg);
      gl.uniform2f(this.uTriRes, this.width, this.height);
      gl.bindVertexArray(this.triVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.triBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.triData.subarray(0, this.triCount * TRI_STRIDE));
      gl.drawArrays(gl.TRIANGLES, 0, this.triCount);
    }

    if (this.ribbonVertCount > 0) {
      gl.useProgram(this.ribbonProg);
      gl.uniform2f(this.uRibbonRes, this.width, this.height);
      gl.bindVertexArray(this.ribbonVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ribbonBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ribbonData.subarray(0, this.ribbonVertCount * RIBBON_STRIDE));
      gl.drawArrays(gl.TRIANGLES, 0, this.ribbonVertCount);
    }

    if (this.segCount > 0) {
      gl.useProgram(this.segProg);
      gl.uniform2f(this.uSegRes, this.width, this.height);
      gl.bindVertexArray(this.segVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.segBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.segData.subarray(0, this.segCount * SEG_STRIDE));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.segCount);
    }

    if (this.discCount > 0) {
      gl.useProgram(this.discProg);
      gl.uniform2f(this.uDiscRes, this.width, this.height);
      gl.bindVertexArray(this.discVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.discBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.discData.subarray(0, this.discCount * DISC_STRIDE));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.discCount);
    }

    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.fsVao);

    // 2. Separable Gaussian blur ONLY on the selective oGlow texture
    this._blurPass(mrt.texGlow, b1b, 1.15, 0.0);
    this._blurPass(b1b.tex, b1a, 0.0, 1.15);

    // 3. Wider quarter-res glow pass for velvety orange aura
    this._blurPass(b1a.tex, b2b, 1.65, 0.0);
    this._blurPass(b2b.tex, b2a, 0.0, 1.65);

    // 4. Final Composite onto pure #090909 background
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.compProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, mrt.texScene);
    gl.uniform1i(this.uCompScene, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, b1a.tex);
    gl.uniform1i(this.uCompBloom1, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, b2a.tex);
    gl.uniform1i(this.uCompBloom2, 2);

    gl.uniform1f(this.uCompStrength, this.bloomStrength);
    // Exact measured background RGB [9, 9, 9] -> 9/255 = 0.0353
    gl.uniform3f(this.uCompBg, 0.0353, 0.0353, 0.0353);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindVertexArray(null);
  }

  _blurPass(srcTex, dstFbo, dx, dy) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dstFbo.fbo);
    gl.viewport(0, 0, dstFbo.width, dstFbo.height);
    gl.useProgram(this.blurProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(this.uBlurTex, 0);
    gl.uniform2f(this.uBlurTexel, 1.0 / dstFbo.width, 1.0 / dstFbo.height);
    gl.uniform2f(this.uBlurDir, dx, dy);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
