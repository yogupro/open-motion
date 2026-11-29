/**
 * High-DPI Canvas 2D dot-matrix renderer for the SPM cadence area chart,
 * ELEV terrain profile chart, subtle dotted/dashed reference lines,
 * vertical live cursor hairline, and leading white indicators.
 *
 * All coordinates are specified in 1x logical pixels of the 520px-wide plot
 * (exact 1/3 scale of the 2160x2160 reference recording).
 */

import {
  DURATION_MIN,
  ELEV_COL_PITCH,
  ELEV_COLS,
  ELEV_ROW_PITCH,
  PLOT_WIDTH,
  SPM_COL_PITCH,
  SPM_COLS,
  SPM_MAX_AXIS,
  SPM_MIN_AXIS,
  SPM_ROW_PITCH,
} from './simulation.js';

export const CANVAS_WIDTH = PLOT_WIDTH; // 520 logical px
export const CANVAS_HEIGHT = 248; // Covers y=193..441 in 720p logical space

// Vertical coordinates inside the canvas (canvas y = 0 corresponds to 720p y = 193)
export const Y_SPM_200 = 11.0; // 720p y = 204
export const Y_SPM_180 = 55.33; // 720p y = 248.33
export const Y_SPM_170 = 76.5; // 720p y = 269.5 (reference dashed line)
export const Y_SPM_160 = 99.67; // 720p y = 292.67
export const Y_SPM_140 = 144.0; // 720p y = 337
export const Y_SPM_BOTTOM_ROW = 157.33; // 720p y = 350.33 (3 rows below 140)
export const Y_SPM_GRID_ORIGIN = 12.33; // Aligns dot rows cleanly (y = 12.33 + r * 5)

export const Y_ELEV_BOTTOM_ROW = 232.67; // 720p y = 425.67
export const ELEV_BASE_ROWS = 3; // Resting flat terrain height (rows 0..3)
export const ELEV_MAX_CLIMB_ROWS = 9; // Max elevation rows above baseline (total 12 rows)

export const Y_TICK_TOP = 239.0; // 720p y = 432
export const Y_TICK_HEIGHT = 3.67; // 720p h = 3.67

const BG_RGB = [12, 12, 12];
const BLUE_RGB = [62, 134, 248]; // Peak electric blue wash at leading edge

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function spmToCanvasY(spm) {
  // Linear mapping: 200 -> Y_SPM_200, 140 -> Y_SPM_140 (2.2167 px per SPM)
  const pxPerSpm = (Y_SPM_140 - Y_SPM_200) / (SPM_MAX_AXIS - SPM_MIN_AXIS);
  return Y_SPM_200 + (SPM_MAX_AXIS - spm) * pxPerSpm;
}

export function elevToCanvasY(elevM, elevScaleMaxM) {
  const rowsAboveBase = (elevM / elevScaleMaxM) * ELEV_MAX_CLIMB_ROWS;
  const totalRow = ELEV_BASE_ROWS + rowsAboveBase;
  return Y_ELEV_BOTTOM_ROW - totalRow * ELEV_ROW_PITCH;
}

export function createTelemetryChart(canvas, sim) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let dpr = 1;
  let cssWidth = CANVAS_WIDTH;
  let cssHeight = CANVAS_HEIGHT;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      cssWidth = rect.width;
      cssHeight = rect.height;
    }
    // Cap DPR to 2.5 per guardrail 5 for crisp 1px hairlines without excessive fill-rate
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const backingW = Math.max(1, Math.round(cssWidth * dpr));
    const backingH = Math.max(1, Math.round(cssHeight * dpr));
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }
  }

  function render(state) {
    if (!ctx) return;
    const scaleX = canvas.width / CANVAS_WIDTH;
    const scaleY = canvas.height / CANVAS_HEIGHT;

    ctx.save();
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

    // 1. Solid deep charcoal background (#0c0c0c)
    ctx.fillStyle = '#0c0c0c';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 2. Subtle dotted horizontal gridlines at 200, 180, 160, 140
    ctx.fillStyle = '#181818';
    const gridYs = [Y_SPM_200, Y_SPM_180, Y_SPM_160, Y_SPM_140];
    for (let g = 0; g < gridYs.length; g++) {
      const gy = Math.round(gridYs[g] * 3) / 3;
      for (let gx = 0; gx < CANVAS_WIDTH; gx += 4) {
        ctx.fillRect(gx, gy, 1, 1);
      }
    }

    // 3. 170 SPM dashed efficiency reference line (2px dash, 4px gap)
    ctx.fillStyle = '#2d2d2d';
    const refY = Math.round(Y_SPM_170 * 3) / 3;
    for (let gx = 0; gx < CANVAS_WIDTH; gx += 6) {
      ctx.fillRect(gx, refY, 2, 1);
    }

    const headX = state.progress * PLOT_WIDTH;
    const headSpmY = spmToCanvasY(state.spm);
    const headElevY = elevToCanvasY(state.elevM, sim.elevScaleMaxM);

    // 4. SPM Dot-Matrix Area Chart
    //    - Grid pitch: 5x5 logical px (104 cols)
    //    - Directional slope lighting: rising slopes bright silver-white, falling slopes shadow gray
    //    - Vertical depth falloff: radius & luminance taper smoothly toward baseline
    //    - Recency wash: latest ~14 cols (~70px) glow electric blue, saturating near top crest
    const spmCols = sim.spmCols;
    const spmColLight = sim.spmColLight;
    const totalRows = Math.round((Y_SPM_BOTTOM_ROW - Y_SPM_GRID_ORIGIN) / SPM_ROW_PITCH) + 1;

    for (let c = 0; c < SPM_COLS; c++) {
      const cx = 2.0 + c * SPM_COL_PITCH;
      // A column switches on as soon as the live hairline reaches its left edge
      if (cx - SPM_COL_PITCH * 0.5 > headX) break;

      const curveY = spmToCanvasY(spmCols[c]);
      const colSpan = Math.max(SPM_ROW_PITCH * 2, Y_SPM_BOTTOM_ROW - curveY);
      const slopeLight = spmColLight[c]; // [0.08..1.0]

      // Horizontal recency blue wash: full over latest ~22px (4.4 cols), smoothly fading to 0 by ~74px (14.8 cols)
      const dx = Math.max(0, headX - cx);
      const recencyBlue = 1.0 - smoothstep(18, 74, dx);

      // Base crest intensity: directional lighting sets monochrome level with punchy bright silver highlights
      const monoPeak = 98 + slopeLight * 144; // ~104 (shadow) .. ~242 (lit rising slope)
      const radiusSlopeMult = 0.76 + slopeLight * 0.28; // ~0.77 .. ~1.04

      for (let r = 0; r < totalRows; r++) {
        const cy = Y_SPM_GRID_ORIGIN + r * SPM_ROW_PITCH;
        // Soft sub-row antialiasing on the very top dot where the continuous curve enters the cell
        const distBelowCurve = cy - curveY;
        if (distBelowCurve < -SPM_ROW_PITCH * 0.45) continue;
        const topCoverage = smoothstep(-SPM_ROW_PITCH * 0.45, SPM_ROW_PITCH * 0.45, distBelowCurve);

        // Normalized vertical position inside the column: 1 at curve crest, 0 at baseline
        const v = clamp((Y_SPM_BOTTOM_ROW - cy) / colSpan, 0, 1);

        // Vertical luminance & radius falloff curves calibrated against reference col 4, 14, 36, 55
        const vLum = 0.13 + 0.87 * Math.pow(v, 1.15);
        const vRad = 0.39 + 0.61 * Math.pow(v, 0.70);

        // Combine directional gray with recency blue (blue stays rich through upper 70%, fading to dark gray at base)
        const blueStrength = recencyBlue * Math.pow(v, 0.95);

        // Monochrome dot brightness (above background)
        const grayLum = BG_RGB[0] + (monoPeak - BG_RGB[0]) * vLum * topCoverage;

        // Target blue dot brightness at this vertical depth
        const blueScale = (0.18 + 0.82 * Math.pow(v, 0.75)) * topCoverage;
        const bR = BG_RGB[0] + (BLUE_RGB[0] - BG_RGB[0]) * blueScale;
        const bG = BG_RGB[1] + (BLUE_RGB[1] - BG_RGB[1]) * blueScale;
        const bB = BG_RGB[2] + (BLUE_RGB[2] - BG_RGB[2]) * blueScale;

        // Blend monochrome <-> electric blue
        const rr = Math.round(grayLum + (bR - grayLum) * blueStrength);
        const gg = Math.round(grayLum + (bG - grayLum) * blueStrength);
        const bb = Math.round(grayLum + (bB - grayLum) * blueStrength);

        if (bb < 20 && rr < 20) continue;

        // Effective radius: lifted gently inside the active blue zone so trailing shadow cols stay full & legible
        const effRadMult = radiusSlopeMult + (1.0 - radiusSlopeMult) * (recencyBlue * 0.88);
        const radius = (2.25 * vRad * effRadMult) * (0.72 + 0.28 * topCoverage);

        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. ELEV Dot-Matrix Terrain Profile (4x4 logical px pitch, 130 cols)
    //    - Top contour row: bright silver (#c6c6c6), radius 1.26px
    //    - Interior body rows below contour: uniform matte gray (#494949), radius 1.10px
    const elevCols = sim.elevCols;
    const elevScaleMaxM = sim.elevScaleMaxM;
    for (let c = 0; c < ELEV_COLS; c++) {
      const cx = 1.5 + c * ELEV_COL_PITCH;
      if (cx - ELEV_COL_PITCH * 0.5 > headX) break;

      const rowsAboveBase = (elevCols[c] / elevScaleMaxM) * ELEV_MAX_CLIMB_ROWS;
      const topRowIdx = Math.round(ELEV_BASE_ROWS + rowsAboveBase);

      for (let row = 0; row <= topRowIdx; row++) {
        const cy = Y_ELEV_BOTTOM_ROW - row * ELEV_ROW_PITCH;
        const isTop = row === topRowIdx;
        ctx.fillStyle = isTop ? '#c6c6c6' : '#494949';
        ctx.beginPath();
        ctx.arc(cx, cy, isTop ? 1.26 : 1.10, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Vertical dotted live cursor hairline (1px dot every 4px, #373737)
    const snappedHeadX = Math.round(headX);
    ctx.fillStyle = '#373737';
    for (let hy = 0; hy <= Y_ELEV_BOTTOM_ROW + 2; hy += 4) {
      ctx.fillRect(snappedHeadX, hy, 1, 1);
    }

    // 7. Leading bright white circular indicators on SPM and ELEV curves
    ctx.fillStyle = '#f0f0f0';
    ctx.beginPath();
    ctx.arc(headX, headSpmY, 2.82, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(headX, headElevY, 2.36, 0, Math.PI * 2);
    ctx.fill();

    // 8. X-axis vertical tick marks at 0, 5, 10, 15, 20, 25, 30, 35, 40 min
    ctx.fillStyle = '#323232';
    for (let m = 0; m <= DURATION_MIN; m += 5) {
      const tx = Math.round((m / DURATION_MIN) * PLOT_WIDTH);
      ctx.fillRect(tx, Y_TICK_TOP, 1, Y_TICK_HEIGHT);
    }

    ctx.restore();
  }

  resize();

  return {
    resize,
    render,
  };
}
