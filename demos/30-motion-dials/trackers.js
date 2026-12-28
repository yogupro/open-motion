'use strict'

function energy(f) {
  const surface = sample(
    f,
    [60, 56, 55, 59, 78, 95, 102, 100, 99, 101, 101, 99, 100, 100, 99, 97, 89, 80, 73, 70, 65, 62, 61, 61],
  )
  const level = 76 + 14 * ease(f, 27, 62)
  const t = (turn * f) / 240
  // 六边形排列，圆点在能量边缘缩小并变色。
  for (let row = -11; row <= 11; row++) {
    const y = row * 9.94 - 0.27
    for (let col = -10; col <= 10; col++) {
      const x = (col + (row % 2) * 0.5) * 11.46
      const r = Math.hypot(x, y)
      if (r < 51 || r > 116) continue
      const depth = y + surface
      const crest = depth + sin(x * 0.038 + t * 3) * 3.1 + sin(x * 0.13 - t * 4) * 1.5
      const size =
        1.18 + 0.0325 * depth + 0.34 * cos(depth * 0.077 - 2 * t - 2.1) + 0.12 * cos(x * 0.056 - 3 * t + 1.4)
      dot(
        x,
        y,
        crest < -5 ? 0.65 : abs(crest) <= 5 ? 2.13 : min(5.24, max(1.5, size)),
        crest < -5 ? ash : crest <= 5 ? orange : black,
      )
    }
  }
  roll(
    f,
    [
      [36, 8],
      [56, 9],
      [140, 8],
      [196, 7],
    ],
    -16,
    -7,
    55,
    black,
    545,
    10,
    0.98,
  )
  if (f < 25 || f >= 140) {
    roll(
      f,
      [
        [1, 6, 8],
        [62, 0],
        [140, 9],
        [146, 8],
        [153, 7],
        [159, 6],
        [165, 5],
        [172, 4],
        [179, 3],
        [185, 2],
        [192, 1],
        [198, 0],
        [204, 9],
        [210, 8],
        [236, 7, 9],
      ],
      16,
      -7,
      55,
      black,
      545,
      6,
      0.98,
    )
  } else digit(level, 16, -7, 55, black, 545)
  text('Energy', 0, 28, 14, ink, 390)
}

function keys(f) {
  ctx.translate(0.55, 0)
  const angle = sample(f, [32, 32, 36, 49, 57, 49, 33, 24, 24, 20, 16, 12, 8, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 24])
  const found = ease(f, 129, 143) - ease(f, 205, 220)
  const spread = 9 + 56 * (ease(f, 69, 141) - ease(f, 209, 232))
  for (let i = 0; i < 44; i++) {
    const a = (i * 360) / 44
    const distance = abs(mod(a - angle + 180, 360) - 180)
    const radius = 1.05 + 5.65 * exp(-0.5 * (distance / spread) ** 2)
    const color = distance < 4.1 + 180 * found ? orange : radius < 1.5 ? grey : white
    dot(sin(a * rad) * 103.5, -cos(a * rad) * 103.5, radius, color)
  }
  const showHere = ease(f, 132, 141) - ease(f, 213, 221)
  clip(-78, -34, 156, 54)
  roll(
    f,
    [
      [75, '3'],
      [96, '2'],
      [117, '1'],
      [218, '2', 5],
      [223, '3', 5],
      [228, '4', 6],
    ],
    -28,
    -9 - 55 * showHere,
    54,
    white,
    340,
    10,
    1,
  )
  text('m', 21, -10 - 55 * showHere, 54)
  const rest = ease(f, 135, 144) - ease(f, 211, 219)
  text('H', -37, -10 + 55 * (1 - showHere), 54, white, 335)
  text('ere', 17, -10 - 55 * (1 - rest), 54, white, 335, -1)
  ctx.restore()
  text('Keys', 0, 29, 14, grey)
}

function sleep(f) {
  const mins = sleepMinutes(f)
  const end = -24 + (mins * 228) / 462
  const radii = [79, 90, 100.5]
  const stages = [
    [-24, 2],
    [-10, 1],
    [17, 0],
    [55, 1],
    [68, 2],
    [73, 1],
    [79, 2],
    [97, 1],
    [111, 0],
    [139, 1],
    [154, 2],
    [160, 1],
    [180, 2],
    [204, 1],
  ]
  ctx.lineCap = 'round'
  for (const radius of radii) arc(radius, -24, 204, faint, 0.9)
  for (let i = 0; i < stages.length - 1; i++) {
    const [a, ring] = stages[i],
      [b, next] = stages[i + 1]
    const r = radii[ring]
    if (a >= end) break
    if (end > a + 3) arc(r, a + 1.5, min(end, b) - 1.5, a === 154 ? orange : white, a === 154 ? 1.7 : 5.4)
    if (end >= b) ray(b, r, radii[next], '#a4a4a4', 1.2)
    else dot(sin(end * rad) * r, -cos(end * rad) * r, 4, orange)
  }
  text('23:08', -78, -42, 12.5, grey)
  text('06:50', -67, 77, 12.5, grey)
  text(floor(mins / 60) + ' h ' + String(mins % 60).padStart(2, '0'), 0, -9, 40, white, 340, -0.6)
  roll(
    f,
    [
      [10, 'REM'],
      [32, 'Core'],
      [43, 'Deep'],
      [65, 'Core'],
      [89, 'Deep'],
      [104, 'Core'],
      [111, 'Awake'],
      [130, 'Core'],
      [144, 'REM'],
      [162, 'Slept well'],
    ],
    0,
    25,
    14.5,
    grey,
    350,
    10,
  )
}

function clock(f) {
  for (let i = 0; i < 60; i++) {
    const hour = i % 5 === 0
    ray(i * 6, hour ? 96 : 106, 110, hour ? black : '#686869', hour ? 1.6 : 1)
  }
  ctx.lineCap = 'round'
  ray(133, -13, 58, black, 5.8)
  ray(159.5, -14, 90, black, 3.9)
  // 完成一次整圈后保持，接回起始角。
  const angle = sample(
    f,
    [
      228, 223, 221, 231, 245, 262, 283, 305, 329, 355, 381, 408, 434, 460, 484, 507, 527, 545, 559, 570, 584, 588,
      588, 588,
    ],
    360,
  )
  ray(angle, -23, 99, orange, 1.35)
  dot(0, 0, 4.5, orange)
}

function translateVoice(f) {
  ctx.translate(0, 0.85)
  const t = (turn * f) / 240
  const amp = sample(
    f,
    [
      0.1, 0.1, 0.3, 0.63, 0.7, 0.85, 0.59, 1, 0.65, 0.12, 0.14, 0.38, 0.57, 0.64, 0.6, 0.56, 0.59, 0.87, 0.97,
      0.58, 0.1, 0.1, 0.1, 0.1,
    ],
  )
  const wave = (x) =>
    amp *
    exp(-((x / 65) ** 2)) *
    (6 * sin(0.21 * x - t * 15) + 4 * sin(0.34 * x + t * 13) + 2 * cos(0.49 * x - t * 17))
  ctx.beginPath()
  ctx.moveTo(-123, 125)
  for (let x = -123; x <= 123; x++) ctx.lineTo(x, wave(x))
  ctx.lineTo(123, 125)
  fill(paper)
  const width = round(16 + 50 * amp)
  ctx.beginPath()
  for (let x = -width; x <= width; x++) ctx.lineTo(x, wave(x))
  stroke(orange, 2.85)
  const en = ease(f, 8, 36) - ease(f, 219, 239)
  const pt = ease(f, 108, 151) - ease(f, 216, 237)
  text('English', 0, -89, 12, grey)
  text('Português', 0, 91, 12, ink)
  for (let i = 0; i < 2; i++) {
    ctx.globalAlpha = 0.55 + 0.45 * clamp(en * 2 - i)
    text(['Where is', 'gate 43?'][i], 0, -67 + 26 * i, 23)
    ctx.globalAlpha = 0.44 + 0.56 * clamp(pt * 2 - i)
    text(['Onde fica', 'a porta 43?'][i], 0, 36 + 26 * i, 23, black, 430)
  }
}

function distanceDial(f) {
  const value = sample(
    f,
    [35, 35, 35, 35, 34, 38, 50, 58, 58, 57, 57, 61, 74, 82, 82, 82, 82, 82, 82, 81, 73, 50, 36, 34],
  )
  for (let i = 0; i < 50; i++) {
    const a = (i * turn) / 50,
      major = i % 5 === 0
    ray(i * 7.2, major ? 99 : 104, 110, major ? white : faint, major ? 1.3 : 1)
    if (major)
      text(
        i / 5,
        84 * sin(a),
        -84 * cos(a),
        13.5,
        abs(i * 2 - value) < 2 ? dark : abs(i * 2 - value) < 10 ? white : grey,
      )
  }
  ray(value * 3.6, 64, 110, orange, 2.35)
  text(metresAway(f), 0, -11, 48, white, 345, -0.8)
  text('metres', 0, 26, 14, grey)
}

function satellite(f) {
  const x = 209 * sin(((f < 180 ? f - 60 : f - 300) * turn) / 1020)
  const y = 127 - Math.sqrt(209 ** 2 - x * x)
  const extent = ease(f, 0, 13) - ease(f, 108, 122)
  const pulse = mod(f / 20, 1)
  arc(209, -40, 40, faint, 1, 0, 127)
  const start = y + 9
  ctx.globalAlpha = 1 - ease(abs(x), 91, 135)
  for (let i = -10; i <= 10; i++) {
    const endX = mix(x * 0.54, i * 10.8, extent)
    const endY = mix(0, 101, extent)
    const length = 0.81 + 0.19 * extent
    line(
      x,
      start,
      mix(x, endX + i * 3.65 * (1 - extent), length),
      mix(start, endY + (1 - extent) * (11 - 0.26 * i * i), length),
      abs(i) === 10 ? white : '#ffffff36',
      abs(i) === 10 ? 1.1 : 0.55,
    )
  }
  for (let i = 0; i < 7; i++) {
    const u = (pulse + i) / 7
    const h = ease(f, 13, 31) - ease(f, 103, 122)
    if (h)
      line(x * (1 - u), mix(start, 46, u), x * (0.94 - u), mix(start, 46, u + 0.06), orange, (1 + 2.5 * u) * h)
  }
  ctx.globalAlpha = 1
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.asin(x / 209))
  ctx.fillStyle = white
  ctx.fillRect(-6.5, -9, 13, 18)
  ctx.fillRect(-4, 8, 8, 6)
  line(-17, 0, 17, 0, white, 1.4)
  for (const dir of [-1, 1]) {
    for (let i = 0; i <= 4; i++) line(dir * (14 + 8.5 * i), -9, dir * (14 + 8.5 * i), 9, white, 1.1)
    for (const j of [-8.5, 0, 8.5]) line(dir * 14, j, dir * 48, j, white, 1.1)
  }
  ctx.restore()
  dot(0, 167, 133, paper)
  text('SOS', 0, 65, 35, black, 530, -0.6)
  roll(
    f,
    [
      [0, 'Satellite found'],
      [107, 'Message sent'],
      [167, 'Searching'],
    ],
    0,
    94,
    12.5,
    ink,
  )
}

// 楼顶、两侧立面和窗带共用同一组等距坐标。楼群按从远到近的顺序绘制。
const blocks = [
  // 前角 x、y，两条投影边长和楼高。负高度标识深色楼。
  [-67, -94, 14, 22, 32],
  [-46, -93, 18, 12, 30],
  [9, -103, 13, 19, 25],
  [51, -87, 15, 19, 22],
  [80, -77, 22, 14, 31],
  [-87, -69, 21, 11, 15],
  [-64, -67, 20, 10, -33],
  [-41, -67, 11, 22, 4],
  [-16, -76, 11, 20, -48],
  [41, -77, 21, 10, -38],
  [70, -63, 21, 22, 8],
  [-17, -43, 21, 21, 7],
  [12, -59, 21, 21, 25],
  [41, -40, 20, 22, 16],
  [71, -27, 21, 11, 20],
  [102, -43, 20, 21, 31],
  [-104, -28, 12, 21, 26],
  [-86, -15, 10, 20, 15],
  [-46, -28, 20, 21, 23],
  [-34, -3, 20, 11, 11],
  [-75, -9, 10, 21, -42],
  [-46, 7, 20, 10, 11],
  [-17, -9, 11, 20, 5],
  [12, -25, 20, 22, 8],
  [41, -9, 21, 21, 21],
  [18, 7, 22, 10, 6],
  [70, 7, 21, 21, 14],
  [100, -9, 20, 22, 38],
  [124, 5, 21, 20, 12],
  [-115, -7, 12, 22, 11],
  [-104, 7, 10, 21, 9],
]

function building(x, y, left, right, height) {
  const h = abs(height),
    top = y - h,
    night = height < 0
  for (const side of [-left, right]) {
    const dy = abs(side) / 2
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(x + side, top - dy)
    ctx.lineTo(x + side, y - dy)
    ctx.lineTo(x, y)
    fill(side < 0 ? (night ? '#242428' : '#dedede') : night ? '#08080a' : '#b4b4b5')
    for (let j = 4; j < h; j += 4) line(x, top + j, x + side, top + j - dy, night ? '#58585c' : '#fafafa', 0.58)
  }
  ctx.beginPath()
  ctx.moveTo(x, top)
  ctx.lineTo(x - left, top - left / 2)
  ctx.lineTo(x + right - left, top - (left + right) / 2)
  ctx.lineTo(x + right, top - right / 2)
  fill(night ? '#242529' : '#fff')
}

function ride(f) {
  const dx = sample(
    f,
    [
      26.8, 26.6, 26.4, 26.1, 24.1, 21.8, 19, 16.8, 15, 13.3, 11, 9.6, 8.7, 6.6, 4.6, 3, 2, 1.8, 2.1, 3.3, 5.5,
      8.1, 16.8, 24.3,
    ],
  )
  for (const [x, y, left, right, h] of blocks) building(x + dx - 26, y, left, right, h)
  const progress = sample(
    f,
    [0, 0.01, 0.06, 0.15, 0.27, 0.36, 0.49, 0.59, 0.65, 0.69, 0.75, 0.85, 0.96, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
  )
  const points = [
    [-65, -84],
    [-15, -55],
    [-42, -39],
    [0, -13],
  ]
  const s = min(2, floor(progress * 3)),
    u = progress * 3 - s
  const x = dx + mix(points[s][0], points[s + 1][0], u)
  const y = mix(points[s][1], points[s + 1][1], u)
  ctx.beginPath()
  ctx.moveTo(x, y)
  const reveal = ease(f, 199, 220) + 1 - ease(f, 186, 190)
  for (let j = s + 1; reveal > 0 && j < 4; j++) {
    const u = clamp(reveal * 3 - j + 1)
    ctx.lineTo(dx + mix(points[j - 1][0], points[j][0], u), mix(points[j - 1][1], points[j][1], u))
    if (u < 1) break
  }
  stroke(orange, 2.8)
  if (progress < 0.999 && (f < 189 || f > 201)) {
    dot(x, y, 7, black)
    dot(x, y, 4, paper)
  } else if (f < 190) {
    for (let j = 0; j < 2; j++) {
      const r = 22 * mod(f / 23 + j * 0.5, 1)
      ctx.beginPath()
      ctx.ellipse(dx, -13, r, r * 0.55, 0, 0, turn)
      stroke(black, 1.6)
    }
  }
  line(dx, -38, dx, -13, black, 2)
  dot(dx, -45, 6.25, black)
  dot(dx, -45, 2, white)
  if (f < 125 || f > 209) {
    roll(
      f,
      [
        [56, 1],
        [190, 2],
      ],
      -36,
      47,
      40,
      black,
      525,
      9,
      1,
    )
    text('min', 13, 47, 40, black, 525)
  } else
    roll(
      f,
      [
        [56, '1 min'],
        [136, 'Here'],
        [190, '2 min'],
      ],
      0,
      47,
      40,
      black,
      525,
      10,
      1,
    )
  text('White Prius', 0, 78, 14, ink, 380)
}

function steps(f) {
  let value = 2 - 7 * ease(f, 202, 230)
  for (let i = 0; i < 7; i++) value += ease(f - 26.45 * i, 16, 26)
  ctx.lineCap = 'round'
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 20; i++) {
      const k = 2 * i + j
      const a = 9 * k
      const active = abs(k - (value + 30)) < 0.51
      arc(97 + 11 * j, a + 1, a + 8, active ? orange : k < value + 30 ? white : faint, active ? 5 : 3.6)
    }
  }
  text('6,48', -13, -8, 46, white, 345, -1)
  digit(value, 44, -8, 46, white, 345)
  text('steps', 0, 28, 14.5, grey)
}

function glucose(f) {
  ctx.translate(0, 0.85)
  const heights = [17, 15, 15, 20, 21, 18, 20, 32, 46, 50, 47, 44, 41, 34, 21, 9, 7, 13]
  const scroll = sample(
    f,
    [0, 6, 13, 20, 27, 34, 41, 47, 54, 61, 67, 73, 80, 85, 91, 100, 110, 119, 127, 135, 143, 151, 161, 171],
    180,
  )
  const at = (x) => sample(((x + 97 + scroll) / 180) * 240, heights)
  const y = sample(
    f,
    [8, 14, 16, 14, 14, 16, 18, 20, 20, 20, 18, 19, 24, 32, 40, 46, 50, 48, 44, 42, 36, 26, 14, 7],
  )
  ctx.beginPath()
  ctx.moveTo(-124, 124)
  for (let x = -124; x <= 64; x += 2) ctx.lineTo(x, mix(at(x), y, ease(x, 48, 64)))
  ctx.lineTo(64, 124)
  fill('#d6d6d6')
  ctx.setLineDash([2.3, 4.6])
  line(-122, -6, 122, -6, '#888988')
  line(-122, 55, 122, 55, '#888988')
  ctx.setLineDash([])
  line(64, y, 64, 125, orange, 2)
  dot(64, y, 5.5, orange)
  const pulse = 0.5 + 0.5 * cos((f / 30) * turn)
  for (let i = 0; i < 4; i++) arc(7 + pulse * 11, 90 * i + 40 * pulse - 26, 90 * i + 48, orange, 1.1, 64, y)
  text((tenthsGlucose(f) / 10).toFixed(1), 0, -63, 51, black, 530, -1.1)
  text('mmol/L', 0, -26, 14.5, ink, 370)
}

function speed(f) {
  const mbps = downloadRate(f)
  const angle = -135 + 0.54 * mbps
  for (let i = 0; i <= 54; i++) {
    const a = -135 + i * 5
    ray(a, i % 9 === 0 ? 96 : 103, 110, a < angle ? white : faint, i % 9 === 0 ? 1.6 : 1.2)
  }
  ray(angle, 84, 110, orange, 2.35)
  text('0', -44, 78, 13, grey)
  text('500', 43, 78, 13, grey)
  text(mbps, 0, -8, 55, white, 335, -1)
  roll(
    f,
    [
      [13, 'Mbps down'],
      [218, 'Connecting'],
    ],
    0,
    28,
    14,
  )
}

// 只有视觉包络，按圆周上的 24 个分区插值到 120 根频谱柱。
const bands = [
  [34, 52, 46, 48, 36, 35, 37, 34, 35, 39, 41, 27, 22, 26, 26, 25, 29, 45, 43, 23, 29, 39, 32, 23],
  [39, 40, 28, 28, 39, 46, 42, 36, 36, 40, 48, 43, 40, 35, 27, 25, 29, 44, 42, 23, 29, 39, 33, 31],
  [28, 33, 24, 22, 30, 40, 43, 39, 42, 48, 51, 34, 30, 37, 32, 26, 28, 43, 42, 23, 30, 43, 35, 25],
  [28, 30, 22, 20, 26, 36, 40, 38, 42, 46, 48, 30, 25, 29, 29, 27, 28, 43, 45, 35, 44, 48, 44, 32],
  [28, 31, 21, 18, 30, 44, 44, 42, 43, 44, 42, 28, 22, 26, 25, 24, 27, 45, 45, 28, 30, 37, 29, 23],
  [21, 28, 24, 22, 28, 33, 32, 30, 34, 40, 41, 26, 21, 26, 38, 47, 47, 50, 43, 20, 25, 32, 24, 17],
  [32, 43, 34, 22, 22, 28, 28, 26, 28, 32, 36, 26, 28, 34, 32, 24, 23, 42, 43, 23, 25, 30, 22, 17],
  [25, 26, 24, 24, 24, 27, 27, 25, 27, 31, 36, 27, 25, 27, 23, 19, 19, 32, 34, 21, 26, 32, 27, 23],
  [20, 23, 18, 18, 23, 30, 30, 29, 38, 46, 46, 35, 34, 34, 21, 17, 18, 31, 31, 19, 27, 35, 28, 21],
  [20, 24, 18, 16, 22, 32, 36, 36, 38, 40, 40, 26, 25, 30, 25, 21, 22, 37, 43, 33, 35, 47, 33, 20],
]
const bandLevels = bands[0].map((_, i) => bands.map((row) => row[i]))
function music(f) {
  const t = (turn * f) / 240
  const progress = 201 + 2.6 * (ease(f, 49, 181) - ease(f, 230, 240))
  const amplitudes = bandLevels.map((levels) => sample(f, levels))
  for (let i = 0; i < 120; i++) {
    const size = sample((i - 2) * 2, amplitudes) + 1.7 * sin(i * 0.83 + t * 2)
    ray(i * 3, 82.5 - 0.5 * size, 82.5 + 0.5 * size, i * 3 < progress ? white : faint, 1.55)
  }
  ray(progress, 69, 94, orange, 2.25)
  dot(0, 0, 50, paper)
  text('Clair de Lune', 0, -18, 12.5, black, 520)
  text('Debussy', 0, -1, 12, ink, 370)
  text('2:5', -3, 20, 12, orange, 530)
  roll(
    f,
    [
      [49, 3],
      [110, 4],
      [170, 5],
      [230, 2],
    ],
    8,
    20,
    12,
    orange,
    530,
    10,
    1,
  )
}
