/**
 * Engine-first controller for the Run Cadence & Elevation Telemetry dashboard.
 *
 * Manages:
 * - Frame-rate-independent simulation clock (20x run speed, loop at 40:00)
 * - 1x real-time footstrike metronome synced to live SPM (crisp scale + blue pulse)
 * - Two-edge analytical damped spring for the KM / MI elastic pill thumb
 * - Direct pointer scrubbing on the timeline chart + keyboard controls
 * - Production guardrails: prefers-reduced-motion, visibilitychange pause,
 *   ResizeObserver scaling, and zero-reflow RAF loop
 */

import {
  DURATION_MIN,
  DURATION_SEC,
  INITIAL_TIME_SEC,
  PLAYBACK_SPEED,
  PLOT_WIDTH,
  createRunSimulation,
} from './simulation.js';
import { createTelemetryChart } from './chart.js';

const KM_TO_MI = 0.621371;
const M_TO_FT = 3.28084;

const STEP_REST_RGB = [56, 56, 56]; // #383838
const STEP_PEAK_RGB = [70, 123, 230]; // #467be6
const STEP_DECAY_TAU = 0.115; // seconds (~320ms smooth exponential decay)

// Analytical closed-form damped spring (exact, frame-rate independent)
function stepSpring(state, target, omega, zeta, dt) {
  const u0 = state.x - target;
  const v0 = state.v;
  if (Math.abs(u0) < 1e-4 && Math.abs(v0) < 1e-4) {
    state.x = target;
    state.v = 0;
    return true;
  }
  if (zeta < 0.9995) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const A = u0;
    const B = (v0 + zeta * omega * u0) / wd;
    state.x = target + decay * (A * cos + B * sin);
    state.v = decay * ((wd * B - zeta * omega * A) * cos - (wd * A + zeta * omega * B) * sin);
  } else {
    const decay = Math.exp(-omega * dt);
    const A = u0;
    const B = v0 + omega * u0;
    state.x = target + decay * (A + B * dt);
    state.v = decay * (B - omega * (A + B * dt));
  }
  return Math.abs(state.x - target) < 1e-3 && Math.abs(state.v) < 1e-3;
}

function formatClock(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function formatPace(minPerUnit) {
  const totalSec = Math.max(1, Math.round(minPerUnit * 60));
  const mm = Math.floor(totalSec / 60);
  const ss = totalSec % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

function formatInt(n) {
  return Math.round(n).toLocaleString('en-US');
}

function init() {
  const viewport = document.getElementById('viewport');
  const canvas = document.getElementById('telemetry-canvas');
  const chartStage = document.getElementById('chart-stage');
  const unitPill = document.getElementById('unit-pill');
  const pillThumb = document.getElementById('pill-thumb');
  const btnKm = document.getElementById('btn-km');
  const btnMi = document.getElementById('btn-mi');

  const elClock = document.getElementById('clock-elapsed');
  const elCallout = document.getElementById('callout');
  const elCalloutSpm = document.getElementById('callout-spm');
  const elCalloutGrade = document.getElementById('callout-grade');
  const elCalloutGradeText = document.getElementById('callout-grade-text');
  const elElevGain = document.getElementById('elev-gain');
  const elElevLoss = document.getElementById('elev-loss');

  const elValPace = document.getElementById('val-pace');
  const elUnitPace = document.getElementById('unit-pace');
  const elSubPace = document.getElementById('sub-pace');
  const elValSpeed = document.getElementById('val-speed');
  const elUnitSpeed = document.getElementById('unit-speed');
  const elSubSpeed = document.getElementById('sub-speed');
  const elValBurn = document.getElementById('val-burn');
  const elSubBurn = document.getElementById('sub-burn');
  const elValSteps = document.getElementById('val-steps');
  const elSubSteps = document.getElementById('sub-steps');
  const elStepDot = document.getElementById('step-dot');

  const params = new URLSearchParams(window.location.search);
  const initialSec = params.has('t')
    ? Math.max(0, Math.min(DURATION_SEC, Number(params.get('t')) || INITIAL_TIME_SEC))
    : INITIAL_TIME_SEC;
  const initialUnit = params.get('unit') === 'mi' ? 'mi' : 'km';
  const startPaused = params.get('paused') === '1';

  const sim = createRunSimulation();
  const chart = createTelemetryChart(canvas, sim);

  // Reduced motion preference
  const reduceMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reduceMedia.matches;

  // Core simulation & interaction state
  let simTimeSec = initialSec;
  let unit = initialUnit;
  let paused = startPaused || reducedMotion;
  let scrubbing = false;
  let scrubPointerId = null;
  let chartRectCache = null;

  // Live 1x footstrike metronome state
  let stepPhase = 0;
  let stepPulse = 0;

  // Two-edge elastic pill thumb geometry (in logical px relative to pill inner box: width 90px - 4px padding = 86px)
  // Left slot: [2..45], Right slot: [45..88]
  const PILL_INSET = 2;
  const PILL_HALF = 43;
  const thumbLeft = { x: unit === 'km' ? PILL_INSET : PILL_INSET + PILL_HALF, v: 0 };
  const thumbRight = { x: unit === 'km' ? PILL_INSET + PILL_HALF : PILL_INSET + PILL_HALF * 2, v: 0 };
  let pillSettled = true;
  let pillDir = unit === 'km' ? -1 : 1; // -1 moving left (to KM), +1 moving right (to MI)

  // Responsive uniform scale --s
  let currentScale = 1;
  function updateScale() {
    const w = viewport.clientWidth || window.innerWidth;
    const h = viewport.clientHeight || window.innerHeight;
    // Exact 1.0 at 720x720 (and 3.0 at 2160x2160); fills 16:10 gallery cards cleanly without clipping
    currentScale = Math.min(w / 720, h / 520);
    document.documentElement.style.setProperty('--s', currentScale.toFixed(6));
    chart.resize();
    chartRectCache = chartStage.getBoundingClientRect();
    applyPillThumb();
  }

  function applyPillThumb() {
    const l = thumbLeft.x * currentScale;
    const w = Math.max(24, thumbRight.x - thumbLeft.x) * currentScale;
    pillThumb.style.transform = `translate3d(${l.toFixed(2)}px, 0, 0)`;
    pillThumb.style.width = `${w.toFixed(2)}px`;
  }

  function setUnit(nextUnit, immediate = false) {
    if (nextUnit !== 'km' && nextUnit !== 'mi') return;
    if (nextUnit === unit && !immediate) return;
    pillDir = nextUnit === 'mi' ? 1 : -1;
    unit = nextUnit;

    const isKm = unit === 'km';
    btnKm.classList.toggle('is-active', isKm);
    btnMi.classList.toggle('is-active', !isKm);
    btnKm.setAttribute('aria-checked', String(isKm));
    btnMi.setAttribute('aria-checked', String(!isKm));

    const targetL = isKm ? PILL_INSET : PILL_INSET + PILL_HALF;
    const targetR = targetL + PILL_HALF;
    if (immediate || reducedMotion) {
      thumbLeft.x = targetL;
      thumbLeft.v = 0;
      thumbRight.x = targetR;
      thumbRight.v = 0;
      pillSettled = true;
      applyPillThumb();
    } else {
      pillSettled = false;
      wake();
    }
    syncDom(sim.sampleAt(simTimeSec));
  }

  // Track last written strings to skip redundant DOM mutations
  let lastClockStr = '';
  let lastSpmStr = '';
  let lastGradeStr = '';
  let lastCalloutKey = '';
  let lastElevGainStr = '';
  let lastElevLossStr = '';
  let lastPaceStr = '';
  let lastPaceUnit = '';
  let lastPaceSub = '';
  let lastSpeedStr = '';
  let lastSpeedUnit = '';
  let lastSpeedSub = '';
  let lastBurnStr = '';
  let lastBurnSub = '';
  let lastStepsStr = '';
  let lastStepsSub = '';
  let lastAriaMin = -1;

  function syncDom(state) {
    const isKm = unit === 'km';

    // Top clock
    const clockStr = formatClock(state.timeSec);
    if (clockStr !== lastClockStr) {
      elClock.textContent = clockStr;
      lastClockStr = clockStr;
    }

    // Callout SPM + terrain grade (shows when |grade| >= 1.5%, rounded to integer %)
    const spmInt = Math.round(state.spm);
    const spmStr = `${spmInt} 步/分`;
    if (spmStr !== lastSpmStr) {
      elCalloutSpm.textContent = spmStr;
      lastSpmStr = spmStr;
    }

    const gradeRounded = Math.round(Math.abs(state.gradePct));
    let gradeStr = '';
    if (state.gradePct >= 1.5 && gradeRounded >= 2) {
      gradeStr = `上坡 ${gradeRounded}%`;
    } else if (state.gradePct <= -1.5 && gradeRounded >= 2) {
      gradeStr = `下坡 ${gradeRounded}%`;
    }
    if (gradeStr !== lastGradeStr) {
      if (gradeStr) {
        elCalloutGradeText.textContent = gradeStr;
        elCalloutGrade.hidden = false;
      } else {
        elCalloutGrade.hidden = true;
      }
      lastGradeStr = gradeStr;
    }

    // Position callout to the right of hairline for progress < 0.5 (before 20:00),
    // flipping cleanly to the left of hairline at progress >= 0.5 (20:00 onward)
    const snappedHeadX = Math.round(state.progress * PLOT_WIDTH);
    const flipLeft = state.progress >= 0.5;
    const calloutKey = `${snappedHeadX}:${flipLeft ? 'L' : 'R'}`;
    if (calloutKey !== lastCalloutKey) {
      if (flipLeft) {
        elCallout.style.transform = `translate3d(${snappedHeadX - 9}px, 0, 0) translateX(-100%)`;
      } else {
        elCallout.style.transform = `translate3d(${snappedHeadX + 9}px, 0, 0)`;
      }
      lastCalloutKey = calloutKey;
    }

    // Elevation gain / loss
    const gainStr = isKm
      ? `${Math.round(state.gainM)} 米`
      : `${Math.round(state.gainM * M_TO_FT)} 英尺`;
    const lossStr = isKm
      ? `${Math.round(state.lossM)} 米`
      : `${Math.round(state.lossM * M_TO_FT)} 英尺`;
    if (gainStr !== lastElevGainStr) {
      elElevGain.textContent = gainStr;
      lastElevGainStr = gainStr;
    }
    if (lossStr !== lastElevLossStr) {
      elElevLoss.textContent = lossStr;
      lastElevLossStr = lossStr;
    }

    // Bottom metrics: 配速, 速度, 平均消耗, 步数
    const paceMin = isKm ? state.paceMinPerKm : state.paceMinPerKm / KM_TO_MI;
    const paceStr = formatPace(paceMin);
    const paceUnit = isKm ? '/公里' : '/英里';
    const distVal = isKm ? state.distKm : state.distKm * KM_TO_MI;
    const paceSub = `已跑 ${distVal.toFixed(2)} ${isKm ? '公里' : '英里'}`;

    if (paceStr !== lastPaceStr) { elValPace.textContent = paceStr; lastPaceStr = paceStr; }
    if (paceUnit !== lastPaceUnit) { elUnitPace.textContent = paceUnit; lastPaceUnit = paceUnit; }
    if (paceSub !== lastPaceSub) { elSubPace.textContent = paceSub; lastPaceSub = paceSub; }

    const speedVal = isKm ? state.speedKmh : state.speedKmh * KM_TO_MI;
    const speedStr = speedVal.toFixed(1);
    const speedUnit = isKm ? '公里/时' : '英里/时';
    const stepStr = isKm
      ? `步幅 ${state.stepLenM.toFixed(2)} 米`
      : `步幅 ${(state.stepLenM * M_TO_FT).toFixed(1)} 英尺`;

    if (speedStr !== lastSpeedStr) { elValSpeed.textContent = speedStr; lastSpeedStr = speedStr; }
    if (speedUnit !== lastSpeedUnit) { elUnitSpeed.textContent = speedUnit; lastSpeedUnit = speedUnit; }
    if (stepStr !== lastSpeedSub) { elSubSpeed.textContent = stepStr; lastSpeedSub = stepStr; }

    const burnStr = String(Math.round(state.avgBurnKcalH));
    const burnSub = `累计 ${Math.round(state.kcal)} 千卡`;
    if (burnStr !== lastBurnStr) { elValBurn.textContent = burnStr; lastBurnStr = burnStr; }
    if (burnSub !== lastBurnSub) { elSubBurn.textContent = burnSub; lastBurnSub = burnSub; }

    const stepsStr = formatInt(state.steps);
    const stepsSub = `每分钟 ${spmInt} 步`;
    if (stepsStr !== lastStepsStr) { elValSteps.textContent = stepsStr; lastStepsStr = stepsStr; }
    if (stepsSub !== lastStepsSub) { elSubSteps.textContent = stepsSub; lastStepsSub = stepsSub; }

    // Update ARIA slider value once per simulated minute
    const ariaMin = Math.round(state.minute);
    if (ariaMin !== lastAriaMin) {
      chartStage.setAttribute('aria-valuenow', String(ariaMin));
      chartStage.setAttribute('aria-valuetext', `${clockStr} / 40:00`);
      lastAriaMin = ariaMin;
    }
  }

  function applyStepDot() {
    const p = reducedMotion ? 0 : stepPulse;
    const r = Math.round(STEP_REST_RGB[0] + (STEP_PEAK_RGB[0] - STEP_REST_RGB[0]) * p);
    const g = Math.round(STEP_REST_RGB[1] + (STEP_PEAK_RGB[1] - STEP_REST_RGB[1]) * p);
    const b = Math.round(STEP_REST_RGB[2] + (STEP_PEAK_RGB[2] - STEP_REST_RGB[2]) * p);
    const scale = 1 + 0.38 * p;
    elStepDot.style.backgroundColor = `rgb(${r},${g},${b})`;
    elStepDot.style.transform = `scale(${scale.toFixed(4)})`;
  }

  // Main RAF loop with zero-CPU idle sleep when paused & settled
  let rafId = 0;
  let lastTime = 0;

  function renderOnce() {
    const state = sim.sampleAt(simTimeSec);
    syncDom(state);
    chart.render(state);
    applyStepDot();
  }

  function tick(now) {
    rafId = 0;
    if (document.hidden) return;

    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0;
    lastTime = now;

    // 1. Advance run clock (20x speed, looping cleanly from 40:00 back to 0:00)
    if (!paused && !scrubbing && !reducedMotion) {
      simTimeSec += dt * PLAYBACK_SPEED;
      if (simTimeSec >= DURATION_SEC) {
        simTimeSec %= DURATION_SEC;
      }
    }

    const state = sim.sampleAt(simTimeSec);

    // 2. Step 1x live footstrike metronome at current SPM cadence
    if (!paused && !reducedMotion) {
      stepPhase += (state.spm / 60) * dt;
      if (stepPhase >= 1) {
        stepPhase -= Math.floor(stepPhase);
        stepPulse = 1.0;
      } else if (stepPulse > 0) {
        stepPulse *= Math.exp(-dt / STEP_DECAY_TAU);
        if (stepPulse < 0.004) stepPulse = 0;
      }
    } else if (stepPulse > 0) {
      stepPulse *= Math.exp(-dt / STEP_DECAY_TAU);
      if (stepPulse < 0.004) stepPulse = 0;
    }

    // 3. Step two-edge elastic pill thumb springs
    //    Leading edge moves rapidly (omega=34), trailing edge follows (omega=15.5) -> rubber stretch
    if (!pillSettled) {
      const targetL = unit === 'km' ? PILL_INSET : PILL_INSET + PILL_HALF;
      const targetR = targetL + PILL_HALF;
      const omegaL = pillDir < 0 ? 34 : 15.5;
      const omegaR = pillDir > 0 ? 34 : 15.5;
      const doneL = stepSpring(thumbLeft, targetL, omegaL, 0.98, dt);
      const doneR = stepSpring(thumbRight, targetR, omegaR, 0.98, dt);
      applyPillThumb();
      if (doneL && doneR) {
        pillSettled = true;
      }
    }

    // 4. Render frame
    syncDom(state);
    chart.render(state);
    applyStepDot();

    const needsNextFrame = !paused || !pillSettled || stepPulse > 0;
    if (needsNextFrame && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    } else {
      lastTime = 0;
    }
  }

  function wake() {
    if (document.hidden) return;
    if (!rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  // Pill interaction
  btnKm.addEventListener('click', () => setUnit('km'));
  btnMi.addEventListener('click', () => setUnit('mi'));
  unitPill.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'Home') {
      e.preventDefault();
      setUnit('km');
      btnKm.focus();
    } else if (e.key === 'ArrowRight' || e.key === 'End') {
      e.preventDefault();
      setUnit('mi');
      btnMi.focus();
    }
  });

  // Direct pointer scrubbing on the timeline chart (zero extra visual chrome)
  function scrubFromClientX(clientX) {
    if (!chartRectCache || chartRectCache.width <= 0) {
      chartRectCache = chartStage.getBoundingClientRect();
    }
    const ratio = (clientX - chartRectCache.left) / chartRectCache.width;
    simTimeSec = Math.max(0, Math.min(DURATION_SEC, ratio * DURATION_SEC));
    renderOnce();
  }

  chartStage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    scrubbing = true;
    scrubPointerId = e.pointerId;
    chartRectCache = chartStage.getBoundingClientRect();
    chartStage.setPointerCapture(e.pointerId);
    scrubFromClientX(e.clientX);
  });

  chartStage.addEventListener('pointermove', (e) => {
    if (!scrubbing || e.pointerId !== scrubPointerId) return;
    scrubFromClientX(e.clientX);
  });

  function endScrub(e) {
    if (!scrubbing || e.pointerId !== scrubPointerId) return;
    scrubbing = false;
    scrubPointerId = null;
    if (!paused && !reducedMotion) wake();
  }

  chartStage.addEventListener('pointerup', endScrub);
  chartStage.addEventListener('pointercancel', endScrub);
  chartStage.addEventListener('lostpointercapture', endScrub);

  // Keyboard shortcuts for accessibility and quick inspection
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.closest && e.target.closest('button')) return;
    if (e.key === ' ') {
      e.preventDefault();
      paused = !paused;
      if (!paused) wake();
    } else if (e.key === 'r' || e.key === 'R') {
      simTimeSec = INITIAL_TIME_SEC;
      renderOnce();
      if (!paused) wake();
    } else if (e.key === 'k' || e.key === 'K') {
      setUnit('km');
    } else if (e.key === 'm' || e.key === 'M') {
      setUnit('mi');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      simTimeSec = Math.max(0, simTimeSec - 30);
      renderOnce();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      simTimeSec = Math.min(DURATION_SEC, simTimeSec + 30);
      renderOnce();
    }
  });

  // ResizeObserver & DPR sync
  const ro = new ResizeObserver(() => {
    updateScale();
    renderOnce();
  });
  ro.observe(viewport);

  // Guardrail 2: pause cleanly when tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
    } else if (!paused || !pillSettled || stepPulse > 0) {
      wake();
    }
  });

  // Guardrail 1: subscribe to reduced-motion changes
  reduceMedia.addEventListener('change', (e) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      paused = true;
      stepPulse = 0;
      setUnit(unit, true);
      renderOnce();
    } else if (!startPaused) {
      paused = false;
      wake();
    }
  });

  // Expose tiny verification hook for automated visual QA
  window.__telemetry = {
    setTime(sec) {
      simTimeSec = Math.max(0, Math.min(DURATION_SEC, sec));
      renderOnce();
    },
    setUnit(u, immediate = false) {
      setUnit(u, immediate);
    },
    setPaused(p) {
      paused = Boolean(p);
      if (!paused) wake();
    },
    setStepPulse(p) {
      stepPulse = Math.max(0, Math.min(1, p));
      applyStepDot();
    },
    getState() {
      return sim.sampleAt(simTimeSec);
    },
  };

  // Boot
  setUnit(unit, true);
  updateScale();
  renderOnce();
  if (!paused && !reducedMotion) {
    wake();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
