// 时间轴工具：所有组件都是 render(t) 纯函数，t ∈ [0, LOOP)。
// 同一个 t 永远画出同一帧，所以暂停、慢放、跳帧都不需要额外状态。

window.LG = window.LG || {};

(function () {
  'use strict';

  const LOOP = 8;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  const ease = {
    linear: (t) => t,
    out: (t) => 1 - Math.pow(1 - t, 3),
    in: (t) => t * t * t,
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    // 欠阻尼弹簧，约 11% 过冲。液体被拉开或吸回时的「多冲一点再回来」就靠它。
    spring: (t) => (t >= 1 ? 1 : 1 - Math.exp(-6.5 * t) * Math.cos(9.5 * t)),
    // 大面积形变用更软的弹簧，过冲约 5%，避免卡片看起来在抖
    soft: (t) => (t >= 1 ? 1 : 1 - Math.exp(-7.5 * t) * Math.cos(7.2 * t)),
  };

  /** t 在 [a, b] 内的进度，套上缓动 */
  function prog(t, a, b, fn = ease.spring) {
    return fn(clamp((t - a) / (b - a)));
  }

  /** 两个圆角矩形 {x, y, w, h, r} 之间插值 */
  function mixRect(a, b, p) {
    return {
      x: lerp(a.x, b.x, p),
      y: lerp(a.y, b.y, p),
      w: Math.max(0, lerp(a.w, b.w, p)),
      h: Math.max(0, lerp(a.h, b.h, p)),
      r: Math.max(0, lerp(a.r, b.r, p)),
    };
  }

  function place(el, r) {
    const s = el.style;
    s.left = r.x + 'px';
    s.top = r.y + 'px';
    s.width = r.w + 'px';
    s.height = r.h + 'px';
    if (r.r != null) s.borderRadius = r.r + 'px';
  }

  function el(tag, cls, parent, html) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html != null) node.innerHTML = html;
    if (parent) parent.appendChild(node);
    return node;
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mixColor(a, b, p) {
    const A = hexToRgb(a);
    const B = hexToRgb(b);
    return A.map((v, i) => Math.round(lerp(v, B[i], p)));
  }

  const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  Object.assign(window.LG, { LOOP, clamp, lerp, ease, prog, mixRect, place, el, hexToRgb, mixColor, rgba });
})();
