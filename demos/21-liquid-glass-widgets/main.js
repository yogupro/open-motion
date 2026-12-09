// 入口：缩放舞台、驱动统一的 8 秒时钟、处理播放控制。
// ?t=3.2 冻结在指定时刻（截图、逐帧对照用）；?preview 隐藏控制条（首页卡片用）。

window.LG = window.LG || {};

(function () {
  'use strict';
  const { LOOP, createSearch, createActions, createNotifications, createPalette, createPlayer, createWeather } = window.LG;

  const params = new URLSearchParams(location.search);
  if (params.has('preview')) document.body.classList.add('is-preview');

  const stage = document.querySelector('.stage');
  const cells = [...stage.children];
  const weather = createWeather(cells[4]);
  const renders = [
    createSearch(cells[0]),
    createActions(cells[1]),
    createNotifications(cells[2]),
    createPalette(cells[3], cells[3].querySelector('.halo')),
    weather.render,
    createPlayer(cells[5]),
  ];

  function fit() {
    const scale = Math.min(innerWidth / 1280, innerHeight / 1200);
    stage.style.setProperty('--scale', scale);
    weather.setScale(scale);
  }
  addEventListener('resize', fit);
  fit();

  // ---------- 时钟 ----------
  const timeEl = document.querySelector('.time');
  const btnPlay = document.querySelector('[data-act="play"]');
  const btnSlow = document.querySelector('[data-act="slow"]');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frozen = params.has('t') ? parseFloat(params.get('t')) : null;
  let speed = 1;
  let paused = frozen != null || reduced;
  let base = frozen ?? (reduced ? 3.6 : 0); // 暂停时的时间点
  let anchor = performance.now();

  const now = () => (paused ? base : base + ((performance.now() - anchor) / 1000) * speed);
  const wrap = (t) => ((t % LOOP) + LOOP) % LOOP;

  function setPaused(p) {
    base = now();
    anchor = performance.now();
    paused = p;
    btnPlay.textContent = p ? '播放' : '暂停';
    btnPlay.setAttribute('aria-pressed', String(p));
  }
  function setSpeed(s) {
    base = now();
    anchor = performance.now();
    speed = s;
    btnSlow.setAttribute('aria-pressed', String(s !== 1));
  }
  function replay() {
    base = 0;
    anchor = performance.now();
  }
  setPaused(paused);

  btnPlay.addEventListener('click', () => setPaused(!paused));
  btnSlow.addEventListener('click', () => setSpeed(speed === 1 ? 0.25 : 1));
  document.querySelector('[data-act="replay"]').addEventListener('click', replay);
  addEventListener('keydown', (e) => {
    if (e.key === ' ') { e.preventDefault(); setPaused(!paused); }
    else if (e.key === 'r' || e.key === 'R') replay();
    else if (e.key === 's' || e.key === 'S') setSpeed(speed === 1 ? 0.25 : 1);
    else if (paused && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      base = wrap(base + (e.key === 'ArrowRight' ? 1 : -1) / 60);
    }
  });

  function frame() {
    const t = wrap(now());
    for (const render of renders) render(t);
    timeEl.textContent = t.toFixed(2) + 's';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
