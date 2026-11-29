import { creditsOptics } from './credits-optics.js';
import { horizontalOptics } from './horizontal-optics.js';
import { transferContent } from './transfer-content.js';
import { transferRim } from './transfer-rim.js';
import { sampleTransferCrest, transferSurface } from './transfer-wave.js';

// All distances in the fragment shader use the reference card's local pixels.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D beforeFace, afterFace;
uniform vec2 size;
uniform vec4 button;
uniform float radius, t, density;
uniform int kind;
in vec2 uv;
out vec4 outputColor;
const float PI = 3.14159265;

float box(vec2 p, vec2 halfSize, float r) {
  vec2 d = abs(p) - halfSize + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float bell(float x) { return exp(-x*x); }

float hash(vec2 cell) {
  return fract(sin(mod(dot(cell,vec2(127.1,311.7)), 2.0*PI))*43758.5453);
}
${transferContent}
${transferRim}
${transferSurface}
${creditsOptics}
${horizontalOptics}

void main() {
  vec2 p = uv * size;
  float outer = box(p-size*0.5, size*0.5, radius);
  float aa = max(fwidth(outer), 0.6);
  float coverage = 1.0 - smoothstep(-aa*0.5, aa*0.5, outer);
  if (coverage <= 0.0) { outputColor = vec4(0.0); return; }

  vec3 color;
  if (kind == 0) color = renderTransfer(p,outer);
  else if (kind == 1) color = renderCredits(p,outer);
  else color = renderHorizontal(p,outer);
  outputColor = vec4(clamp(color,0.0,1.0),coverage);
}`;

function makeProgram(gl) {
  const program = gl.createProgram();
  const shaders = [];
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  } catch (err) {
    gl.deleteProgram(program);
    throw err;
  } finally {
    shaders.forEach(shader => gl.deleteShader(shader));
  }
}

export function createOptics(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false,
    stencil: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = makeProgram(gl);
  const uniforms = {};
  for (const name of ['beforeFace','afterFace','size','button','radius','t','density','kind']) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  const crest = new Float32Array(9);
  const crestUniform = gl.getUniformLocation(program,'transferCrest[0]');
  gl.useProgram(program);
  gl.uniform1i(uniforms.beforeFace, 0);
  gl.uniform1i(uniforms.afterFace, 1);
  const textures = new Map();
  function texture(source) {
    if (textures.has(source)) return textures.get(source);
    const handle = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,handle);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.generateMipmap(gl.TEXTURE_2D);
    textures.set(source,handle);
    return handle;
  }
  function releaseTextures() {
    for (const tex of textures.values()) gl.deleteTexture(tex);
    textures.clear();
  }
  return {
    clear() { gl.clear(gl.COLOR_BUFFER_BIT); },
    releaseTextures,
    draw(index, card, rect, from, to, time) {
      gl.viewport(rect.x,canvas.height-rect.y-rect.h,rect.w,rect.h);
      for (const [unit, source] of [[0,from],[1,to]]) {
        gl.activeTexture(gl.TEXTURE0+unit);
        gl.bindTexture(gl.TEXTURE_2D,texture(source));
      }
      gl.uniform2f(uniforms.size,card.width,card.height);
      const a = card.action;
      gl.uniform4f(uniforms.button,a.x,a.y,a.width,a.height);
      gl.uniform1f(uniforms.radius,card.radius);
      gl.uniform1f(uniforms.t,time);
      gl.uniform1f(uniforms.density,from.width/card.width);
      gl.uniform1i(uniforms.kind,index);
      if (index === 0) gl.uniform1fv(crestUniform,sampleTransferCrest(time,crest));
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    destroy() { releaseTextures(); gl.deleteProgram(program); }
  };
}
