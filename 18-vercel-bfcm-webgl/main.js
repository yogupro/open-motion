// Main controller powered by GSAP 3 + ScrollTrigger + Lenis smooth scrolling.
// Every 3D scene channel is pixel-locked by ScrollTrigger to its own real flowing DOM section.
// Zero mouse-hover camera tilt; authentic 40s Vercel BFCM 2026 choreography.

import { BFCMSceneEngine } from './scenes.js';
import { clamp, smoothstep } from './gl-core.js';

const params = new URLSearchParams(window.location.search);
const IS_PREVIEW = params.has('preview');

const CHAPTERS = [
  { id: 'hero',     label: 'Global Map',       target: '#sec-hero',      align: 'top' },
  { id: 'sanjose',  label: 'San Jose · SFO1',  target: '#sec-sanjose',   align: 'center' },
  { id: 'river',    label: 'Total Requests',   target: '#sec-river',     align: 'center' },
  { id: 'split',    label: 'Traffic Split',    target: '#sec-split',     align: 'center' },
  { id: 'firewall', label: 'Firewall Shield',  target: '#sec-firewall',  align: 'center' },
  { id: 'cache',    label: 'Edge Cache',       target: '#sec-cache',     align: 'center' },
  { id: 'inside',   label: 'Inside BFCM 26',   target: '#sec-inside',    align: 'center' },
  { id: 'street',   label: 'Retail Boulevard', target: '#sec-city',      offsetFrac: 0.25 },
  { id: 'skyline',  label: 'City Skyline',     target: '#sec-city',      offsetFrac: 0.80 },
  { id: 'leaders',  label: 'Retail Leaders',   target: '#leaders-section', align: 'bottom' },
];

// =========================================================================
// Subtle Optional Ambient Web Audio Synthesizer (user-gesture gated)
// =========================================================================
class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.active = false;
  }

  toggle() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;

      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 320;
      this.filter.Q.value = 1.2;

      const freqs = [73.42, 110.0, 164.81, 185.0];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx < 2 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (idx - 1.5) * 4;
        g.gain.value = idx < 2 ? 0.22 : 0.07;
        osc.connect(g);
        g.connect(this.filter);
        osc.start();
      });

      this.filter.connect(this.master);
      this.master.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') this.ctx.resume();

    this.active = !this.active;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.active ? 0.14 : 0.0001, now, 0.35);
    return this.active;
  }

  updateFromChannels(ch) {
    if (!this.active || !this.filter || !this.ctx) return;
    const warpEnergy = smoothstep(0.05, 0.25, ch.warp) * (1 - smoothstep(0.75, 0.95, ch.warp));
    const fwEnergy = smoothstep(0.46, 0.58, ch.streamSpan) * (1 - smoothstep(0.68, 0.78, ch.streamSpan));
    const cutoff = 260 + warpEnergy * 880 + fwEnergy * 340 + ch.city * 220;
    this.filter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.12);
  }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

// =========================================================================
// Main Bootstrap (GSAP 3 + ScrollTrigger + Lenis)
// =========================================================================
function init() {
  if (IS_PREVIEW) document.body.classList.add('is-preview');

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const Lenis = window.Lenis;
  gsap.registerPlugin(ScrollTrigger);

  const canvas = document.getElementById('gl-canvas');
  const fallbackEl = document.getElementById('webgl-fallback');

  let engine = null;
  try {
    engine = new BFCMSceneEngine(canvas);
  } catch (err) {
    console.warn('WebGL2 initialization failed:', err);
    fallbackEl.hidden = false;
  }

  const nums = {
    heroReq:    document.getElementById('num-hero-requests'),
    riverReq:   document.getElementById('num-river-requests'),
    sjCity:     document.getElementById('num-sj-city'),
    sjUs:       document.getElementById('num-sj-us'),
    sjAmericas: document.getElementById('num-sj-americas'),
    rps:        document.getElementById('num-rps'),
    fn:         document.getElementById('num-fn'),
    ai:         document.getElementById('num-ai'),
    sHumans:    document.getElementById('num-s-humans'),
    sAgents:    document.getElementById('num-s-agents'),
    sCrawlers:  document.getElementById('num-s-crawlers'),
    sBots:      document.getElementById('num-s-bots'),
    sUnclass:   document.getElementById('num-s-unclass'),
    firewall:   document.getElementById('num-firewall'),
    cache:      document.getElementById('num-cache'),
    deploys:    document.getElementById('num-deploys'),
    dps:        document.getElementById('num-dps'),
  };

  const btnAudio        = document.getElementById('btn-audio');
  const btnTour         = document.getElementById('btn-tour');
  const btnShare        = document.getElementById('btn-share');
  const btnLivestream   = document.getElementById('btn-livestream');
  const btnSaveSpot     = document.getElementById('btn-save-spot');
  const btnMeetLeaders  = document.getElementById('btn-meet-leaders');
  const btnExpert       = document.getElementById('btn-expert');
  const btnOnboardAgent = document.getElementById('btn-onboard-agent');
  const agentLabel      = document.getElementById('agent-label');
  const brandTop        = document.getElementById('brand-top');
  const chapterRail     = document.getElementById('chapter-rail');
  const toastEl         = document.getElementById('toast');

  const rsvpModal  = document.getElementById('rsvp-modal');
  const rsvpClose  = document.getElementById('rsvp-close');
  const rsvpForm   = document.getElementById('rsvp-form');
  const rsvpEmail  = document.getElementById('rsvp-email');
  const rsvpStatus = document.getElementById('rsvp-status');

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-shown'), 2200);
  }

  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // =========================================================================
  // 1. Lenis Smooth Scrolling Instance
  // =========================================================================
  const lenis = new Lenis({
    lerp: reducedMotion ? 1 : 0.085,
    smoothWheel: !reducedMotion,
    wheelMultiplier: 0.92,
    touchMultiplier: 1.35,
  });

  lenis.on('scroll', ScrollTrigger.update);

  // =========================================================================
  // 2. DOM-Locked GSAP ScrollTrigger Channels (1:1 Lockstep with Real Scroll!)
  // =========================================================================
  const ch = {
    global:     0,
    earthToSJ:  0,
    streamSpan: 0,
    warp:       0,
    city:       0,
  };

  // Global 0..1 progress
  ScrollTrigger.create({
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => { ch.global = self.progress; },
  });

  // Channels 1 & 2 Unified: Hero World Map -> Single Logarithmic 3D Dive & Pitch ->
  // Co-Registered US/San Jose Network -> Horizon Flip & Clockwise Roll Exit (ZERO seam cut!)
  ScrollTrigger.create({
    trigger: '#sec-hero',
    endTrigger: '#sec-sanjose',
    start: 'top top',
    end: 'bottom 34%',
    scrub: true,
    onUpdate: (self) => { ch.earthToSJ = self.progress; },
  });

  // Hero Text In-Place Fadeout (matches REF 2.9s-3.4s: counter fades first, title right after — never drags over map!)
  const heroInner   = document.querySelector('.hero-inner');
  const heroTitle   = document.querySelector('.hero-title');
  const heroCounter = document.querySelector('.hero-counter-block');

  const heroTl = gsap.timeline({
    scrollTrigger: {
      trigger: '#sec-hero',
      endTrigger: '#sec-sanjose',
      start: 'top top',
      end: 'bottom 34%',
      scrub: true,
    },
  });
  heroTl.to(heroCounter, { opacity: 0, y: -24, duration: 0.11, ease: 'power2.in' }, 0.02);
  heroTl.to(heroTitle,   { opacity: 0, y: -32, duration: 0.15, ease: 'power2.in' }, 0.04);
  heroTl.to(heroInner,   { autoAlpha: 0, duration: 0.02 }, 0.20);
  heroTl.to({},          { duration: 0.78 }, 0.22); // Pad timeline to full 1.00 normalized span!

  // Pinned San Jose Bottom-Left HUD locked to the EXACT same unified earthToSJ progress (e = 0..1)!
  const sjOverlay = document.getElementById('ov-sanjose');
  const sjTitle   = document.getElementById('sj-title');
  const sjSub     = document.getElementById('sj-sub');
  const sjLabel   = document.getElementById('sj-label');
  const sjMetrics = document.getElementById('sj-metrics');

  gsap.set(sjOverlay, { autoAlpha: 0 });
  gsap.set([sjTitle, sjSub, sjLabel, sjMetrics], { opacity: 0, y: 20 });

  const sjTl = gsap.timeline({
    scrollTrigger: {
      trigger: '#sec-hero',
      endTrigger: '#sec-sanjose',
      start: 'top top',
      end: 'bottom 34%',
      scrub: true,
    },
  });
  // Stagger-reveals right as coarse world dots finish sweeping off-right (e = 0.41 -> 0.52 = REF 3.9s-4.35s!)
  sjTl.to(sjOverlay, { autoAlpha: 1, duration: 0.02 }, 0.40);
  sjTl.to(sjTitle,   { opacity: 1, y: 0, duration: 0.05, ease: 'power2.out' }, 0.41);
  sjTl.to(sjSub,     { opacity: 1, y: 0, duration: 0.05, ease: 'power2.out' }, 0.44);
  sjTl.to(sjLabel,   { opacity: 1, y: 0, duration: 0.05, ease: 'power2.out' }, 0.47);
  sjTl.to(sjMetrics, { opacity: 1, y: 0, duration: 0.06, ease: 'power2.out' }, 0.49);
  // Cleanly fades out BEFORE horizon flip & BEFORE River text enters from bottom!
  sjTl.to(sjOverlay, { autoAlpha: 0, y: -18, duration: 0.08, ease: 'power2.in' }, 0.66);
  sjTl.to({},        { duration: 0.26 }, 0.74); // Pad timeline to full 1.00 normalized span!

  // Channel 3: Continuous Vertical Particle World (River -> 5-Split -> Firewall -> Cache -> Vortex Portal!)
  // Seam 2 welded: enters cleanly AFTER San Jose finishes flipping overhead!
  // Seam 3 welded: Cache clears completely off top, then lone river funnels into vortex portal right before Warp Burst!
  ScrollTrigger.create({
    trigger: '#sec-river',
    endTrigger: '#sec-cache',
    start: 'top 76%',
    end: 'bottom -26%',
    scrub: true,
    onUpdate: (self) => { ch.streamSpan = self.progress; },
  });

  // Channel 4: 22.4s Entry Burst -> Curved Cylindrical Tunnel -> Forward Exit Clear-Out -> Single Portal Orb
  // Seam 3 welded: starts ONLY after Cache text & orbs have scrolled cleanly off top!
  ScrollTrigger.create({
    trigger: '#sec-inside',
    start: 'top 38%',
    end: 'bottom 2%',
    scrub: true,
    onUpdate: (self) => { ch.warp = self.progress; },
  });

  // Channel 5: Seamless Orb-to-Boulevard Staggered Emergence -> High-Speed Flythrough -> UA Flyover -> Skyline
  // Seam 4 welded: starts right as Tunnel Exit Orb peaks (wp ~ 0.94)!
  ScrollTrigger.create({
    trigger: '#sec-city',
    endTrigger: '#editorial-band',
    start: 'top 14%',
    end: 'top -32%',
    scrub: true,
    onUpdate: (self) => { ch.city = self.progress; },
  });

  // =========================================================================
  // 3. Chapter Navigation Rail & GSAP-Driven 40s Auto-Tour
  // =========================================================================
  function getMaxScroll() {
    return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }

  function getChapterScrollY(spec) {
    const el = document.querySelector(spec.target);
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    const h = el.offsetHeight;
    if (spec.align === 'top') return 0;
    if (spec.align === 'bottom') return getMaxScroll();
    if (typeof spec.offsetFrac === 'number') {
      return clamp(top + h * spec.offsetFrac - window.innerHeight * 0.5, 0, getMaxScroll());
    }
    return clamp(top + h * 0.5 - window.innerHeight * 0.5, 0, getMaxScroll());
  }

  const chapterDots = CHAPTERS.map((spec) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chapter-dot';
    b.dataset.label = spec.label;
    b.setAttribute('aria-label', `Jump to ${spec.label}`);
    b.addEventListener('click', () => {
      stopTour();
      lenis.scrollTo(getChapterScrollY(spec), {
        immediate: reducedMotion,
        duration: reducedMotion ? 0 : 1.25,
      });
    });
    chapterRail.appendChild(b);
    return b;
  });

  let tourTween = null;
  let tourActive = false;
  const TOUR_DURATION = 40.0;
  let previewWait = IS_PREVIEW ? 1.8 : 0;

  function setTour(active) {
    if (tourTween) {
      tourTween.kill();
      tourTween = null;
    }
    tourActive = active;
    btnTour.setAttribute('aria-pressed', String(active));

    if (active && !reducedMotion) {
      const startP = ch.global > 0.96 ? 0 : ch.global;
      const proxy = { p: startP };
      const remDur = Math.max(0.5, (1 - startP) * TOUR_DURATION);
      tourTween = gsap.to(proxy, {
        p: 1,
        duration: remDur,
        ease: 'none',
        onUpdate: () => {
          lenis.scrollTo(proxy.p * getMaxScroll(), { immediate: true });
        },
        onComplete: () => {
          if (IS_PREVIEW) {
            lenis.scrollTo(0, { immediate: true });
            setTour(true);
          } else {
            setTour(false);
          }
        },
      });
    }
  }

  function stopTour() {
    if (tourActive) setTour(false);
  }

  mqReduce.addEventListener('change', (e) => {
    reducedMotion = e.matches;
    if (reducedMotion) stopTour();
  });

  window.addEventListener('wheel', stopTour, { passive: true });
  window.addEventListener('touchstart', stopTour, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'Escape' && !rsvpModal.hidden) {
      rsvpModal.hidden = true;
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      setTour(!tourActive);
      showToast(tourActive ? 'Auto-tour playing (scroll to take control)' : 'Auto-tour paused');
    }
  });

  // Navbar & CTA Actions
  const audio = new AmbientAudio();
  btnAudio.addEventListener('click', () => {
    const on = audio.toggle();
    btnAudio.setAttribute('aria-pressed', String(on));
    showToast(on ? 'Ambient soundscape enabled' : 'Ambient soundscape muted');
  });

  btnTour.addEventListener('click', () => {
    setTour(!tourActive);
    showToast(tourActive ? 'Cinematic 40s auto-tour started' : 'Auto-tour paused');
  });

  btnShare.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Link copied to clipboard');
    } catch {
      showToast('Ready to share BFCM 26');
    }
  });

  brandTop.addEventListener('click', (e) => {
    e.preventDefault();
    stopTour();
    lenis.scrollTo(0, { duration: reducedMotion ? 0 : 1.1 });
  });

  function openModal(titleText = 'Inside BFCM 2026') {
    document.getElementById('rsvp-title').textContent = titleText;
    rsvpStatus.textContent = '';
    rsvpModal.hidden = false;
    setTimeout(() => rsvpEmail.focus(), 40);
  }

  btnLivestream.addEventListener('click', () => openModal('Inside BFCM 2026'));
  btnSaveSpot.addEventListener('click', () => openModal('Save your spot — Dec 10'));
  btnExpert.addEventListener('click', () => openModal('Talk to a Vercel Retail Expert'));
  btnMeetLeaders.addEventListener('click', () => {
    stopTour();
    lenis.scrollTo('#leaders-section', { duration: reducedMotion ? 0 : 1.1 });
  });

  rsvpClose.addEventListener('click', () => { rsvpModal.hidden = true; });
  rsvpModal.addEventListener('click', (e) => {
    if (e.target === rsvpModal) rsvpModal.hidden = true;
  });
  rsvpForm.addEventListener('submit', (e) => {
    e.preventDefault();
    rsvpStatus.textContent = `Spot reserved for ${rsvpEmail.value}. See you on December 10.`;
    rsvpEmail.value = '';
  });

  let copyResetTimer = null;
  btnOnboardAgent.addEventListener('click', async () => {
    const cmd = 'npx vercel@latest init ecommerce-bfcm --agent';
    try { await navigator.clipboard.writeText(cmd); } catch { /* ignore */ }
    agentLabel.textContent = 'Copied prompt';
    showToast('Copied agent onboarding command');
    clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      agentLabel.textContent = 'Onboard your agent';
    }, 1800);
  });

  const ro = new ResizeObserver(() => {
    if (engine) {
      engine.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    }
    ScrollTrigger.refresh();
  });
  ro.observe(document.documentElement);
  if (engine) {
    engine.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  }

  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      if (engine) engine.destroy();
      engine = new BFCMSceneEngine(canvas);
      engine.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    } catch (err) {
      console.warn('WebGL2 restore failed:', err);
    }
  });

  // Live telemetry baseline
  const telemetry = {
    requests: 38848947835,
    firewall: 754227662,
    cache: 19258559650,
    deploys: 5071457,
    lastSlowTick: 0,
  };
  const intFmt = new Intl.NumberFormat('en-US');

  function updateTelemetry(dt, nowSec) {
    telemetry.requests += Math.round((868000 + Math.sin(nowSec * 1.7) * 14000) * dt);
    telemetry.firewall += Math.round((11500 + Math.cos(nowSec * 2.1) * 420) * dt);
    telemetry.cache    += Math.round((435500 + Math.sin(nowSec * 1.3) * 6500) * dt);
    telemetry.deploys  += Math.round((139 + Math.sin(nowSec * 2.5) * 4) * dt);

    const reqStr = intFmt.format(telemetry.requests);
    nums.heroReq.textContent  = reqStr;
    nums.riverReq.textContent = reqStr;
    nums.firewall.textContent = intFmt.format(telemetry.firewall);
    nums.cache.textContent    = intFmt.format(telemetry.cache);
    nums.deploys.textContent  = intFmt.format(telemetry.deploys);

    if (nowSec - telemetry.lastSlowTick > 0.55) {
      telemetry.lastSlowTick = nowSec;
      const w1 = Math.sin(nowSec * 1.9);
      const w2 = Math.cos(nowSec * 1.3);
      nums.sjCity.textContent     = intFmt.format(624 + Math.round(w1 * 9));
      nums.sjUs.textContent       = intFmt.format(121550 + Math.round(w2 * 480));
      nums.sjAmericas.textContent = intFmt.format(198355 + Math.round(w1 * 720));
      nums.rps.textContent        = `${871 + Math.round(w1 * 4)}K`;
      nums.fn.textContent         = `${670 + Math.round(w2 * 3)}K`;
      nums.ai.textContent         = `${(2.68 + w1 * 0.03).toFixed(2)}K`;
      nums.sHumans.textContent    = `${intFmt.format(394368 + Math.round(w1 * 1120))}/s`;
      nums.sAgents.textContent    = `${intFmt.format(24155 + Math.round(w2 * 180))}/s`;
      nums.sCrawlers.textContent  = `${intFmt.format(28641 + Math.round(w1 * 210))}/s`;
      nums.sBots.textContent      = `${intFmt.format(327666 + Math.round(w2 * 960))}/s`;
      nums.sUnclass.textContent   = `${intFmt.format(95849 + Math.round(w1 * 340))}/s`;
      nums.dps.textContent        = String(139 + Math.round(w2 * 3));
    }
  }

  function updateChapterRail() {
    const sy = window.scrollY;
    let activeIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < CHAPTERS.length; i++) {
      const d = Math.abs(sy - getChapterScrollY(CHAPTERS[i]));
      if (d < bestDist) {
        bestDist = d;
        activeIdx = i;
      }
    }
    chapterDots.forEach((dot, i) => dot.classList.toggle('is-active', i === activeIdx));
  }

  // Programmatic seek helper (accepts global progress p in [0,1] or exact pixel scrollY)
  let elapsed = 0;
  function seekImmediate(p) {
    stopTour();
    const targetY = clamp(p, 0, 1) * getMaxScroll();
    lenis.scrollTo(targetY, { immediate: true, force: true });
    window.scrollTo(0, targetY);
    ScrollTrigger.update();
    updateChapterRail();
    if (engine) engine.render(ch, elapsed);
  }

  const initialP = parseFloat(params.get('p'));
  if (!Number.isNaN(initialP)) {
    seekImmediate(initialP);
  }

  window.__BFCM__ = {
    seek: seekImmediate,
    seekChapter: (idx) => {
      stopTour();
      const y = getChapterScrollY(CHAPTERS[idx]);
      lenis.scrollTo(y, { immediate: true, force: true });
      window.scrollTo(0, y);
      ScrollTrigger.update();
      updateChapterRail();
      if (engine) engine.render(ch, elapsed);
    },
    getChannels: () => ({ ...ch }),
    toggleTour: () => setTour(!tourActive),
    stack: { gsap: gsap.version, lenis: true, scrollTrigger: true },
  };

  // =========================================================================
  // 4. Unified GSAP Ticker driving Lenis + Telemetry + WebGL2 Renderer
  // =========================================================================
  let lastSec = gsap.ticker.time;

  function onTick(timeSec) {
    if (document.hidden) {
      lastSec = timeSec;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, timeSec - lastSec));
    lastSec = timeSec;
    elapsed += reducedMotion ? 0 : dt;

    lenis.raf(timeSec * 1000);

    if (IS_PREVIEW && !reducedMotion && !tourActive) {
      if (previewWait > 0) {
        previewWait -= dt;
      } else {
        setTour(true);
      }
    }

    updateChapterRail();
    if (!reducedMotion) updateTelemetry(dt, elapsed);
    audio.updateFromChannels(ch);

    if (engine) {
      engine.render(ch, elapsed);
    }
  }

  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(onTick);
  ScrollTrigger.refresh();

  window.addEventListener('beforeunload', () => {
    gsap.ticker.remove(onTick);
    lenis.destroy();
    ScrollTrigger.getAll().forEach((st) => st.kill());
    ro.disconnect();
    audio.destroy();
    if (engine) engine.destroy();
  });
}

init();
