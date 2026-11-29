// Pure motion controller for 3D Kinetic Type Ribbons:
// - Frame-rate-independent dt-clamped simulation clock
// - Analytical closed-form spring (stepSpring) + rubber-band limits for 3D drag orbit
// - Mandatory guardrails: prefers-reduced-motion, visibilitychange + IntersectionObserver pause,
//   ResizeObserver DPR capping (<= 2), pointer capture, clean destroy().

import { createRibbonsRenderer } from './renderer.js';

// Closed-form analytical damped harmonic oscillator (zero energy drift at any dt).
function stepSpring(state, target, stiffness, damping, dt) {
  const x0 = state.x - target;
  const v0 = state.v;
  const w0 = Math.sqrt(stiffness);
  const zeta = damping / (2 * w0);

  if (zeta < 0.9999) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * w0 * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const c2 = (v0 + zeta * w0 * x0) / wd;
    state.x = target + decay * (x0 * cos + c2 * sin);
    state.v = decay * ((c2 * wd - zeta * w0 * x0) * cos - (x0 * wd + zeta * w0 * c2) * sin);
  } else {
    const decay = Math.exp(-w0 * dt);
    const c2 = v0 + w0 * x0;
    state.x = target + decay * (x0 + c2 * dt);
    state.v = decay * (v0 - w0 * c2 * dt);
  }
}

// Asymptotic rubber-band clamp for tactile 3D orbit boundaries.
function rubberBand(value, limit) {
  const s = value < 0 ? -1 : 1;
  const d = Math.abs(value);
  return s * ((0.55 * d * limit) / (0.55 * d + limit));
}

export function createKineticRibbonsController(stage, canvas) {
  const renderer = createRibbonsRenderer(canvas);
  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');

  const yaw = { x: 0, v: 0 };
  const pitch = { x: 0, v: 0 };
  let targetYaw = 0;
  let targetPitch = 0;

  let simTime = 0;
  let paused = false;
  let reduced = reducedMQ.matches;
  let visible = !document.hidden;
  let inView = true;
  let disposed = false;
  let rafId = 0;
  let lastNow = 0;

  // Pointer drag state for optional 3D depth inspection (springs cleanly back to exact reference view on release).
  let activePointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragBaseYaw = 0;
  let dragBasePitch = 0;

  const MAX_YAW = 0.42;
  const MAX_PITCH = 0.26;
  const SPRING_K = 140;
  const SPRING_C = 19;

  function isSpringSettled() {
    return (
      Math.abs(yaw.x - targetYaw) < 1e-4 &&
      Math.abs(yaw.v) < 1e-4 &&
      Math.abs(pitch.x - targetPitch) < 1e-4 &&
      Math.abs(pitch.v) < 1e-4
    );
  }

  function needsAnimation() {
    if (disposed || !visible || !inView) return false;
    if (reduced) return false;
    return !paused || !isSpringSettled() || activePointerId !== null;
  }

  function drawCurrent() {
    renderer.render(simTime, yaw.x, pitch.x, reduced);
  }

  function tick(now) {
    rafId = 0;
    if (disposed) return;

    const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000)) : 1 / 60;
    lastNow = now;

    if (!paused && !reduced) {
      simTime += dt;
    }

    if (activePointerId !== null) {
      // Responsive critically damped tracking while dragging.
      const k = 1 - Math.exp(-26 * dt);
      yaw.x += (targetYaw - yaw.x) * k;
      pitch.x += (targetPitch - pitch.x) * k;
      yaw.v = 0;
      pitch.v = 0;
    } else if (!isSpringSettled()) {
      stepSpring(yaw, targetYaw, SPRING_K, SPRING_C, dt);
      stepSpring(pitch, targetPitch, SPRING_K, SPRING_C, dt);
      if (isSpringSettled()) {
        yaw.x = targetYaw;
        yaw.v = 0;
        pitch.x = targetPitch;
        pitch.v = 0;
      }
    }

    drawCurrent();

    if (needsAnimation()) {
      rafId = requestAnimationFrame(tick);
    } else {
      lastNow = 0;
    }
  }

  function wake() {
    if (disposed) return;
    if (reduced) {
      yaw.x = targetYaw;
      yaw.v = 0;
      pitch.x = targetPitch;
      pitch.v = 0;
      drawCurrent();
      return;
    }
    if (!rafId && needsAnimation()) {
      lastNow = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function sleep() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastNow = 0;
  }

  function syncSize() {
    const rect = stage.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    renderer.resize(rect.width, rect.height, Math.min(window.devicePixelRatio || 1, 2));
    drawCurrent();
  }

  const ro = new ResizeObserver(syncSize);
  ro.observe(stage);

  const io = new IntersectionObserver(
    (entries) => {
      inView = entries[0] ? entries[0].isIntersecting : true;
      if (inView && visible) wake();
      else sleep();
    },
    { threshold: 0.01 }
  );
  io.observe(stage);

  function onVisibilityChange() {
    visible = !document.hidden;
    if (visible && inView) wake();
    else sleep();
  }

  function onReducedChange(e) {
    reduced = e.matches;
    if (reduced) {
      sleep();
      targetYaw = 0;
      targetPitch = 0;
      yaw.x = 0;
      yaw.v = 0;
      pitch.x = 0;
      pitch.v = 0;
      drawCurrent();
    } else {
      wake();
    }
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragBaseYaw = yaw.x;
    dragBasePitch = pitch.x;
    stage.classList.add('is-dragging');
    stage.setPointerCapture(e.pointerId);
    wake();
  }

  function onPointerMove(e) {
    if (e.pointerId !== activePointerId) return;
    const dx = (e.clientX - dragStartX) / Math.max(240, stage.clientWidth);
    const dy = (e.clientY - dragStartY) / Math.max(240, stage.clientHeight);
    targetYaw = rubberBand(dragBaseYaw + dx * 0.85, MAX_YAW);
    targetPitch = rubberBand(dragBasePitch + dy * 0.55, MAX_PITCH);
    if (reduced) {
      yaw.x = targetYaw;
      pitch.x = targetPitch;
      drawCurrent();
    }
  }

  function endDrag(e) {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    stage.classList.remove('is-dragging');
    try { stage.releasePointerCapture(e.pointerId); } catch {}
    targetYaw = 0;
    targetPitch = 0;
    wake();
  }

  function onKeyDown(e) {
    if (e.code === 'Space') {
      e.preventDefault();
      paused = !paused;
      if (paused) {
        drawCurrent();
      } else {
        wake();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      targetYaw = 0;
      targetPitch = 0;
      simTime = 0;
      paused = false;
      wake();
    }
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  reducedMQ.addEventListener('change', onReducedChange);
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('lostpointercapture', endDrag);
  window.addEventListener('keydown', onKeyDown);

  // Initial layout & first render
  syncSize();
  wake();

  function destroy() {
    disposed = true;
    sleep();
    ro.disconnect();
    io.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    reducedMQ.removeEventListener('change', onReducedChange);
    stage.removeEventListener('pointerdown', onPointerDown);
    stage.removeEventListener('pointermove', onPointerMove);
    stage.removeEventListener('pointerup', endDrag);
    stage.removeEventListener('pointercancel', endDrag);
    stage.removeEventListener('lostpointercapture', endDrag);
    window.removeEventListener('keydown', onKeyDown);
    renderer.destroy();
  }

  return {
    update(patch) {
      if (patch && typeof patch.paused === 'boolean') {
        paused = patch.paused;
        if (!paused) wake();
      }
    },
    wake,
    destroy,
  };
}

// Auto-mount standalone page
const stageEl = document.querySelector('.stage');
const canvasEl = document.querySelector('.gl');
if (stageEl && canvasEl) {
  const controller = createKineticRibbonsController(stageEl, canvasEl);
  window.addEventListener('beforeunload', () => controller.destroy(), { once: true });
}
