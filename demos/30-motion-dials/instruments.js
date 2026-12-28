'use strict'

function timer(f) {
  const seconds = 2 + 3 * ease(f, 2, 12) - ease(f, 61, 72) - ease(f, 121, 132) - ease(f, 182, 193)
  const end = (530 + seconds) * 0.4
  for (let i = 0; i < 90; i++) {
    const a = i * 4
    ray(a, a < end ? 96 : 102, 110, a < end ? white : faint, a < end ? 1.35 : 1)
  }
  ray(end, 86, 110, orange, 2.5)
  text('8:5', -16, -5, 58, white, 340, -1)
  roll(
    f,
    [
      [1, '5'],
      [61, '4'],
      [121, '3'],
      [182, '2'],
    ],
    39,
    -5,
    58,
    white,
    340,
    11,
    0.96,
  )
  text('of 15:00', 0, 37, 14.5, grey)
}

function decibels(f) {
  // 外圈的波峰比中心读数稍晚到达。
  const radius = sample(
    f,
    [
      80, 82, 77, 84, 83, 78, 86, 85, 79, 75, 78, 79, 80, 91, 90, 87, 79, 75, 74, 73, 73, 73, 73, 82, 81, 78, 81,
      76, 85, 89, 80, 79, 84, 79, 83, 88, 87, 86, 80, 76, 74, 73, 73, 73, 73, 73, 73, 73,
    ],
  )
  const energy = clamp((radius - 73) / 15),
    t = (turn * f) / 240
  for (let j = 0; j < 6; j++) {
    const delay = j > 2 ? (j - 2) * 4 * (ease(f, 97, 116) - ease(f, 175, 194)) : 0
    const phase = t * 8 - j * 1.4
    const amp = energy * (1.15 + j * 0.76)
    ctx.beginPath()
    for (let i = 0; i <= 240; i++) {
      const a = (i * turn) / 240
      const noise =
        sin(7 * a + phase) + 0.55 * sin(15 * a - phase) + 0.4 * cos(32 * a + phase) + 0.22 * sin(49 * a - t * 12)
      const r = 49 + 12 * j + (radius - 73) * (0.38 + 0.31 * j) + noise * amp + delay
      ctx.lineTo(sin(a) * r, -cos(a) * r)
    }
    stroke(j < 2 ? white : j === 2 ? orange : faint, j < 2 ? 1.55 : j === 2 ? 2 : 1.15)
  }
  text(soundLevel(f), 0, -7, 45)
  text('dB', 0, 23, 14.5, grey)
}

function breathing(f) {
  // 圆心轨道与线圈半径分开收缩。转到最小状态附近再反向展开。
  const distance = sample(
    f,
    [
      36.4, 37.5, 38, 38.1, 38, 37.2, 35.2, 32.8, 29.9, 26.6, 23.3, 20.2, 17.3, 14.4, 12.4, 10.8, 10.2, 11.1, 13.5,
      17.5, 22.3, 27.1, 31.3, 34.4,
    ],
  )
  const radius = sample(
    f,
    [
      37.16, 37.6, 37.4, 37.3, 37.4, 37.3, 37.2, 36.1, 35.6, 34.8, 34.1, 33.3, 32.4, 31.7, 31.3, 30.9, 30.6, 30.9,
      31.7, 32.7, 33.9, 34.9, 35.9, 36.7,
    ],
  )
  const angle =
    rad *
    sample(
      f,
      [
        4.3, 5.4, 6.2, 6.9, 6.6, 4.8, 2.2, -1.2, -4.6, -8.3, -11.8, -15, -17.5, -18.9, -19.5, -18.4, -16.8, -13.3,
        -9.6, -1, 7.1, 12.5, 17.1, 20.3,
      ],
      18,
    )
  const offset = sample(
    f,
    [
      0.6, 0.3, 0.1, 0, 0, -0.2, -0.3, -0.5, -0.4, -0.5, -0.5, -0.3, -0.2, -0.2, 0, 0, 0, 0.3, 1.1, 1.6, 1.4, 1.4,
      1.2, 0.9,
    ],
  )
  const lift = -18.48 + 0.54 * cos((turn * f) / 240)
  for (let i = 0; i < 20; i++) {
    const a = angle + (i * turn) / 20
    arc(radius, 0, 360, white, 0.92, distance * sin(a) + offset, lift - distance * cos(a))
  }
  dot(0, -18, 1.6 + distance * 0.1, orange)
  roll(
    f,
    [
      [31, 'Breathe out', 8],
      [152, 'Breathe in', 8],
    ],
    0,
    76,
    14.5,
  )
}

function humidity(f) {
  roll(
    f,
    [
      [51, '5'],
      [228, '6'],
    ],
    -31,
    -60,
    44,
    black,
    490,
    8,
    1,
  )
  roll(
    f,
    [
      [51, '9'],
      [77, '8'],
      [102, '7'],
      [177, '8'],
      [202, '9'],
      [228, '0'],
    ],
    -4,
    -60,
    44,
    black,
    490,
    8,
    1,
  )
  text('%', 28, -63, 45, black, 460)
  text('Humidity', 0, -95, 13.5, ink, 390)
  text('Dew point 13°', 0, -32, 12.5, ink, 390)
  const t = (turn * f) / 240
  // 各层的平均高度和长短波振幅。所有相位在 4 秒内回到起点。
  const heights = [-6.9, 1.2, 9.5, 18.5, 27.5, 36.5, 46, 55, 64, 73, 82, 91.5, 101, 111, 121, 131]
  const previous = new Float32Array(125).fill(-40)
  for (let i = 0; i < heights.length; i++) {
    const z = min(1, i / 10)
    const base = heights[i] + (1.77 + 0.9 * z) * cos(t + 2.6) + (0.25 + 0.45 * z) * cos(2 * t + 0.45)
    ctx.beginPath()
    for (let x = -124; x <= 124; x += 2) {
      const swell =
        (1.46 + 1.2 * z) * cos(2 * t - 0.058 * x - 2.24 + 0.88 * sin(0.24 * i)) +
        (0.38 + 2.85 * z * z) * cos(t - 0.019 * x + 1.6 + 0.5 * sin(0.8 * i))
      const ripple =
        (0.65 + 2.25 * z) * cos(3 * t - 0.1 * x - 2.15 + 0.26 * sin(i * 1.6)) +
        (0.13 + 1.48 * z) * cos(5 * t - 0.136 * x + 2.5 + 2.3 * ease(i, 0, 5)) +
        (0.24 + 0.4 * z) * cos(4 * t - 0.265 * x - 1.2 - 0.1 * i) +
        (0.35 + 0.6 * z) * cos(3 * t - 0.056 * x - 0.4 * i)
      const k = (x + 124) / 2
      previous[k] = max(previous[k] + 3, base + swell + ripple)
      ctx.lineTo(x, previous[k])
    }
    stroke(i ? black : orange, i ? 1 + i * 0.062 : 2)
  }
}

function wind(f) {
  const angle = sample(
    f,
    [
      207, 209, 220, 230, 232, 231, 231, 230, 228, 226, 224, 224, 225, 226, 232, 238, 237, 236, 235, 231, 227, 221,
      213, 208,
    ],
  )
  for (let i = 0; i < 72; i++) {
    const major = i % 9 === 0
    ray(i * 5, major ? 97 : 104, 110, major ? black : ash, major ? 1.45 : 1)
  }
  ctx.save()
  ctx.rotate(angle * rad)
  ray(0, 86, 110, orange, 2.3)
  ctx.beginPath()
  ctx.moveTo(-11.5, 88)
  ctx.lineTo(11.5, 88)
  ctx.lineTo(0, 108)
  fill(black)
  ctx.restore()
  text(windSpeed(f), 0, -9, 56, black, 545, -1.4)
  text('mph south west', 0, 35, 13.5, ink, 390)
}

function laundry(f) {
  const a = sample(
    f,
    [
      297, 296, 295, 285, 281, 306, 354, 421, 504, 596, 693, 794, 896, 985, 1009, 1014, 1014, 1019, 1013, 965, 894,
      813, 731, 669,
    ],
    360,
  )
  ctx.lineCap = 'round'
  arc(104, a + 67, a + 233, white, 4.5)
  arc(104, a + 241, a + 329, white, 4.5)
  arc(104, a - 21, a + 59, '#343537', 4.5)
  arc(104, a - 21, a + 22, orange, 4.5)
  text('18 min', 0, -10, 43, white, 340, -0.8)
  roll(
    f,
    [
      [134, 'Drain'],
      [230, 'Spin'],
    ],
    0,
    28,
    14,
  )
}

function road(f) {
  text('214', 0, -48, 53, black, 525, -1.2)
  text('miles left', 0, -14, 14.5, ink, 380)
  const offset = sample(
    f,
    [35, 29, 23, 21, 21, 21, 20, 15, 7, -5, -21, -41, -58, -68, -69, -61, -45, -24, -2, 14, 33, 41, 43, 41],
  )
  const travel = mod(f / 16, 1)
  // 越靠近地平线，车道越窄。所有车道和虚线取自同一段二次曲线。
  const center = (u) => offset * (1 - 2.5 * u + 1.32 * u * u)
  const width = (u) => 5.5 + 42 * u
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath()
    for (let j = 0; j <= 24; j++) {
      const u = j / 24
      ctx.lineTo(center(u) + i * (8 + 29 * u), 12 + u * 112)
    }
    stroke(ash, 1.1)
  }
  for (let i = 0; i < 9; i++) {
    const y = 12 + 115 * ((i + travel) / 9) ** 2.1
    line(-122, y, 122, y, ash)
  }
  ctx.beginPath()
  for (const side of [-1, 1]) {
    for (let j = 0; j <= 30; j++) {
      const u = side === -1 ? j / 30 : 1 - j / 30
      ctx.lineTo(center(u) + side * width(u), 12 + u * 113)
    }
  }
  fill(paper)
  stroke(black, 1.7)
  line(-122, 12, 122, 12, black, 1.7)
  for (let i = 0; i < 6; i++) {
    const u = ((i + travel) / 6) ** 2,
      v = min(1, ((i + travel + 0.57) / 6) ** 2)
    line(center(u), 12 + u * 112, center(v), 12 + v * 112, orange, 1 + 2.5 * u)
  }
}

function compass(f) {
  ctx.translate(0.55, 0)
  const a = sample(
    f,
    [23, 25, 25, 24, 22, 10, 0, -1, 0, 0, 0, -0.3, 3, 21, 54, 69, 68, 67, 66, 67, 66, 56, 33, 23],
  )
  for (let i = 0; i < 60; i++) {
    const major = i % 15 === 0,
      minor = i % 5 === 0
    ray(
      i * 6 - a,
      major ? 93 : minor ? 99 : 104,
      110,
      !i ? orange : major ? white : minor ? grey : faint,
      major ? 2 : 1,
    )
  }
  for (let i = 0; i < 4; i++) {
    const theta = (90 * i - a) * rad
    text('NESW'[i], 79 * sin(theta), -79 * cos(theta), 13, !i ? orange : grey, 440)
  }
  ctx.beginPath()
  ctx.moveTo(-5, -108)
  ctx.lineTo(5, -108)
  ctx.lineTo(0, -117)
  fill(white)
  text(bearing(f) + '°', 0, -2, 47, white, 340, -0.75)
}
