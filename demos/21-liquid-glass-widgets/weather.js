// 05 天气卡片：一道斜向棱镜光带扫过，把浅色白天卡片「折射」成深色夜晚卡片，再扫回来。
// 两面内容先用 Canvas 2D 画好，WebGL 只做一件事：按光带位置挑选正反面、
// 在光带附近沿法线偏移采样（折射），三个通道偏移量不同（色散），再叠上橙 / 白 / 青三条色边。

window.LG = window.LG || {};

(function () {
  'use strict';
  const { prog, ease, clamp } = window.LG;

  const CARD = { x: 132, y: 82, w: 376, h: 236, r: 28 };
  const M = 22; // 画布四周留白：光带经过卡片边缘时会把轮廓顶出去几像素
  const CW = CARD.w + M * 2;
  const CH = CARD.h + M * 2;
  const FONT = '"Inter", "SF Pro Display", -apple-system, BlinkMacSystemFont, system-ui, sans-serif';

  const VERT = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
    gl_Position = vec4(aPos, 0.0, 1.0);
  }`;

  const FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uLight;
  uniform sampler2D uDark;
  uniform vec2 uSize;
  uniform vec2 uHalf;
  uniform float uR;
  uniform float uS;
  uniform float uRes;

  float sdRoundRect(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  vec3 face(vec2 px, float side) {
    vec2 uv = px / uSize;
    return mix(texture2D(uDark, uv).rgb, texture2D(uLight, uv).rgb, side);
  }

  void main() {
    vec2 px = vUv * uSize;
    vec2 p = px - uSize * 0.5;
    // 光带方向：从左下往右上推进，带体本身呈「\\」斜向
    vec2 n = normalize(vec2(0.906, -0.424));
    float x = (dot(p, n) - uS) / 32.0;
    float band = exp(-x * x);

    // 光带经过处卡片轮廓被顶出约 2.5px，像一团液体从边缘鼓起
    float sd = sdRoundRect(p, uHalf, uR) - 2.5 * exp(-x * x * 1.5);
    float alpha = clamp(0.5 - sd * uRes, 0.0, 1.0);
    if (alpha <= 0.0) { gl_FragColor = vec4(0.0); return; }

    float side = smoothstep(-0.12, 0.12, x);

    // 厚玻璃透镜：越靠近带心偏移越大，过了带心反向；带内同时沿法线糊开几像素
    float disp = -18.0 * x * exp(-x * x * 0.7);
    float blur = 5.0 * band;
    vec2 t2 = vec2(-n.y, n.x);
    vec3 col = vec3(0.0);
    for (int k = -1; k <= 1; k++) {
      vec2 o = n * float(k) * blur + t2 * float(k) * blur * 0.5;
      col.r += face(px + o + n * disp * 1.2, side).r;
      col.g += face(px + o + n * disp, side).g;
      col.b += face(px + o + n * disp * 0.8, side).b;
    }
    col /= 3.0;

    // 色边：暗面一侧一片暖橙辉光，带心一道白，亮面一侧更宽的青色
    col = mix(col, vec3(1.0, 0.55, 0.24), 0.78 * exp(-pow((x + 0.42) / 0.3, 2.0)));
    col = mix(col, vec3(1.0, 0.97, 0.92), 0.92 * exp(-pow((x + 0.05) / 0.14, 2.0)));
    col = mix(col, vec3(0.42, 0.98, 1.0), 0.72 * exp(-pow((x - 0.32) / 0.3, 2.0)));

    // 玻璃边：内侧一圈柔和压暗，最外缘一道亮线
    float inner = exp(sd / 7.0);
    col = mix(col, col * 0.9 + 0.035, inner * 0.35);
    col = mix(col, vec3(1.0), smoothstep(-2.4, -0.6, sd) * 0.5);

    gl_FragColor = vec4(col * alpha, alpha);
  }`;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawMoon(ctx, cx, cy, r) {
    const s = Math.ceil(r * 2 + 4);
    const off = document.createElement('canvas');
    const k = ctx.getTransform().a;
    off.width = off.height = Math.ceil(s * k);
    const o = off.getContext('2d');
    o.scale(k, k);
    o.fillStyle = '#fbfcff';
    o.beginPath(); o.arc(s / 2, s / 2, r, 0, Math.PI * 2); o.fill();
    o.globalCompositeOperation = 'destination-out';
    o.beginPath(); o.arc(s / 2 + r * 0.5, s / 2 - r * 0.38, r * 0.86, 0, Math.PI * 2); o.fill();
    ctx.drawImage(off, cx - s / 2, cy - s / 2, s, s);
  }

  function drawFace(canvas, res, dark) {
    canvas.width = Math.round(CW * res);
    canvas.height = Math.round(CH * res);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(res, 0, 0, res, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    ctx.translate(M, M);
    const { w, h, r } = CARD;

    // 底色铺满整张画布（含留白）：折射会采样到卡片轮廓外几像素，不能取到透明黑
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, dark ? '#232b4c' : '#eaf2fd');
    bg.addColorStop(1, dark ? '#141a33' : '#d9e7fb');
    ctx.fillStyle = bg;
    ctx.fillRect(-M, -M, CW, CH);

    ctx.save();
    roundRect(ctx, 0, 0, w, h, r);
    ctx.clip();

    const cx = 309, cy = 60;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, dark ? 100 : 82);
    glow.addColorStop(0, dark ? 'rgba(120,140,230,0.38)' : 'rgba(255,200,70,0.5)');
    glow.addColorStop(1, dark ? 'rgba(120,140,230,0)' : 'rgba(255,200,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    if (dark) {
      drawMoon(ctx, cx, cy, 17);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [sx, sy, sr] of [[277, 47, 1.6], [287, 76, 1.2], [336, 40, 1]]) {
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#f7a800';
      ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.fill();
    }

    const ink = dark ? '#ffffff' : '#141821';
    ctx.fillStyle = ink;
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('Cupertino', 28, 42);
    ctx.font = `800 50px ${FONT}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '-1px';
    ctx.fillText(dark ? '18°' : '22°', 25, 100);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    for (let i = 0; i < 4; i++) {
      const active = i === 1;
      const x = 24 + i * 82, y = 174;
      ctx.fillStyle = dark
        ? (active ? '#2b4a92' : 'rgba(255,255,255,0.08)')
        : (active ? '#cfe2fb' : 'rgba(255,255,255,0.75)');
      roundRect(ctx, x, y, 66, 32, 12);
      ctx.fill();
      const dw = active ? 26 : 16;
      ctx.fillStyle = dark ? (active ? '#58a6ff' : '#6b7391') : (active ? '#3a8cf2' : '#b6bdca');
      roundRect(ctx, x + 33 - dw / 2, y + 14.25, dw, 3.5, 1.75);
      ctx.fill();
    }
    ctx.restore();
  }

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function setupGL(gl, canvas, light, dark) {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    gl.useProgram(program);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(program, n);
    const uS = U('uS');
    const uRes = U('uRes');
    gl.uniform2f(U('uSize'), CW, CH);
    gl.uniform2f(U('uHalf'), CARD.w / 2, CARD.h / 2);
    gl.uniform1f(U('uR'), CARD.r);
    gl.uniform1i(U('uLight'), 0);
    gl.uniform1i(U('uDark'), 1);

    const tex = [0, 1].map((i) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });

    return (s, upload, res) => {
      if (upload) {
        canvas.width = light.width;
        canvas.height = light.height;
        gl.viewport(0, 0, canvas.width, canvas.height);
        [light, dark].forEach((src, i) => {
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, tex[i]);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        });
        gl.uniform1f(uRes, res);
      }
      gl.uniform1f(uS, s);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  function createWeather(cell) {
    const shadow = document.createElement('div');
    shadow.className = 'weather-shadow';
    Object.assign(shadow.style, { left: CARD.x + 'px', top: CARD.y + 'px', width: CARD.w + 'px', height: CARD.h + 'px' });
    cell.appendChild(shadow);

    const canvas = document.createElement('canvas');
    canvas.className = 'weather-canvas';
    Object.assign(canvas.style, { left: CARD.x - M + 'px', top: CARD.y - M + 'px', width: CW + 'px', height: CH + 'px' });
    cell.appendChild(canvas);

    const light = document.createElement('canvas');
    const dark = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });

    let res = 0;
    let lastS = NaN;
    let dirty = true;

    // 降级：两面直接交叉淡入淡出（没有 WebGL，或上下文丢失还没恢复时）
    for (const f of [light, dark]) {
      f.className = 'weather-canvas';
      f.style.cssText = canvas.style.cssText;
      f.style.clipPath = `inset(${M}px round ${CARD.r}px)`;
      f.hidden = true;
      cell.appendChild(f);
    }
    const fallbackDraw = (s) => { dark.style.opacity = clamp((s + 200) / 400); };

    let glDraw = gl ? setupGL(gl, canvas, light, dark) : null;
    const useFallback = (on) => {
      canvas.hidden = on;
      light.hidden = dark.hidden = !on;
    };
    useFallback(!glDraw);
    if (gl) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        glDraw = null;
        useFallback(true);
        dirty = true;
      });
      canvas.addEventListener('webglcontextrestored', () => {
        glDraw = setupGL(gl, canvas, light, dark);
        useFallback(false);
        dirty = true;
      });
    }
    const draw = (s, upload) => (glDraw ? glDraw(s, upload, res) : fallbackDraw(s));

    function setScale(scale) {
      const next = clamp((window.devicePixelRatio || 1) * scale, 1, 2.5);
      if (Math.abs(next - res) < 0.01) return;
      res = next;
      drawFace(light, res, false);
      drawFace(dark, res, true);
      dirty = true;
    }

    function render(t) {
      // 参考录像里光带近乎匀速，只在两端略收
      const sweep = (u) => u * 0.86 + 0.14 * ease.inOut(u);
      const f = prog(t, 1.58, 2.7, sweep);
      const b = prog(t, 5.28, 6.35, sweep);
      const s = -330 + 660 * f - 660 * b; // ±330 时光带完全在卡片外
      if (!dirty && Math.abs(s - lastS) < 0.01) return;
      draw(s, dirty);
      dirty = false;
      lastS = s;
    }

    return { render, setScale };
  }

  Object.assign(window.LG, { createWeather });
})();
