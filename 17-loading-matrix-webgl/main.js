import { WebGLVectorEngine } from './webgl-engine.js';
import { LOADERS } from './loaders.js';

const canvas = document.getElementById('gl-canvas');
const hudStats = document.getElementById('hud-stats');
const hudCaption = document.getElementById('hud-caption');
const capIndex = document.getElementById('cap-index');
const capName = document.getElementById('cap-name');
const capCat = document.getElementById('cap-cat');
const capHint = document.getElementById('cap-hint');
const inspectorBar = document.getElementById('inspector-bar');

const compareStage = document.getElementById('compare-stage');
const refVideo = document.getElementById('ref-video');
const refMeta = document.getElementById('ref-meta');
const slotWebgl = document.getElementById('slot-webgl');

const btn6x9 = document.getElementById('btn-6x9');
const btn9x6 = document.getElementById('btn-9x6');
const btnWave = document.getElementById('btn-wave');
const btnCoral = document.getElementById('btn-coral');
const btnWhite = document.getElementById('btn-white');
const btnCompare = document.getElementById('btn-compare');
const btnBloom = document.getElementById('btn-bloom');
const btnPause = document.getElementById('btn-pause');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnBack = document.getElementById('btn-back');
const btnToggleRef = document.getElementById('btn-toggle-ref');
const scrubRange = document.getElementById('scrub-range');
const scrubTime = document.getElementById('scrub-time');
const speedButtons = [...document.querySelectorAll('.speed-btn')];

const engine = new WebGLVectorEngine(canvas);

const state = {
  cols: 6,
  rows: 9,
  colorMode: 'wave', // 'wave' | 'coral' | 'white'
  bloom: true,
  paused: false,
  speed: 1.0,
  compareRef: false,
  hoverIdx: -1,
  activeIdx: -1,     // -1 = grid view, 0..53 = inspector view
  zoom: 0,
  time: 0,
  lastTs: 0,
  fpsFrames: 0,
  fpsAcc: 0,
  fps: 60,
  cells: [],
};

const isCompactEmbed = window.self !== window.top && window.innerWidth < 700;
if (isCompactEmbed) {
  document.querySelector('.hud-top').style.display = 'none';
}

function computeLayout() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  engine.resize(W, H);

  const topPad = isCompactEmbed ? 14 : 62;
  const botPad = isCompactEmbed ? 14 : 58;
  const sidePad = Math.max(16, Math.min(48, W * 0.04));

  const availW = Math.max(120, W - sidePad * 2);
  const availH = Math.max(120, H - topPad - botPad);

  // Match reference video 6x9 proportions (rowPitch / colPitch = 1.185)
  const rowAspect = state.cols === 6 ? 1.185 : 1.0;
  const colStep = Math.min(availW / state.cols, availH / (state.rows * rowAspect));
  const rowStep = colStep * rowAspect;
  const gridW = colStep * state.cols;
  const gridH = rowStep * state.rows;
  const startX = (W - gridW) * 0.5;
  const startY = topPad + (availH - gridH) * 0.5;

  state.cells = [];
  const iconRadius = colStep * 0.36;
  for (let i = 0; i < LOADERS.length; i++) {
    const col = i % state.cols;
    const row = Math.floor(i / state.cols);
    state.cells.push({
      cx: startX + (col + 0.5) * colStep,
      cy: startY + (row + 0.5) * rowStep,
      stepX: colStep,
      stepY: rowStep,
      radius: iconRadius,
      col,
      row,
    });
  }
}

function hitTestCell(clientX, clientY) {
  if (state.activeIdx >= 0) return state.activeIdx;
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < state.cells.length; i++) {
    const c = state.cells[i];
    const dx = Math.abs(clientX - c.cx);
    const dy = Math.abs(clientY - c.cy);
    if (dx <= c.stepX * 0.5 && dy <= c.stepY * 0.5) {
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
  }
  return best;
}

function syncRefVideo() {
  const showCompare = state.activeIdx >= 0 && state.compareRef;
  compareStage.hidden = !showCompare;
  btnCompare.classList.toggle('active', showCompare);
  btnToggleRef.classList.toggle('active', state.compareRef);

  if (!showCompare) {
    refVideo.pause();
    return;
  }

  const loader = LOADERS[state.activeIdx];
  const idStr = String(loader.id).padStart(2, '0');
  const row = Math.floor(state.activeIdx / 6) + 1;
  const col = (state.activeIdx % 6) + 1;
  refMeta.textContent = `R${row}C${col} · #${idStr} · 60fps`;

  const targetSrc = `./ref-clips/${idStr}.mp4`;
  if (refVideo.dataset.src !== targetSrc) {
    refVideo.dataset.src = targetSrc;
    refVideo.src = targetSrc;
    refVideo.currentTime = 0;
  }
  refVideo.playbackRate = state.speed;
  if (state.paused) {
    refVideo.pause();
  } else {
    refVideo.play().catch(() => {});
  }
}

function updateCaption() {
  const idx = state.activeIdx >= 0 ? state.activeIdx : state.hoverIdx;
  if (idx < 0 || isCompactEmbed) {
    hudCaption.classList.remove('visible');
    return;
  }
  const loader = LOADERS[idx];
  capIndex.textContent = `#${String(loader.id).padStart(2, '0')}`;
  capName.textContent = loader.name;
  capCat.textContent = loader.cat;
  capHint.textContent = state.activeIdx >= 0
    ? '←/→ 切换动效 · Space 暂停 · Esc 返回'
    : '点击放大查看';
  hudCaption.classList.add('visible');
}

function setActive(idx) {
  state.activeIdx = idx;
  inspectorBar.hidden = idx < 0;
  if (idx >= 0) {
    state.zoom = 1; // crisp instant transition when comparing side-by-side
  } else {
    state.zoom = 0;
  }
  syncRefVideo();
  updateCaption();
}

function setGrid(cols, rows) {
  state.cols = cols;
  state.rows = rows;
  btn6x9.classList.toggle('active', cols === 6);
  btn9x6.classList.toggle('active', cols === 9);
  if (state.activeIdx >= 0) setActive(-1);
  computeLayout();
}

function setColorMode(mode) {
  state.colorMode = mode;
  btnWave.classList.toggle('active', mode === 'wave');
  btnCoral.classList.toggle('active', mode === 'coral');
  btnWhite.classList.toggle('active', mode === 'white');
}

function setSpeed(spd) {
  state.speed = spd;
  for (const b of speedButtons) {
    b.classList.toggle('active', Number(b.dataset.speed) === spd);
  }
  refVideo.playbackRate = spd;
}

// Event bindings
btn6x9.addEventListener('click', () => setGrid(6, 9));
btn9x6.addEventListener('click', () => setGrid(9, 6));
btnWave.addEventListener('click', () => setColorMode('wave'));
btnCoral.addEventListener('click', () => setColorMode('coral'));
btnWhite.addEventListener('click', () => setColorMode('white'));

btnCompare.addEventListener('click', () => {
  if (state.activeIdx < 0) {
    state.compareRef = true;
    setActive(0);
  } else {
    state.compareRef = !state.compareRef;
    syncRefVideo();
  }
});

btnToggleRef.addEventListener('click', () => {
  state.compareRef = !state.compareRef;
  syncRefVideo();
});

for (const b of speedButtons) {
  b.addEventListener('click', () => setSpeed(Number(b.dataset.speed)));
}

btnBloom.addEventListener('click', () => {
  state.bloom = !state.bloom;
  btnBloom.classList.toggle('active', state.bloom);
  engine.bloomStrength = state.bloom ? 1.0 : 0.0;
});

btnPause.addEventListener('click', () => {
  state.paused = !state.paused;
  btnPause.classList.toggle('active', state.paused);
  btnPause.textContent = state.paused ? 'Resume' : 'Pause';
  if (state.activeIdx >= 0 && state.compareRef) {
    if (state.paused) refVideo.pause();
    else refVideo.play().catch(() => {});
  }
});

btnPrev.addEventListener('click', () => {
  if (state.activeIdx >= 0) setActive((state.activeIdx + LOADERS.length - 1) % LOADERS.length);
});
btnNext.addEventListener('click', () => {
  if (state.activeIdx >= 0) setActive((state.activeIdx + 1) % LOADERS.length);
});
btnBack.addEventListener('click', () => setActive(-1));

// Click on the ref video toggles synced pause/play
refVideo.addEventListener('click', () => btnPause.click());

// Timeline scrubber (syncs both refVideo & WebGL2 to exact second)
let isScrubbing = false;
function seekTo(sec) {
  const clamped = Math.max(0, Math.min(9.99, sec));
  state.time = clamped;
  if (refVideo.readyState >= 1) {
    refVideo.currentTime = clamped;
  } else {
    refVideo.dataset.pendingSeek = String(clamped);
  }
  scrubRange.value = clamped.toFixed(2);
  scrubTime.textContent = `${clamped.toFixed(2)}s`;
}

refVideo.addEventListener('loadedmetadata', () => {
  if (refVideo.dataset.pendingSeek != null) {
    const s = Number(refVideo.dataset.pendingSeek);
    delete refVideo.dataset.pendingSeek;
    if (Number.isFinite(s)) refVideo.currentTime = s;
  }
});

scrubRange.addEventListener('input', () => {
  isScrubbing = true;
  if (!state.paused) btnPause.click();
  seekTo(Number(scrubRange.value));
});
scrubRange.addEventListener('change', () => {
  isScrubbing = false;
});

canvas.addEventListener('pointermove', (e) => {
  const idx = hitTestCell(e.clientX, e.clientY);
  if (idx !== state.hoverIdx) {
    state.hoverIdx = idx;
    updateCaption();
  }
});

canvas.addEventListener('pointerleave', () => {
  state.hoverIdx = -1;
  updateCaption();
});

canvas.addEventListener('click', (e) => {
  if (state.activeIdx >= 0) {
    setActive(-1);
    return;
  }
  const idx = hitTestCell(e.clientX, e.clientY);
  if (idx >= 0) setActive(idx);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    btnPause.click();
  } else if (e.code === 'Escape' && state.activeIdx >= 0) {
    setActive(-1);
  } else if (e.code === 'ArrowRight' && state.activeIdx >= 0) {
    setActive((state.activeIdx + 1) % LOADERS.length);
  } else if (e.code === 'ArrowLeft' && state.activeIdx >= 0) {
    setActive((state.activeIdx + LOADERS.length - 1) % LOADERS.length);
  } else if (e.key === 'c' || e.key === 'C') {
    btnCompare.click();
  }
});

window.addEventListener('resize', computeLayout);

// Evaluate measured orange-pulse timeline (fast rise ~0.16s, smooth exponential decay ~0.25s)
function evalPulses(pulses, t) {
  const tm = ((t % 10.0) + 10.0) % 10.0;
  let best = 0;
  for (let i = 0; i < pulses.length; i++) {
    const d = tm - pulses[i];
    let v = 0;
    if (d >= -0.20 && d < 0) {
      const k = (d + 0.20) / 0.20;
      v = k * k;
    } else if (d >= 0 && d < 0.85) {
      v = Math.exp(-d / 0.25);
    }
    if (v > best) best = v;
  }
  return Math.min(1, best);
}

// Compute per-cell fiery orange energy wave (no mouse hover effect on animations)
function computeHeat(cell, idx, t) {
  if (state.colorMode === 'coral') return 0.95;
  if (state.colorMode === 'white') return 0.0;

  const loader = LOADERS[idx];
  if (loader && loader.pulses) {
    return evalPulses(loader.pulses, t);
  }

  const nx = cell.col / Math.max(1, state.cols - 1);
  const ny = cell.row / Math.max(1, state.rows - 1);
  const diag = nx * 0.58 + ny * 0.42;
  const period = 2.6;
  const wavePos = ((t / period) % 1.45) - 0.22;
  const delta = wavePos - diag;
  let pulse = 0;
  if (delta >= -0.14 && delta < 0) {
    const k = (delta + 0.14) / 0.14;
    pulse = k * k;
  } else if (delta >= 0 && delta < 0.36) {
    pulse = Math.exp(-delta * 6.8);
  }
  return Math.min(1, pulse * 1.05);
}

function frame(ts) {
  if (!state.lastTs) state.lastTs = ts;
  const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
  state.lastTs = ts;

  if (!state.paused) {
    state.time += dt * state.speed;
  }

  state.fpsFrames++;
  state.fpsAcc += dt;
  if (state.fpsAcc >= 0.5) {
    state.fps = Math.round(state.fpsFrames / state.fpsAcc);
    state.fpsFrames = 0;
    state.fpsAcc = 0;
    hudStats.textContent = `${state.cols}×${state.rows} · 1 ctx · ${state.fps}fps`;
  }

  const W = window.innerWidth;
  const H = window.innerHeight;
  const t = state.time;

  engine.beginFrame();

  if (state.activeIdx >= 0) {
    const idx = state.activeIdx;
    // Lock WebGL2 time directly to the reference clip's playback clock in compare mode!
    const drawT = (state.compareRef && refVideo.readyState >= 2) ? refVideo.currentTime : t;
    if (!isScrubbing) {
      const displayT = ((drawT % 10) + 10) % 10;
      scrubRange.value = displayT.toFixed(2);
      scrubTime.textContent = `${displayT.toFixed(2)}s`;
    }
    const cell = state.cells[idx];
    const heat = state.colorMode === 'white'
      ? 0.0
      : state.colorMode === 'coral'
        ? 0.95
        : computeHeat(cell, idx, drawT);

    // Energy wave pops each cell up ~1.163x around its center (measured on ref-clips/01.mp4!)
    const waveScale = state.colorMode === 'wave' ? (1.0 + 0.163 * heat) : 1.0;

    if (state.compareRef) {
      // Align WebGL2 animation directly inside the right side-by-side slot at 1:1 scale with the 112x112 ref clip
      const rect = slotWebgl.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const radius = Math.min(rect.width, rect.height) * 0.335 * waveScale;
      engine.setCell(cx, cy, radius, heat);
      LOADERS[idx].draw(engine, drawT);
    } else {
      const targetR = Math.min(W, H) * 0.24 * waveScale;
      engine.setCell(W * 0.5, H * 0.48, targetR, heat);
      engine.ring(0, 0, 1.18, 0.008, engine.color(0.2, 0.14));
      LOADERS[idx].draw(engine, drawT);
    }
  } else {
    for (let i = 0; i < LOADERS.length; i++) {
      const cell = state.cells[i];
      const heat = computeHeat(cell, i, t);
      const waveScale = state.colorMode === 'wave' ? (1.0 + 0.163 * heat) : 1.0;
      const scale = cell.radius * waveScale;

      engine.setCell(cell.cx, cell.cy, scale, heat);
      LOADERS[i].draw(engine, t);
    }
  }

  engine.endFrame();
  requestAnimationFrame(frame);
}

computeLayout();

// Optional URL query params: ?id=1&t=0.72 opens loader #id paused at timestamp t.
const urlParams = new URLSearchParams(window.location.search);
const paramId = Number(urlParams.get('id'));
const paramT = urlParams.has('t') ? Number(urlParams.get('t')) : null;
if (Number.isInteger(paramId) && paramId >= 1 && paramId <= LOADERS.length) {
  if (paramT !== null && Number.isFinite(paramT)) {
    state.paused = true;
    btnPause.classList.add('active');
    btnPause.textContent = 'Resume';
  }
  setActive(paramId - 1);
  if (paramT !== null && Number.isFinite(paramT)) {
    seekTo(paramT);
  }
}

fetch('./ref-clips/01.mp4', { method: 'HEAD' })
  .then(response => {
    if (!response.ok || !response.headers.get('content-type')?.startsWith('video/')) return;
    btnCompare.hidden = false;
    btnToggleRef.hidden = false;
    state.compareRef = true;
    syncRefVideo();
  })
  .catch(() => {});

requestAnimationFrame(frame);
