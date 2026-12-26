// 池面以 3 个设计像素为一个采样间隔，保留前后两帧的波高。
function createWater() {
  const w = 211,
    h = 81
  let now = new Float32Array(w * h),
    prev = now.slice()
  const dx = now.slice(),
    dy = now.slice()
  const light = document.createElement('canvas')
  light.width = w
  light.height = h
  const ctx = light.getContext('2d')
  const pixels = ctx.createImageData(w, h)

  function disturb(x, y, power, radius) {
    const cx = (x + 6) / 3,
      cy = (y + 6) / 3,
      r = radius / 3
    for (let j = Math.max(1, Math.floor(cy - r)); j <= Math.min(h - 2, cy + r); j++) {
      for (let i = Math.max(1, Math.floor(cx - r)); i <= Math.min(w - 2, cx + r); i++) {
        const d = ((i - cx) ** 2 + (j - cy) ** 2) / (r * r)
        if (d < 1) now[j * w + i] += power * (1 - d) ** 3
      }
    }
  }

  function step() {
    for (let j = 1; j < h - 1; j++) {
      for (let k = j * w + 1; k < (j + 1) * w - 1; k++) {
        const lap = now[k - 1] + now[k + 1] + now[k - w] + now[k + w] - 4 * now[k]
        prev[k] = now[k] + (now[k] - prev[k]) * 0.972 + lap * 0.46
      }
    }
    const tmp = prev
    prev = now
    now = tmp
  }

  // 低频交叉波控制水光，叠加交互波的斜率和曲率。
  function draw(c, t, surface) {
    const data = pixels.data
    for (let j = 1; j < h - 1; j++) {
      for (let i = 1; i < w - 1; i++) {
        const k = j * w + i
        const a = i * 0.24 + 1.7 * Math.sin(j * 0.21 + t) + t * 0.7
        const b = j * 0.24 + 1.6 * Math.cos(i * 0.19 - t * 0.8) - t
        const u = Math.sin(a),
          v = Math.cos(b)
        const m = Math.sin(0.19 * (i + j) + u - v + t * 0.5)
        const f = Math.cos(0.21 * (i - j) + v + u - t * 0.8)
        const lap = now[k - 1] + now[k + 1] + now[k - w] + now[k + w] - 4 * now[k]
        dx[k] = 0.53 * u + 0.31 * f + 16 * Math.tanh((now[k - 1] - now[k + 1]) * 0.18)
        dy[k] = 0.56 * v + 0.32 * m + 16 * Math.tanh((now[k - w] - now[k + w]) * 0.18)
        const glow = Math.max(0, 1.28 - Math.abs(m + 0.6 * f + 0.38 * u) * 1.85)
        const l = 8 * (u + v) + glow * glow * (24 + 24 * f + 21 * v) + Math.min(148, Math.max(-46, lap * 210))
        data[4 * k] = 79 + l * 1.24
        data[4 * k + 1] = 189 + l * 0.83
        data[4 * k + 2] = 221 + l * 0.7
        data[4 * k + 3] = Math.min(255, 48 * Math.min(i, j, w - 1 - i, h - 1 - j))
      }
    }
    ctx.putImageData(pixels, 0, 0)
    c.imageSmoothingQuality = 'high'
    c.drawImage(light, -75, -75, 770, 378)
    c.drawImage(light, -7.5, -7.5, w * 3, h * 3)
    c.beginPath()
    for (let i = 3; i < w; i += 10) {
      for (let j = 1; j < h - 1; j++) {
        const k = j * w + i,
          [ox, oy] = surface.offset(i * 3 - 6, j * 3 - 6),
          x = i * 3 - 6 + dx[k] + ox,
          y = j * 3 - 6 + dy[k] + oy
        if (j === 1) c.moveTo(x, y - 12)
        else c.lineTo(x, y + (j === h - 2 ? 12 : 0))
      }
    }
    for (let j = 8; j < h; j += 10) {
      for (let i = 1; i < w - 1; i++) {
        const k = j * w + i,
          [ox, oy] = surface.offset(i * 3 - 6, j * 3 - 6),
          x = i * 3 - 6 + dx[k] + ox,
          y = j * 3 - 6 + dy[k] + oy
        if (i === 1) c.moveTo(x - 12, y)
        else c.lineTo(x + (i === w - 2 ? 12 : 0), y)
      }
    }
    c.lineWidth = 2.2
    c.strokeStyle = 'rgba(235,255,255,.67)'
    c.stroke()
  }
  return { draw, disturb, step }
}
