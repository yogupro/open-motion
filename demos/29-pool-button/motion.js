const button = document.querySelector('button')
const canvas = button.querySelector('canvas')
const c = canvas.getContext('2d')
const water = createWater()
const tau = Math.PI * 2
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
new ResizeObserver(() => {
  const scale = Math.min(2.5, (canvas.clientWidth * devicePixelRatio) / 1180)
  canvas.width = Math.round(1180 * scale)
  canvas.height = Math.round(788 * scale)
  c.setTransform(
    canvas.width / 1180,
    0,
    0,
    canvas.height / 788,
    (280 * canvas.width) / 1180,
    (280 * canvas.height) / 788,
  )
}).observe(button)

function oval(x, y, w, h, color) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, tau)
  c.fillStyle = color
  c.fill()
}
function shade(x, y, r, ...colors) {
  const g = c.createRadialGradient(x - r * 0.23, y - r * 0.28, 0, x, y, r)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
function ring() {
  c.lineWidth = 23
  for (let i = 0; i < 8; i++) {
    c.beginPath()
    c.arc(0, 0, 23, ((i - 0.5) * tau) / 8, ((i + 0.51) * tau) / 8)
    c.strokeStyle = i % 2 ? '#fff' : '#fc4239'
    c.stroke()
  }
  const g = c.createRadialGradient(0, 0, 11, 0, 0, 35)
  ;['#611a2480', '#fff0', '#ffffff55', '#fffcfa00', '#54202770'].forEach((s, i) => g.addColorStop(i / 4, s))
  c.strokeStyle = g
  c.beginPath()
  c.arc(0, 0, 23, 0, tau)
  c.stroke()
}
function ball() {
  const point = (a) => [26 * Math.cos(a), 26 * Math.sin(a)]
  ;['#ed463c', '#fafafa', '#ffc31b', '#fff', '#2356dd', '#fff'].forEach((color, i) => {
    const a = (i * tau) / 6 - 0.35
    c.beginPath()
    c.moveTo(13, 6)
    c.quadraticCurveTo(...point(a - 0.28), ...point(a))
    c.arc(0, 0, 26, a, a + tau / 6)
    c.quadraticCurveTo(...point(a + tau / 6 - 0.28), 13, 6)
    c.fillStyle = color
    c.fill()
  })
  oval(13, 6, 6, 7, 'white')
  oval(0, 0, 26, 26, shade(0, 0, 26, '#ffffff44', '#ffffff00', '#17244866'))
}
function duck() {
  const gold = ['#fff069', '#ffc314', '#f28500']
  oval(5, 0, 30, 20, shade(5, 0, 29, ...gold))
  oval(29, 0, 10, 9, shade(29, 0, 10, ...gold))
  for (const s of [-1, 1]) oval(8, s * 12, 16, 7, shade(8, s * 12, 16, ...gold))
  oval(-18, 0, 18, 17, shade(-18, 0, 18, ...gold))
  oval(-34, 0, 9, 10, shade(-34, 0, 10, '#ffac19', '#f45b00'))
  for (const s of [-1, 1]) {
    oval(-26, 10 * s, 3.7, 3.7, '#211421')
    oval(-27, 10 * s - 1, 1.2, 1.2, 'white')
    oval(-35, 4 * s, 1, 1, '#bb4404')
  }
}

const bodies = [...'跃入水中'].map((char, i) => [216 + i * 63, 114, 0, char])
bodies.push([85, 102, 0, ring], [478, 60, -0.58, duck], [552, 142, 0, ball])
const floats = bodies.map(([homeX, homeY, angle, shape], i) => ({
  homeX,
  homeY,
  angle,
  shape,
  x: homeX,
  y: homeY,
  a: angle,
  vx: 0,
  vy: 0,
  spin: 0,
  radius: [30, 30, 30, 30, 35, 38, 27][i],
  letter: i < 4,
}))
const drops = []
const surface = createSurface(c)
let pointer = null,
  idle = 0,
  ripple = null,
  energy = 0
function splash(x, y, power, force = 1) {
  water.disturb(x, y, power, power > 5 ? 28 : 19)
  energy = Math.min(1, energy + power * 0.09 * force)
  for (let i = 0; i < Math.floor(power * 2); i++) {
    const a = Math.random() * tau,
      speed = 1 + Math.random() * power * 0.56
    drops.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 2,
      r: 1 + Math.random() * 3,
      life: 1,
    })
  }
  for (const b of floats) {
    const dx = b.x - x,
      dy = b.y - y,
      d = Math.hypot(dx, dy) || 1
    const push = power * force * Math.exp(-d / 94) * (b.letter ? 1.32 : 1.08)
    b.vx += (dx / d) * push
    b.vy += (dy / d) * push
    b.spin += push * (dx > 0 ? 1 : -1) * (b.letter ? 0.021 : 0.034)
  }
}
function track(e) {
  const rect = button.getBoundingClientRect()
  const x = ((e.clientX - rect.left) * 620) / rect.width,
    y = ((e.clientY - rect.top) * 228) / rect.height
  if (surface.distance(x, y) > 0) {
    leave(e)
    return
  }
  const distance = pointer ? Math.hypot(x - pointer.x, y - pointer.y) : 0
  if (distance > 0) {
    // 向池沿拉水时保留完整水波，降低对已归位文字的推力。
    const outward = (surface.distance(x, y) - surface.distance(pointer.x, pointer.y)) / distance
    const force = clamp(-surface.distance(x, y) / 77, 0.1, 1) * (1 - 0.94 * clamp(outward, 0, 1))
    if (force > 0.75 && (idle < 24 || distance > 1.5)) idle = 0
    splash(x, y, Math.min(4, distance * 0.15), force)
  }
  pointer = { x, y }
}
button.onpointerenter = button.onpointermove = track
function plunge(x, y) {
  ripple = { x, y, age: 0 }
  idle = 0
  splash(x, y, 9)
}
button.onpointerdown = (e) => {
  track(e)
  if (pointer) plunge(pointer.x, pointer.y)
}
button.onclick = (e) => {
  if (!e.detail) plunge(310, 114)
}
function leave(e) {
  if (!pointer) return
  const rect = button.getBoundingClientRect()
  const x = ((e.clientX - rect.left) * 620) / rect.width
  const y = ((e.clientY - rect.top) * 228) / rect.height
  const edge = surface.release(pointer, x, y)
  splash(edge.x - edge.nx * 12, edge.y - edge.ny * 12, 5, 0.04)
  energy *= 0.48
  pointer = null
}
button.onpointerleave = leave
button.onpointercancel = () => {
  pointer = null
}
button.onpointerup = (e) => {
  if (e.pointerType === 'mouse') return
  if (pointer && surface.distance(pointer.x, pointer.y) > -20) leave(e)
  else pointer = null
}
window.addEventListener('pointermove', (e) => {
  if (!surface.active() || pointer) return
  const rect = button.getBoundingClientRect()
  const x = ((e.clientX - rect.left) * 620) / rect.width
  const y = ((e.clientY - rect.top) * 228) / rect.height
  surface.trail(x, y)
})
function tick() {
  surface.tick()
  idle++
  if (ripple) {
    ripple.age++
    if (ripple.age % 10 === 0) water.disturb(ripple.x, ripple.y, 12 - ripple.age * 0.18, 31)
    if (ripple.age >= 40) ripple = null
  }
  water.step()
  water.step()
  energy *= pointer && idle < 24 ? 0.967 : 0.916
  for (const b of floats) {
    const spring = pointer && idle < 24 ? 0.00065 : 0.018
    if (pointer && idle < 24) {
      const dx = b.x - pointer.x,
        dy = b.y - pointer.y,
        d = Math.hypot(dx, dy) || 1
      const push = Math.max(0, 92 - d) * 0.013
      b.vx += (push * dx) / d
      b.vy += (push * dy) / d
    }
    const drag = spring > 0.01 ? 0.82 : 0.927
    b.vx = (b.vx + (b.homeX - b.x) * spring) * drag
    b.vy = (b.vy + (b.homeY - b.y) * spring) * drag
    b.spin = (b.spin + (b.angle - b.a) * spring - b.vx * 0.0015) * (b.letter ? drag : 0.92)
    b.x += b.vx
    b.y += b.vy
    b.a += b.spin
  }
  // 圆形碰撞体沿胶囊中轴投影，避免漂浮物越过池沿。
  for (const [i, b] of floats.entries()) {
    for (let j = i + 1; j < floats.length; j++) {
      const o = floats[j],
        dx = o.x - b.x,
        dy = o.y - b.y,
        d = Math.hypot(dx, dy) || 1
      const overlap = (b.radius + o.radius - d) * 0.5
      if (overlap <= 0) continue
      b.x -= (dx / d) * overlap
      b.y -= (dy / d) * overlap
      o.x += (dx / d) * overlap
      o.y += (dy / d) * overlap
    }
    const dx = b.x - clamp(b.x, 114, 506),
      dy = b.y - 114,
      d = Math.hypot(dx, dy)
    if (d > 108 - b.radius) {
      const excess = (d - 108 + b.radius) / d
      b.x -= dx * excess
      b.y -= dy * excess
      const bounce = (Math.max(0, b.vx * dx + b.vy * dy) * 1.5) / (d * d)
      b.vx -= dx * bounce
      b.vy -= dy * bounce
    }
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const p = drops[i]
    p.x += p.vx
    p.y += p.vy
    p.vy += 0.16
    p.life -= 0.032
    if (p.life <= 0) drops.splice(i, 1)
  }
}

function bubble(x, y, r) {
  oval(x, y, r, r, shade(x, y, r, '#ffffff11', '#b5fbff33', '#efffffcc', '#166ca466'))
  oval(x - r * 0.35, y - r * 0.46, r * 0.28, r * 0.24, 'white')
}
function draw(t) {
  c.clearRect(-280, -280, 1180, 788)
  c.save()
  const rim = surface.outline(pointer, energy, t)
  surface.base(rim)
  c.clip(rim)
  water.draw(c, t, surface)
  surface.highlight()
  c.lineWidth = 3
  c.strokeStyle = '#12457b45'
  c.stroke(rim)
  for (let i = 0; i < 9; i++) {
    bubble(
      78 + i * 55 + 4 * Math.sin(i + t),
      114 + 82 * Math.cos(i * 14.9 + t * 0.18),
      2 + ((i * 7) % 8) * 0.9,
    )
  }
  for (const [i, b] of floats.entries()) {
    c.save()
    c.translate(b.x + Math.sin(t + i) * 1.6, b.y + Math.cos(t * 1.5 + i) * 2)
    c.rotate(b.a + Math.sin(t + i) * 0.035)
    if (b.letter) {
      c.font = 'bold 59px "PingFang SC","Microsoft YaHei",sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.shadowColor = '#083b7688'
      c.shadowBlur = 9
      c.shadowOffsetX = 9
      c.shadowOffsetY = 15
      c.fillStyle = '#061932'
      const depth = energy * (1 + Math.sin(i * 2 + t * 5)) * 0.5
      c.globalAlpha = 1 - depth * 0.85
      if (depth > 0.3) c.filter = 'blur(' + depth * 3 + 'px)'
      c.fillText(b.shape, 0, 1)
    } else {
      c.save()
      c.translate(10, 18)
      c.filter = 'blur(8px)'
      oval(0, 0, b.radius * 0.94, b.radius * 0.8, '#084e9488')
      c.restore()
      b.shape()
    }
    c.restore()
  }
  c.restore()
  surface.drawDrops()
  for (const p of drops) bubble(p.x, p.y, p.r * p.life)
}
let last = 0,
  elapsed = 0,
  animation
function frame(ms) {
  elapsed += Math.min(64, ms - last)
  last = ms
  while (elapsed >= 1000 / 60) {
    tick()
    elapsed -= 1000 / 60
  }
  draw(ms * 0.001)
  animation = requestAnimationFrame(frame)
}
new IntersectionObserver(([entry]) => {
  cancelAnimationFrame(animation)
  if (entry.isIntersecting) {
    last = performance.now()
    animation = requestAnimationFrame(frame)
  }
}).observe(button)
