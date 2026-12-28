'use strict'

function voice(f) {
  const peak = sample(
    f,
    [
      47, 48, 20, 32, 33, 48, 22, 52, 51, 39, 17, 12, 22, 12, 11, 40, 38, 20, 45, 25, 36, 28, 17, 44, 29, 52, 47,
      46, 21, 12, 11, 10, 10, 10, 10, 10, 10, 11, 11, 11,
    ],
  )
  const spread = sample(
    f,
    [
      1.25, 8, 12, 9, 2, 8, 11, 7, 9, 7, 8, 7, 5, 10, 6, 3, 7, 14, 7, 12, 8, 10, 9, 4, 9, 3, 5, 4, 7, 11, 10, 10,
      10, 10, 10, 10, 10, 10, 10, 10,
    ],
  )
  const cursor = f < 80 ? min(82, -69 + (f - 2) * 3.4) : min(82, 94 - (f - 90) * 2.05)
  const t = (f / 240) * turn
  ctx.lineCap = 'round'
  for (let i = -17; i <= 17; i++) {
    const x = 6.85 * i
    const floorHeight = 4 + 3 * (1 + sin(i * 0.45 - 7 * t)) * 0.5
    const shape = exp(-0.44 * (i / spread) ** 4)
    const pulse = 0.52 + 0.48 * cos(i * 2.7 + t * 18) ** 2
    const h = floorHeight + (peak - 6) * shape * pulse
    const speaking = f < 54 || (f > 83 && f < 178)
    line(x, -14 - h, x, -14 + h, speaking && abs(cursor - x) < 3.45 ? orange : white, 1.6)
  }
  roll(
    f,
    [
      [77, '16:45, gate 43'],
      [182, 'Ask me anything'],
      [233, 'When is my flight?', 8],
    ],
    0,
    79,
    14.5,
  )
}

function flight(f) {
  const u = f / 240
  text('16:45', 0, -61, 48, white, 335, -0.9)
  text('Gate 43', 0, -27, 14.5, grey)
  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 136, 145, 0, turn)
  ctx.clip()
  for (let i = -5; i < 6; i++) {
    const x = sin(((i - mod(3 * u, 1)) * PI) / 10) * 145
    ctx.beginPath()
    ctx.moveTo(0, -9)
    ctx.bezierCurveTo(0.55 * x, -9, x, 57, x, 136)
    stroke(faint)
  }
  for (const y of [8, 20, 36, 63, 95, 124]) {
    ctx.beginPath()
    ctx.moveTo(-150, y)
    ctx.quadraticCurveTo(0, y + 22 * (1 - y / 138), 150, y)
    stroke(faint)
  }
  ctx.restore()
  arc(145, -80, 80, white, 1.6, 0, 136)
  for (const [x, y, length, glow] of [
    [-81, -1, 47],
    [-4, -1, 51],
    [-13, 7, 53],
    [-92, 13, 41, true],
    [-15, 14, 48, true],
    [-40, 18, 65],
    [-16, 23, 27, true],
    [-30, 30, 49],
    [-17, 35, 75, true],
    [-8, 41, 67],
    [-1, 49, 87],
  ]) {
    const end = x + 4 * sin(turn * u * 4 + y)
    line(end - length - 8 * cos(turn * u * 3 - y), y, end, y, glow ? orange : white, glow ? 1.25 : 0.85)
  }
  ctx.save()
  ctx.translate(12, 24)
  ctx.beginPath()
  ctx.moveTo(27, 0)
  ctx.quadraticCurveTo(26, -4, 17, -4)
  for (const [x, y] of [
    [7, -4],
    [4, -9],
    [9, -9],
    [9, -13],
    [1, -13],
    [-8, -26],
    [-14, -26],
    [-8, -4],
    [-18, -4],
    [-23, -11],
    [-27, -11],
    [-24, 0],
    [-27, 11],
    [-23, 11],
    [-18, 4],
    [-8, 4],
    [-14, 26],
    [-8, 26],
    [1, 13],
    [9, 13],
    [9, 9],
    [4, 9],
    [7, 4],
    [17, 4],
  ])
    ctx.lineTo(x, y)
  ctx.quadraticCurveTo(26, 4, 27, 0)
  stroke(dark, 3.4)
  fill(white)
  ctx.restore()
  text('STN', -52, 97, 12.5)
  text('FAO', 52, 97, 12.5)
  line(-34, 97, 34, 97, faint, 1)
  const x = 35 * sin((u - 0.5) * PI) * (0.82 + 0.18 * cos((u - 0.5) * PI))
  dot(x, 97, 2.3 * min(1, f / 7, (240 - f) / 7), orange)
}

function temperature(f) {
  const value = tenthsCelsius(f) / 10
  const angle = sample(
    f,
    [22, 22, 22, 22, 25, 68, 89, 90, 90, 90, 90, 90, 90, 90, 53, -15, -23, -23, -22, -22, -22, -22, -21, 8],
  )
  for (let i = 0; i <= 54; i++) {
    const a = i * 5 - 135
    ray(a, i % 9 ? 102 : 96, 110, a <= (value - 21) * 22.5 ? black : ash, i % 9 ? 1.15 : 1.65)
  }
  ray(angle, 82, 110, orange, 2.4)
  text(value.toFixed(1) + '°', 0, -7, 55, black, 505, -0.7)
  roll(
    f,
    [
      [38, 'Heating to 23°', 4],
      [42, 'Heating to 24°', 4],
      [46, 'Heating to 25°'],
      [102, 'Holding 25°'],
      [130, 'Cooling to 25°', 5],
      [135, 'Cooling to 23°', 5],
      [140, 'Cooling to 20°'],
      [206, 'Holding 20°'],
      [220, 'Heating to 21°', 5],
      [225, 'Heating to 22°'],
    ],
    0,
    35,
    14.5,
    ink,
  )
  text('15', -44, 79, 12.5, ink)
  text('27', 44, 79, 12.5, ink)
}

function medication(f) {
  const dose = 7 - 4 * ease(f, 10, 24) + ease(f, 44, 53) + ease(f, 89, 98) + ease(f, 135, 144) + ease(f, 183, 192)
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 22
    text('MTWTFSS'[i], x, -83, 11.5, grey, 410)
    for (let j = 0; j < 2; j++) {
      const step = i * 2 + j,
        y = j ? -43.5 : -70
      const progress = clamp(dose - step)
      ctx.beginPath()
      ctx.roundRect(x - 7.4, y, 14.8, 22, j ? [0, 0, 8, 8] : [8, 8, 0, 0])
      stroke(faint, 1.2)
      if (progress) {
        ctx.save()
        ctx.clip()
        ctx.fillStyle = white
        ctx.fillRect(x - 8, y, 16, 22 * progress)
        ctx.restore()
      }
      const highlight = max(0, 1 - abs(step - dose))
      if (highlight) stroke(orange, 1.65 * highlight)
    }
  }
  ctx.save()
  ctx.scale(0.93, 1)
  roll(
    f,
    [
      [42, '08:00'],
      [89, '20:00'],
      [136, '08:00'],
      [183, '20:00'],
    ],
    0,
    17,
    47.5,
    white,
    350,
    13,
    0.96,
  )
  ctx.restore()
  text('Next dose, 1 capsule', 0, 52, 14.5, grey)
}

function payment(f) {
  ctx.translate(0, -0.35)
  const t = (turn * f) / 240
  const collapse = ease(f, 41, 70) - ease(f, 92, 101)
  const burst = ease(f, 91, 102) - ease(f, 113, 161)
  const radius = 96 - 11 * collapse + 1.7 * burst - 3 * (ease(f, 86, 92) - ease(f, 92, 96))
  const billow = (9.1 + burst * 6.4 + 3.6 * cos(t * 3) ** 2) * (1 - collapse)
  const twist = sample(
    f,
    [
      0, 0.1, 0.3, 0.68, 1, 1.25, 2, 2, 2, 2, 0.55, 0.65, 0.75, 0.8, 0.82, 0.9, 0.94, 1, 1.1, 1.3, 1.55, 1.83,
      2.01, 2.06,
    ],
    turn / 3,
  )
  const split = ease(f, 10, 55) - ease(f, 61, 72) + ease(f, 93, 115) - ease(f, 141, 212)
  arc(117, 0, 360, '#303134')
  if (billow > 0) {
    // 支付时先把交织的曲线束收成单环，再随脉冲向外张开。
    for (let j = 0; j < 6; j++) {
      ctx.beginPath()
      for (let i = 0; i <= 432; i++) {
        const a = (turn * i) / 432
        const phase = ((j % 3) - 1) * (turn / 3 - 0.72 * split)
        const edge = j < 3 ? 1 : -1
        const amplitude = billow * (0.82 + 0.18 * cos(6 * a))
        const r = radius + amplitude * cos(18 * a - twist + phase + edge * (0.45 + 0.23 * sin(6 * a + 2 * t)))
        ctx.lineTo(r * sin(a), -r * cos(a))
      }
      stroke('#eeeff1be', 0.8)
    }
  } else arc(radius, 0, 360, white, 1)
  const sweep = ease(f, 61, 85)
  const release = ease(f, 101, 126)
  if (sweep > release) arc(radius, 360 * release, 360 * sweep, orange, 2.6)

  // 成功反馈的两个扩散圈相差 7 帧。
  for (const [start, color] of [
    [91, orange],
    [98, white],
  ]) {
    const u = (f - start) / 19
    if (u > 0 && u < 1) arc(120 * (1 - (1 - u) ** 2.3), 0, 360, color, 2 * (1 - u * u))
  }
  for (let i = 0; i < 3; i++) {
    const p = ease(f, i * 2, 6 + i * 2) - ease(f, 65, 81)
    if (p) arc(5 + 5 * i, 42, 138, white, 1.55 * p, -8, -52)
  }
  const tick = ease(f, 98, 106) - ease(f, 225, 235)
  if (tick > 0) {
    const a = min(1, tick * 3),
      b = clamp((tick * 3 - 1) / 2)
    line(-12, -55, -12 + 9 * a, -55 + 9 * a, orange, 2.8)
    if (b) line(-4, -46, -4 + 17 * b, -46 - 17 * b, orange, 2.8)
  }
  roll(
    f,
    [
      [93, 'Paid'],
      [225, '$12.40'],
    ],
    0,
    -7,
    42,
    white,
    340,
    10,
    0.97,
  )
  roll(
    f,
    [
      [92, '$12.40, Blue Bottle'],
      [225, 'Hold near reader'],
    ],
    0,
    29,
    13.5,
    grey,
    340,
  )
}

function appointment(f) {
  const remaining = round(
    sample(f, [94, 94, 91, 85, 78, 72, 65, 57, 49, 39, 29, 18, 5, 0, 0, 0, 0, 0, 0, 1, 68, 94, 94, 94]),
  )
  const pulse = ease(f, 126, 145) - ease(f, 164, 198)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    const r = i % 3 ? 1.55 : 2.6
    dot(
      108 * sin(a),
      -108 * cos(a),
      r + 3 * pulse * (0.6 + 0.4 * cos(a * 3 + f * 0.14)),
      i % 3 ? '#919190' : black,
    )
  }
  text('Call Mum', 0, -55, 32, black, 510, -0.7)
  text('at 18:00', 0, -26, 14.5, ink, 380)
  const label =
    remaining >= 60 ? '1 h ' + String(remaining - 60).padStart(2, '0') : remaining ? remaining + ' min' : 'Now'
  text(label, -47, 37, 20.5, black, 520)
  text(remaining ? 'to go' : 'it’s time', -47, 57, 12, ink)
  for (let i = 5; i < remaining; i += 5) ray(180 - i / 2, i % 15 ? 66 : 50, 99, black, 1.1)
  ray(180 - remaining / 2, 0, 109, black, 1.7)
  ray(180, 0, 110, orange, 2.6)
  dot(0, 0, 3.7 + 2 * pulse, orange)
}

function fingerprint(f) {
  ctx.translate(0, -13.7)
  ctx.lineCap = 'round'
  // 每个环有两个长短不同的缺口。内外圈交替摆动，解锁时缺口合拢。
  const rings = [
    [88, 23, 218, 22, 4],
    [51, 106, 317, 19, 10],
    [111, 24, 226, 58, 16],
    [23, 23, 129, 80, 47],
    [35, 118, 303, 20, 54],
    [55, 27, 179, 50, 59],
    [105, 98, 335, 24, 65],
    [41, 26, 191, 61, 69],
  ]
  const wobble = -10 + 16 * sin((turn * f) / 240 + 0.68)
  for (const [j, [a, gap1, b, gap2, at]] of rings.entries()) {
    const closed = ease(f, 89, 98) - ease(f, 167, 181)
    const r = 10.4 + j * 9.85 + closed * 0.44 * j + 1.8 * (j / 7) * sin(PI * ease(f, 89, 111))
    const offset = wobble * (j % 2 ? -1 : 1)
    const lit = ease(f, at - 3, at + 3) - ease(f, 188, 191)
    for (const [from, to] of [
      [a + gap1 * (1 - closed), b],
      [b + gap2 * (1 - closed), 360 + a],
    ]) {
      arc(r, from + offset, to + offset, faint, 2.25)
      if (lit) {
        ctx.globalAlpha = lit
        arc(r, from + offset, to + offset, white, 2.2)
        ctx.globalAlpha = 1
      }
    }
  }
  const scan = sample(
    f,
    [10, 10, 40, 40, 40, 40, 59, 79, 79, 79, 79, 79, 79, 79, 79, 79, 79, 79, 79, 79, 79, 79, 79, 10],
  )
  if (f < 75 && scan > 0) {
    const angle = sample(
      f,
      [
        250, 165, 267, 348, 345, 407, 600, 504, 504, 504, 504, 504, 504, 504, 504, 504, 504, 504, 504, 504, 504,
        504, 504, 250,
      ],
    )
    arc(scan, angle - 46, angle + min(f * 2, 46), orange, 1.8)
  }
  roll(
    f,
    [
      [92, 'Signed in'],
      [182, 'Hold to sign in'],
    ],
    0,
    103,
    14.5,
  )
}

function expenses(f) {
  ctx.translate(0, -0.8)
  const angles = [4, 117, 196, 258, 314, 364]
  const amounts = [64, 45, 35, 31, 28]
  const active = sample(f, [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4], 5)
  for (let i = 0; i < 5; i++) {
    const a = angles[i],
      b = angles[i + 1] - 6,
      mid = ((a + b) * rad) / 2
    const distance = abs(mod(i - active + 2.5, 5) - 2.5)
    const intensity = max(0, 1 - distance)
    const luma = round(mix(i < 2 ? 174 : 79, 247, intensity))
    ctx.lineCap = 'round'
    arc(102, a + 1, b - 1, `rgb(${luma} ${luma + 1} ${luma + 3})`, 6.4)
    text('$' + amounts[i], 82 * sin(mid), -82 * cos(mid), 11, intensity > 0.5 ? white : grey, 410)
  }
  const start = sample(
    f,
    [-46, 0, 2, 3, 4, 14, 87, 115, 115, 116, 142, 188, 195, 195, 198, 221, 253, 258, 258, 258, 282, 313, 314, 314],
    360,
  )
  const end = sample(
    f,
    [
      0, 49, 98, 111, 111, 114, 116, 181, 191, 191, 198, 222, 252, 252, 255, 269, 287, 306, 306, 307, 324, 345,
      356, 357,
    ],
    360,
  )
  if (end > start) arc(115, start, end, orange, 1.8)
  text('$203', 0, -8, 43, white, 330, -0.8)
  roll(
    f,
    [
      [44, '$45 on 5 Jan'],
      [92, '$35 on 9 Jan'],
      [140, '$31 on 14 Jan'],
      [188, '$28 on 20 Jan'],
      [236, '$64 due Friday', 8],
    ],
    0,
    28,
    13.5,
  )
}
