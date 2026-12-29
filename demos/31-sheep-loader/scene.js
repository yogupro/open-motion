'use strict'

const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d', { alpha: false })
const { sin, cos, PI, sqrt, min, max, floor, round, abs } = Math
const mix = (a, b, t) => a + (b - a) * t
const clamp = (t) => min(1, max(0, t))
function ease(f, a, b) {
  const t = clamp((f - a) / (b - a))
  return t * t * (3 - 2 * t)
}
function randomSource(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
function surface(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  if (paint) paint(c.getContext('2d'))
  return c
}
function oval(g, x, y, rx, ry, color) {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, rx, ry, 0, 0, 2 * PI)
  g.fill()
}
function segment(g, x, y, u, v, width, color) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(u, v)
  g.strokeStyle = color
  g.lineWidth = width
  g.stroke()
}
const floorTexture = surface(1440, 1080, (g) => {
  const light = g.createRadialGradient(720, 540, 180, 720, 540, 920)
  light.addColorStop(0, '#eee5cf')
  light.addColorStop(0.63, '#ece2cc')
  light.addColorStop(1, '#e7dec8')
  g.fillStyle = light
  g.fillRect(0, 0, 1440, 1080)
  const rng = randomSource(191)
  const data = g.getImageData(0, 0, 1440, 1080)
  for (let i = 0; i < data.data.length; i += 4) {
    const d = (rng() - 0.5) * 0.7
    for (let j = 0; j < 3; j++) data.data[i + j] += d
  }
  g.putImageData(data, 0, 0)
})

// 将草叶和凹槽的内阴影绘制在同一张高分辨率纹理上。
const lawn = surface(2136, 320, (g) => {
  const rng = randomSource(720)
  g.scale(2, 2)
  g.translate(14, 20)
  g.beginPath()
  g.roundRect(0, 0, 1040, 120, { x: 81, y: 60 })
  g.shadowColor = '#fff8ea'
  g.shadowBlur = 18
  g.fillStyle = '#332e1c'
  g.fill()
  g.shadowBlur = 0
  g.clip()
  g.fillStyle = '#414813'
  g.fillRect(0, 0, 1040, 120)
  for (let i = 0; i < 48000; i++) {
    const x = rng() * 1050,
      y = 5 + (i * 135) / 48000
    const dx = 1.5 * sin(x * 0.029 + y * 0.035) + rng() * 12 - 4.3
    const h = 4 + rng() * 11
    const light = 17 + rng() * 25 + 2 * sin(x * 0.08 + y * 0.17)
    g.fillStyle = 'hsl(' + (68 + rng() * 16) + ' 58% ' + light + '%)'
    g.beginPath()
    g.moveTo(x - 1.5, y)
    g.quadraticCurveTo(x, y - h / 2, x + dx, y - h)
    g.lineTo(x + 1.1, y)
    g.fill()
  }
  g.shadowColor = '#180e06'
  g.shadowBlur = 24
  g.shadowOffsetY = 13
  g.beginPath()
  g.rect(-40, -40, 1120, 200)
  g.roundRect(0, 0, 1040, 120, { x: 81, y: 60 })
  g.fillStyle = '#1b130c'
  g.fill('evenodd')
  const lip = g.createLinearGradient(0, 0, 0, 18)
  lip.addColorStop(0, '#655e53')
  lip.addColorStop(0.32, '#746a59db')
  lip.addColorStop(1, '#443b2a00')
  g.shadowBlur = g.shadowOffsetY = 0
  g.fillStyle = lip
  g.fillRect(0, 0, 1040, 18)
})

const fence = surface(480, 460, (g) => {
  const rng = randomSource(105)
  g.scale(2, 2)
  g.translate(30, 28)
  function beam(x, y, u, v, w, post) {
    g.save()
    g.translate(x, y)
    g.rotate(Math.atan2(v - y, u - x))
    const l = Math.hypot(u - x, v - y)
    const wood = g.createLinearGradient(0, -w / 2, 0, w / 2)
    wood.addColorStop(0, '#b78558')
    wood.addColorStop(0.32, '#805333')
    wood.addColorStop(0.36, '#56351f')
    wood.addColorStop(1, '#795539')
    g.fillStyle = wood
    g.beginPath()
    g.roundRect(0, -w / 2, l, w, 2)
    g.fill()
    for (let j = 0; j < 22; j++) {
      const dy = (rng() - 0.5) * w
      segment(g, 0, dy, l, dy + rng() - 0.5, 0.6, rng() < 0.5 ? '#36180c35' : '#ffdcad30')
    }
    g.restore()
    if (post) {
      g.save()
      g.translate(x, y)
      g.rotate(-0.29)
      g.fillStyle = '#ca9463'
      g.beginPath()
      g.roundRect(-w / 2, -5, w, 11, 2)
      g.fill()
      for (let i = 1; i < 6; i++) {
        g.beginPath()
        g.ellipse(0, 0, i * 1.4, i * 0.85, 0, 0, 2 * PI)
        g.strokeStyle = '#75432488'
        g.lineWidth = 0.6
        g.stroke()
      }
      g.restore()
    }
  }
  g.filter = 'blur(5px)'
  for (const y of [0, 104]) {
    const x = y ? 91 : 0
    segment(g, x, 65 + y, x + 54, 76 + y, 14, '#21191265')
  }
  segment(g, 50, 74, 146, 181, 11, '#241a125c')
  g.filter = 'none'
  g.filter = 'blur(1.5px)'
  segment(g, -3, 66, 18, 69, 12, '#1a10098c')
  segment(g, 88, 167, 107, 171, 12, '#1a1009ac')
  g.filter = 'none'
  beam(0, 0, -3, 65, 19, true)
  beam(4, 32, 109, 159, 14)
  beam(5, 5, 112, 125, 15)
  beam(95, 110, 87, 175, 22, true)
})

// 投影由一片带绒边的体积阴影和脚下的接触阴影组成，离地后两者分离。
function shadowMap(blur) {
  return surface(360, 220, (g) => {
    const shape = surface(360, 220, (b) => {
      const rng = randomSource(574)
      oval(b, 180, 110, 101, 52, '#090b15')
      for (let i = 0; i < 36; i++) {
        const a = (i * PI) / 18
        oval(b, 180 + cos(a) * 87, 110 + sin(a) * 40, 16 + rng() * 11, 13 + rng() * 9, '#090b15')
      }
    })
    g.filter = 'blur(' + blur + 'px)'
    g.drawImage(shape, 0, 0)
  })
}
const bodyShade = shadowMap(10),
  skyShade = shadowMap(19)
const contact = surface(256, 128, (g) => {
  g.scale(1, 0.5)
  const gradient = g.createRadialGradient(128, 128, 0, 128, 128, 126)
  gradient.addColorStop(0, '#130b07')
  gradient.addColorStop(0.51, '#180f0b8a')
  gradient.addColorStop(1, '#180f0b00')
  g.fillStyle = gradient
  g.fillRect(0, 0, 256, 256)
})
function castShadow(o, grass) {
  const { x, ground, size, angle = 0, heading = 0 } = o
  const lift = clamp(o.h / 185)
  const standing = abs(sin(angle))
  const width = size * (1 - 0.19 * standing - 0.18 * abs(sin(heading)))
  const dx = 69 + lift * 34 - standing * 12
  ctx.save()
  ctx.translate(x + dx, ground - 16 + lift * 12)
  ctx.rotate(0.04 + 0.34 * sin(heading * 2))
  ctx.scale(width, size * mix(0.94, 0.67, grass))
  const spread = ease(lift, 0.14, 0.64)
  const alpha = (0.442 - lift * 0.035) * (1 - grass * (1 - ease(x, 972, 1040)))
  ctx.globalAlpha = alpha * (1 - spread)
  if (spread < 1) ctx.drawImage(bodyShade, -180, -110)
  ctx.globalAlpha = alpha * spread
  if (spread > 0) ctx.drawImage(skyShade, -180, -110)
  ctx.restore()
  ctx.globalAlpha = 0.34 * (1 - lift) * (1 - grass)
  ctx.drawImage(contact, x - 100 * size, ground - 71 * size, 242 * size, 125 * size)
  ctx.globalAlpha = 1
}

function paintGrass(flock) {
  ctx.drawImage(lawn, 126, 437, 1068, 160)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(140, 457, 1040, 120, { x: 81, y: 60 })
  ctx.clip()
  for (const o of flock) {
    const lift = clamp(o.h / 180)
    const y = o.ground - 24
    ctx.globalAlpha = 0.4 - 0.27 * lift
    ctx.drawImage(bodyShade, o.x - 119 + lift * 48, y - 108, 352, 220)
    ctx.globalAlpha = 0.63 * (1 - lift)
    ctx.drawImage(contact, o.x - 132, y - 67, 264, 169)
  }
  ctx.restore()
}
function stage(percent, flock, right, zoom) {
  const perspective = clamp((1180 - right) / 485)
  for (const o of flock) {
    // 槽内的投影止于草沿，越过右端的部分仍落在地面上。
    const grass = (1 - ease(abs(o.ground - 536), 8, 53)) * (1 - ease(o.x, 1100, 1200))
    if (grass < 1 || o.x > 972) castShadow(o, grass)
  }
  paintGrass(flock)
  ctx.save()
  ctx.translate(1206 + 6 * perspective, 401)
  ctx.scale(1 - 0.23 * perspective, 1)
  ctx.drawImage(fence, -30, -28, 240, 230)
  ctx.restore()
  ctx.fillStyle = '#2b221c'
  ctx.font = 'bold 58px Arial, sans-serif'
  ctx.save()
  ctx.translate(1180, 577)
  ctx.scale(1 + (zoom - 1) * 0.095, 1 + (zoom - 1) * 0.11)
  ctx.textAlign = 'left'
  ctx.fillText('Loading', -1046, 100, 220)
  ctx.textAlign = 'right'
  ctx.translate(7 - 26 * perspective, 100)
  ctx.scale(percent === 100 ? 1 : 1.085, 1)
  ctx.fillText(percent + '%', 0, 0, 153)
  ctx.restore()
}
