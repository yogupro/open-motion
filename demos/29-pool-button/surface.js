// 胶囊轮廓、池沿牵引和离开后残留在白底上的水珠。
function createSurface(c) {
  let pull = null,
    exit = null,
    age = 100,
    wave = 0,
    phase = 0
  const beads = []
  const distance = (x, y) => Math.hypot(x - clamp(x, 114, 506), y - 114) - 114
  function project(x, y) {
    const cx = clamp(x, 114, 506),
      dx = x - cx,
      dy = y - 114
    const d = Math.hypot(dx, dy) || 1
    const nx = dx / d,
      ny = dy / d
    return { x: cx + 114 * nx, y: 114 + 114 * ny, nx, ny }
  }
  function release(from, x, y) {
    // 事件采样稀疏时沿最后一段轨迹求交，避免快划时从远处喷水。
    let lo = 0,
      hi = 1
    for (let i = 0; i < 10; i++) {
      const t = (lo + hi) / 2
      if (distance(from.x + (x - from.x) * t, from.y + (y - from.y) * t) > 0) hi = t
      else lo = t
    }
    exit = project(from.x + (x - from.x) * lo, from.y + (y - from.y) * lo)
    age = 0
    const { nx, ny } = exit
    // 切向偏移、离岸距离、半径、回吸时长（60 帧/秒）。
    for (const [side, out, r, duration] of [
      [-36, 97, 9.5, 39],
      [23, 49, 5.4, 25],
      [-7, 78, 3.1, 26],
      [-29, 68, 3.2, 32],
      [-61, 108, 2.4, 27],
      [40, 62, 2.2, 24],
      [-14, 59, 2, 22],
      [9, 120, 1.9, 23],
      [33, 117, 1.6, 24],
      [26, 126, 2.2, 25],
    ]) {
      beads.push({ x: exit.x, y: exit.y, nx, ny, side, out, r, duration, time: 0 })
    }
    return exit
  }
  function trail(x, y) {
    if (age > 23 || !exit || distance(x, y) < 15 || distance(x, y) > 238) return
    if (exit.last && Math.hypot(exit.last.x - x, exit.last.y - y) < 15) return
    exit.last = { x, y }
    for (let i = 0; i < 2; i++) {
      beads.push({
        x: x + (Math.random() - 0.5) * 25,
        y: y + (Math.random() - 0.5) * 18,
        drift: Math.random() * 14 - 7,
        time: 0,
        duration: 28 + Math.random() * 20,
        r: 1.7 + Math.random() * 2.6,
      })
    }
  }
  function tick() {
    age++
    for (let i = beads.length - 1; i >= 0; i--) {
      if (++beads[i].time >= beads[i].duration) beads.splice(i, 1)
    }
  }
  function warp(x, y) {
    if (!pull) return 0
    const d = Math.hypot(x - pull.x, y - pull.y) / pull.width
    return pull.length * Math.exp(-1.16 * d * d - 0.48 * d ** 4)
  }
  function outline(pointer, energy, t) {
    wave = energy * 5
    phase = t * 5
    pull = null
    if (pointer) {
      const proximity = clamp(1 + distance(pointer.x, pointer.y) / 53, 0, 1)
      if (proximity) pull = { ...project(pointer.x, pointer.y), length: 36 * proximity, width: 52 }
    } else if (exit && age < 21) {
      const length = age < 4 ? 36 + age * 7 : 64 * Math.exp(-((age - 4) ** 2) / 70)
      pull = { ...exit, length, width: 46 - age * 0.95 }
    }
    const path = new Path2D()
    function point(x, y, nx, ny) {
      const offset =
        warp(x, y) +
        wave * (Math.sin(x * 0.021 + y * 0.028 + phase) + 0.45 * Math.sin(x * 0.038 - y * 0.03 - phase))
      path.lineTo(x + nx * offset, y + ny * offset)
    }
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1
      for (let j = 0; j < 98; j++) point(310 + s * (4 * j - 196), 114 - s * 114, 0, -s)
      for (let j = 0; j < 96; j++) {
        const a = (Math.PI * j) / 96
        const nx = s * Math.sin(a),
          ny = -s * Math.cos(a)
        point(310 + s * 196 + nx * 114, 114 + ny * 114, nx, ny)
      }
    }
    path.closePath()
    return path
  }
  function base(path) {
    c.save()
    const scale = c.getTransform().a
    c.fillStyle = '#55bedc'
    c.shadowColor = '#154e7e55'
    c.shadowBlur = 22 * scale
    c.shadowOffsetX = 5 * scale
    c.shadowOffsetY = 14 * scale
    c.fill(path)
    c.shadowColor = '#17334f55'
    c.shadowBlur = 12 * scale
    c.shadowOffsetY = 2 * scale
    c.fill(path)
    c.restore()
  }
  function highlight() {
    if (!pull || pull.length < 2) return
    c.save()
    c.translate(pull.x, pull.y)
    c.rotate(Math.atan2(-pull.nx, pull.ny))
    const g = c.createLinearGradient(0, -20, 0, pull.length)
    g.addColorStop(0, '#82e9ff00')
    g.addColorStop(0.45, '#89f0ff60')
    g.addColorStop(0.85, '#bcfbff90')
    g.addColorStop(1, '#4ac3e850')
    c.fillStyle = g
    c.fillRect(-pull.width * 1.5, -20, pull.width * 3, pull.length + 20)
    c.restore()
  }
  function drawDrops() {
    for (const b of beads) {
      const t = b.time / b.duration
      let x = b.x,
        y = b.y,
        rotation = 0
      if (b.nx !== undefined) {
        const out = b.out * Math.sin(Math.PI * Math.pow(t, 0.72))
        const side = b.side * (1 - Math.exp(-7 * t))
        x += b.nx * out - b.ny * side
        y += b.ny * out + b.nx * side
        rotation = Math.atan2(-b.nx, b.ny) + b.side * 0.009
      } else {
        x += b.drift * t
        y += t * 32
        rotation = -b.drift * 0.1
      }
      const r = b.r * Math.min(1, t * 8, (1 - t) * 5)
      if (r <= 0) continue
      c.save()
      c.translate(x, y)
      c.rotate(rotation)
      c.scale(r, r)
      c.globalAlpha = b.nx === undefined ? 0.75 * (1 - t) : 0.94
      const g = c.createRadialGradient(-0.21, 0.28, 0, 0, 0, 1.42)
      ;['#ffffffc9', '#d3f4ffbf', '#b6dbe8cc', '#385165dd'].forEach((s, i) => g.addColorStop(i / 3, s))
      c.fillStyle = g
      c.shadowBlur = (6 * Math.hypot(c.getTransform().a, c.getTransform().b)) / r
      c.shadowOffsetY = 2
      c.shadowColor = '#16222fb0'
      c.beginPath()
      c.moveTo(0, -1.53)
      c.bezierCurveTo(0.67, -1.54, 1.15, 0.19, 0.84, 0.88)
      c.bezierCurveTo(0.5, 1.64, -0.93, 1.32, -0.94, 0.43)
      c.bezierCurveTo(-0.96, -0.11, -0.51, -1.48, 0, -1.53)
      c.fill()
      c.lineWidth = 0.09
      c.strokeStyle = '#335166aa'
      c.stroke()
      c.shadowColor = 'transparent'
      oval(-0.28, -0.64, 0.14, 0.35, '#fff')
      oval(0.33, 0.62, 0.26, 0.18, '#ffffffb0')
      c.restore()
    }
  }
  return {
    outline,
    base,
    highlight,
    drawDrops,
    tick,
    trail,
    distance,
    release,
    active: () => age < 24,
    offset(x, y) {
      if (!pull) return [0, 0]
      const d = warp(x, y)
      return [pull.nx * d, pull.ny * d]
    },
  }
}
