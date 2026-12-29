'use strict'

const duration = 702
// 所有轨道共用 60 fps 时间轴。非等距关键帧之间用单调三次曲线，落地处不会穿过地面。
function track(f, keys) {
  if (f <= keys[0][0]) return keys[0].slice(1)
  const i = keys.findIndex((k) => k[0] > f)
  if (i < 0) return keys.at(-1).slice(1)
  const a = keys[i - 1],
    b = keys[i],
    dt = b[0] - a[0],
    t = (f - a[0]) / dt
  return a.slice(1).map((value, j) => {
    const slope = (k) => (keys[k + 1][j + 1] - keys[k][j + 1]) / (keys[k + 1][0] - keys[k][0])
    const tangent = (k) => {
      if (k === 0 || k === keys.length - 1 || slope(k - 1) * slope(k) <= 0) return 0
      return 2 / (1 / slope(k - 1) + 1 / slope(k))
    }
    return (
      mix(value, b[j + 1], t * t * (3 - 2 * t)) +
      dt * t * (1 - t) * ((1 - t) * tangent(i - 1) - t * tangent(i))
    )
  })
}
const camera = [
  [0, 1180, 577, 1],
  [162, 1180, 577, 1],
  [170, 1171, 579, 1.01],
  [180, 1109, 589, 1.07],
  [190, 994, 609, 1.17],
  [195, 917, 622, 1.22],
  [205, 775, 646, 1.36],
  [220, 695, 661, 1.42],
  [300, 693, 667, 1.47],
  [336, 601, 654, 1.35],
  [372, 601, 654, 1.35],
  [385, 635, 658, 1.38],
  [395, 705, 660, 1.41],
  [400, 765, 655, 1.38],
  [408, 873, 635, 1.27],
  [420, 1049, 601, 1.12],
  [432, 1157, 581, 1.025],
  [443, 1180, 577, 1],
  [514, 1180, 577, 1],
  [540, 1130, 573, 0.89],
  [580, 1130, 573, 0.89],
  [649, 1180, 577, 1],
]
// 每段从指定帧开始，逐帧切换整数读数，停顿期保持末值。
const progress = [
  [0, [17]],
  [44, [18, 19, 21, 22, 24, 26, 28, 29, 31, 32, 33]],
  [72, [34, 35, 36, 38, 40, 42, 44, 46, 47, 49, 49, 50]],
  [100, [51, 52, 53, 55, 57, 58, 60, 62, 64, 65, 66, 67]],
  [
    129,
    [
      69, 70, 72, 75, 77, 79, 80, 82, 82, 83, 84, 84, 85, 86, 87, 87, 88, 88, 89, 90, 90, 91, 91, 92, 92, 93,
      93, 94, 94, 94, 95, 95, 95, 96, 96, 96, 97,
    ],
  ],
  [170, [98]],
  [181, [99]],
  [440, [100]],
  [515, [98, 97, 94, 91, 87, 83, 79, 74, 69, 64, 58, 53, 47, 42, 36, 31, 26, 21, 17, 13, 9, 6, 3, 2, 0]],
  [611, [1, 3, 5, 7, 9, 11, 13, 14, 16, 17]],
]
function percentAt(f) {
  const [start, values] = progress.findLast(([start]) => f >= start)
  return values[min(floor(f - start), values.length - 1)]
}

// 横向位置、离地高度、俯仰角与两对腿的摆角。每次越栏相差约 28 帧。
const hurdle = [
  [-5, 1630, 0, 0, 0, 0],
  [1, 1555, 0, 0, 0.4, -0.54],
  [10, 1458, 12, 0.07, 0.1, -0.14],
  [12, 1453, 23, 0.12, 0.5, 0.14],
  [16, 1419, 57, 0.23, 0.85, 0.06],
  [21, 1358, 103, 0.16, 0.71, -0.28],
  [26, 1294, 122, 0.06, 0.64, -0.49],
  [30, 1241, 113, -0.055, 0.62, -0.64],
  [35, 1175, 68, -0.21, 0.76, -0.72],
  [40, 1110, 0, -0.27, 0.7, -0.79],
  [42, 1087, -4, -0.1, 0.23, -0.36],
  [46, 1046, 1, 0, -0.52, 0.58],
  [50, 1002, 6, 0, 0.21, -0.3],
  [62, 872, 2, 0, 0, 0],
]
const stops = [
  [
    [-12, 675],
    [0, 566],
    [24, 318],
    [35, 216],
    [43, 234],
    [55, 229],
    [97, 229],
    [106, 224],
    [117, 233],
  ],
  [
    [48, 1025],
    [64, 846],
    [99, 449],
    [105, 422],
    [113, 436],
    [129, 433],
  ],
  [
    [48, 1025],
    [64, 846],
    [81, 652],
    [86, 625],
    [94, 637],
    [108, 633],
  ],
  [
    [48, 1025],
    [64, 846],
    [68, 830],
    [74, 844],
  ],
  [
    [48, 1051],
    [51, 1036],
    [56, 1041],
    [61, 1040],
  ],
]
const blinkAt = (f, at) => 1 - ease(f, at - 2, at) + ease(f, at + 1, at + 3)
function queue(f, id) {
  const t = f - [0, 0, 28.4, 56.7, 84.5][id]
  if (id && t < -3) return null
  const [px, h, angle, front, back] = id ? track(t, hurdle) : [0, 0, 0, 0, 0]
  const entering = id ? 1 - ease(t, 45, 51) : 0
  const stop = [36, 104, 85, 68, 52][id]
  const [parked] = track(t, stops[id])
  const settle = ease(t, stop - 3, stop + 8)
  const walk = (id ? ease(t, 45, 51) : 1) * (1 - settle)
  const step = sin((t + 1.8) * 0.52)
  const close = ease(f, 164, 218) - ease(f, 394, 439)
  const spread = ease(f, 141, 158) - ease(f, 303, 335)
  const push = ease(f, 372, 407)
  const squeeze = ease(f, 436, 445)
  const bounce = ease(f, 445, 451) - ease(f, 451, 467)
  const startX =
    mix(parked, px, entering) + [0, 8, 14, 19, 29][id] * spread - 16 * push - (id === 4 ? 16 * close : 0)
  const endX = [215, 388, 560, 735, 913][id]
  const x = mix(startX, endX, squeeze) + [3, -12, -14, -8, 0][id] * bounce
  const watching = ease(f, id === 4 ? 196 : 218, id === 4 ? 216 : 242) - ease(f, 284, 310)
  const glance = ease(f, 350, 362) - ease(f, 377, 397)
  const watch = (watching + glance) * (id === 4 ? 0.76 : 1.07)
  const proud = ease(f, 431, 447)
  const rise = ease(f, 101, 109) - ease(f, 136, 155)
  const look = mix(
    -0.99 + 0.11 * settle + 0.034 * id + watch * 0.85,
    [-1, -0.63, -0.82, -0.34, -0.75][id],
    proud,
  )
  const size = mix([1.01, 0.99, 0.95, 0.97, 1][id], 1.17, proud)
  const y = 461 - h - 3 * rise + abs(step) * 3 * walk - close - 8 * proud + [-3, 0, 3, 0, 3][id] * proud
  const kick = 0.63 * step * walk
  return {
    id,
    f,
    x,
    y,
    angle,
    h,
    ground: 536,
    size,
    legLength: 53 - 13 * proud + 7 * entering,
    frontLeg: front - kick,
    backLeg: back + kick,
    look: -clamp(-look),
    crowding: mix(0.25 * settle, 0.94, proud),
    tilt: mix(-0.19 * watch + 0.11 * angle, [0.11, 0.13, 0.04, 0.27, 0.07][id], proud) + 0.14 * bounce,
    nod:
      mix(6 - 3 * rise + 4 * watch + 2 * sin(f * 0.2 + id), [-23, -16, -20, -18, -9][id], proud) -
      9 * shake(f, id),
    blink: blinkAt(f, 463 + id * 11),
    squeeze: 1 - 0.17 * proud,
  }
}
function shake(f, id) {
  const t = f + id * 1.8
  return ease(t, 437, 448) - ease(t, 448, 454) - 0.7 * (ease(t, 453, 459) - ease(t, 459, 468))
}

// 近景记录的是屏幕坐标。碰栏后身体后仰，前腿伸平，后腿收腹，随后翻身落地。
const retry = [
  [166, 1640, 452, 0],
  [174, 1454, 442, 0.19],
  [178, 1383, 421, 0.32],
  [182, 1325, 400, 0.4],
  [186, 1238, 386, 0.4],
  [190, 1135, 370, 0.36],
  [193, 1057, 367, 0.35],
  [196, 1034, 349, 0.39],
  [199, 1017, 327, 0.52],
  [203, 1000, 318, 0.71],
  [206, 990, 332, 0.92],
  [209, 992, 353, 1.05],
  [212, 1001, 394, 1.08],
  [216, 1026, 462, 1.14],
  [219, 1040, 492, 1.16],
  [224, 1050, 482, 1.13],
  [228, 1056, 481, 1.12],
  [232, 1059, 484, 1.13],
  [237, 1061, 479, 1.13],
  [241, 1062, 474, 1.13],
  [244, 1065, 461, 0.81],
  [246, 1068, 452, 0.52],
  [249, 1073, 451, 0.14],
  [252, 1071, 464, 0],
  [255, 1071, 470, 0],
  [261, 1070, 464, 0],
  [288, 1074, 462, 0],
  [302, 1077, 462, 0],
  [312, 1090, 458, 0],
  [320, 1111, 467, 0],
  [328, 1138, 466, 0],
  [336, 1172, 472, 0],
  [345, 1191, 474, 0],
  [360, 1196, 474, 0],
  [370, 1189, 475, 0],
  [376, 1174, 468, 0.04],
  [381, 1142, 469, 0.02],
  [384, 1108, 470, 0.03],
  [388, 1049, 432, 0.23],
  [392, 969, 399, 0.16],
  [395, 893, 385, -0.02],
  [398, 837, 396, -0.34],
  [401, 839, 393, -0.47],
  [404, 861, 407, -0.4],
  [408, 915, 421, -0.39],
  [412, 976, 418, -0.44],
  [417, 1039, 420, -0.39],
  [422, 1099, 421, -0.4],
  [428, 1149, 415, -0.41],
  [433, 1175, 417, -0.39],
  [436, 1186, 431, -0.36],
  [439, 1170, 453, -0.16],
  [442, 1116, 465, 0.08],
  [446, 1081, 450, 0.18],
  [451, 1092, 452, -0.09],
  [460, 1092, 457, 0],
]
const recovery = [
  [168, 0, 0, 0],
  [176, 0.75, 0.03, -0.11],
  [184, 0.62, 0.05, -0.07],
  [193, 0.68, -0.02, -0.07],
  [199, 0.63, -0.22, -0.05],
  [204, 0.59, -0.32, -0.04],
  [209, 0.45, -0.05, -0.08],
  [214, 0.36, 1.16, -0.13],
  [220, 0.31, 1.37, -0.19],
  [232, 0.29, 1.29, -0.29],
  [242, 0.29, 1.24, -0.21],
  [246, 0.33, 0.68, -0.14],
  [250, -0.08, 0.18, -0.05],
  [253, 0, 0, 0.01],
  [302, 0, 0, 0],
  [307, 0.38, -0.38, 0],
  [312, -0.54, 0.46, 0],
  [315, -0.08, -0.44, 0],
  [319, -0.5, 0.06, 0],
  [323, 0.43, -0.43, 0],
  [326, 0.4, -0.44, 0],
  [331, -0.59, 0.48, 0],
  [335, -0.32, 0.32, 0],
  [339, 0.31, -0.29, 0],
  [345, 0, 0, 0],
  [372, 0, 0, 0],
  [378, 0.56, -0.72, -0.08],
  [384, -0.55, 0.57, -0.12],
  [388, 0.68, -0.02, -0.05],
  [393, 0.82, -0.44, 0.03],
  [397, 0.54, -0.69, 0.05],
  [400, -0.36, -0.6, 0.08],
  [404, -0.31, -1.34, 0],
  [407, -0.17, -0.68, 0],
  [411, -0.22, -1.35, 0],
  [414, -0.22, -0.65, 0],
  [419, -0.2, -1.23, 0],
  [423, -0.27, -0.73, 0],
  [427, -0.24, -1.14, 0],
  [432, -0.26, -0.8, 0],
  [435, -0.21, -1.16, 0],
  [440, 0.04, -0.4, 0],
  [444, 0, 0, 0],
]
function lastSheep(f, right, bottom, zoom) {
  if (f < 166) return null
  const [sx, sy, angle] = track(f, retry)
  const [frontLeg, backLeg, tilt] = track(f, recovery)
  const stuck = ease(f, 194, 211) - ease(f, 241, 252)
  const watch = ease(f, 255, 265) - ease(f, 287, 298)
  const dip = ease(f, 342, 350) - ease(f, 384, 391)
  const proud = ease(f, 436, 453)
  const y = 577 + (sy - bottom) / zoom
  const h = max(0, 463 - y)
  return {
    id: 5,
    f,
    x: 1180 + (sx - right) / zoom - 6 * dip,
    y,
    h,
    ground: 536,
    angle,
    frontLeg,
    backLeg,
    size: 1.015 + 0.145 * proud,
    legLength: 59 - 18 * proud + 9 * stuck,
    tilt: tilt + 0.06 * stuck - 0.4 * dip + 0.02 * proud,
    headX: 9 * stuck - 7 * dip,
    crowding: proud * 0.88,
    look: -0.965 + 0.17 * stuck + 0.96 * watch + 0.16 * dip + 0.41 * proud,
    nod: 6 - watch + 14 * dip + 11 * stuck - 13 * proud,
    blink: min(blinkAt(f, 239), blinkAt(f, 270), blinkAt(f, 358)),
    squeeze: 1 - 0.16 * proud,
  }
}

// 散场时的画面坐标、绕横向轴的翻转角、脚下地面的纵坐标。
// 前排和后排落点不同，飞起时投影继续沿地面移动。
const exits = [
  [
    [515, 215, 453, 0, 523],
    [528, 236, 442, 0, 516],
    [538, 169, 368, 0.06, 498],
    [544, 132, 342, 0.06, 473],
    [550, 90, 334, 0, 465],
    [561, 31, 366, 0, 469],
    [577, -22, 411, 0, 490],
    [595, -200, 449, 0, 513],
  ],
  [
    [515, 388, 456, 0, 523],
    [527, 372, 417, 0.02, 553],
    [532, 357, 403, 0.36, 581],
    [538, 327, 401, 1.39, 609],
    [544, 297, 431, 2.95, 628],
    [550, 263, 446, 5.21, 657],
    [561, 215, 526, 5.98, 686],
    [575, 181, 617, 6.28, 704],
    [588, 135, 629, 6.28, 713],
    [600, 0, 705, 6.28, 783],
    [613, -240, 860, 6.28, 935],
  ],
  [
    [511, 561, 455, 0, 523],
    [519, 550, 365, -0.03, 502],
    [528, 542, 286, -0.47, 466],
    [538, 529, 234, -2.2, 446],
    [544, 514, 202, -3.37, 426],
    [550, 509, 212, -4.74, 414],
    [561, 498, 246, -5.89, 379],
    [574, 492, 313, -6.28, 354],
    [587, 480, 285, -6.28, 332],
    [600, 428, 168, -6.28, 233],
    [618, 337, -95, -6.28, -36],
    [628, 290, -235, -6.28, -183],
  ],
  [
    [515, 735, 455, 0, 523],
    [528, 767, 396, -0.03, 554],
    [538, 799, 388, -0.52, 600],
    [544, 818, 389, -0.74, 631],
    [550, 833, 435, -0.54, 665],
    [561, 877, 491, -0.24, 711],
    [577, 911, 612, 0, 733],
    [588, 953, 668, 0, 764],
    [600, 1036, 737, 0, 822],
    [612, 1148, 895, 0, 991],
    [628, 1320, 1200, 0, 1300],
  ],
  [
    [515, 913, 455, 0, 523],
    [528, 941, 411, 0, 506],
    [538, 1032, 350, 0.68, 471],
    [544, 1033, 302, 1.54, 448],
    [550, 1066, 294, 0.98, 427],
    [561, 1115, 312, 0, 405],
    [578, 1168, 329, 0, 399],
    [588, 1217, 317, 0, 390],
    [602, 1385, 230, 0, 307],
    [620, 1660, 150, 0, 220],
  ],
  [
    [529, 1092, 455, 0, 523],
    [533, 1062, 427, 0, 523],
    [539, 1028, 350, 0, 523],
    [544, 1012, 295, 0, 524],
    [550, 995, 217, -0.46, 525],
    [561, 953, 149, -1.76, 529],
    [572, 905, 139, -3.46, 529],
    [578, 871, 147, -4.38, 529],
    [588, 839, 216, -5.65, 529],
    [598, 798, 309, -6.16, 529],
    [608, 749, 454, -6.28, 523],
    [612, 745, 473, -6.28, 523],
    [619, 745, 460, -6.28, 523],
    [625, 746, 471, -6.28, 523],
    [635, 751, 463, -6.28, 523],
    [657, 755, 472, -6.28, 523],
    [675, 709, 463, -6.28, 523],
    [690, 645, 464, -6.28, 523],
    [702, 566, 463, -6.28, 523],
    [712, 466, 460, -6.28, 523],
  ],
]
function scatter(f, o, right, bottom, zoom) {
  const id = o.id,
    path = exits[id],
    start = path[0][0]
  if (f <= start) return o
  const [sx, sy, pitch, foot] = track(f, path)
  const jump = ease(f, start, start + 5)
  const turn = ease(f, 536, 562)
  const heading = [0.84 * turn, -0.39 * turn, 1.7 * turn, -2.08 * turn, -3.72 * ease(f, 540, 565), 0][id]
  const roll = id === 0 ? 2 * PI * ease(f, 536, 559) : id === 3 ? 2 * PI * ease(f, 524, 558) : 0
  const near = [0, 0.55, -1, 0.55, -1, 0][id]
  const ground = 577 + (foot - bottom) / zoom
  const y = mix(o.y, 577 + (sy - bottom) / zoom, jump)
  const x = mix(o.x, 1180 + (sx - right) / zoom, jump)
  const walk = ease(f, 565, 579)
  const entry = id === 5 ? queue(f - duration, 0) : o
  const reset = id === 5 ? ease(f, 600, 638) : 0
  const step = sin(f * 0.54 + id)
  const kick = jump * (1 - walk) * 0.55
  const stride = step * walk * 0.58 * (id === 5 ? 1 - ease(f, 600, 613) : 1)
  if (id === 5 && f >= 638) {
    const run = ease(f, 659, 681)
    return {
      ...entry,
      id: 5,
      x,
      y: mix(y, entry.y, run),
      frontLeg: entry.frontLeg * run,
      backLeg: entry.backLeg * run,
    }
  }
  return {
    ...o,
    x,
    y,
    ground,
    h: max(0, ground - y - 68),
    crowding: o.crowding * (1 - jump),
    size: mix(mix(o.size, 1 + near * 0.095, jump), entry.size, reset),
    angle: abs(pitch) >= 6.28 ? 0 : pitch,
    heading,
    roll: abs(roll) >= 2 * PI ? 0 : roll,
    frontLeg: mix(o.frontLeg, kick + stride, jump),
    backLeg: mix(o.backLeg, -kick - stride, jump),
    legLength: mix(o.legLength, 59, jump),
    blink: 1,
    tilt: mix(o.tilt, 0, jump),
    squeeze: mix(o.squeeze, 1, jump),
    look: mix(mix(o.look, -0.9, turn), entry.look, reset),
    nod: mix(mix(o.nod, 0, jump), entry.nod, reset),
  }
}

// 飞散的羊毛先受冲力向上抛出，再减速飘落。较小的毛团最先消散。
const fluff = (() => {
  const rng = randomSource(583)
  return [
    [286, 277, 8],
    [339, 310, 15],
    [383, 252, 20],
    [414, 210, 13],
    [431, 178, 12],
    [368, 270, 10],
    [318, 288, 8],
    [296, 230, 7],
    [348, 195, 11],
    [409, 289, 15],
    [448, 248, 20],
    [481, 311, 14],
    [520, 322, 20],
    [512, 279, 12],
    [652, 219, 15],
    [675, 217, 12],
    [742, 379, 17],
    [770, 269, 9],
    [790, 254, 17],
    [771, 299, 8],
    [943, 292, 14],
    [969, 262, 8],
    [990, 307, 16],
    [1123, 339, 12],
    [1155, 311, 15],
  ].map(([x, y, r]) => ({
    x,
    y,
    r,
    start: x < 700 ? 514 + rng() * 7 : 519 + rng() * 8,
    life: 118 + rng() * 58,
    drift: (rng() - 0.55) * 154,
    phase: rng() * 2 * PI,
  }))
})()
function woolBurst(f) {
  for (const p of fluff) {
    const t = (f - p.start) / p.life
    if (t <= 0 || t >= 1) continue
    const flight = 1 - (1 - clamp(t * 5.8)) ** 3
    const x = mix(p.x < 700 ? 540 : 870, p.x, flight) + t * p.drift + sin(10 * t + p.phase) * 17
    const y = mix(416, p.y, flight) + t * t * 200 + cos(10 * t + p.phase) * 19
    const r = p.r * (1 - ease(t, 0.56, 1)) * ease(t, 0, 0.035)
    const a = p.phase + 9 * t
    tuft(ctx, x, y, r, 0.67)
    tuft(ctx, x + 0.71 * r * cos(a), y + 0.61 * r * sin(a), r * 0.65, 0.83)
    tuft(ctx, x - 0.58 * r * cos(a), y - 0.66 * r * sin(a), r * 0.61, 0.96)
  }
}
function state(f, id, cam) {
  const o = id === 5 ? lastSheep(f, ...cam) : queue(f, id)
  return o ? scatter(f, o, ...cam) : null
}
function draw(f) {
  const scale = canvas.width / 1440
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.drawImage(floorTexture, 0, 0)
  const cam = track(f, camera)
  const [right, bottom, zoom] = cam
  ctx.translate(right, bottom)
  ctx.scale(zoom, zoom)
  ctx.translate(-1180, -577)

  const flock = Array.from({ length: 6 }, (_, i) => state(f, i, cam))
    .filter(Boolean)
    .sort((a, b) => a.ground - b.ground || a.id - b.id)
  stage(percentAt(f), flock, right, zoom)
  const prevCam = track(f - 1, camera)
  for (const o of flock) {
    const x = right + (o.x - 1180) * zoom
    const y = bottom + (o.y - 577) * zoom
    const margin = 165 * zoom * o.size
    if (x < -margin || x > 1440 + margin || y < -margin || y > 1080 + margin) continue
    sheep(o, state(f - 1, o.id, prevCam) || o, cam, prevCam)
  }
  if (f > 514) woolBurst(f)
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let frame = 0,
  playing = !reduced.matches,
  visible = false,
  drag = null,
  request = 0,
  last = 0
function seek(value) {
  frame = ((value % duration) + duration) % duration
  draw(frame)
}
function animate(now) {
  if (last) seek(frame + (now - last) * 0.06)
  last = now
  request = requestAnimationFrame(animate)
}
function sync() {
  cancelAnimationFrame(request)
  last = 0
  canvas.setAttribute('aria-pressed', String(!playing))
  if (playing && visible && !document.hidden && !drag) request = requestAnimationFrame(animate)
}
canvas.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return
  drag = { x: e.clientX, start: frame, moved: false }
  canvas.setPointerCapture(e.pointerId)
  sync()
}
canvas.onpointermove = (e) => {
  if (!drag || !e.isPrimary) return
  const dx = e.clientX - drag.x
  if (abs(dx) > 4) drag.moved = true
  if (drag.moved) seek(drag.start + (dx * duration) / canvas.clientWidth)
}
canvas.onpointerup = (e) => {
  if (!e.isPrimary || !drag) return
  if (!drag.moved) playing = !playing
  drag = null
  sync()
}
canvas.onpointercancel = () => {
  drag = null
  sync()
}
canvas.onkeydown = (e) => {
  if (e.key === ' ' || e.key === 'Enter') playing = !playing
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    playing = false
    seek(round(frame) + (e.key === 'ArrowLeft' ? -1 : 1))
  } else return
  e.preventDefault()
  sync()
}
reduced.onchange = () => {
  playing = !reduced.matches
  sync()
}
document.addEventListener('visibilitychange', sync)
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  sync()
}).observe(canvas)
new ResizeObserver(() => {
  const w = 4 * round(min(2160, canvas.clientWidth * max(1.5, devicePixelRatio)) / 4)
  if (!w) return
  canvas.width = w
  canvas.height = w * 0.75
  draw(frame)
}).observe(canvas)
draw(0)
