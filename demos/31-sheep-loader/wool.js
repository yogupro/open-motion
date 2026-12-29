'use strict'

// 将长短不一的卷毛簇分布在椭球面上。小卷的中心也随身体在三维空间里转动。
function makeCoat(seed) {
  const rng = randomSource(seed)
  const locks = [
    [0, 0, 0, 51],
    [-32, 0, 0, 48],
    [32, 0, 0, 48],
  ]
  // 靠近镜头的肩、腹和后腿，各排采用不同的卷毛间距。
  const rows = [
    [-54, [-46, -23, 4, 24, 46]],
    [-39, [-65, -32, -12, 17, 46, 68]],
    [-20, [-74, -56, -14, 10, 31, 61, 80]],
    [5, [-85, -60, -47, 0, 22, 56, 79]],
    [34, [-72, -52, -33, -5, 12, 40, 65]],
    [53, [-46, -20, 1, 28, 51]],
  ]
  function add(x, v, z, r) {
    locks.push([x, v, z, r])
    for (let j = 0; j < 5; j++) {
      const b = rng() * PI * 2,
        h = rng() * 2 - 1
      const l = r * sqrt(1 - h * h) * 0.68
      locks.push([x + l * cos(b), v + h * r * 0.68, z + l * sin(b), r * (0.27 + rng() * 0.17)])
    }
  }
  for (const [level, columns] of rows) {
    for (const column of columns) {
      const x = column + (rng() - 0.5) * 14
      const y = level + (rng() - 0.5) * 14
      const d = 54 * sqrt(max(0, 1 - (x / 86) ** 2 - (y / 60) ** 2)) + rng() * 15 - 7.5
      const size = abs(level) < 10 ? 20 : 18.8
      add(x, 0.82 * y - 0.572 * d, 0.572 * y + 0.82 * d, size + 6 * (rng() - 0.5))
    }
  }
  // 补齐背面，跳跃和散场时会翻转到镜头前方。
  for (let i = 0; i < 40; i++) {
    const y = 1 - (i + 0.5) / 20
    const a = i * 2.39996 + (rng() - 0.5) * 0.28
    const d = sqrt(1 - y * y)
    const z = -abs(sin(a)) * d * 54
    add(cos(a) * d * 82, y * 54 * 0.82 - z * 0.572, z * 0.82 + y * 54 * 0.572, 15 + 7 * rng())
  }
  locks.push([101, 0, 0, 10])
  return locks
}
const coats = Array.from({ length: 5 }, (_, i) => makeCoat(418 + i))

// 多尺度纤维使光照沿卷毛起伏。噪声随羊身移动，暂停或倒放时不会重新采样。
function fiberMap(n, scale) {
  const rng = randomSource(183)
  const fibers = new Float32Array(n * n)
  for (const [length, weight] of [
    [6, 0.29],
    [2.8, 0.36],
    [1.3, 0.39],
    [0.55, 0.46],
  ]) {
    const step = length * scale
    const stride = Math.ceil(n / step) + 1
    const grid = Float32Array.from({ length: stride * stride }, () => rng() * 2 - 1)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = x / step,
          v = y / step,
          j = floor(u) + floor(v) * stride
        const t = u - floor(u)
        fibers[y * n + x] +=
          weight *
          mix(mix(grid[j], grid[j + 1], t), mix(grid[j + stride], grid[j + stride + 1], t), v - floor(v))
      }
  }
  // 纤维簇沿局部弯曲的方向延伸。
  const grain = new Float32Array(n * n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x
      const angle = fibers[i] * 0.16 + sin((x / scale) * 0.19) * 1.8 + sin((y / scale) * 0.28) * 1.7
      for (let j = -2; j <= 2; j++) {
        const k = i + round(j * cos(angle)) + round(j * sin(angle)) * n
        grain[i] += (fibers[k] || 0) * 0.33
      }
    }
  // 曲率相近的弧线组成一束卷毛，保留亮边和背光侧的细纹。
  const twists = surface(n, n, (g) => {
    g.fillStyle = '#808080'
    g.fillRect(0, 0, n, n)
    g.scale(scale, scale)
    g.lineCap = 'round'
    for (let i = 0; i < 2300; i++) {
      const x = 240 * rng(),
        y = 240 * rng(),
        a = (rng() - 0.5) * 4 * PI
      const r = 0.6 + 1.9 * rng()
      for (let j = 0; j < 4; j++) {
        g.beginPath()
        g.arc(x + 0.3 * rng(), y + 0.4 * rng(), r + j * 0.71, a + 0.27 * j, a + 1.2 + rng() * 1.6)
        g.strokeStyle = j % 2 ? '#fdfdfdba' : '#000000af'
        g.lineWidth = 0.93
        g.stroke()
      }
    }
  })
    .getContext('2d')
    .getImageData(0, 0, n, n).data
  const curl = new Float32Array(n * n)
  for (let i = 0; i < curl.length; i++) curl[i] = (twists[i * 4] - 128) / 128
  return { grain, curl }
}

// 正交投影的毛团深度缓冲。相邻毛团交叠处用平滑最大值过渡，保留凹陷处的软阴影。
function woolRenderer(scale) {
  const n = 240 * scale
  const brightness = new Float32Array(n * n)
  const c = surface(n, n)
  const g = c.getContext('2d')
  const image = g.createImageData(n, n),
    pixels = image.data
  const depth = new Float32Array(n * n),
    { grain: fibers, curl } = fiberMap(n, scale)
  function ball(cx, cy, z, r) {
    if (z + r < -2) return
    const x0 = round(cx - r),
      x1 = round(cx + r)
    const y0 = round(cy - r),
      y1 = round(cy + r)
    for (let y = y0; y <= y1; y++) {
      const d = r * r - (y - cy) ** 2
      for (let x = x0, i = y * n + x0; x <= x1; x++, i++) {
        const h = d - (x - cx) ** 2
        if (h <= 0) continue
        const front = z + sqrt(h)
        const k = max(0, 3 * scale - abs(front - depth[i]))
        depth[i] = max(front, depth[i]) + (k * k) / (16 * scale)
      }
    }
  }
  return (coat, project) => {
    depth.fill(-1000)
    for (const [x, y, z, r] of coat) {
      const p = project(x, y, z)
      ball((120 + p[0]) * scale, (120 + p[1]) * scale, p[2] * scale, r * scale)
    }
    brightness.fill(0)
    pixels.fill(0)
    const s = scale,
      row = s * n
    for (let y = 4 * s; y < n - 4 * s; y++) {
      for (let x = 4 * s, i = y * n + x; x < n - 4 * s; x++, i++) {
        const fiber = fibers[i]
        const j = i + round(fiber * s * 2.13) + n * round(fibers[i + 4 * s] * s * 2.15)
        const z = depth[j]
        if (z < -500) continue
        const dx = (depth[j + s] - depth[j - s]) / (2 * s)
        const dy = (depth[j + row] - depth[j - row]) / (2 * s)
        const nz = 1 / sqrt(1 + dx * dx + dy * dy)
        const light = (0.37 * dx + 0.9 * dy + 0.32) * nz
        // 左上方主光和地面漫反射。沿光线检查前方是否有突出的毛团。
        const occlusion = clamp(
          (max(depth[j - 4 * row - s] - 1.4 * s, depth[j - 9 * row - 4 * s] - 5 * s) - z) / (9 * s),
        )
        const top = clamp(0.51 - (y / s - 120) / 136 - (x / s - 120) / 600)
        const cavity = max(
          0,
          (depth[j + 8 * row] + depth[j - 8 * row] + depth[j + 8 * s] + depth[j - 8 * s] - 4 * z) / (22 * s),
        )

        const value =
          129 + 60 * top + (z / s) * 0.105 + 79 * light - 36 * occlusion - 28 * min(1, cavity) + 14 * nz
        pixels[4 * i + 3] = 255
        brightness[i] = max(110, value)
      }
    }
    // 纤维之间的漫反射会柔化阴影，在散射后的亮度上叠加细丝。
    for (let i = 0; i < n * n; i++) {
      if (!pixels[4 * i + 3]) continue
      const k = 2 * s,
        v = 2 * row
      const base = brightness[i]
      const ambient =
        ((brightness[i - k] || base) +
          (brightness[i + k] || base) +
          (brightness[i - v] || base) +
          (brightness[i + v] || base) +
          (brightness[i - v - k] || base) +
          (brightness[i + v + k] || base) +
          (brightness[i - v + k] || base) +
          (brightness[i + v - k] || base)) /
        8
      const grain = 17 * fibers[i] - 17 * fibers[i - 2 * s] + 6 * fibers[i + row] + 12 * curl[i]
      const value = 0.31 * base + 0.69 * ambient + grain
      const l = value > 235 ? 235 + min(17, (value - 235) * 0.53) : value
      pixels[4 * i] = l
      pixels[4 * i + 1] = l * 0.966
      pixels[4 * i + 2] = l * 0.91
    }
    g.putImageData(image, 0, 0)
    return c
  }
}

// 站立时缓存高精度羊毛，跳跃和翻滚时按当前姿态重建。
const stillWool = woolRenderer(2)
const movingWool = woolRenderer(1)
const resting = []
// 羊群挤在一起时，腹部和两侧受到相邻羊身的遮挡。
function groupedCoat(image) {
  return surface(480, 480, (g) => {
    g.drawImage(image, 0, 0)
    g.globalCompositeOperation = 'source-atop'
    const sides = g.createLinearGradient(42, 0, 438, 0)
    sides.addColorStop(0, '#22180c69')
    sides.addColorStop(0.18, '#22180c0a')
    sides.addColorStop(0.76, '#22180c00')
    sides.addColorStop(1, '#22180c49')
    g.fillStyle = sides
    g.fillRect(0, 0, 480, 480)
    const lower = g.createLinearGradient(0, 210, 0, 390)
    lower.addColorStop(0, '#291c0d00')
    lower.addColorStop(0.72, '#291c0d2c')
    lower.addColorStop(1, '#291c0d10')
    g.fillStyle = lower
    g.fillRect(0, 0, 480, 480)
  })
}
const grouped = []
function drawWool(ctx, o, project) {
  const id = o.id % 5
  if (!o.angle && !o.roll && !o.heading) {
    resting[id] ??= surface(480, 480, (g) => g.drawImage(stillWool(coats[id], project), 0, 0))
    const alpha = o.crowding || 0
    if (alpha < 1) ctx.drawImage(resting[id], -120, -120, 240, 240)
    if (alpha > 0) {
      grouped[id] ??= groupedCoat(resting[id])
      ctx.globalAlpha = alpha
      ctx.drawImage(grouped[id], -120, -120, 240, 240)
      ctx.globalAlpha = 1
    }
  } else ctx.drawImage(movingWool(coats[id], project), -120, -120, 240, 240)
}
