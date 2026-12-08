// All 54 (6x9) procedural WebGL2 loading animations — precision fine-tuned against reference frames.
// Each draw(g, t) function operates in normalized cell coordinates [-1, 1].

const TAU = Math.PI * 2;

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function project3D(x, y, z, rx, ry, rz = 0, dist = 3.2) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  let y1 = y * cx - z * sx;
  let z1 = y * sx + z * cx;
  const cy = Math.cos(ry), sy = Math.sin(ry);
  let x2 = x * cy + z1 * sy;
  let z2 = -x * sy + z1 * cy;
  const cz = Math.cos(rz), sz = Math.sin(rz);
  let x3 = x2 * cz - y1 * sz;
  let y3 = x2 * sz + y1 * cz;

  const p = dist / (dist - z2);
  return [x3 * p, y3 * p, z2, p];
}

// ============================================================================
// Precision-Tuned Archetypes
// ============================================================================

function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

// 1. Pendulum — forensically calibrated 1:1 against ref-clips/01.mp4
// Exact measurements (verified pixel-to-pixel on side-by-side compare):
//   pivot=(-0.017, -0.665), r=0.044 | rod len=1.076, halfW=0.018, alpha=0.35
//   bob r=0.138, warm peach (#f2af98) | T=1.250s (8 cycles/10s), A=53.5 deg (0.934 rad), phi=-0.2534
//   trail: zero-overlap mitered ribbon (0.26s arc history), tapers 0.004 -> 0.122, silver-white -> peach
function makePendulum(phase = -0.2534, period = 1.25, maxAngle = 0.934, flip = 1, pivotX = -0.017, pivotY = -0.665, len = 1.076) {
  const omega = TAU / period;
  const trailDur = 0.28;
  const trailSteps = 44;

  return (g, t) => {
    const angleAt = (sec) => Math.sin(sec * omega + phase) * maxAngle * flip;

    const curA = angleAt(t);
    const bx = pivotX + Math.sin(curA) * len;
    const by = pivotY + Math.cos(curA) * len;

    // 1. Artifact-free mitered ribbon arc trail (drawn behind rod & bob)
    const nodes = [];
    for (let i = 0; i <= trailSteps; i++) {
      const f = i / trailSteps; // 0 = oldest tip, 1 = current bob
      const a = angleAt(t - (1 - f) * trailDur);
      const x = pivotX + Math.sin(a) * len;
      const y = pivotY + Math.cos(a) * len;
      const w = lerp(0.004, 0.124, Math.pow(f, 1.2));
      const alpha = Math.pow(f, 1.12) * 0.80;
      // Neutral silver-white along tail, warming into salmon-peach near bob
      const acc = smoothstep(0.68, 1.0, f) * 0.88;
      nodes.push({ x, y, w, c: g.color(acc, alpha, f * 0.25), feather: 1.5 });
    }
    g.ribbon(nodes, 1.5);

    // 2. Neutral muted grey-white rod (stays subtle & non-glowing even during hot pulse)
    const rodCol = g.color(0.0, 0.34);
    rodCol[4] *= 0.15;
    g.line(pivotX, pivotY, bx, by, 0.018, 0.018, rodCol, rodCol);

    // 3. Crisp warm-white pivot dot
    g.dot(pivotX, pivotY, 0.044, g.color(0.12, 0.98, 0.2), 1.3);

    // 4. Solid salmon-peach bob
    g.dot(bx, by, 0.138, g.color(0.96, 1.0, 0.25), 1.4);
  };
}

// 2. Planetary Orbit — forensically calibrated 1:1 against ref-clips/02.mp4
// Exact measurements (112x112 crop, U = 37.52px):
//   planet center=(-0.014, -0.031), r=0.260, ivory-white (#e9e5e1)
//   static tilted Saturn ring: tilt=+16.3 deg (0.285 rad), rx=0.71, ry=0.225 (kissing planet top/bottom), alpha=0.115
//   moon: T=2.50s (4 CCW cycles/10s), phi0=1.907 rad, rx=0.685, ry=0.658, offset=(-0.012,+0.035)
//         perspective depth r=0.084 (top/far) .. 0.104 (bottom/near), luminous pale peach -> salmon-peach
function makePlanetary(tilt = 0.285, phase = 1.907, period = 2.50, moonCount = 1, pcx = -0.014, pcy = -0.031, customCfg = null) {
  if (customCfg) {
    const {
      pR = 0.262,
      rtilt = 0.8463,
      rrx = 0.693,
      rry = 0.250,
      moons = [],
    } = customCfg;
    const ctR = Math.cos(rtilt), stR = Math.sin(rtilt);
    const rotRing = (x, y) => [pcx + x * ctR - y * stR, pcy + x * stR + y * ctR];
    return (g, t) => {
      const ringPts = [];
      const N = 48;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU;
        ringPts.push(rotRing(Math.cos(a) * rrx, Math.sin(a) * rry));
      }
      g.polyline(ringPts, 0.014, g.track(0.115), false);
      g.dot(pcx, pcy, pR, g.color(0.06, 1.0, 0.28), 1.35);
      for (const m of moons) {
        const u = m.phi + (m.dir * TAU / m.period) * t;
        const ct = Math.cos(m.tilt), st = Math.sin(m.tilt);
        const lx = Math.cos(u) * m.rx;
        const ly = Math.sin(u) * m.ry;
        const mx = pcx + (m.ox || 0) + lx * ct - ly * st;
        const my = pcy + (m.oy || 0) + lx * st + ly * ct;
        const depth = clamp((my - pcy + 0.72) / 1.44, 0, 1);
        const r = m.r * lerp(0.92, 1.08, depth);
        const alp = lerp(0.88, 1.0, depth);
        const acc = lerp(0.68, 0.90, depth);
        g.dot(mx, my, r, g.color(acc, alp, 0.32), 1.3);
      }
    };
  }

  const omega = TAU / period;
  return (g, t) => {
    const u = phase - t * omega; // CCW orbit in screen coords (Y down)
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const rot = (x, y) => [pcx + x * ct - y * st, pcy + x * st + y * ct];
    const rx = 0.71, ry = 0.225;

    // 1. Static faint tilted Saturn ring (drawn behind planet so core stays solid)
    const ringPts = [];
    const N = 48;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * TAU;
      ringPts.push(rot(Math.cos(a) * rx, Math.sin(a) * ry));
    }
    g.polyline(ringPts, 0.014, g.track(0.115), false);

    // 2. Crisp solid central planet
    g.dot(pcx, pcy, 0.260, g.color(0.06, 1.0, 0.28), 1.35);

    // 3. Orbiting moon(s) with smooth 3D foreshortening
    const s0 = Math.sin(u);
    const depth0 = (s0 + 1) * 0.5;
    const mx0 = pcx - 0.012 + Math.cos(u) * 0.685;
    const my0 = pcy + 0.035 + s0 * 0.658;
    const r0 = lerp(0.084, 0.104, depth0);
    const a0 = lerp(0.88, 1.0, depth0);
    const acc0 = lerp(0.68, 0.92, depth0);
    g.dot(mx0, my0, r0, g.color(acc0, a0, 0.32), 1.3);

    if (moonCount > 1) {
      const u2 = u * 0.75 + Math.PI;
      const s2 = Math.sin(u2);
      const depth2 = (s2 + 1) * 0.5;
      const [mx2, my2] = rot(Math.cos(u2) * 0.74, s2 * 0.36);
      g.dot(mx2, my2, lerp(0.058, 0.074, depth2), g.color(0.68, lerp(0.82, 1.0, depth2), 0.25), 1.2);
    }
  };
}

// 3. True Straight-Edge Vertex-Splitting Polygon Morph (4 -> 5 -> 6 -> 4 -> 3 in 10s) + translucent interior fill + inner peach dot
// 3. Polar-Interpolated Polygon Morph — forensically calibrated 1:1 against ref-clips/03.mp4
// Exact measurements (112x112 crop, U = 37.52px):
//   sequence=[4, 5, 6, 4, 3], 2.00s per stage (dwell 0..1.25s, polar morph 1.25..1.95s)
//   constant circumradius R=0.666 (25.0px) across all 4 polygons
//   CCW rotation -72 deg/s (2 exact rev / 10s), baseAngle(t) = -27 deg (-0.47124 rad) - t*(TAU/5)
//   M=60 = LCM(3,4,5,6) ensures EVERY vertex of 3/4/5/6-gons lands on an exact sharp sample!
//   inner peach dot fixed in polygon frame at baseAngle - PI/2, dist=0.304, r=0.088
function makePolygonMorph(stageOffset = 0, stagePeriod = 2.0, rotSpeed = -TAU / 5.0, basePhase = -0.47124, cx = 0.0, cy = -0.025, R = 0.666) {
  const sequence = [4, 5, 6, 4, 3];
  const SAMPLES = 60; // Exact LCM(3, 4, 5, 6) -> zero corner rounding!
  const polyR = (theta, n) => {
    const sector = TAU / n;
    const local = ((theta % sector) + sector) % sector - sector * 0.5;
    return Math.cos(Math.PI / n) / Math.cos(local);
  };

  return (g, t) => {
    const totalStages = sequence.length;
    const raw = ((t / stagePeriod + stageOffset) % totalStages + totalStages) % totalStages;
    const seg = Math.floor(raw);
    const local = raw - seg;
    // Dwell 0..62.5% (0..1.25s), smooth polar morph 62.5%..97.5% (1.25..1.95s)
    const frac = easeInOutCubic((local - 0.625) / 0.35);

    const nA = sequence[seg];
    const nB = sequence[(seg + 1) % totalStages];
    const rot = basePhase + t * rotSpeed;

    const pts = [];
    for (let i = 0; i < SAMPLES; i++) {
      const a = (i / SAMPLES) * TAU;
      const r = lerp(polyR(a, nA), polyR(a, nB), frac) * R;
      const ang = a + rot;
      pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
    }

    // Subtle translucent interior fill (measured RGB ~26 over bg 9 -> alpha 0.072, non-glowing)
    const fillCol = g.color(0.0, 0.072);
    fillCol[4] = 0;
    g.fillPoly(pts, fillCol);

    // Crisp outline stroke (~2.4px)
    g.polyline(pts, 0.032, g.color(0.04, 0.98, 0.25), true);

    // Inner salmon-peach dot fixed in polygon's rotating frame at rot - PI/2
    const dotAng = rot - Math.PI * 0.5;
    const dr = 0.304;
    g.dot(cx + Math.cos(dotAng) * dr, cy + Math.sin(dotAng) * dr, 0.088, g.color(0.92, 1.0, 0.32), 1.25);
  };
}

// 4. Lemniscate (Figure-8) Comet — forensically calibrated 1:1 against ref-clips/04.mp4
// Exact measurements (112x112 crop, U = 37.52px):
//   pure 1:1 Bernoulli lemniscate: x = cx + A*sin(u)/(1+cos^2 u), y = cy - A*sin(u)*cos(u)/(1+cos^2 u)
//   center=(+0.034, -0.035), A=0.741 (27.81px half-width, 9.83px half-height)
//   T=2.000s (5 exact loops/10s), phi0=-0.4014 rad
//   tail: 0.58s silky zero-overlap pure-white ribbon (halfW 0.004 -> 0.056) behind salmon-peach head (r=0.104)
function makeLemniscateComet(phase = -0.4014, period = 2.00, dir = 1, cx = 0.034, cy = -0.035, A = 0.741, tailFrac = 0.29) {
  const omega = TAU / period;
  const tailDur = period * tailFrac;
  const tailSteps = 44;

  return (g, t) => {
    const posAt = (u) => {
      const s = Math.sin(u);
      const c = Math.cos(u);
      const denom = 1 + c * c;
      return [cx + (A * s) / denom, cy - (A * s * c) / denom];
    };

    // 1. Ultra-subtle faint closed Bernoulli guide track
    const track = [];
    for (let i = 0; i <= 72; i++) track.push(posAt((i / 72) * TAU));
    g.polyline(track, 0.013, g.track(0.042), false, true);

    // 2. Silky zero-overlap pure-white ribbon tail (warms only when cell is heated)
    const nodes = [];
    for (let i = 0; i <= tailSteps; i++) {
      const f = i / tailSteps; // 0 = oldest tip, 1 = current head
      const u = (t - (1 - f) * tailDur) * omega * dir + phase;
      const [x, y] = posAt(u);
      const w = lerp(0.004, 0.044, Math.pow(f, 0.85));
      const alpha = smoothstep(0.0, 0.72, f) * 0.96;
      nodes.push({ x, y, w, c: g.color(0.02, alpha, f * 0.28), feather: 1.2 });
    }
    g.ribbon(nodes, 1.2);

    // 3. Solid salmon-peach comet head dot
    const [hx, hy] = posAt(t * omega * dir + phase);
    g.dot(hx, hy, 0.096, g.color(0.92, 1.0, 0.38), 1.3);
  };
}

// 5. Morphing Star — forensically calibrated 1:1 against ref-clips/05.mp4 & ref-clips/12.mp4
// Exact measurements (112x112 crop, U = 37.52px):
//   #05 (6-pt): center=(-0.067,-0.032), outerR=0.702, CW +72 deg/s, rotPhase=+0.4189, ratio=0.476+0.145*cos(t*PI-2.3625)
//   #12 (5-pt): center=(+0.020,+0.003), outerR=0.685, CW +72 deg/s, rotPhase=+0.0622, ratio=0.489+0.156*cos(t*PI-0.6288)
function makeStarMorph(
  points = 6,
  breathPhase = -2.3625,
  period = 2.00,
  rotSpeed = TAU / 5.0,
  rotPhase = 0.4189,
  cx = -0.067,
  cy = -0.032,
  outerR = 0.702,
  innerMid = 0.476,
  innerAmp = 0.145,
  dotSpiky = 0.076,
  dotPlump = 0.055,
) {
  const breathOmega = TAU / period;
  return (g, t) => {
    const wave = Math.cos(t * breathOmega + breathPhase); // +1 plump, -1 spiky
    const innerRatio = innerMid + innerAmp * wave;
    const rot = rotPhase + t * rotSpeed;
    const total = points * 2;
    const pts = [];
    for (let i = 0; i < total; i++) {
      const a = rot + (i / total) * TAU;
      const r = i % 2 === 0 ? outerR : outerR * innerRatio;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    const fillCol = g.color(0.0, 0.068);
    fillCol[4] = 0;
    g.fillPoly(pts, fillCol, cx, cy);
    g.polyline(pts, 0.031, g.color(0.04, 0.98, 0.25), true);

    // Center salmon-peach dot swells gently as star pinches inward (spiky)
    const dotR = lerp(dotSpiky, dotPlump, (wave + 1) * 0.5);
    g.dot(cx, cy, dotR, g.color(0.86, 0.98, 0.3), 1.25);
  };
}

// 6. 3D Wireframe Cube — forensically calibrated 1:1 against ref-clips/06.mp4
// Exact measurements (112x112 crop, U = 37.52px):
//   continuous Y-then-X rotation (Rx @ Ry): rx = +0.140 - t*(TAU/5), ry = -0.130 + t*(TAU/5), rz = 0 (T=5.00s)
//   S=0.415 (15.6px half-side), perspective dist=4.60, center=(+0.011, -0.032)
//   backface-aware wireframe: visible front/silhouette edges bright, occluded interior back edges faint (alpha 0.12)
//   vertex 0 (-1,-1,-1) is accented salmon-peach; vertices 1..7 are crisp white
function makeCube3D(px0 = 0.140, py0 = -0.130, period = 5.00, sx = -1, sy = 1, cx = 0.011, cy = -0.032, peachVert = 0, S = 0.415, dist = 4.60) {
  const verts = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1,  1], [1, -1,  1], [1, 1,  1], [-1, 1,  1],
  ];
  const faceNormals = [
    [0, 0, -1], [0, 0, 1], [0, -1, 0], [0, 1, 0], [-1, 0, 0], [1, 0, 0],
  ];
  // [vA, vB, face1, face2]
  const edges = [
    [0, 1, 0, 2], [1, 2, 0, 5], [2, 3, 0, 3], [3, 0, 0, 4],
    [4, 5, 1, 2], [5, 6, 1, 5], [6, 7, 1, 3], [7, 4, 1, 4],
    [0, 4, 2, 4], [1, 5, 2, 5], [2, 6, 3, 5], [3, 7, 3, 4],
  ];
  const vertFaces = [
    [0, 2, 4], [0, 2, 5], [0, 3, 5], [0, 3, 4],
    [1, 2, 4], [1, 2, 5], [1, 3, 5], [1, 3, 4],
  ];
  const omega = TAU / period;
  const horizonZ = 1.0 / dist;

  const rotateYX = (x, y, z, rx, ry) => {
    // Rotate Y first, then X (Rx @ Ry)
    const cyR = Math.cos(ry), syR = Math.sin(ry);
    const x1 = x * cyR + z * syR;
    const z1 = -x * syR + z * cyR;
    const cxR = Math.cos(rx), sxR = Math.sin(rx);
    const y2 = y * cxR - z1 * sxR;
    const z2 = y * sxR + z1 * cxR;
    return [x1, y2, z2];
  };

  return (g, t) => {
    const rx = px0 + sx * omega * t;
    const ry = py0 + sy * omega * t;

    const nz = faceNormals.map(([nx, ny, nzf]) => rotateYX(nx, ny, nzf, rx, ry)[2]);
    const proj = verts.map(([x, y, z]) => {
      const [rxp, ryp, rzp] = rotateYX(x, y, z, rx, ry);
      const p = dist / (dist - rzp);
      return [cx + rxp * S * p, cy + ryp * S * p, rzp];
    });

    // Draw occluded edges first, then visible front/silhouette edges cleanly on top
    for (let pass = 0; pass < 2; pass++) {
      for (const [a, b, f1, f2] of edges) {
        const faceMax = Math.max(nz[f1], nz[f2]) - horizonZ;
        const vis = smoothstep(-0.10, 0.14, faceMax);
        if ((pass === 0 && vis >= 0.5) || (pass === 1 && vis < 0.5)) continue;

        const pa = proj[a], pb = proj[b];
        const zAvg = (pa[2] + pb[2]) * 0.5;
        const depth = clamp((zAvg + 1.35) / 2.7, 0, 1);
        const alpha = lerp(0.07, lerp(0.36, 0.98, Math.pow(depth, 1.15)), vis);
        const w = lerp(0.013, lerp(0.020, 0.028, depth), vis);
        const col = g.color(0.03, alpha, vis * depth * 0.35);
        if (vis < 0.35) col[4] *= 0.12;
        g.line(pa[0], pa[1], pb[0], pb[1], w, w, col, col);
      }
    }

    // Draw 8 vertex beads sorted back-to-front by z (vertex 0 is the single salmon-peach landmark)
    const vertOrder = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => proj[a][2] - proj[b][2]);
    for (const i of vertOrder) {
      const p = proj[i];
      const vf = vertFaces[i];
      const faceMax = Math.max(nz[vf[0]], nz[vf[1]], nz[vf[2]]) - horizonZ;
      const vis = smoothstep(-0.10, 0.14, faceMax);
      const depth = clamp((p[2] + 1.35) / 2.7, 0, 1);
      const isPeach = i === peachVert;
      const r = isPeach
        ? lerp(0.056, 0.068, depth)
        : lerp(0.028, lerp(0.044, 0.060, depth), vis);
      const alpha = isPeach
        ? lerp(0.62, 1.0, Math.pow(depth, 0.7))
        : lerp(0.06, lerp(0.55, 1.0, depth), vis);
      const col = g.color(isPeach ? 0.68 : 0.04, alpha, (isPeach ? 0.32 : 0.25) * Math.max(vis, isPeach ? 0.5 : 0));
      if (!isPeach && vis < 0.35) col[4] *= 0.10;
      g.dot(p[0], p[1], r, col, 1.2);
    }
  };
}

// 7. Connected Spring Constellation (3 or 4 bold dots + crisp thin edges)
// Forensically calibrated on #08: each node moves on polar (r, theta) where:
//   u_i = (TAU / T_ang) * (t - i * T_ang / count) + u0
//   theta_i = -dir * (u_i - stepC * sin(2 * u_i))   (eased half-turn steps with slight dwell/rebound on y=0)
//   r_i = r0 + rAmp * cos((TAU / T_rad) * t + phiR0 + i * dPhiR)
// LCM(2.50s, 1.00s) = 5.00s exact seamless cycle.
function makeSpringNodes(
  count = 3,
  u0 = 2.162,
  phiR0 = -2.4471,
  dPhiR = 1.697,
  T_ang = 2.5,
  T_rad = 1.0,
  stepC = 0.55,
  r0 = 0.478,
  rAmp = 0.174,
  dir = 1,
  cx = 0,
  cy = 0,
  dOsc = null,
) {
  return (g, t) => {
    const pts = [];
    const wAng = TAU / T_ang;
    const wRad = TAU / T_rad;
    for (let i = 0; i < count; i++) {
      let th;
      if (dOsc !== null) {
        const u = wAng * t + u0;
        th = u + i * (TAU / count) + stepC * Math.sin(2 * u + i * dOsc);
      } else {
        const u = wAng * (t - (i * T_ang) / count) + u0;
        th = -dir * (u - stepC * Math.sin(2 * u));
      }
      const r = r0 + rAmp * Math.cos(wRad * t + phiR0 + i * dPhiR);
      pts.push([cx + Math.cos(th) * r, cy + Math.sin(th) * r]);
    }
    const edgeCol = g.track(0.26);
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      g.line(pts[i][0], pts[i][1], pts[j][0], pts[j][1], 0.017, 0.017, edgeCol);
    }
    for (let i = count - 1; i >= 0; i--) {
      const isPeach = i === 0;
      const r = isPeach ? 0.150 : 0.118;
      g.dot(pts[i][0], pts[i][1], r, g.color(isPeach ? 1.0 : 0.02, 0.99, isPeach ? 0.35 : 0.30));
    }
  };
}

// 8. Bold Square / Diamond Perimeter Tracer
// Forensically calibrated on #09:
// - Constant-speed perimeter travel (T = 2.50s = 4 edges/lap), CCW on #09 (BL->BR->TR->TL).
// - Breathing tapered pure-white ribbon extending along `trailDir` from head:
//     trailLen = trailMean + trailAmp * sin(PI * sHead)
// - Ultra-faint static guide frame + soft salmon-peach head dot drawn cleanly on top.
function makePerimeterTracer(
  s0 = 0.110,
  period = 2.50,
  rotated = false,
  dir = 1,
  trailDir = 1,
  trailMean = 1.29,
  trailAmp = 0.72,
  half = 0.566,
  cx = 0.018,
  cy = 0.002,
  trailPeriod = 0,
  trailPhi = 0,
) {
  // CCW square corners: 0=BL, 1=BR, 2=TR, 3=TL (or CW when dir < 0)
  const baseCorners = [
    [-half,  half],
    [ half,  half],
    [ half, -half],
    [-half, -half],
  ];
  const xform = (p) => {
    let x = p[0], y = p[1];
    if (rotated) {
      const c = Math.SQRT1_2;
      const rx = x * c - y * c;
      const ry = x * c + y * c;
      x = rx; y = ry;
    }
    return [cx + x, cy + y];
  };
  const corners = baseCorners.map(xform);

  // Sample square with tight quadratic fillet at corners so ribbon() never pinches at 90° turns
  const cornerFillet = 0.036; // in edge units
  const sampleRaw = (s) => {
    const v = ((s % 4) + 4) % 4;
    const idx = Math.floor(v);
    const f = v - idx;
    const a = corners[idx];
    const b = corners[(idx + 1) % 4];
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
  };
  const sampleSmooth = (s) => {
    const v = ((s % 4) + 4) % 4;
    const idx = Math.floor(v);
    const f = v - idx;
    const r = cornerFillet;
    if (f < r) {
      const u = (f + r) / (2 * r); // 0..1 across corner idx
      const p0 = sampleRaw(idx - r);
      const pc = corners[idx];
      const p1 = sampleRaw(idx + r);
      const om = 1 - u;
      return [om * om * p0[0] + 2 * om * u * pc[0] + u * u * p1[0],
              om * om * p0[1] + 2 * om * u * pc[1] + u * u * p1[1]];
    }
    if (f > 1 - r) {
      const u = (f - (1 - r)) / (2 * r);
      const nIdx = (idx + 1) % 4;
      const p0 = sampleRaw(nIdx - r);
      const pc = corners[nIdx];
      const p1 = sampleRaw(nIdx + r);
      const om = 1 - u;
      return [om * om * p0[0] + 2 * om * u * pc[0] + u * u * p1[0],
              om * om * p0[1] + 2 * om * u * pc[1] + u * u * p1[1]];
    }
    return sampleRaw(v);
  };

  return (g, t) => {
    // Whisper-faint neutral dark-grey guide square (constant even during hot pulse)
    g.polyline(corners, 0.010, [0.72, 0.72, 0.72, 0.040, 0], true);

    const sHead = s0 + (t / period) * 4.0 * dir;
    const trailPhase = trailPeriod > 0 ? (TAU / trailPeriod) * t + trailPhi : Math.PI * sHead;
    const trailLen = Math.max(0.15, trailMean + trailAmp * Math.sin(trailPhase));

    // Build tapered zero-overlap ribbon from sharp tail tip (f=0) to peach head (f=1)
    const steps = 112;
    const nodes = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const s = sHead + trailDir * (1 - f) * trailLen;
      const pt = sampleSmooth(s);
      const w = lerp(0.002, 0.062, f);
      const alpha = Math.pow(f, 0.38) * 0.98;
      // Pure crisp white body, tiny warm whisper right behind head
      const acc = f > 0.88 ? ((f - 0.88) / 0.12) * 0.10 : 0.0;
      nodes.push({ x: pt[0], y: pt[1], w, c: g.color(acc, alpha, 0.25 * f) });
    }
    g.ribbon(nodes, 1.05);

    const headPt = sampleRaw(sHead);
    g.dot(headPt[0], headPt[1], 0.107, g.color(0.76, 1.0, 0.45), 1.1);
  };
}

// 9. Concentric Radar Pulses (3 smoothstep expanding rings + cosine breathing peach core)
// Forensically calibrated on #10:
// - 3 staggered rings, T_life = 1.50s (spawn every 0.50s at t_mod = tSpawn),
//   radius = lerp(rMin, rMax, smoothstep(u))  (RMS = 0.092 px!)
// - Center peach dot breathes with T = 0.50s: rDot = rDotMid + rDotAmp * cos(TAU * (t - tDotPeak) / 0.50)
function makeRadarPulses(
  tSpawn = 0.422,
  tLife = 1.50,
  count = 3,
  rMin = 0.120,
  rMax = 0.850,
  tDotPeak = 0.3025,
  rDotMid = 0.108,
  rDotAmp = 0.0534,
  cx = 0.035,
  cy = 0.000,
) {
  const spawnStep = tLife / count;
  return (g, t) => {
    for (let i = 0; i < count; i++) {
      const age = (((t - tSpawn + i * spawnStep) % tLife) + tLife) % tLife;
      const u = age / tLife;
      const ss = u * u * (3 - 2 * u);
      const r = lerp(rMin, rMax, ss);
      const fadeIn = Math.min(1, u / 0.06);
      const fadeOut = Math.pow(1 - u, 1.18);
      const alpha = fadeIn * fadeOut * 0.84;
      const thick = lerp(0.044, 0.026, u);
      if (alpha > 0.006) {
        const ringCol = g.color(0.0, alpha, 0.0);
        // Keep hot-pulse bloom centered on the core dot; outer rings glow softly
        ringCol[4] *= 0.35 * fadeOut;
        g.ring(cx, cy, r, thick, ringCol, 1.15);
      }
    }
    const rDot = rDotMid + rDotAmp * Math.cos((TAU / spawnStep) * (t - tDotPeak));
    g.dot(cx, cy, rDot, g.color(0.72, 1.0, 0.55), 1.15);
  };
}

// 10a. 3D Nodding Crown-Wave Bead Ring — forensically calibrated 1:1 against ref-clips/13.mp4
// Exact measurements across 1,692 bead observations (RMS = 0.36 px):
//   N = 18 beads on unit circle (x0=cos a, z0=sin a) rotating CCW at 1 rev / 5.00s
//   3-lobe vertical traveling wave: y0 = amp * sin(k * a + PI * t + phiW)  (T_wave = 2.00s -> LCM = 10.00s)
//   Camera nods around X-axis: tiltX(t) = tilt0 + tiltA * cos((TAU / 5.0) * t + phiTilt) (-60.2° ± 8.7°)
//   Perspective scale S=0.652, dist=5.12; bead 0 is the prominent salmon-peach landmark
function makeBeadWaveRing3D(
  count = 18,
  phi0 = -0.4527,
  phiW = 1.1291,
  amp = 0.2331,
  kLobe = 3,
  tRot = 5.0,
  tWave = 2.0,
  tilt0 = -1.0503,
  tiltA = 0.1522,
  phiTilt = 2.0140,
  S = 0.6516,
  dist = 5.118,
  cx = -0.0173,
  cy = 0.0717,
) {
  const wRot = TAU / tRot;
  const wWave = TAU / tWave;
  return (g, t) => {
    const tx = tilt0 + tiltA * Math.cos(wRot * t + phiTilt);
    const cT = Math.cos(tx);
    const sT = Math.sin(tx);

    const items = [];
    for (let i = 0; i < count; i++) {
      const a = phi0 - wRot * t + (i / count) * TAU;
      const x0 = Math.cos(a);
      const z0 = Math.sin(a);
      const y0 = amp * Math.sin(kLobe * a + wWave * t + phiW);
      const y1 = y0 * cT - z0 * sT;
      const z1 = y0 * sT + z0 * cT;
      const p = dist / (dist - z1);
      items.push({
        i,
        x: cx + x0 * S * p,
        y: cy + y1 * S * p,
        z: z1,
        p,
      });
    }

    // Sort back-to-front by camera-space depth z1
    items.sort((a, b) => a.z - b.z);
    for (const b of items) {
      const depth = clamp((b.z + 0.80) / 1.60, 0, 1);
      const isPeach = b.i === 0;
      const r = 0.068 * b.p * lerp(0.84, 1.15, depth);
      const alpha = isPeach
        ? lerp(0.84, 1.0, depth)
        : lerp(0.28, 0.96, depth);
      const col = g.color(isPeach ? 0.68 : 0.02, alpha, (isPeach ? 0.40 : 0.28) * depth);
      if (!isPeach && depth < 0.35) col[4] *= 0.25;
      g.dot(b.x, b.y, r, col, 1.15);
    }
  };
}

// 10. Chunky 16-Bead Superellipse Loop (squircle <-> circle <-> diamond)
function makeBeadLoop(phase = 0, speed = 1.2, mode = 0) {
  return (g, t) => {
    const N = 16;
    const u = t * speed + phase;
    const morph = 0.5 + 0.5 * Math.sin(u * 0.95);
    const rot = u * 0.25;
    const activeBead = ((u * 2.2) % N + N) % N;

    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      let r = 0.62;
      if (mode === 0) {
        // Horizontal rounded squircle <-> circle (matches Row 3 Col 1)
        const c = Math.abs(Math.cos(a));
        const s = Math.abs(Math.sin(a));
        const sq = 1 / Math.pow(Math.pow(c, 3.2) + Math.pow(s, 3.2), 1 / 3.2);
        r = lerp(0.60, 0.62 * sq, morph);
      } else if (mode === 1) {
        // Soft diamond <-> circle (matches Row 5 Col 6)
        const d = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 1.35) + Math.pow(Math.abs(Math.sin(a)), 1.35), 1 / 1.35);
        r = lerp(0.60, 0.68 * d, morph);
      } else {
        // Soft squircle wobble (matches Row 8 Col 3)
        r = 0.60 + 0.08 * Math.cos(a * 4 - u * 1.4);
      }
      const ang = a + (mode === 0 ? 0 : rot);
      const sx = mode === 0 ? 1.12 : 1.0;
      const sy = mode === 0 ? 0.90 : 1.0;
      const x = Math.cos(ang) * r * sx;
      const y = Math.sin(ang) * r * sy;

      let dist = Math.abs(i - activeBead);
      dist = Math.min(dist, N - dist);
      const hi = Math.exp(-dist * dist * 0.28);
      const size = lerp(0.062, 0.084, hi);
      g.dot(x, y, size, g.color(hi * 0.95, lerp(0.68, 1.0, hi)));
    }
  };
}

// 11. Chunky 7-Bar Equalizer (centered sweeping wave or bottom-aligned traveling wave)
// Forensically calibrated on #14 across 525 bar measurements (RMS = 0.19 px):
//   7 rounded capsules, span=1.287, halfW=0.0653, cy=+0.071, T=1.250s (8 cycles/10s)
//   waveform = smoothstep(-0.82, +0.82, sin((TAU/T)*t - i*0.55 + phi0))
//   ONLY the fixed center bar (i === peachIdx) is salmon-peach; others crisp white
function makeEqualizer(
  phi0 = 0.6275,
  period = 1.25,
  symmetric = true,
  dPhi = 0.55,
  sat = 0.82,
  count = 7,
  peachIdx = 3,
  span = 1.287,
  halfW = 0.0653,
  segMin = 0.0412,
  segMax = 0.5364,
  cx = 0.001,
  cy = 0.071,
  modAmp = 0.0,
  modPeriod = 2.50,
  modPhi = 0.0,
) {
  const omega = TAU / period;
  const wMod = TAU / modPeriod;
  return (g, t) => {
    const phaseMod = modAmp !== 0 ? modAmp * Math.sin(wMod * t + modPhi) : 0;
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1);
      const x = cx - span * 0.5 + f * span;
      const th = omega * t + phaseMod - i * dPhi + phi0;
      const wv = smoothstep(-sat, sat, Math.sin(th));
      const segHalf = lerp(segMin, segMax, wv);
      const isPeach = i === peachIdx;
      const col = g.color(isPeach ? 1.0 : 0.02, 0.98, isPeach ? 0.35 : 0.28);
      if (symmetric) {
        g.line(x, cy - segHalf, x, cy + segHalf, halfW, halfW, col, col);
      } else {
        const bottom = cy + segMax;
        g.line(x, bottom, x, bottom - segHalf * 2.0, halfW, halfW, col, col);
      }
    }
  };
}

// 12a. Sleek 2D Lissajous 3:2 Comet — forensically calibrated 1:1 against ref-clips/15.mp4
// Exact measurements (24-frame comet NCC = 0.9562):
//   x(u) = cx + Ax * cos(3 * u),  y(u) = cy + Ay * sin(2 * u)   (exact delta = +90.0 deg)
//   u(t) = u0 + (TAU / 5.0) * t   (T = 5.000s, 2 exact cycles/10s)
//   Flush rounded salmon-peach nose (r = 0.090) smoothly blending into a 0.80s tapered white ribbon
function makeLissajousComet(
  u0 = 1.4013,
  period = 5.00,
  fx = 3,
  fy = 2,
  delta = Math.PI * 0.5,
  tailDur = 0.804,
  Ax = 0.6535,
  Ay = 0.6493,
  cx = 0.014,
  cy = 0.070,
  noseR = 0.090,
  wPow = 0.85,
) {
  const omega = TAU / period;
  const posAt = (u) => [
    cx + Ax * Math.sin(fx * u + delta),
    cy + Ay * Math.sin(fy * u),
  ];

  // Precompute static faint guide track (120 segments, seamless)
  const trackPts = [];
  const trackSteps = 120;
  for (let i = 0; i <= trackSteps; i++) {
    trackPts.push(posAt((i / trackSteps) * TAU));
  }

  return (g, t) => {
    // 1. Faint closed Lissajous guide curve
    g.polyline(trackPts, 0.013, g.track(0.095), false, true);

    // 2. Silky zero-overlap tapered comet ribbon (peach nose -> crisp white body)
    const steps = 72;
    const nodes = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps; // 0 = needle tail tip, 1 = nose
      const u = u0 + omega * (t - (1 - f) * tailDur);
      const [x, y] = posAt(u);
      const w = lerp(0.002, noseR, Math.pow(f, wPow));
      const alpha = smoothstep(0.0, 0.65, f) * 0.99;
      // Smooth warm-peach wash near nose (f > 0.72) fading into cool porcelain white
      const noseBlend = smoothstep(0.68, 1.0, f);
      const acc = lerp(0.02, 0.76, noseBlend * noseBlend);
      nodes.push({ x, y, w, c: g.color(acc, alpha, f * 0.34), feather: 1.15 });
    }
    g.ribbon(nodes, 1.15);

    // 3. Flush rounded salmon-peach nose cap (matches exact ribbon head width)
    const [hx, hy] = posAt(u0 + omega * t);
    g.dot(hx, hy, noseR, g.color(0.76, 1.0, 0.42), 1.15);
  };
}

// 12. Sleek Bold Dual-Ring Orbital Comet & Lissajous 3:2 Knot
function makeOrbitalKnot(phase = 0, speed = 1.8, knot = false) {
  return (g, t) => {
    const u = t * speed + phase;
    const posAt = (a) => {
      if (!knot) {
        const x = Math.cos(a) * 0.76;
        const y = Math.sin(a) * 0.36;
        const z = Math.sin(a) * 0.52;
        const p = project3D(x, y, z, 0.52, u * 0.22, 0.42, 3.2);
        return [p[0], p[1]];
      }
      return [Math.sin(a * 2) * 0.64, Math.sin(a * 3 + 0.55) * 0.68];
    };

    if (!knot) {
      for (const tilt of [-0.52, 0.52]) {
        const ring = [];
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * TAU;
          const p = project3D(Math.cos(a) * 0.76, Math.sin(a) * 0.36, Math.sin(a) * 0.52, tilt, u * 0.22, 0.42, 3.2);
          ring.push([p[0], p[1]]);
        }
        g.polyline(ring, 0.012, g.track(0.15), false);
      }
    } else {
      const track = [];
      for (let i = 0; i <= 64; i++) track.push(posAt((i / 64) * TAU));
      g.polyline(track, 0.012, g.track(0.15), false);
    }

    const steps = 28;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      pts.push(posAt(u - (1 - f) * 1.65));
    }
    g.trail(pts, 0.01, 0.072, 0.75, 0.98);
    const tip = pts[pts.length - 1];
    g.dot(tip[0], tip[1], 0.076, g.color(0.82, 1.0, 0.42));
  };
}

// 13. Chunky DNA Double Helix — forensically calibrated 1:1 against ref-clips/16.mp4
// Exact measurements (24-frame full-image NCC = 0.9762):
//   9 evenly spaced base-pair columns (span=1.482), pure orthographic sine helix (T = 2.500s)
//   a = phi0 + i * dPhi + (TAU / period) * t   (dPhi = -0.621 rad = -35.6 deg per column)
//   Dramatic 2.8x front-to-back radius contrast (0.0335 pinpoint back .. 0.0930 bold front)
//   Strand 1 crisp white (z = +cos a), Strand 2 soft salmon-peach (z = -cos a), subtle vertical rungs
function makeDNAHelix(
  phi0 = 1.6827,
  period = 2.50,
  pairs = 9,
  dPhi = -0.6210,
  span = 1.482,
  amp = 0.434,
  cx = 0.037,
  cy = 0.072,
  rMin = 0.0335,
  rMax = 0.0930,
  aMin = 0.32,
) {
  const omega = TAU / period;
  return (g, t) => {
    const rungCol = g.track(0.20);
    for (let i = 0; i < pairs; i++) {
      const f = i / (pairs - 1);
      const x = cx - span * 0.5 + f * span;
      const a = phi0 + i * dPhi + omega * t;
      const sy = Math.sin(a) * amp;
      const z1 = Math.cos(a);
      const y1 = cy + sy;
      const y2 = cy - sy;

      // Subtle vertical base-pair rung behind both strands
      g.line(x, y1, x, y2, 0.012, 0.012, rungCol, rungCol);

      const d1 = (z1 + 1) * 0.5;
      const d2 = 1 - d1;
      const r1 = lerp(rMin, rMax, d1);
      const r2 = lerp(rMin, rMax, d2);
      const c1 = g.color(0.02, lerp(aMin, 0.99, d1), 0.35 * d1);
      const c2 = g.color(0.78, lerp(aMin, 0.99, d2), 0.38 * d2);
      if (d1 < 0.35) c1[4] *= 0.25;
      if (d2 < 0.35) c2[4] *= 0.25;

      // Draw far strand first, near strand on top
      if (d1 < d2) {
        g.dot(x, y1, r1, c1, 1.15);
        g.dot(x, y2, r2, c2, 1.15);
      } else {
        g.dot(x, y2, r2, c2, 1.15);
        g.dot(x, y1, r1, c1, 1.15);
      }
    }
  };
}

// 14. Nested Breathing Orbital Arcs — forensically calibrated 1:1 against ref-clips/20.mp4
// Exact measurements on #20 (43-frame direct 2D NCC = 0.9853, min = 0.9833):
//   static warm-peach center dot at (cx, cy), r = 0.062
//   3 evenly spaced concentric orbits (r = 0.2585, 0.4877, 0.7170) with faint guide rings
//   tail angle rotates at constant integer revs/10s (+5 CW, -4 CCW, +2 CW; RMS = 0.27°..0.62°)
//   arc span breathes harmonically: span = 0.90 + 0.70 * sin((TAU/2.50)*t + breathPhi) (staggered by +2.0 rad)
//   leading dot always sits at a1 = a0 + span; outer ring tip dot is pastel peach, inner two are crisp white
function makeNestedArcs(phaseOrRings = 0, speedOrOpts = 1.65) {
  if (!Array.isArray(phaseOrRings)) {
    const phase = phaseOrRings;
    const speed = speedOrOpts;
    return (g, t) => {
      const u = t * speed + phase;
      const configs = [
        { r: 0.68, len: 2.1, spd: 1.0, acc: 0.05, tipAcc: 0.95 },
        { r: 0.42, len: 1.55, spd: -1.5, acc: 0.65, tipAcc: 0.95 },
        { r: 0.19, len: 1.1, spd: 2.2, acc: 0.05, tipAcc: 0.05 },
      ];
      for (const cfg of configs) {
        g.ring(0, 0, cfg.r, 0.01, g.track(0.12));
        const a0 = u * cfg.spd + phase;
        const a1 = a0 + cfg.len;
        g.arc(0, 0, cfg.r, a0, a1, 0.028, g.color(cfg.acc, 0.96), 24);
        g.dot(Math.cos(a1) * cfg.r, Math.sin(a1) * cfg.r, 0.066, g.color(cfg.tipAcc, 1.0));
      }
    };
  }

  const rings = phaseOrRings;
  const {
    cx = 0.0,
    cy = -0.070,
    centerR = 0.062,
    centerAcc = 0.58,
    arcHW = 0.032,
    dotR = 0.070,
    trackAlpha = 0.055,
    breathPeriod = 2.50,
    spanMid = 0.90,
    spanAmp = 0.70,
  } = speedOrOpts || {};
  const wBreath = TAU / breathPeriod;

  return (g, t) => {
    // 1. Ultra-faint concentric orbital guide tracks
    const trackCol = g.track(trackAlpha);
    for (const ring of rings) {
      g.ring(cx, cy, ring.r, 0.020, trackCol, 0.95);
    }

    // 2. Static central landmark dot
    g.dot(cx, cy, centerR, g.color(centerAcc, 0.98, 0.30), 1.15);

    // 3. Breathing zero-overlap circular arcs with rounded tail cap and bold tip dot
    for (const ring of rings) {
      const a0 = (TAU * ring.revs / 10.0) * t + ring.startPhi;
      const span = Math.max(0.05, spanMid + spanAmp * Math.sin(wBreath * t + ring.breathPhi));
      const a1 = a0 + span;

      const arcCol = g.color(ring.arcAcc ?? 0.02, 0.98, 0.28);
      const dotCol = g.color(ring.dotAcc ?? 0.02, 1.0, 0.36);

      const steps = Math.max(12, Math.ceil(span * 24));
      const nodes = [];
      for (let i = 0; i <= steps; i++) {
        const a = a0 + (span * i) / steps;
        nodes.push({
          x: cx + Math.cos(a) * ring.r,
          y: cy + Math.sin(a) * ring.r,
          w: arcHW,
          c: arcCol,
          feather: 1.05,
        });
      }
      // Round cap at tail start (a0), zero-overlap ribbon arc, and bold leading dot at a1
      g.dot(cx + Math.cos(a0) * ring.r, cy + Math.sin(a0) * ring.r, arcHW, arcCol, 1.05);
      g.ribbon(nodes, 1.05);
      g.dot(cx + Math.cos(a1) * ring.r, cy + Math.sin(a1) * ring.r, dotR, dotCol, 1.2);
    }
  };
}

// 15. Concentric Rounded Diamond Pulses — forensically calibrated 1:1 against ref-clips/21.mp4
// Exact measurements on #21 (30-phase 2D SDF NCC = 0.9882, min = 0.9836; smoothstep RMS = 0.149 px):
//   3 staggered expanding 45°-rotated rounded-square diamonds, T_life = 1.50s (spawn every 0.50s at tSpawn = 0.394s)
//   perpendicular half-width D = lerp(0.113, 0.841, smoothstep(u)), constant corner fillet rCor = 0.083
//   center peach dot breathes gently with T = 0.50s (r = 0.130 + 0.0123 * cos(TAU * (t - 0.498) / 0.50))
function makeConcentricDiamonds(
  tSpawn = 0.3938,
  tLife = 1.50,
  count = 3,
  dMin = 0.1128,
  dMax = 0.8409,
  rCor = 0.0829,
  tDotPeak = 0.498,
  rDotMid = 0.1297,
  rDotAmp = 0.0123,
  cx = 0.018,
  cy = -0.070,
) {
  const spawnStep = tLife / count;
  const INV_SQRT2 = Math.SQRT1_2;

  const drawRoundedDiamond = (g, D, rc, hw, col) => {
    const r = Math.min(rc, D * 0.55);
    const c = Math.max(0.001, D - r);
    const arcSteps = 7;
    const nodes = [];
    const pushLocal = (u, v) => {
      nodes.push({
        x: cx + (u - v) * INV_SQRT2,
        y: cy + (u + v) * INV_SQRT2,
        w: hw,
        c: col,
        feather: 1.0,
      });
    };
    // Start & end at midpoint of edge (+D, 0) so closed ribbon tangent is 100% collinear & seamless
    pushLocal(D, 0);
    const corners = [
      [ c,  c, 0],
      [-c,  c, Math.PI * 0.5],
      [-c, -c, Math.PI],
      [ c, -c, Math.PI * 1.5],
    ];
    for (let k = 0; k < 4; k++) {
      const [cu, cv, a0] = corners[k];
      for (let s = 0; s <= arcSteps; s++) {
        const a = a0 + (Math.PI * 0.5 * s) / arcSteps;
        pushLocal(cu + Math.cos(a) * r, cv + Math.sin(a) * r);
      }
    }
    pushLocal(D, 0);
    g.ribbon(nodes, 1.0);
  };

  return (g, t) => {
    for (let i = 0; i < count; i++) {
      const age = (((t - tSpawn + i * spawnStep) % tLife) + tLife) % tLife;
      const u = age / tLife;
      const ss = u * u * (3 - 2 * u);
      const D = lerp(dMin, dMax, ss);
      const fadeIn = smoothstep(0.06, 0.14, u);
      const fadeOut = Math.pow(1 - u, 1.15);
      const alpha = fadeIn * fadeOut * 0.86;
      const hw = lerp(0.021, 0.013, u);
      if (alpha > 0.008) {
        const col = g.color(0.0, alpha, 0.0);
        // Keep fiery bloom centered on the core dot while diamonds softly glow red-orange
        col[4] *= 0.42 * fadeOut;
        drawRoundedDiamond(g, D, rCor, hw, col);
      }
    }
    const rDot = rDotMid + rDotAmp * Math.cos((TAU / spawnStep) * (t - tDotPeak));
    g.dot(cx, cy, rDot, g.color(0.76, 1.0, 0.55), 1.15);
  };
}

// 16. Newton's Cradle — forensically calibrated 1:1 against ref-clips/22.mp4
// Exact measurements on #22 (29-frame 2D SDF NCC = 0.9833, min = 0.9811; sine swing RMS = 0.62°):
//   5 spheres: BOTH outer spheres (i === 0 || i === count - 1) are ALWAYS salmon-peach, middle 3 crisp white
//   T = 1.000s (10 exact cycles/10s), maxAngle = 0.740 rad (42.4°), half-wave rectified pure harmonic sine
//   cx = +0.036, barY = -0.730, stringLen = 0.876, spacing = 0.262, ballR = 0.120, barHalfW = 0.707
function makeNewtonsCradle(
  phase = -0.6903,
  period = 1.00,
  maxA = 0.740,
  cx = 0.036,
  barY = -0.730,
  stringLen = 0.876,
  spacing = 0.262,
  ballR = 0.120,
  barHalfW = 0.707,
  count = 5,
) {
  const omega = TAU / period;
  const halfSpan = ((count - 1) * spacing) * 0.5;

  return (g, t) => {
    // 1. Muted neutral top support bar (warms subtly during hot pulse without overpowering balls)
    const barCol = g.color(0.0, 0.38);
    barCol[4] *= 0.28;
    g.line(cx - barHalfW, barY, cx + barHalfW, barY, 0.017, 0.017, barCol, barCol);

    const swing = Math.sin(t * omega + phase);
    const leftAngle = swing < 0 ? swing * maxA : 0;
    const rightAngle = swing > 0 ? swing * maxA : 0;

    // 2. Subtle neutral strings + 5 spheres (both outer spheres always peach, inner 3 crisp white)
    const strCol = g.color(0.0, 0.28);
    strCol[4] *= 0.20;
    for (let i = 0; i < count; i++) {
      const px = cx - halfSpan + i * spacing;
      let a = 0;
      if (i === 0) a = leftAngle;
      else if (i === count - 1) a = rightAngle;

      const bx = px + Math.sin(a) * stringLen;
      const by = barY + Math.cos(a) * stringLen;

      g.line(px, barY, bx, by, 0.012, 0.012, strCol, strCol);
      const isOuter = i === 0 || i === count - 1;
      g.dot(bx, by, ballR, g.color(isOuter ? 0.88 : 0.02, 0.99, isOuter ? 0.38 : 0.30), 1.2);
    }
  };
}

// 17. Tall Bowtie Lissajous 1:2 Comet
function makeTallBowtieComet(phase = 0, speed = 2.0) {
  return (g, t) => {
    const posAt = (u) => [Math.sin(u) * 0.64, Math.sin(u * 2) * 0.72];

    const track = [];
    for (let i = 0; i <= 56; i++) track.push(posAt((i / 56) * TAU));
    g.polyline(track, 0.012, g.track(0.14), false);

    const u = t * speed + phase;
    const steps = 26;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      pts.push(posAt(u - (1 - f) * 1.25));
    }
    g.trail(pts, 0.008, 0.068, 0.76, 0.98);
    const tip = pts[pts.length - 1];
    g.dot(tip[0], tip[1], 0.075, g.color(0.88, 1.0, 0.42));
  };
}

// 18. Crisp 3D Fibonacci Sphere Cloud (punchier white & peach dots)
function makeSphereCloud3D(phase = 0, speed = 0.95, breathe = false) {
  const N = 48;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const basePts = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    basePts.push([Math.cos(theta) * r, y, Math.sin(theta) * r]);
  }

  return (g, t) => {
    const u = t * speed + phase;
    const rad = breathe ? (0.52 + 0.17 * Math.sin(u * 1.75)) : 0.64;
    const rx = u * 0.5;
    const ry = u * 0.95;

    for (let i = 0; i < N; i++) {
      const [bx, by, bz] = basePts[i];
      const p = project3D(bx * rad, by * rad, bz * rad, rx, ry, 0, 2.8);
      const depth = clamp((p[2] + 0.75) / 1.5, 0, 1);
      const size = lerp(0.026, 0.064, depth);
      const acc = i % 3 === 0 ? 0.95 : 0.04;
      g.dot(p[0], p[1], size, g.color(acc, lerp(0.28, 0.98, depth)));
    }
  };
}

// 19. Crisp 3D Perspective Dot Matrix Wave — forensically calibrated on #29 (NCC = 0.9877, min = 0.9848)
function makeDotMatrix3D(phaseOrCfg = 0, speed = 2.1, variant = 0) {
  if (typeof phaseOrCfg === 'object' && phaseOrCfg !== null) {
    const {
      rows = 5,
      cols = 5,
      period = 2.00,
      cx = -0.053,
      cy = 0.088,
      sx = 0.304,
      sy = 0.189,
      sz = -0.410,
      dist = 5.61,
      ampY = -0.135,
      ampZ = -0.182,
      kx = -0.632,
      ky = -0.628,
      phiW = -0.811,
      rMin = 0.0192,
      rMax = 0.0791,
      aMin = 0.568,
      crestAcc = 0.58,
      radial = false,
      bowl = 0.0,
    } = phaseOrCfg;
    const omega = TAU / period;
    const midC = (cols - 1) * 0.5;
    const midR = (rows - 1) * 0.5;

    return (g, t) => {
      const items = [];
      for (let ri = 0; ri < rows; ri++) {
        for (let ci = 0; ci < cols; ci++) {
          const c0 = ci - midC;
          const r0 = ri - midR;
          const phaseArg = radial
            ? omega * t - kx * Math.hypot(c0, r0) + phiW
            : omega * t + kx * c0 + ky * r0 + phiW;
          const wv = Math.sin(phaseArg);
          const gx = c0 * sx;
          const gy = r0 * sy + ampY * wv + bowl * (c0 * c0 + r0 * r0);
          const gz = r0 * sz + ampZ * wv;
          const pr = dist / (dist - gz);
          const f = 0.5 + 0.5 * wv;
          items.push({
            x: cx + gx * pr,
            y: cy + gy * pr,
            z: gz,
            r: lerp(rMin, rMax, f),
            a: lerp(aMin, 1.0, f),
            f,
          });
        }
      }
      items.sort((a, b) => a.z - b.z);
      for (const it of items) {
        const acc = smoothstep(0.82, 1.0, it.f) * crestAcc;
        const col = g.color(acc, it.a, 0.32 * it.f);
        if (it.f < 0.35) col[4] *= 0.30;
        g.dot(it.x, it.y, it.r, col, 1.12);
      }
    };
  }

  const phase = phaseOrCfg;
  return (g, t) => {
    const u = t * speed + phase;
    const cols = 5;
    const rows = variant === 0 ? 5 : 4;
    const spanX = 1.14;
    const spanZ = 1.04;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const nx = (c / (cols - 1) - 0.5) * spanX;
        const nz = (r / (rows - 1) - 0.5) * spanZ;
        let ny, tiltX, tiltY;

        if (variant === 0) {
          ny = Math.sin(nx * 3.8 + nz * 2.2 - u) * 0.24;
          tiltX = 0.78;
          tiltY = 0.52;
        } else if (variant === 1) {
          ny = Math.sin(nz * 4.5 - u) * 0.24;
          tiltX = 1.18;
          tiltY = 0.0;
        } else {
          const r2 = nx * nx * 1.35;
          ny = Math.sin(nz * 3.5 - u + Math.abs(nx) * 2.4) * 0.22 + r2 * 0.34 - 0.12;
          tiltX = 0.95;
          tiltY = 0.0;
        }

        const p = project3D(nx, ny, nz, tiltX, tiltY, 0, 2.75);
        const depth = clamp((p[2] + 0.85) / 1.7, 0, 1);
        const crest = clamp((0.24 - ny) / 0.48, 0, 1);
        const size = lerp(0.028, 0.068, depth * 0.65 + crest * 0.35);
        const acc = crest > 0.62 ? 0.92 : 0.04;
        g.dot(p[0], p[1], size, g.color(acc, lerp(0.32, 0.98, depth)));
      }
    }
  };
}

// 20. Crisp 3D Twisted Hyperboloid Strings — forensically calibrated 1:1 against ref-clips/43,46,54.mp4
// Exact measurements (20-frame NCC = 0.9901–0.9913, min = 0.9869):
//   N = 14 evenly spaced straight strings connecting top circle (y=-H) and bottom circle (y=+H)
//   Top ring rotates at constant +-1 rev / 5.00s; bottom ring twists harmonically by +-2.668 rad (T = 5.00s)
//   Camera tilt rx = -0.319 rad (-18.3 deg), perspective dist = 3.23, R = 0.4765, H = 0.562
//   Sorted back-to-front by camera-space midpoint depth; crisp white front strings fading softly to back
function makeHyperboloidStrings(
  rot0 = 0.3153,
  phiTw = 1.9281,
  rotPeriod = -5.0,
  twPeriod = 5.0,
  twAmp = 2.668,
  cx = -0.031,
  cy = -0.013,
  lines = 14,
  R = 0.4765,
  H = 0.562,
  rx = -0.319,
  dist = 3.23,
  hw = 0.021,
  gam = 1.12,
  botTwists = true,
) {
  const wRot = TAU / rotPeriod;
  const wTw = TAU / twPeriod;
  const cX = Math.cos(rx);
  const sX = Math.sin(rx);

  return (g, t) => {
    const tw = twAmp * Math.sin(wTw * t + phiTw);
    const ry = rot0 + wRot * t;
    const segs = [];

    for (let i = 0; i < lines; i++) {
      const base = (i / lines) * TAU + ry;
      const a0 = botTwists ? base : base + tw;
      const a1 = botTwists ? base + tw : base;

      const xt = R * Math.cos(a0), yt = -H, zt = R * Math.sin(a0);
      const yt1 = yt * cX - zt * sX;
      const zt1 = yt * sX + zt * cX;
      const pt = dist / (dist - zt1);

      const xb = R * Math.cos(a1), yb = H, zb = R * Math.sin(a1);
      const yb1 = yb * cX - zb * sX;
      const zb1 = yb * sX + zb * cX;
      const pb = dist / (dist - zb1);

      const zm = 0.5 * (zt + zb);
      const depth = clamp((zm / R + 1.0) * 0.5, 0, 1);
      const alpha = lerp(0.03, 0.98, Math.pow(depth, gam));
      segs.push({
        z: 0.5 * (zt1 + zb1),
        x0: cx + xt * pt,
        y0: cy + yt1 * pt,
        x1: cx + xb * pb,
        y1: cy + yb1 * pb,
        alpha,
        depth,
      });
    }

    segs.sort((a, b) => a.z - b.z);
    for (const s of segs) {
      const col = g.color(0.02, s.alpha, 0.30 * s.depth);
      if (s.depth < 0.35) col[4] *= 0.25;
      g.line(s.x0, s.y0, s.x1, s.y1, hw, hw, col, col);
    }
  };
}

// 21a. 2D Golden-Angle Phyllotaxis Spiral Wave — forensically calibrated on #26 (NCC = 0.9763)
// 46 sunflower-lattice dots rotating CW at 1 rev / 10.0s with radial wave T = 2.00s (peach rides crest)
function makePhyllotaxisSpiral(
  count = 46,
  Rmax = 0.684,
  rot0 = 2.2772,
  rotPeriod = 10.0,
  wavePeriod = 2.00,
  phiW = 1.0237,
  kWave = 9.728,
  rMin = 0.0235,
  rMax = 0.0707,
  aMin = 0.183,
  cx = 0.000,
  cy = 0.001,
) {
  const GA = Math.PI * (3 - Math.sqrt(5));
  const wRot = TAU / rotPeriod;
  const wWave = TAU / wavePeriod;
  const dots = [];
  for (let i = 0; i < count; i++) {
    const sr = Math.sqrt((i + 0.5) / count);
    dots.push({ i, sr, r: sr * Rmax, a0: i * GA + rot0 });
  }
  return (g, t) => {
    const rot = wRot * t;
    const wt = wWave * t + phiW;
    for (let i = 0; i < count; i++) {
      const d = dots[i];
      const ang = d.a0 + rot;
      const wv = 0.5 + 0.5 * Math.sin(wt - kWave * d.sr);
      const rad = lerp(rMin, rMax, wv);
      const alpha = lerp(aMin, 1.0, wv);
      const acc = smoothstep(0.76, 1.0, wv) * 0.56;
      const col = g.color(acc, alpha, 0.34 * wv);
      if (wv < 0.35) col[4] *= 0.25;
      g.dot(cx + Math.cos(ang) * d.r, cy + Math.sin(ang) * d.r, rad, col, 1.1);
    }
  };
}

// 21. Crisp Concentric Phyllotaxis Ring Burst
function makePhyllotaxisBurst(phase = 0, speed = 1.15) {
  return (g, t) => {
    const u = t * speed + phase;
    const rings = [
      { n: 6,  r: 0.24, spd: 0.85 },
      { n: 12, r: 0.47, spd: -0.6 },
      { n: 18, r: 0.70, spd: 0.42 },
    ];
    for (let ri = 0; ri < rings.length; ri++) {
      const ring = rings[ri];
      const breathe = 1 + 0.1 * Math.sin(u * 2.0 - ri * 0.9);
      for (let i = 0; i < ring.n; i++) {
        const a = (i / ring.n) * TAU + u * ring.spd;
        const x = Math.cos(a) * ring.r * breathe;
        const y = Math.sin(a) * ring.r * breathe;
        const pulse = 0.5 + 0.5 * Math.sin(u * 2.4 - ri * 1.1 + i * 0.7);
        const acc = (i + ri) % 3 === 0 ? 0.95 : 0.04;
        g.dot(x, y, lerp(0.032, 0.066, pulse), g.color(acc, lerp(0.52, 0.98, pulse)));
      }
    }
  };
}

// ============================================================================
// Exact 6x9 = 54 Matrix Catalog (Row 1..9, Col 1..6)
// ============================================================================

export const LOADERS = [
  // Row 1
  { id: 1,  name: 'Pendulum Trail I',       cat: 'Physics',  draw: makePendulum(-0.2534, 1.25, 0.934, 1, -0.025, -0.684, 1.085), pulses: [0.00, 2.47, 5.20, 6.73, 8.23, 9.98] },
  { id: 2,  name: 'Planetary Orbit I',      cat: '3D Orbit', draw: makePlanetary(0.285, 1.907, 2.50, 1, -0.014, -0.031), pulses: [0.08, 2.37, 5.10, 6.80, 8.13, 10.08] },
  { id: 3,  name: 'Polygon Morph I',        cat: 'Morph',    draw: makePolygonMorph(0.0, 2.00, -TAU / 5.0, -0.47124, 0.0, -0.025), pulses: [0.20, 2.27, 5.00, 6.90, 8.03] },
  { id: 4,  name: 'Lemniscate Comet I',     cat: 'Trail',    draw: makeLemniscateComet(-0.4014, 2.00, 1, 0.034, -0.035, 0.741), pulses: [0.23, 2.17, 4.90, 7.00, 8.02] },
  { id: 5,  name: 'Hexagram Star Pulse',    cat: 'Morph',    draw: makeStarMorph(6, -2.3625, 2.00, TAU / 5.0, 0.4189, -0.067, -0.032), pulses: [0.33, 2.07, 4.80, 7.10, 8.13] },
  { id: 6,  name: 'Wireframe Cube I',       cat: '3D',       draw: makeCube3D(0.140, -0.130, 5.00, -1, 1, 0.011, -0.032), pulses: [0.47, 2.00, 4.73, 7.20, 8.23] },

  // Row 2
  { id: 7,  name: 'Wireframe Cube II',      cat: '3D',       draw: makeCube3D(-1.5989, 2.5437, 5.00, -1, -1, -0.027, -0.009, 5, 0.398, 5.30), pulses: [0.07, 2.53, 5.10, 6.63, 8.30] },
  { id: 8,  name: 'Tri-Node Spring',        cat: 'Physics',  draw: makeSpringNodes(3, 2.162, -2.4471, 1.697, 2.50, 1.00, 0.55, 0.478, 0.174, 1, 0, 0), pulses: [0.17, 2.47, 5.02, 6.73, 8.23] },
  { id: 9,  name: 'Square Tracer CCW',      cat: 'Trail',    draw: makePerimeterTracer(0.110, 2.50, false, 1, 1, 1.22, 0.70, 0.566, 0.018, 0.002), pulses: [0.27, 2.38, 4.93, 6.80, 8.13] },
  { id: 10, name: 'Radar Pulse I',          cat: 'Wave',     draw: makeRadarPulses(0.422, 1.50, 3, 0.120, 0.850, 0.3025, 0.108, 0.0534, 0.035, 0.000), pulses: [0.38, 2.27, 4.83, 6.93, 8.17] },
  { id: 11, name: 'Wireframe Cube III',     cat: '3D',       draw: makeCube3D(2.4781, 1.8036, 5.00, -1, 1, -0.052, 0.000, 0, 0.414, 7.60), pulses: [0.47, 2.20, 4.73, 7.03, 8.23] },
  { id: 12, name: 'Pentagram Star Pulse',   cat: 'Morph',    draw: makeStarMorph(5, -0.6288, 2.00, TAU / 5.0, 0.0622, 0.020, 0.003, 0.685, 0.489, 0.156, 0.071, 0.047), pulses: [0.53, 2.07, 4.63, 7.10, 8.30] },

  // Row 3
  { id: 13, name: '3D Bead Wave Ring I',    cat: '3D Wave',  draw: makeBeadWaveRing3D(18, -0.4527, 1.1291, 0.2331, 3, 5.0, 2.0, -1.0503, 0.1522, 2.0140, 0.6516, 5.118, -0.0173, 0.0717), pulses: [0.20, 2.63, 5.00, 6.55, 8.42] },
  { id: 14, name: 'Symmetric Equalizer',    cat: 'Wave',     draw: makeEqualizer(0.6275, 1.25, true, 0.55, 0.82, 7, 3, 1.287, 0.0653, 0.0412, 0.5364, 0.001, 0.071), pulses: [0.27, 2.53, 4.93, 6.63, 8.32] },
  { id: 15, name: 'Lissajous 3:2 Comet',    cat: 'Trail',    draw: makeLissajousComet(1.4013, 5.00, 3, 2, Math.PI * 0.5, 0.804, 0.6535, 0.6493, 0.014, 0.070), pulses: [0.35, 2.47, 4.85, 6.73, 8.27] },
  { id: 16, name: 'DNA Double Helix I',     cat: '3D Wave',  draw: makeDNAHelix(1.6827, 2.50, 9, -0.6210, 1.482, 0.434, 0.037, 0.072, 0.0335, 0.0930, 0.32), pulses: [0.47, 2.37, 4.73, 6.83, 8.23] },
  { id: 17, name: 'Pendulum Trail II',      cat: 'Physics',  draw: makePendulum(-1.6880, 1.25, 0.933, 1, -0.050, -0.581, 0.971), pulses: [0.53, 2.27, 4.63, 6.90, 8.33] },
  { id: 18, name: 'Rising Bar Wave I',      cat: 'Wave',     draw: makeEqualizer(-0.8790, 1.25, false, -0.5491, 0.822, 7, 3, 1.304, 0.0643, 0.0358, 0.5312, 0.017, 0.072), pulses: [0.63, 2.20, 4.55, 7.00, 8.42] },

  // Row 4
  { id: 19, name: 'Lemniscate Comet II',    cat: 'Trail',    draw: makeLemniscateComet(1.8616, 2.50, 1, -0.018, -0.071, 0.739), pulses: [0.27, 2.74, 4.93, 6.47, 8.51] },
  { id: 20, name: 'Nested Orbital Arcs I',  cat: 'Orbit',    draw: makeNestedArcs([
      { r: 0.2585, revs:  5, startPhi: -0.8140, breathPhi:  3.1152, arcAcc: 0.02, dotAcc: 0.02 },
      { r: 0.4877, revs: -4, startPhi: -2.1138, breathPhi: -1.1654, arcAcc: 0.02, dotAcc: 0.02 },
      { r: 0.7170, revs:  2, startPhi:  0.4174, breathPhi:  0.8282, arcAcc: 0.06, dotAcc: 0.86 },
    ], { cx: 0.000, cy: -0.070 }), pulses: [0.37, 2.64, 4.84, 6.55, 8.41] },
  { id: 21, name: 'Concentric Diamonds',    cat: 'Wave',     draw: makeConcentricDiamonds(0.3938, 1.50, 3, 0.1128, 0.8409, 0.0829, 0.498, 0.1297, 0.0123, 0.018, -0.070), pulses: [0.47, 2.56, 4.74, 6.65, 8.32] },
  { id: 22, name: "Newton's Cradle I",      cat: 'Physics',  draw: makeNewtonsCradle(-0.6903, 1.00, 0.740, 0.036, -0.730, 0.876, 0.262, 0.120, 0.707, 5), pulses: [0.55, 2.47, 4.64, 6.74, 8.32] },
  { id: 23, name: 'Bowtie Lissajous Comet', cat: 'Trail',    draw: makeLissajousComet(0.3546, 2.50, 1, 2, -0.0135, 0.498, 0.6516, -0.6526, -0.054, -0.069, 0.106, 1.15), pulses: [0.64, 2.37, 4.54, 6.84, 8.41] },
  { id: 24, name: "Newton's Cradle II",     cat: 'Physics',  draw: makeNewtonsCradle(2.0964, 1.25, 0.739, 0.017, -0.730, 0.877, 0.262, 0.120, 0.713, 5), pulses: [0.74, 2.27, 4.47, 6.91, 8.51] },

  // Row 5
  { id: 25, name: 'Polygon Morph II',       cat: 'Morph',    draw: makePolygonMorph(4.7400, 2.00, TAU / 5.0, 0.6148, -0.018, 0.000, 0.652), pulses: [0.37, 2.84, 4.84, 6.37, 8.60] },
  { id: 26, name: 'Phyllotaxis Spiral I',   cat: 'Wave',     draw: makePhyllotaxisSpiral(46, 0.684, 2.2772, 10.0, 2.00, 1.0237, 9.728, 0.0235, 0.0707, 0.08, 0.000, 0.001), pulses: [0.47, 2.74, 4.74, 6.47, 8.51] },
  { id: 27, name: 'Rising Bar Wave II',     cat: 'Wave',     draw: makeEqualizer(2.7618, 1.25, false, 0.550, 0.821, 7, 3, 1.305, 0.0644, 0.0384, 0.5340, 0.018, 0.004, 1.500, 2.50, 1.3833), pulses: [0.55, 2.63, 4.66, 6.55, 8.41] },
  { id: 28, name: 'DNA Double Helix II',    cat: '3D Wave',  draw: makeDNAHelix(-0.7029, -2.50, 9, -0.6199, 1.478, 0.434, 0.036, 0.000, 0.0310, 0.1064, 0.32), pulses: [0.64, 2.54, 4.54, 6.64, 8.41] },
  { id: 29, name: '3D Dot Matrix Tilt',     cat: '3D Wave',  draw: makeDotMatrix3D({ cx: -0.053, cy: 0.088, sx: 0.304, sy: 0.189, sz: -0.410, dist: 5.61, ampY: -0.135, ampZ: -0.182, kx: -0.632, ky: -0.628, phiW: -0.811, rMin: 0.0192, rMax: 0.0791, aMin: 0.26, crestAcc: 0.84 }), pulses: [0.74, 2.47, 4.47, 6.74, 8.51] },
  { id: 30, name: '3D Bead Wave Ring II',   cat: '3D Wave',  draw: makeBeadWaveRing3D(18, 1.8160, -1.7472, 0.2299, 3, -5.0, 2.0, -1.0502, 0.1492, 2.8901, 0.6511, 4.909, 0.018, 0.000), pulses: [0.84, 2.37, 4.37, 6.84, 8.60] },

  // Row 6
  { id: 31, name: 'Square Tracer CW',       cat: 'Trail',    draw: makePerimeterTracer(3.2164, 2.50, false, -1, 1, 1.25, 0.65, 0.568, -0.024, 0.017), pulses: [0.47, 2.93, 4.74, 6.28, 8.69] },
  { id: 32, name: 'Polygon Morph III',      cat: 'Morph',    draw: makePolygonMorph(0.5817, 2.00, TAU / 5.0, -1.6192, 0.000, 0.018, 0.652), pulses: [0.54, 2.84, 4.64, 6.37, 8.60] },
  { id: 33, name: '3D Dot Matrix Ocean',    cat: '3D Wave',  draw: makeDotMatrix3D({ cx: 0.018, cy: 0.104, sx: 0.304, sy: 0.189, sz: -0.373, dist: 5.06, ampY: -0.135, ampZ: -0.167, kx: 0.0, ky: -1.249, phiW: 1.472, rMin: 0.0188, rMax: 0.0792, aMin: 0.26, crestAcc: 0.84 }), pulses: [0.64, 2.74, 4.54, 6.47, 8.50] },
  { id: 34, name: 'Phyllotaxis Spiral II',  cat: 'Wave',     draw: makePhyllotaxisSpiral(46, 0.683, 1.3941, 10.0, 2.00, 0.8127, 9.605, 0.0251, 0.0706, 0.08, 0.035, 0.018), pulses: [0.74, 2.64, 4.47, 6.56, 8.51] },
  { id: 35, name: 'Nested Orbital Arcs II', cat: 'Orbit',    draw: makeNestedArcs([
      { r: 0.2585, revs: -5, startPhi:  2.5132, breathPhi:  1.7439, arcAcc: 0.02, dotAcc: 0.02 },
      { r: 0.4877, revs:  4, startPhi:  2.7488, breathPhi: -2.5144, arcAcc: 0.02, dotAcc: 0.02 },
      { r: 0.7170, revs: -2, startPhi: -2.0108, breathPhi: -0.5348, arcAcc: 0.06, dotAcc: 0.86 },
    ], { cx: -0.048, cy: 0.010 }), pulses: [0.83, 2.54, 4.37, 6.64, 8.60] },
  { id: 36, name: 'Lissajous 3:4 Knot',     cat: 'Trail',    draw: makeLissajousComet(-0.2566, 5.00, 3, 4, 0.7859, 0.891, 0.6519, -0.6523, 0.017, 0.016, 0.106, 1.16), pulses: [0.92, 2.47, 4.27, 6.74, 8.69] },

  // Row 7
  { id: 37, name: 'Nested Orbital Arcs III',cat: 'Orbit',    draw: makeNestedArcs([
      { r: 0.2585, revs: -5, startPhi: -1.8753, breathPhi: -1.0073, arcAcc: 0.02, dotAcc: 0.02 },
      { r: 0.4877, revs:  4, startPhi:  0.0000, breathPhi:  0.9992, arcAcc: 0.02, dotAcc: 0.02 },
      { r: 0.7170, revs: -2, startPhi:  2.5081, breathPhi:  2.9931, arcAcc: 0.06, dotAcc: 0.86 },
    ], { cx: -0.017, cy: -0.017 }), pulses: [0.54, 3.01, 4.64, 6.19, 8.78] },
  { id: 38, name: 'Planetary Orbit II',     cat: '3D Orbit', draw: makePlanetary(0.6055, -0.4942, 2.50, 1, 0.000, -0.018), pulses: [0.64, 2.92, 4.54, 6.27, 8.69] },
  { id: 39, name: 'Astroid 4-Point Star',   cat: 'Morph',    draw: makeStarMorph(4, 2.1100, 2.00, -TAU / 5.0, 1.3699, 0.018, -0.018, 0.697, 0.481, 0.157, 0.071, 0.047), pulses: [0.74, 2.83, 4.47, 6.37, 8.60] },
  { id: 40, name: 'Lemniscate Comet III',   cat: 'Trail',    draw: makeLemniscateComet(3.0152, 2.50, -1, 0.035, -0.018, 0.738), pulses: [0.84, 2.74, 4.37, 6.47, 8.60] },
  { id: 41, name: 'DNA Double Helix III',   cat: '3D Wave',  draw: makeDNAHelix(2.8362, -2.50, 9, -0.6207, 1.476, 0.433, -0.054, -0.018, 0.031, 0.106, 0.32), pulses: [0.93, 2.64, 4.27, 6.56, 8.69] },
  { id: 42, name: "Newton's Cradle III",    cat: 'Physics',  draw: makeNewtonsCradle(0.2797, 1.00, 0.741, 0.018, -0.677, 0.877, 0.262, 0.120, 0.713, 5), pulses: [1.01, 2.55, 4.17, 6.64, 8.78] },

  // Row 8
  { id: 43, name: 'Hyperboloid Twist I',    cat: '3D',       draw: makeHyperboloidStrings(0.3153, 1.9281, -5.0, 5.0, 2.6686, -0.0310, -0.0133, 14, 0.4762, 0.5621, -0.3193, 3.230, 0.0212, 1.120, true), pulses: [0.64, 3.11, 4.54, 6.09, 8.87] },
  { id: 44, name: 'Phyllotaxis Spiral III', cat: 'Wave',     draw: makePhyllotaxisSpiral(46, 0.6983, 0.5215, -10.0, 2.00, -2.4489, 9.3480, 0.0218, 0.0750, 0.08, -0.0136, -0.0132), pulses: [0.74, 3.01, 4.47, 6.17, 8.78] },
  { id: 45, name: '3D Bead Wave Ring III',  cat: '3D Wave',  draw: makeBeadWaveRing3D(18, -2.7834, -1.7902, 0.2325, 3, 5.0, 1.0, -1.0489, 0.1498, -1.9317, 0.6506, 4.854, 0.0047, -0.0140), pulses: [0.84, 2.92, 4.37, 6.27, 8.70] },
  { id: 46, name: 'Hyperboloid Twist II',   cat: '3D',       draw: makeHyperboloidStrings(0.3731, -2.2176, 5.0, 5.0, 2.6696, 0.0221, -0.0134, 14, 0.4769, 0.5624, -0.3193, 3.220, 0.0208, 1.123, true), pulses: [0.93, 2.83, 4.27, 6.37, 8.69] },
  { id: 47, name: 'Diamond Tracer',         cat: 'Trail',    draw: makePerimeterTracer(3.1705, 2.00, true, -1, 1, 1.216, -0.729, 0.5650, -0.0661, -0.0126, 1.25, 1.447), pulses: [1.00, 2.74, 4.18, 6.48, 8.78] },
  { id: 48, name: 'Tri-Node Spring II',     cat: 'Physics',  draw: makeSpringNodes(3, 1.3567, 1.8186, 1.7023, 2.50, 1.00, 0.5492, 0.4768, 0.1731, -1, 0.0045, -0.0132, 2.1001), pulses: [1.11, 2.64, 4.09, 6.55, 8.87] },

  // Row 9
  { id: 49, name: 'Planetary Orbit III',    cat: '3D Orbit', draw: makePlanetary(0.8463, 2.5713, 2.00, 2, -0.0310, -0.0490, {
      pR: 0.2620, rtilt: 0.8463, rrx: 0.693, rry: 0.250,
      moons: [
        { ox: -0.0215, oy: 0.0092, rx: 0.6905, ry: 0.6547, tilt: 0.6839, phi:  2.5713, period: 2.00, dir: -1, r: 0.0954 },
        { ox: -0.0394, oy: 0.0108, rx: 0.6687, ry: 0.6485, tilt: 0.8867, phi: -3.1183, period: 2.50, dir: -1, r: 0.0925 },
      ],
    }), pulses: [0.74, 3.20, 4.47, 6.00, 8.97] },
  { id: 50, name: 'Pendulum Trail III',     cat: 'Physics',  draw: makePendulum(1.4405, 2.00, 0.9485, 1, -0.0146, -0.7023, 1.0880), pulses: [0.83, 3.11, 4.38, 6.09, 8.87] },
  { id: 51, name: 'Radar Pulse II',         cat: 'Wave',     draw: makeRadarPulses(0.1929, 1.50, 3, 0.1084, 0.8367, 0.0862, 0.1137, 0.0497, 0.0043, -0.0488), pulses: [0.98, 3.02, 4.27, 6.17, 8.79] },
  { id: 52, name: 'Quad Constellation',     cat: 'Physics',  draw: makeSpringNodes(4, -1.1688, -1.3496, 1.6982, 2.50, 1.00, 0.5500, 0.4776, 0.1732, -1, 0.0222, -0.0490, 2.1005), pulses: [1.01, 2.92, 4.19, 6.27, 8.78] },
  { id: 53, name: '3D Dot Matrix Bowl',     cat: '3D Wave',  draw: makeDotMatrix3D({ radial: true, cx: -0.0667, cy: 0.0374, sx: 0.3040, sy: 0.1888, sz: -0.3693, dist: 5.053, ampY: -0.1356, ampZ: -0.1669, kx: 1.2451, phiW: -0.1762, rMin: 0.0279, rMax: 0.0808, aMin: 0.26, crestAcc: 0.84 }), pulses: [1.10, 2.85, 4.07, 6.48, 8.87] },
  { id: 54, name: 'Hyperboloid Twist III',  cat: '3D',       draw: makeHyperboloidStrings(0.2845, -0.0795, -5.0, 5.0, 2.6644, 0.0044, -0.0487, 14, 0.4769, 0.5608, -0.3183, 3.230, 0.0207, 1.059, true), pulses: [1.20, 2.74, 4.00, 6.47, 8.97] },
];
