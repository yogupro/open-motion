const button = document.querySelector('button')
const canvas = button.querySelector('canvas')
const c = canvas.getContext('2d')
const water = createWater()
const tau = Math.PI * 2
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
new ResizeObserver(() => {
  const scale = Math.min(2.5, (canvas.clientWidth * devicePixelRatio) / 820)
  canvas.width = Math.round(820 * scale)
  canvas.height = Math.round(428 * scale)
  c.setTransform(
    canvas.width / 820,
    0,
    0,
    canvas.height / 428,
    (100 * canvas.width) / 820,
    (100 * canvas.height) / 428,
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
let pointer = null,
  energy = 0
function splash(x, y, power) {
  water.disturb(x, y, power, power > 5 ? 28 : 19)
  energy = Math.min(1, energy + power * 0.09)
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
    const push = power * Math.exp(-d / 115) * (b.letter ? 1.7 : 0.72)
    b.vx += (dx / d) * push
    b.vy += (dy / d) * push
    b.spin += push * (dx > 0 ? 1 : -1) * 0.025
  }
}
function track(e) {
  const rect = button.getBoundingClientRect()
  const x = ((e.clientX - rect.left) * 620) / rect.width,
    y = ((e.clientY - rect.top) * 228) / rect.height
  const distance = pointer ? Math.hypot(x - pointer.x, y - pointer.y) : 0
  pointer = { x, y }
  if (distance > 0) splash(x, y, Math.min(3, distance * 0.12))
}
button.onpointerenter = button.onpointermove = track
button.onpointerdown = (e) => {
  track(e)
  splash(pointer.x, pointer.y, 10)
}
button.onclick = (e) => {
  if (!e.detail) splash(310, 114, 10)
}
button.onpointerleave = button.onpointercancel = () => {
  if (pointer) splash(pointer.x, pointer.y, 3)
  pointer = null
}
button.onpointerup = (e) => {
  if (e.pointerType !== 'mouse') pointer = null
}

function tick() {
  water.step()
  water.step()
  energy *= 0.967
  for (const b of floats) {
    const spring = pointer ? 0.001 : 0.014
    if (pointer) {
      const dx = b.x - pointer.x,
        dy = b.y - pointer.y,
        d = Math.hypot(dx, dy) || 1
      const push = Math.max(0, 100 - d) * 0.026
      b.vx += (push * dx) / d
      b.vy += (push * dy) / d
    }
    b.vx = (b.vx + (b.homeX - b.x) * spring) * 0.91
    b.vy = (b.vy + (b.homeY - b.y) * spring) * 0.91
    b.spin = (b.spin + (b.angle - b.a) * spring - b.vx * 0.0015) * 0.92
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
    if (d > 112 - b.radius) {
      const excess = (d - 112 + b.radius) / d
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
  c.clearRect(-100, -100, 820, 428)
  c.save()
  c.beginPath()
  c.roundRect(0, 0, 620, 228, 114)
  c.clip()
  water.draw(c, t)
  c.lineWidth = 6
  c.strokeStyle = '#104b7b44'
  c.shadowColor = '#0b467a99'
  c.shadowBlur = 11
  c.beginPath()
  c.roundRect(-2, -2, 624, 232, 116)
  c.stroke()
  c.shadowBlur = 0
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
      c.globalAlpha = 1 - energy * 0.5 * (1 + Math.sin(i * 2 + t * 5)) * 0.75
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
