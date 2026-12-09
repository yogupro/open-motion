// 五个 DOM 组件：搜索、操作菜单、通知堆叠、取色器、播放器。
// 每个 create* 返回 render(t)。几何参数按参考录像逐帧量出，单位是 640×400 格子内的 CSS 像素。

window.LG = window.LG || {};

(function () {
  'use strict';
  const { clamp, lerp, ease, prog, mixRect, place, el, mixColor, rgba } = window.LG;

  const ICON = {
    search: '<svg class="ico" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/></svg>',
    chevron: '<svg class="ico" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    check: '<svg class="ico check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    rew: '<svg viewBox="0 0 24 24"><path d="M11.5 6.5v11L3.5 12zM20.5 6.5v11l-8-5.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.3"/><rect x="14" y="5" width="4" height="14" rx="1.3"/></svg>',
    ff: '<svg viewBox="0 0 24 24"><path d="M3.5 6.5v11l8-5.5zM12.5 6.5v11l8-5.5z"/></svg>',
  };

  const fadeIn = (t, a, b) => prog(t, a, b, ease.out);
  const fadeOut = (t, a, b) => 1 - prog(t, a, b, ease.linear);
  const show = (node, op) => { node.style.opacity = op; node.style.visibility = op <= 0.001 ? 'hidden' : 'visible'; };

  /* ------------------------------------------------------------------ */
  /* 01 搜索：胶囊吐出三枚筛选标签 → 吸回 → 打字 → 撑开成结果卡片        */
  /* ------------------------------------------------------------------ */
  function createSearch(cell) {
    const goo = el('div', 'goo', cell);
    const ui = el('div', 'ui', cell);
    const pill = el('div', 'blob', goo);
    const chips = [0, 1, 2].map(() => el('div', 'blob', goo));

    const box = el('div', 'abs results', ui);
    const row = el('div', 'search-row abs', box, ICON.search + '<span class="q"></span>');
    row.style.left = '0'; row.style.top = '0';
    const q = row.querySelector('.q');
    const list = el('div', 'abs', box);
    list.style.inset = '0';
    el('div', 'divider', list);
    const hl = el('div', 'hl', list);
    const r1 = el('div', 'row', list, '<span class="app-ico" style="background:#0a84ff"></span>Liquid Glass Kit');
    const r2 = el('div', 'row', list, '<span class="app-ico" style="background:#b04fdc"></span>Optics Shader');
    r1.style.top = '65px';
    r2.style.top = '116px';

    const labels = ['Apps', 'Files', 'Web'].map((txt, i) => el('div', 'abs chip-text' + (i === 0 ? ' blue' : ''), ui, txt));

    const CLOSED = { x: 210, y: 173, w: 220, h: 54, r: 27 };
    const OPEN = { x: 106, y: 173, w: 184, h: 54, r: 27 };
    const TYPE = { x: 208, y: 173, w: 224, h: 54, r: 27 };
    const CARD = { x: 155, y: 107, w: 330, h: 186, r: 26 };
    const CHIP = [306, 384, 461].map((x) => ({ x, y: 178, w: 64, h: 44, r: 22 }));
    const TYPING = [[2.52, 'L'], [2.62, 'Li'], [2.7, 'Liq'], [2.78, 'Liqu'], [2.86, 'Liqui'], [2.98, 'Liquid'], [5.98, 'Liqu'], [6.05, 'Li'], [6.11, 'L']];
    let lastText = '';

    return function render(t) {
      let pr;
      if (t < 2.38) pr = mixRect(CLOSED, OPEN, prog(t, 0.6, 1.3, ease.soft));
      else if (t < 2.88) pr = mixRect(OPEN, TYPE, prog(t, 2.38, 2.88, ease.soft));
      else if (t < 6.0) pr = mixRect(TYPE, CARD, prog(t, 2.88, 3.3, ease.soft));
      else pr = mixRect(CARD, CLOSED, prog(t, 6.0, 6.36, ease.soft));
      place(pill, pr);
      place(box, pr);

      // 标签依次从上一个元素的右端「挤」出来；粘滞滤镜让它们在分开前连着一条液桥
      let prev = pr;
      chips.forEach((chip, i) => {
        let r, op;
        if (t < 2.38) {
          const a = prog(t, 0.73 + 0.2 * i, 1.2 + 0.2 * i);
          const start = { x: prev.x + prev.w - 46, y: 178, w: 44, h: 44, r: 22 };
          r = mixRect(start, CHIP[i], a);
          op = clamp((a - 0.45) / 0.4);
        } else {
          const b = prog(t, 2.38 + 0.08 * i, 2.56 + 0.08 * i, ease.inOut);
          const end = { x: pr.x + pr.w - 48, y: 180, w: 40, h: 40, r: 20 };
          r = mixRect(CHIP[i], end, b);
          op = 1 - clamp(b * 3);
        }
        place(chip, r);
        place(labels[i], r);
        show(labels[i], op);
        prev = r;
      });

      // 输入框文字
      let text = '';
      for (const [at, s] of TYPING) if (t >= at) text = s;
      if (t >= 6.28) text = '';
      const typing = t >= 2.5 && t < 6.28;
      const caretOn = typing && (t - 2.5) % 1 < 0.62;
      const html = typing
        ? `<span class="typed">${text}</span><span class="caret" style="opacity:${caretOn ? 1 : 0}"></span>`
        : '<span class="placeholder">Search</span>';
      if (html !== lastText) { q.innerHTML = html; lastText = html; }

      show(list, fadeIn(t, 2.98, 3.2) * fadeOut(t, 5.95, 6.05));
      const k = prog(t, 4.1, 4.4);
      place(hl, { x: 8, y: lerp(65, 116, k), w: CARD.w - 16, h: 40, r: 12 });
    };
  }

  /* ------------------------------------------------------------------ */
  /* 02 操作菜单：按钮流成菜单 → 导出子菜单从侧面鼓出 → 选中 MP4         */
  /* ------------------------------------------------------------------ */
  function createActions(cell) {
    const goo = el('div', 'goo', cell);
    const ui = el('div', 'ui', cell);
    const btnB = el('div', 'blob', goo);
    const menuB = el('div', 'blob', goo);
    const subB = el('div', 'blob', goo);

    const btnL = el('div', 'abs chip-text', ui, 'Actions');
    btnL.style.fontSize = '15px';

    const menu = el('div', 'abs', ui);
    menu.style.overflow = 'hidden';
    const mhl = el('div', 'hl', menu);
    const items = ['Copy', 'Share', 'Export', 'Delete'].map((txt, i) => {
      const it = el('div', 'menu-item' + (i === 3 ? ' danger' : ''), menu, `<span>${txt}</span>` + (i === 2 ? ICON.chevron : ''));
      it.style.top = 9 + i * 39 + 'px';
      return it;
    });

    const sub = el('div', 'abs', ui);
    sub.style.overflow = 'hidden';
    const shl = el('div', 'hl', sub);
    const subs = ['PNG', 'MP4 · 60', 'SVG'].map((txt, i) => {
      const it = el('div', 'menu-item', sub, `<span>${txt}</span>` + (i === 1 ? ICON.check : ''));
      it.style.top = 9 + i * 38.5 + 'px';
      it.style.padding = '0 14px 0 18px';
      return it;
    });
    const check = subs[1].querySelector('svg');

    const PILL = { x: 256, y: 175, w: 128, h: 50, r: 25 };
    const BTN = { x: 170, y: 71, w: 128, h: 46, r: 23 };
    const MENU = { x: 168, y: 133, w: 184, h: 171, r: 24 };
    const SUB = { x: 365, y: 184, w: 150, h: 131, r: 22 };
    const inside = (r) => ({ x: r.x + 12, y: r.y + 5, w: r.w - 24, h: r.h - 10, r: 18 });
    // 子菜单的种子始终藏在菜单当前形状的右缘内侧，菜单收起时跟着一起缩回按钮里
    const seed = (m) => ({ x: m.x + m.w - 32, y: m.y + Math.min(86, Math.max(0, m.h - 38)), w: 30, h: Math.min(36, m.h), r: 15 });

    return function render(t) {
      const btn = t < 5.95
        ? mixRect(PILL, BTN, prog(t, 0.74, 1.1, ease.soft))
        : mixRect(BTN, PILL, prog(t, 5.95, 6.3, ease.soft));
      place(btnB, btn);
      place(btnL, btn);

      // 菜单从按钮里「流」下来：起点藏在按钮内部，间隙小于滤镜阈值时两者是一整团
      const m = t < 5.95
        ? mixRect(inside(btn), MENU, prog(t, 0.78, 1.15, ease.soft))
        : mixRect(MENU, inside(btn), prog(t, 5.95, 6.33, ease.inOut));
      place(menuB, m);
      place(menu, m);

      const s = t < 5.0
        ? mixRect(seed(m), SUB, prog(t, 2.34, 2.76))
        : mixRect(SUB, seed(m), prog(t, 5.3, 5.62, ease.inOut));
      place(subB, s);
      place(sub, s);

      show(menu, fadeIn(t, 0.95, 1.12) * fadeOut(t, 5.95, 6.05));
      show(sub, fadeIn(t, 2.55, 2.75) * fadeOut(t, 5.28, 5.4));

      const mk = prog(t, 1.85, 2.18, ease.soft);
      place(mhl, { x: 7, y: lerp(9, 87, mk), w: MENU.w - 14, h: 36, r: 11 });
      items[0].classList.toggle('blue', mk < 0.5);
      items[2].classList.toggle('blue', mk >= 0.5);

      const sk = prog(t, 3.3, 3.55, ease.soft);
      place(shl, { x: 6, y: lerp(9, 47.5, sk), w: SUB.w - 12, h: 36, r: 11 });
      subs[0].classList.toggle('blue', sk < 0.5);
      subs[1].classList.toggle('blue', sk >= 0.5);
      check.style.opacity = clamp((t - 3.45) / 0.12);
    };
  }

  /* ------------------------------------------------------------------ */
  /* 03 通知：叠放 → 展开三条 → 划走 AirDrop → 收回叠放                  */
  /* ------------------------------------------------------------------ */
  function createNotifications(cell) {
    const data = [
      ['AirDrop', 'Photo received', '#0a84ff'],
      ['Calendar', 'Design Review', '#ff3b30'],
      ['Messages', 'Looks super clean', '#34c759'],
    ];
    const cards = data.map(([title, sub, color], i) => {
      const c = el('div', 'glass note', cell,
        `<span class="app-ico" style="background:${color}"></span><span class="txt"><span class="label">${title}</span><span class="sub">${sub}</span></span>`);
      c.style.zIndex = 3 - i;
      return { el: c, body: c.children };
    });

    const W = 310, H = 64, X = 165;
    const card = (y, inset = 0) => ({ x: X + inset, y, w: W - inset * 2, h: H, r: 20 });
    const STACK = [card(154), card(164, 12), card(174, 24)];
    const EXP = [card(85), card(167), card(249)];
    const TWO = [null, card(127), card(209)];
    const setBody = (c, op) => { for (const n of c.body) n.style.opacity = op; };

    return function render(t) {
      // AirDrop
      {
        const c = cards[0];
        let r, op = 1, blur = 0;
        if (t < 4.0) r = mixRect(STACK[0], EXP[0], prog(t, 1.48, 1.85, ease.soft));
        else if (t < 6.0) {
          const d = prog(t, 4.18, 4.45, ease.in);
          r = { ...EXP[0], x: EXP[0].x + 300 * d };
          op = 1 - d; blur = 7 * d;
        } else {
          const k = prog(t, 6.28, 6.82, ease.out);
          r = mixRect({ ...STACK[0], x: STACK[0].x + 150, y: STACK[0].y - 50 }, STACK[0], k);
          op = clamp(k * 1.6); blur = 7 * (1 - clamp(k * 1.3));
        }
        place(c.el, r);
        show(c.el, op);
        c.el.style.filter = blur > 0.05 ? `blur(${blur}px)` : '';
      }
      // Calendar / Messages
      for (let i = 1; i < 3; i++) {
        const c = cards[i];
        const lag = 0.07 * i;
        let r, body;
        if (t < 4.3) {
          const e = prog(t, 1.45 + lag, 1.85 + lag, ease.soft);
          r = mixRect(STACK[i], EXP[i], e);
          body = clamp((e - 0.2) / 0.5);
        } else if (t < 6.0) {
          r = mixRect(EXP[i], TWO[i], prog(t, 4.33 + lag / 2, 4.72 + lag / 2, ease.soft));
          body = 1;
        } else {
          const k = prog(t, 6.28 + lag / 2, 6.72 + lag / 2, ease.inOut);
          r = mixRect(TWO[i], STACK[i], k);
          body = 1 - clamp(k * 2.2);
        }
        // 收回叠放时两张卡先糊开再落位
        const haze = t >= 6.0 ? Math.sin(Math.PI * clamp((t - 6.28) / 0.45)) : 0;
        c.el.style.filter = haze > 0.02 ? `blur(${(3 * haze).toFixed(2)}px)` : '';
        c.el.style.opacity = 1 - 0.45 * haze;
        place(c.el, r);
        setBody(c, body);
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /* 04 取色器：圆形图标展开成色板，玻璃圆环在色点之间滑动                */
  /* ------------------------------------------------------------------ */
  function createPalette(cell, halo) {
    const COLORS = ['#0a84ff', '#b04fdc', '#f0185a', '#ff9500'];
    const box = el('div', 'glass', cell);
    box.style.overflow = 'hidden';
    const tint = el('div', 'abs', box);
    tint.style.inset = '0';
    const icon = el('div', 'abs orb-icon', box,
      ['#ff9500', '#0a84ff', '#f0185a', '#b04fdc'].map((c) => `<i style="background:${c}"></i>`).join(''));
    icon.style.left = '50%'; icon.style.top = '50%';

    const body = el('div', 'abs', box);
    Object.assign(body.style, { left: '50%', top: '50%', width: '304px', height: '192px' });
    const SX = [62, 124, 186, 248];
    const ring = el('div', 'ring', body);
    COLORS.forEach((c, i) => {
      const s = el('div', 'swatch', body);
      s.style.background = c; s.style.left = SX[i] + 'px'; s.style.top = '61px';
    });
    ring.style.top = '61px';
    const track = el('div', 'track', body);
    Object.assign(track.style, { left: '30px', width: '244px', top: '139px' });
    const fill = el('div', 'fill', body);
    Object.assign(fill.style, { left: '30px', top: '139px' });
    const thumb = el('div', 'thumb', body, '<i></i>');
    thumb.style.top = '141.5px';
    const dot = thumb.firstChild;

    const ORB = { x: 288, y: 168, w: 64, h: 64, r: 32 };
    const CARD = { x: 168, y: 104, w: 304, h: 192, r: 28 };

    return function render(t) {
      const p = prog(t, 0.85, 1.22, ease.soft);
      const q = prog(t, 6.0, 6.32, ease.inOut);
      place(box, t < 6.0 ? mixRect(ORB, CARD, p) : mixRect(CARD, ORB, q));

      const cardOp = clamp((p - 0.35) / 0.4) * (1 - clamp(q * 2.5));
      const iconOp = Math.max(1 - clamp(p * 3), clamp((q - 0.6) / 0.4));
      icon.style.opacity = iconOp;
      icon.style.transform = `translate(-50%,-50%) scale(${lerp(1, 0.6, 1 - iconOp)})`;
      show(body, cardOp);
      body.style.transform = `translate(-50%,-50%) scale(${t < 6.0 ? lerp(0.82, 1, clamp(p)) : lerp(1, 0.7, q)})`;

      // 选中位置是连续值：圆环滑动时颜色也一起过渡
      const idx = prog(t, 1.98, 2.25) + prog(t, 3.92, 4.18);
      const i0 = Math.min(2, Math.floor(clamp(idx, 0, 2.999)));
      const col = mixColor(COLORS[i0], COLORS[i0 + 1], clamp(idx - i0));
      ring.style.left = SX[0] + 62 * idx + 'px';

      let v = 0.22;
      v = lerp(v, 0.8, prog(t, 2.2, 4.5, ease.inOut));
      v = lerp(v, 0.2, prog(t, 4.55, 5.75, ease.inOut));
      fill.style.width = 244 * v + 'px';
      fill.style.background = rgba(col, 0.42);
      thumb.style.left = 30 + 244 * v + 'px';
      dot.style.background = `radial-gradient(circle at 35% 30%, ${rgba(col, 0.55)}, ${rgba(col, 0.95)})`;

      tint.style.background = `radial-gradient(120% 90% at 85% 15%, ${rgba(col, 0.07)}, transparent 60%)`;
      box.style.boxShadow =
        `inset 0 0 0 1.25px rgba(255,255,255,.95), inset 0 0 7px 1px rgba(132,141,160,.22),` +
        `0 10px 30px -6px ${rgba(col, 0.16 * cardOp + 0.1)}, 0 1px 3px rgba(28,37,54,.07)`;
      halo.style.background = `radial-gradient(closest-side, ${rgba(col, 0.16 * cardOp)}, transparent), radial-gradient(closest-side, rgba(196,212,245,${0.55 * (1 - cardOp)}), transparent)`;
    };
  }

  /* ------------------------------------------------------------------ */
  /* 06 播放器：灵动岛式胶囊展开 → 进度推进 → 切到下一首 → 收回           */
  /* ------------------------------------------------------------------ */
  function createPlayer(cell) {
    const TRACKS = [
      { title: 'Midnight Glass', art: 'linear-gradient(135deg,#3b6cf6,#8a4fe0)', wave: '#0a84ff' },
      { title: 'Refraction', art: 'linear-gradient(135deg,#ff2d55,#ff9500)', wave: '#ff2d55' },
    ];
    const box = el('div', 'glass', cell);
    box.style.overflow = 'hidden';

    const mini = el('div', 'abs', box);
    Object.assign(mini.style, { left: '50%', top: '50%', width: '144px', height: '46px' });
    const miniArt = el('div', 'abs art', mini);
    Object.assign(miniArt.style, { left: '13px', top: '12px', width: '22px', height: '22px', borderRadius: '7px', background: TRACKS[0].art });
    const miniWave = el('div', 'abs wave', mini, '<i></i>'.repeat(5));
    Object.assign(miniWave.style, { right: '16px', top: '14px', color: TRACKS[0].wave });

    const full = el('div', 'abs', box);
    Object.assign(full.style, { left: '50%', top: '50%', width: '352px', height: '176px' });
    const art = el('div', 'abs art', full);
    Object.assign(art.style, { left: '22px', top: '18px', width: '50px', height: '50px', borderRadius: '14px' });
    const meta = el('div', 'abs', full, '<div class="label" style="font-size:16px"></div><div class="sub" style="margin-top:4px;font-size:13px">Apple Design</div>');
    Object.assign(meta.style, { left: '86px', top: '24px' });
    const title = meta.firstChild;
    const wave = el('div', 'abs wave', full, '<i></i>'.repeat(5));
    Object.assign(wave.style, { right: '24px', top: '34px' });
    const bar = el('div', 'progress', full, '<i></i>');
    Object.assign(bar.style, { left: '22px', right: '22px', top: '96px' });
    const barFill = bar.firstChild;
    const ctl = [ICON.rew, ICON.pause, ICON.ff].map((svg, i) => {
      const c = el('div', 'ctl', full, svg);
      c.style.left = 176 + (i - 1) * 56 + 'px';
      c.style.top = '134px';
      return c;
    });

    const PILL = { x: 248, y: 177, w: 144, h: 46, r: 23 };
    const CARD = { x: 144, y: 112, w: 352, h: 176, r: 30 };
    let shown = -1;

    const animateWave = (node, t, seed) => {
      [...node.children].forEach((b, i) => {
        const h = 5 + 11 * (0.5 + 0.5 * Math.sin(t * 9 + i * 1.7 + seed) * Math.sin(t * 4.3 + i * 0.9));
        b.style.height = h.toFixed(1) + 'px';
      });
    };

    return function render(t) {
      const p = prog(t, 0.88, 1.22, ease.soft);
      const q = prog(t, 6.0, 6.32, ease.inOut);
      place(box, t < 6.0 ? mixRect(PILL, CARD, p) : mixRect(CARD, PILL, q));

      const cardOp = clamp((p - 0.35) / 0.4) * (1 - clamp(q * 2.5));
      const miniOp = Math.max(1 - clamp(p * 3), clamp((q - 0.6) / 0.4));
      show(mini, miniOp);
      mini.style.transform = 'translate(-50%,-50%)';
      show(full, cardOp);
      full.style.transform = `translate(-50%,-50%) scale(${t < 6.0 ? lerp(0.8, 1, clamp(p)) : lerp(1, 0.72, q)})`;

      const ti = t >= 3.86 && t < 6.2 ? 1 : 0;
      if (ti !== shown) {
        shown = ti;
        art.style.background = TRACKS[ti].art;
        title.textContent = TRACKS[ti].title;
        wave.style.color = TRACKS[ti].wave;
      }
      // 切歌瞬间封面和标题轻微下沉再回弹
      const bump = Math.exp(-Math.pow((t - 3.89) / 0.08, 2));
      art.style.transform = `scale(${1 - 0.12 * bump})`;
      meta.style.transform = `translateY(${3 * bump}px)`;
      meta.style.opacity = 1 - 0.6 * bump;

      const prog1 = lerp(0.3, 0.72, clamp((t - 1.25) / 2.5));
      const prog2 = lerp(0.05, 0.42, clamp((t - 3.86) / 2.05));
      barFill.style.width = (ti ? prog2 : prog1) * 100 + '%';
      ctl[2].classList.toggle('press', t > 3.58 && t < 3.98);

      animateWave(miniWave, t, 0);
      animateWave(wave, t, 2);
    };
  }

  Object.assign(window.LG, { createSearch, createActions, createNotifications, createPalette, createPlayer });
})();
