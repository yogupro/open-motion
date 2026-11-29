import { cards, drawFace, loadFaceAssets, messages, spinners } from './faces.js';
import { createOptics } from './optics.js';

const board = document.querySelector('.board');
const canvas = board.querySelector('.optics');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stacked = matchMedia('(max-width: 650px) and (orientation: portrait)');
const kinds = ['transfer','credits','toast','report'];
// Delay is relative to the simultaneous top-card press. Commit and end are
// local to each card so a single-card replay has the same optical timing.
const sequence = {
  transfer: { delay: 0, end: 2.85, commit: 1.09 },
  credits: { delay: 0, end: 3.40, commit: 121/60 },
  toast: { delay: 2, end: 148/60, commit: 49/60 },
  report: { delay: 164/60, end: 98/60, commit: 19/60 },
};

function smoothstep(start,end,value) {
  const u = Math.min(1,Math.max(0,(value-start)/(end-start)));
  return u*u*(3-2*u);
}

function place(element, card, box) {
  Object.assign(element.style, {
    left: box.x / card.width * 100 + '%', top: box.y / card.height * 100 + '%',
    width: box.width / card.width * 100 + '%', height: box.height / card.height * 100 + '%',
  });
}

function makeSpinner(panel, kind) {
  const ring = spinners[kind];
  if (!ring) return null;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  const diameter = 2*ring.r + ring.line*2;
  svg.setAttribute('viewBox', '0 0 ' + diameter + ' ' + diameter);
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('spinner');
  for (const isHead of [false,true]) {
    const arc = document.createElementNS(ns,'circle');
    arc.setAttribute('cx',diameter/2); arc.setAttribute('cy',diameter/2); arc.setAttribute('r',ring.r);
    arc.setAttribute('fill','none'); arc.setAttribute('stroke',isHead ? ring.color : ring.track);
    arc.setAttribute('stroke-width',ring.line);
    if (isHead) {
      arc.setAttribute('stroke-dasharray',ring.r*2.16 + ' ' + ring.r*4.13);
      arc.setAttribute('stroke-linecap','round');
    }
    svg.append(arc);
  }
  place(svg,cards[kind],{x:ring.x-diameter/2,y:ring.y-diameter/2,width:diameter,height:diameter});
  panel.append(svg);
  return svg;
}

const panels = kinds.map((kind,index) => {
  const host = board.querySelector('.'+kind);
  const action = host.querySelector('.action');
  place(action,cards[kind],cards[kind].action);
  const panel = {
    kind, index, host, action, screen: host.querySelector('.face'), status: host.querySelector('.status'),
    spinner: makeSpinner(host,kind), cached: {}, ratio: 0, rect: null,
    age: 0, running: false, firstVisit: true, visible: false, face: '', accessible: '',
  };
  action.addEventListener('click', () => start(panel));
  return panel;
});

let optics = null;
let raf = 0;
let previous = null;
let inView = true;
let ready = false;
let disposed = false;
function wake() {
  if (ready && !disposed && !document.hidden && inView && !raf) raf = requestAnimationFrame(frame);
}
function sleep() {
  cancelAnimationFrame(raf);
  raf = 0;
  previous = null;
}
function initOptics() {
  try { optics = createOptics(canvas); }
  catch (error) { console.error('Card optics could not initialize.',error); optics = null; }
}
function face(panel,state) {
  if (!panel.cached[state]) {
    const texture = document.createElement('canvas');
    drawFace(texture,panel.kind,state,panel.ratio);
    panel.cached[state] = texture;
  }
  return panel.cached[state];
}
function showFace(panel,state) {
  if (panel.face === state) return;
  const src = face(panel,state);
  panel.screen.width = src.width;
  panel.screen.height = src.height;
  panel.screen.getContext('2d').drawImage(src,0,0);
  panel.face = state;
}
function announce(panel,state) {
  if (state !== panel.accessible) {
    panel.status.textContent = messages[panel.kind][state];
    panel.host.dataset.state = state;
    panel.accessible = state;
  }
  const busy = panel.running && panel.age >= 0;
  const card = cards[panel.kind];
  let label = state === 'done' ? '重播' + card.label : card.startLabel;
  if (busy) label = state === 'pending' ? '正在充值' : '动效播放中';
  if (panel.action.getAttribute('aria-label') !== label) {
    panel.action.setAttribute('aria-label',label);
    panel.action.setAttribute('aria-disabled',String(busy));
  }
}
function spinnerVisibility(panel,opacity) {
  const spinner = panel.spinner;
  if (!spinner) return;
  spinner.toggleAttribute('hidden',opacity <= 0);
  if (opacity > 0) spinner.style.opacity = String(Math.min(opacity,1));
}
function renderPanel(panel) {
  const { kind,age } = panel;
  const time = sequence[kind];
  const busyCredit = kind === 'credits' && age >= 28/60 && age < time.commit;
  const state = age >= time.commit ? 'done' : busyCredit ? 'pending' : 'initial';
  showFace(panel,state);
  announce(panel,state);
  if (kind === 'credits') {
    const opacity = smoothstep(0.45,0.60,age)*(1-smoothstep(1.83,1.995,age));
    spinnerVisibility(panel,opacity);
  }
  if (kind === 'toast') spinnerVisibility(panel,1-smoothstep(0,0.15,age));
  if (!optics || reduced.matches || !panel.running || age < 0 || age >= time.end) return false;
  const buying = kind === 'credits' && age < 0.62;
  const from = kind === 'credits' && !buying ? 'pending' : 'initial';
  optics.draw(panel.index,cards[kind],panel.rect,face(panel,from),face(panel,buying ? 'pending' : 'done'),age);
  return true;
}
function frame(timestamp) {
  raf = 0;
  const dt = previous === null ? 0 : (timestamp-previous)/1000;
  previous = timestamp;
  optics?.clear();
  let animating = false;
  let drew = false;
  for (const panel of panels) {
    if (panel.running) {
      panel.age += dt;
      if (panel.age >= sequence[panel.kind].end) panel.running = false;
    }
    drew = renderPanel(panel) || drew;
    animating ||= panel.running;
  }
  canvas.hidden = !drew;
  if (animating) wake();
  else previous = null;
}

function start(panel, delay = 0, force = false) {
  if (!ready || (panel.running && panel.age >= 0 && !force)) return;
  panel.firstVisit = false;
  panel.age = reduced.matches ? sequence[panel.kind].end : -delay;
  panel.running = !reduced.matches;
  wake();
}
function reset(panel) {
  panel.age = -1;
  panel.firstVisit = true;
  panel.running = false;
}
function playAll() {
  for (const panel of panels) start(panel,0.32+sequence[panel.kind].delay,true);
}
function autoStart() {
  if (!ready || reduced.matches) return;
  for (const panel of panels) {
    if (panel.firstVisit && (!stacked.matches || panel.visible)) {
      start(panel,stacked.matches ? 0.7 : 0.75+sequence[panel.kind].delay);
    }
  }
}
function resize() {
  if (!ready) return;
  const box = board.getBoundingClientRect();
  const dpr = Math.min(2,window.devicePixelRatio || 1);
  const width = Math.max(1,Math.round(box.width*dpr));
  const height = Math.max(1,Math.round(box.height*dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    optics?.releaseTextures();
  }
  for (const panel of panels) {
    const area = panel.host.getBoundingClientRect();
    panel.rect = {
      x: Math.round((area.left-box.left)*dpr), y: Math.round((area.top-box.top)*dpr),
      w: Math.round(area.width*dpr), h: Math.round(area.height*dpr),
    };
    const ratio = Math.max(0.75, Math.min(2,panel.rect.w/cards[panel.kind].width));
    if (panel.ratio !== ratio) {
      panel.ratio = ratio;
      panel.cached = {};
      panel.face = '';
    }
    showFace(panel,panel.age >= sequence[panel.kind].commit ? 'done' : 'initial');
  }
  wake();
}

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  optics = null;
  canvas.hidden = true;
  wake();
});
canvas.addEventListener('webglcontextrestored', () => { initOptics(); wake(); });
const sizeObserver = new ResizeObserver(resize);
sizeObserver.observe(board);
const visibility = new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  if (inView) { autoStart(); wake(); } else sleep();
});
visibility.observe(board);
const cardVisibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const panel = panels.find(p => p.host === entry.target);
    panel.visible = entry.isIntersecting;
  }
  autoStart();
},{ threshold: 0.15 });
for (const panel of panels) { reset(panel); cardVisibility.observe(panel.host); }
document.querySelector('.replay').addEventListener('click',playAll);
document.addEventListener('keydown',event => {
  if (event.key.toLowerCase() === 'r' && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) playAll();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); else wake(); });
reduced.addEventListener('change',() => {
  if (reduced.matches) {
    for (const panel of panels) {
      if (panel.running && panel.age >= 0) panel.age = sequence[panel.kind].end;
      panel.running = false;
    }
  } else autoStart();
  wake();
});
window.addEventListener('pagehide',event => {
  sleep();
  if (event.persisted) return;
  disposed = true;
  sizeObserver.disconnect(); visibility.disconnect(); cardVisibility.disconnect();
  optics?.destroy();
});
window.addEventListener('pageshow',() => { if (ready) { resize(); wake(); } });

await loadFaceAssets();
if (!disposed) {
  initOptics();
  ready = true;
  resize();
  autoStart();
  wake();
}
