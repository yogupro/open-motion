'use strict'

// 不同受光强度共用同一组卷毛纹理，翻身时按世界坐标重新选取明暗。
const fleece = Array.from({ length: 24 }, (_, k) =>
  surface(96, 96, (g) => {
    const rng = randomSource(517)
    const tone = (v, a = 1) => {
      const b = min(255, v * (0.59 + (0.49 * k) / 23))
      return 'rgba(' + b + ',' + b * 0.967 + ',' + b * 0.914 + ',' + a + ')'
    }
    const grad = g.createRadialGradient(39, 29, 5, 48, 46, 40)
    grad.addColorStop(0, tone(255))
    grad.addColorStop(0.55, tone(246))
    grad.addColorStop(0.82, tone(220))
    grad.addColorStop(1, tone(173))
    oval(g, 48, 48, 39, 39, grad)
    for (let j = 0; j < 1750; j++) {
      const a = rng() * PI * 2,
        r = 38 * sqrt(rng())
      const x = 48 + r * cos(a),
        y = 48 + r * sin(a)
      const s = 1 + rng() * 4
      g.strokeStyle = tone(267 - 78 * (r / 38) ** 2 - (y - 32) * 0.95 + (rng() - 0.5) * 80, 0.37)
      g.lineWidth = 1 + rng() * 1.5
      g.beginPath()
      g.arc(x, y, s, a + rng(), a + 3.4)
      g.stroke()
    }
  }),
)
function tuft(ctx, x, y, r, light) {
  ctx.drawImage(fleece[round(23 * clamp(light))], x - r * 1.18, y - r * 1.18, 2.36 * r, 2.36 * r)
}
function eye(ctx, x, y, look, blink, far) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, far ? 1 : 1 - 0.32 * abs(look) ** 4)
  const grad = ctx.createRadialGradient(-3, -5, 1, 0, 0, 10)
  grad.addColorStop(0, '#fffef4')
  grad.addColorStop(0.61, '#ede7dc')
  grad.addColorStop(1, '#8c8278')
  oval(ctx, 0, 0, 10, 10, grad)
  const shift = look * 5.1 + (far ? -3 : 1)
  if (blink > 0.05) {
    oval(ctx, shift, 2, 5.5, 5.9 * blink, '#171317')
    oval(ctx, shift - 2, 0, 1, blink, '#ddd5c780')
  }
  if (blink < 1) oval(ctx, 0, -blink * 8, 10, 10 * (1 - blink), '#403834')
  ctx.restore()
}

function face(ctx, yaw, blink, watch) {
  ctx.save()

  const side = clamp(-yaw)
  const dx = -39 * side,
    dy = 39 - 24 * side
  function ear(x, y, angle, length) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    const g = ctx.createLinearGradient(0, -7, 0, 7)
    g.addColorStop(0, '#33241f')
    g.addColorStop(0.52, '#634844')
    g.addColorStop(1, '#382723')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(8, -11, length * 0.73, -6, length, -3)
    ctx.quadraticCurveTo(length + 2, -1, length - 2, 2)
    ctx.bezierCurveTo(length * 0.7, 7, 4, 10, 0, 0)
    ctx.fill()
    ctx.restore()
  }
  if (side < 0.94) ear(-13, -2, PI + side * 1.06, 39 - 29 * side)
  if (side < 0.6 && (side > 0.11 || watch)) ear(11, 1, 0.21 + side * 0.6, 34)
  eye(ctx, -18 + 14 * side, 6 - 27 * side, 0, blink, true)
  ctx.save()
  ctx.rotate(Math.atan2(-dx, dy))
  const len = Math.hypot(dx, dy)
  ctx.beginPath()
  ctx.moveTo(-20, -3)
  ctx.quadraticCurveTo(0, -24, 20, -3)
  ctx.lineTo(14, len)
  ctx.bezierCurveTo(14, len + 19, -14, len + 19, -14, len)
  ctx.closePath()
  const shade = ctx.createRadialGradient(-5, len * 0.75, 2, 0, len * 0.45, len * 0.8)
  shade.addColorStop(0, '#443d3b')
  shade.addColorStop(0.5, '#362f2d')
  shade.addColorStop(1, '#181619')
  ctx.fillStyle = shade
  ctx.fill()
  ctx.restore()
  if (side >= 0.6) ear(19 - 15 * side, 2, 0.32 + side ** 3 * 1.25, 30)
  eye(ctx, 19 - 37 * side ** 1.15, 6 + 5 * side, -side, blink, false)
  tuft(ctx, 8, -9, 18, 0.89)
  tuft(ctx, -8, -8, 17, 0.98)
  tuft(ctx, 0, -16, 13, 0.99)
  tuft(ctx, -6, -2, 11, 0.95)
  ctx.restore()
}

// 在羊身坐标中先翻滚、抬头，再转向。镜头向下俯视约 35°。
function pose(o) {
  const { angle = 0, heading = 0, roll = 0 } = o
  const a = cos(angle),
    b = sin(angle),
    c = cos(heading),
    d = sin(heading)
  const e = cos(roll),
    h = sin(roll)
  return (x, y, z) => {
    const v = e * y - h * z,
      w = h * y + e * z
    const u = x * a - v * b,
      down = x * b + v * a
    const depth = u * d + w * c
    return [u * c - w * d, down * 0.82 + depth * 0.572, depth * 0.82 - down * 0.572]
  }
}

function paintSheep(ctx, o) {
  const { look = -0.88, tilt = 0, angle = 0, heading = 0, roll = 0 } = o
  const project = pose(o)
  ctx.save()

  ctx.lineCap = 'round'
  const head = project(-89, -53 + (o.nod || 0), 0)
  function paintHead() {
    ctx.save()
    ctx.translate(head[0] + (o.headX || 0), head[1])
    if (cos(heading) < 0) ctx.scale(-1, 1)
    ctx.rotate(tilt + angle)
    if (head[2] > 0) ctx.drawImage(headShadow, -42, -23, 104, 105)
    face(ctx, look, o.blink ?? 1, o.id !== 5)
    ctx.restore()
  }
  const legs = []
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const a = project(end * 39, 29, side * 30)
      const legAngle = end < 0 ? o.frontLeg : o.backLeg
      const length = o.legLength
      const b = project(end * 39 - length * sin(legAngle), 29 + length * cos(legAngle), side * 30)
      legs.push({ a, b, near: b[2] > 65 && (abs(heading) > 0.6 || abs(roll) > 0.5) })
    }
  function paintLeg({ a, b }) {
    const shade = ctx.createLinearGradient(a[0], a[1], b[0], b[1])
    shade.addColorStop(0, '#0d0b0c')
    shade.addColorStop(0.85, '#201c1c')
    shade.addColorStop(1, '#181415')
    segment(ctx, a[0], a[1], b[0], b[1], 12, shade)
    segment(ctx, a[0] - 3, a[1], b[0] - 3, b[1], 2, '#46393955')
  }
  for (const leg of legs) if (!leg.near) paintLeg(leg)
  if (head[2] < -10) paintHead()
  drawWool(ctx, o, project)
  for (const leg of legs) if (leg.near) paintLeg(leg)
  if (head[2] >= -10) paintHead()
  ctx.restore()
}

const headShadow = surface(115, 112, (g) => {
  g.filter = 'blur(9px)'
  oval(g, 54, 46, 24, 27, '#291e1670')
})

// 对短曝光期间的位移和转动做多次采样。速度从时间轴读取，反向拖动也得到相同结果。
const subject = surface(336, 336).getContext('2d')
const exposure = surface(336, 336).getContext('2d')
function sheep(o, previous, cam, prevCam) {
  const { size, x, y } = o
  const zoom = cam[2]
  const dx = (cam[0] - prevCam[0] + (x - 1180) * zoom - (previous.x - 1180) * prevCam[2]) / zoom
  const dy = (cam[1] - prevCam[1] + (y - 577) * zoom - (previous.y - 577) * prevCam[2]) / zoom
  const rotation = sin((o.angle || 0) - (previous.angle || 0))
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size * (o.squeeze || 1), size)
  if (Math.hypot(dx, dy, rotation * 70) < 3) paintSheep(ctx, o)
  else {
    subject.clearRect(0, 0, 336, 336)
    subject.save()
    subject.translate(168, 168)
    paintSheep(subject, o)
    subject.restore()
    exposure.clearRect(0, 0, 336, 336)
    exposure.globalCompositeOperation = 'lighter'
    exposure.globalAlpha = 1 / 5
    for (let j = -2; j <= 2; j++) {
      const dt = j * 0.068
      exposure.save()
      exposure.translate(168 + dx * dt, 168 + dy * dt)
      exposure.rotate(rotation * dt)
      exposure.drawImage(subject.canvas, -168, -168)
      exposure.restore()
    }
    ctx.drawImage(exposure.canvas, -168, -168)
  }
  ctx.restore()
}
