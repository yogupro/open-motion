/**
 * Physically-coupled 40-minute run telemetry simulation.
 *
 * Calibrated directly against the reference telemetry profile (0:00–22:20)
 * and extended smoothly through 40:00 with a realistic rolling finish so the
 * dashboard runs seamlessly from start to end and loops cleanly.
 */

export const DURATION_MIN = 40;
export const DURATION_SEC = DURATION_MIN * 60;
export const INITIAL_TIME_SEC = 13 * 60; // 13:00 (matches frame 0 of reference)
export const PLAYBACK_SPEED = 20; // 20 simulated run seconds per real second

export const SPM_MIN_AXIS = 140;
export const SPM_MAX_AXIS = 200;
export const SPM_EFFICIENT = 170;

export const PLOT_WIDTH = 520;
export const SPM_COL_PITCH = 5;
export const SPM_ROW_PITCH = 5;
export const SPM_COLS = Math.floor(PLOT_WIDTH / SPM_COL_PITCH); // 104

export const ELEV_COL_PITCH = 4;
export const ELEV_ROW_PITCH = 4;
export const ELEV_COLS = Math.floor(PLOT_WIDTH / ELEV_COL_PITCH); // 130

// Keyframe anchors: [minute, spm, elevationMeters, stepLengthMeters]
// Anchors 0..22.5 reproduce the exact reference video silhouette, terrain grades,
// and coupled pace/speed/step/burn/distance integrals.
const ANCHORS = [
  [0.0,  149.2,  0.0, 0.94],
  [0.8,  150.5,  0.0, 0.97],
  [1.6,  153.6,  0.0, 1.01],
  [2.4,  158.6,  0.0, 1.05],
  [3.4,  163.0,  0.4, 1.09],
  [4.4,  165.4,  2.2, 1.12],
  [5.4,  169.5,  3.2, 1.14],
  [6.4,  170.0,  5.6, 1.16],
  [7.1,  171.6,  6.8, 1.17],
  [7.8,  170.0,  7.7, 1.17],
  [8.8,  170.0,  8.0, 1.17],
  [9.8,  174.0,  7.1, 1.19],
  [10.6, 171.8,  5.2, 1.18],
  [11.6, 171.6,  3.8, 1.18],
  [12.4, 170.0,  3.0, 1.18],
  [13.0, 170.0,  3.0, 1.18],
  [13.4, 171.8,  3.0, 1.19],
  [13.9, 170.0,  3.0, 1.18],
  [14.3, 167.4,  3.3, 1.14],
  [14.7, 164.6,  4.4, 1.07],
  [15.0, 163.1,  5.6, 1.02],
  [15.4, 162.6,  8.2, 1.00],
  [15.9, 161.2, 12.0, 0.99],
  [16.5, 160.8, 16.0, 0.98],
  [17.1, 160.4, 20.0, 0.98],
  [17.6, 161.0, 23.0, 0.99],
  [18.0, 161.0, 24.4, 1.02],
  [18.3, 164.8, 25.0, 1.08],
  [18.6, 172.0, 25.3, 1.15],
  [19.0, 176.2, 25.6, 1.19],
  [19.4, 178.4, 26.0, 1.21],
  [19.8, 176.6, 26.4, 1.20],
  [20.2, 176.4, 26.8, 1.20],
  [20.8, 176.4, 27.0, 1.21],
  [21.3, 176.6, 26.0, 1.24],
  [21.7, 177.8, 23.4, 1.29],
  [22.1, 178.9, 19.6, 1.33],
  [22.4, 179.2, 16.6, 1.35],
  [22.8, 180.0, 13.6, 1.36],
  // Natural continuation through 40:00
  [23.6, 180.2, 10.6, 1.35],
  [24.6, 177.0,  8.8, 1.28],
  [25.8, 174.0,  8.4, 1.22],
  [27.2, 173.2,  8.6, 1.21],
  [28.6, 172.0,  9.5, 1.20],
  [29.7, 168.4, 13.0, 1.12],
  [30.9, 164.6, 18.8, 1.05],
  [32.1, 163.8, 23.8, 1.03],
  [33.1, 166.5, 24.8, 1.10],
  [34.1, 174.5, 24.0, 1.22],
  [35.3, 178.6, 19.2, 1.30],
  [36.6, 181.2, 13.0, 1.34],
  [37.9, 182.4,  8.8, 1.33],
  [39.0, 176.0,  8.0, 1.23],
  [40.0, 170.5,  8.0, 1.17],
];

const SAMPLE_DT_MIN = 0.05; // 3-second resolution -> 801 samples
const SAMPLE_COUNT = Math.round(DURATION_MIN / SAMPLE_DT_MIN) + 1;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Monotone cubic Hermite (Fritsch-Carlson) interpolation so curves pass smoothly
 * through every anchor without artificial overshoot or ringing.
 */
function buildMonotoneSpline(xs, ys) {
  const n = xs.length;
  const dx = new Float64Array(n - 1);
  const slope = new Float64Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = xs[i + 1] - xs[i];
    slope[i] = (ys[i + 1] - ys[i]) / dx[i];
  }

  const m = new Float64Array(n);
  m[0] = slope[0];
  m[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = dx[i - 1] + 2 * dx[i];
      const w2 = 2 * dx[i - 1] + dx[i];
      m[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
    }
  }

  return function evalAt(x) {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0;
    let hi = n - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x) lo = mid;
      else hi = mid;
    }
    const h = dx[lo];
    const t = (x - xs[lo]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * ys[lo] + h10 * h * m[lo] + h01 * ys[lo + 1] + h11 * h * m[lo + 1];
  };
}

export function createRunSimulation() {
  const xs = ANCHORS.map((a) => a[0]);
  const spmSpline = buildMonotoneSpline(xs, ANCHORS.map((a) => a[1]));
  const elevSpline = buildMonotoneSpline(xs, ANCHORS.map((a) => a[2]));
  const stepLenSpline = buildMonotoneSpline(xs, ANCHORS.map((a) => a[3]));

  const spmArr = new Float64Array(SAMPLE_COUNT);
  const elevArr = new Float64Array(SAMPLE_COUNT);
  const stepLenArr = new Float64Array(SAMPLE_COUNT);
  const speedArr = new Float64Array(SAMPLE_COUNT);
  const gradeArr = new Float64Array(SAMPLE_COUNT);

  const distKmArr = new Float64Array(SAMPLE_COUNT);
  const stepsArr = new Float64Array(SAMPLE_COUNT);
  const kcalArr = new Float64Array(SAMPLE_COUNT);
  const gainMArr = new Float64Array(SAMPLE_COUNT);
  const lossMArr = new Float64Array(SAMPLE_COUNT);

  // Subtle organic cadence micro-variation (deterministic) so live ticks feel authentic
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const min = i * SAMPLE_DT_MIN;
    const micro =
      Math.sin(min * 2.9) * 0.22 +
      Math.cos(min * 5.3 + 0.7) * 0.14;
    spmArr[i] = spmSpline(min) + micro;
    elevArr[i] = elevSpline(min);
    stepLenArr[i] = stepLenSpline(min);
    // Speed (km/h) = spm (steps/min) * stepLen (m/step) * 60 / 1000
    speedArr[i] = spmArr[i] * stepLenArr[i] * 0.06;
  }

  // Integrate cumulative distance, steps, elevation gain/loss, and energy burn
  const BODY_MASS_KG = 78.3; // Calibrated so 13:00 -> 199 kcal (920 kcal/h) and 22:19 -> 352 kcal (947 kcal/h)
  for (let i = 1; i < SAMPLE_COUNT; i++) {
    const avgSpm = 0.5 * (spmArr[i - 1] + spmArr[i]);
    const avgSpeed = 0.5 * (speedArr[i - 1] + speedArr[i]);
    const dDistKm = avgSpeed * (SAMPLE_DT_MIN / 60);
    const dElevM = elevArr[i] - elevArr[i - 1];

    distKmArr[i] = distKmArr[i - 1] + dDistKm;
    stepsArr[i] = stepsArr[i - 1] + avgSpm * SAMPLE_DT_MIN;
    gainMArr[i] = gainMArr[i - 1] + Math.max(0, dElevM);
    lossMArr[i] = lossMArr[i - 1] + Math.max(0, -dElevM);

    // Grade percentage = dElevM / dDistM * 100
    const dDistM = Math.max(1e-3, dDistKm * 1000);
    const instGrade = (dElevM / dDistM) * 100;
    // Running energy cost: ~1.036 kcal/kg/km on flat + uphill penalty / slight downhill credit
    const gradeFactor = instGrade >= 0 ? 1 + instGrade * 0.045 : 1 + instGrade * 0.018;
    kcalArr[i] = kcalArr[i - 1] + dDistKm * BODY_MASS_KG * 1.036 * gradeFactor;
  }

  // Smooth terrain grade over a ±0.25 min window so callouts transition cleanly
  const gradeHalfWin = Math.round(0.25 / SAMPLE_DT_MIN);
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const i0 = Math.max(0, i - gradeHalfWin);
    const i1 = Math.min(SAMPLE_COUNT - 1, i + gradeHalfWin);
    const dElevM = elevArr[i1] - elevArr[i0];
    const dDistM = Math.max(1, (distKmArr[i1] - distKmArr[i0]) * 1000);
    gradeArr[i] = (dElevM / dDistM) * 100;
  }

  function sampleArray(arr, min) {
    const idx = clamp(min / SAMPLE_DT_MIN, 0, SAMPLE_COUNT - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(SAMPLE_COUNT - 1, i0 + 1);
    const f = idx - i0;
    return arr[i0] + (arr[i1] - arr[i0]) * f;
  }

  // Precompute per-column SPM values and smoothed directional slope lighting
  // Forensic fit: central difference over ±3 columns (~±1.15 min) yielded r = 0.8904
  const spmCols = new Float64Array(SPM_COLS);
  const spmColLight = new Float64Array(SPM_COLS);
  for (let c = 0; c < SPM_COLS; c++) {
    const colCenterX = 2.0 + c * SPM_COL_PITCH;
    const min = (colCenterX / PLOT_WIDTH) * DURATION_MIN;
    spmCols[c] = sampleArray(spmArr, min);
  }
  const SLOPE_WINDOW = 3;
  for (let c = 0; c < SPM_COLS; c++) {
    const cL = Math.max(0, c - SLOPE_WINDOW);
    const cR = Math.min(SPM_COLS - 1, c + SLOPE_WINDOW);
    const dSpm = (spmCols[cR] - spmCols[cL]) / Math.max(1, cR - cL);
    // Map slope into directional top-left lighting factor in [0, 1]
    // Flat ≈ 0.52, rising slopes up to 1.0 (crisp bright silver-white), falling slopes down to 0.04 (deep shadow)
    const lit = clamp(0.52 + Math.tanh(dSpm * 0.68) * 0.52, 0.04, 1.0);
    spmColLight[c] = lit;
  }

  // Precompute per-column elevation heights (in meters)
  const elevCols = new Float64Array(ELEV_COLS);
  let elevMaxM = 0;
  for (let c = 0; c < ELEV_COLS; c++) {
    const colCenterX = 1.5 + c * ELEV_COL_PITCH;
    const min = (colCenterX / PLOT_WIDTH) * DURATION_MIN;
    const e = sampleArray(elevArr, min);
    elevCols[c] = e;
    if (e > elevMaxM) elevMaxM = e;
  }
  // Calibrated so the early 8m rise hits row 6 and the main 27m summit hits row 12 (matches reference ELEV)
  const elevScaleMaxM = Math.max(27, elevMaxM);

  function sampleAt(timeSec) {
    const tSec = clamp(timeSec, 0, DURATION_SEC);
    const min = tSec / 60;
    const spm = sampleArray(spmArr, min);
    const elevM = sampleArray(elevArr, min);
    const stepLenM = sampleArray(stepLenArr, min);
    const speedKmh = sampleArray(speedArr, min);
    const paceMinPerKm = 60 / Math.max(1, speedKmh);
    const distKm = sampleArray(distKmArr, min);
    const steps = sampleArray(stepsArr, min);
    const kcal = sampleArray(kcalArr, min);
    const gainM = sampleArray(gainMArr, min);
    const lossM = sampleArray(lossMArr, min);
    const gradePct = sampleArray(gradeArr, min);
    const avgBurnKcalH = min > 0.05 ? kcal / (min / 60) : 820;

    return {
      timeSec: tSec,
      minute: min,
      progress: tSec / DURATION_SEC,
      spm,
      elevM,
      stepLenM,
      speedKmh,
      paceMinPerKm,
      distKm,
      steps,
      kcal,
      avgBurnKcalH,
      gainM,
      lossM,
      gradePct,
    };
  }

  return {
    spmCols,
    spmColLight,
    elevCols,
    elevScaleMaxM,
    sampleAt,
  };
}
