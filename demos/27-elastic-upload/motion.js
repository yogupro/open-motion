const ink = '#1c1917',
  green = '#199d50'
let releasedAt
let start = reduced ? null : performance.now() / 1000,
  drag,
  manual = reduced,
  filename = '第三季度报告.pdf'
function upload(name, from) {
  releasedAt = from
  filename = name || '第三季度报告.pdf'
  manual = true
  drag = null
  start = performance.now() / 1000 - 1.81
}
canvas.onpointerdown = (e) => {
  const [x, y] = position(e)
  if (y > 260 && y < 440 && x > 120 && x < 600) {
    upload()
    return
  }
  if (y < 260) {
    canvas.setPointerCapture(e.pointerId)
    manual = true
    drag = [x, y]
  }
}
canvas.onpointermove = (e) => {
  if (drag) drag = position(e)
}
canvas.onpointerup = (e) => {
  if (!drag) return
  const [x, y] = position(e)
  drag = null
  start = null
  if (x > 95 && x < 625 && y > 230 && y < 465) upload(null, [x, y])
}
canvas.onpointercancel = () => {
  drag = null
  start = null
}
canvas.onkeydown = (e) => {
  if (e.key === 'Enter' || e.key === ' ') upload()
}
document.ondragover = (e) => {
  e.preventDefault()
  manual = true
  drag = position(e)
}
document.ondragleave = (e) => {
  if (!e.relatedTarget) {
    drag = null
    start = null
  }
}
document.ondrop = (e) => {
  e.preventDefault()
  upload(e.dataTransfer.files[0]?.name, position(e))
}

function paper(x, y, scale, angle, alpha, ext = 'PDF') {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(scale, scale)
  const sheet = new Path2D('M-44 -74H34L57 -51V61Q57 74 44 74H-44Q-57 74 -57 61V-61Q-57 -74 -44 -74Z')
  ctx.shadowColor = '#49392a38'
  ctx.shadowBlur = 25
  ctx.shadowOffsetY = 16
  ctx.fillStyle = '#fff'
  ctx.fill(sheet)
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = '#d6d1cd'
  ctx.lineWidth = 1
  ctx.stroke(sheet)
  ctx.fillStyle = '#ecebea'
  ctx.fill(new Path2D('M34 -74V-57Q34 -51 40 -51H57Z'))
  ;[59, 71, 47].forEach((w, i) => box(-41, -44 + i * 16, w, 7, 4, '#e2e2df'))
  box(-42, 33, 51, 26, 6, '#bc1d2a')
  label(ext, -16, 47, 14, 'white', 700, 'center')
  ctx.restore()
}
// Warp the top and bottom of a capsule around the moving file.
function outline(half, x, bump, hover, pinch) {
  ctx.beginPath()
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 480; i++) {
      const dx = side * half * (1 - i / 240),
        px = 360 + dx
      const cap = Math.max(0, Math.abs(dx) - half + 61)
      const r = Math.sqrt(Math.max(0, 61 ** 2 - cap ** 2))
      const d = px - x
      const bulge =
        bump * Math.exp(-((d / 78) ** 4)) + pinch * Math.sin(d / 17) * Math.exp(-((d / 80) ** 2))
      const lift = side < 0 ? hover * 21 * Math.exp(-((d / 35) ** 2)) : 0
      ctx.lineTo(px, 350 + side * (r + ((bulge + lift) * r) / 61))
    }
  }
  ctx.closePath()
}
function cloud(x, color) {
  ctx.save()
  ctx.translate(x, 350)
  line('M-10 4A9.5 9.5 0 1 1 6 -5A6 6 0 0 1 11 6M0 12V0M-5 5L0 0L5 5', color, 3)
  ctx.restore()
}
animate((now) => {
  let t = manual ? (start === null ? 0 : now - start) : (now - start) % 13
  if (drag) t = drag[1] > 210 ? 1.72 : 0
  if (t >= 11.58) t = 0
  const f = (a, b) => ease(t, a, b)
  const hover = f(1.38, 1.64) - f(1.82, 2.08)
  const enter = f(1.82, 2.18),
    exit = f(6.02, 6.36),
    done = f(6.26, 6.55) - f(10.88, 11.28)
  const compact = f(7.08, 7.53) - f(10.7, 11.25)
  const half = 234 - 107 * compact
  const p =
    clamp((t - 2.23) * 0.245) * (1 - f(5, 5.4)) +
    0.7 * f(5, 5.4) +
    0.047 * Math.sin((t - 5) * 8) * (f(5, 5.2) - f(5.7, 6)) +
    0.3 * f(5.98, 6.32)
  const x = 184 + 352 * p
  const stuck = f(5.62, 5.93) - f(6, 6.27)
  outline(half, x, 20 * (enter - exit), hover, stuck * 16)
  ctx.shadowColor = '#31291d22'
  ctx.shadowBlur = 17
  ctx.shadowOffsetY = 7
  ctx.fillStyle = 'white'
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = 10
  ctx.strokeStyle = 'white'
  ctx.stroke()
  ctx.save()
  ctx.clip()
  ctx.fillStyle = hover > 0.4 ? '#e3f0e7' : '#edebe8'
  ctx.fill()
  ctx.globalAlpha = 1 - f(2.34, 2.85) + f(11.1, 11.4)
  box(238, 270, 9, 160, 4, 'white')
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(side < 0 ? 238 : 247, 0)
    ctx.scale(-side, 1)
    ctx.fillStyle = 'white'
    ctx.fill(new Path2D('M-22 294Q0 294 0 316V384Q0 406 -22 406H0V294Z'))
    ctx.restore()
  }
  ctx.globalAlpha = 1
  if (enter > 0 && exit < 1)
    paper(
      x,
      350,
      0.85,
      0,
      0.51 * enter * (1 - exit),
      filename.split('.').pop().slice(0, 4).toUpperCase(),
    )
  ctx.globalAlpha = done
  box(121, 270 + (1 - done) * 150, 478, 160, 0, green)
  ctx.globalAlpha = 1
  if (t < 6.8 || t > 11.2) {
    ctx.globalAlpha = 1 - hover * 0.8
    cloud(t > 11 ? 184 : 184 + 176 * f(6.45, 6.77), done > 0.3 ? 'white' : ink)
  }
  ctx.globalAlpha = 1 - f(1.86, 2.2) + f(11.19, 11.58)
  ctx.letterSpacing = '-1.35px'
  label(hover > 0.4 ? '松开即可上传' : '拖入文件即可上传', 414, 352, 34, ink, 650, 'center')
  ctx.globalAlpha = f(2.32, 2.65) - f(6, 6.24)
  let name = filename
  let left = 276
  ctx.font = '650 34px -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif'
  if (ctx.measureText(name).width > 288) {
    let prefix = Array.from(name).slice(0, -5)
    const tail = Array.from(name).slice(-5).join('')
    while (prefix.length && ctx.measureText(prefix.join('') + '…' + tail).width > 288) prefix.pop()
    name = prefix.join('') + '…' + tail
  }
  for (const ch of name) {
    label(ch, left, 352 - 7 * Math.exp(-(((left - x) / 38) ** 2)), 34, ink, 650)
    left += ctx.measureText(ch).width
  }
  ctx.globalAlpha = f(6.7, 6.88) - f(10.68, 10.96)
  ctx.save()
  ctx.translate(360 - 78 * compact, 350)
  ctx.scale(1 - 0.52 * compact, 1 - 0.52 * compact)
  line('M-23 0L-7 15L23 -17', 'white', 5)
  ctx.restore()
  ctx.globalAlpha *= compact
  label('上传成功', 310, 352, 34, 'white', 600)
  ctx.restore()
  ctx.strokeStyle = 'white'
  ctx.lineWidth = 10
  outline(half, x, 20 * (enter - exit), hover, stuck * 16)
  ctx.stroke()
  if (hover) {
    ctx.globalAlpha = hover
    ctx.setLineDash([8, 6])
    ctx.lineWidth = 1.4
    ctx.strokeStyle = green
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  ctx.globalAlpha = f(2.32, 2.57) - f(6.32, 6.55)
  label(
    Math.round(p * 100) + '%',
    x,
    234,
    29,
    p > 0.95 ? green : p > 0.68 ? '#c78917' : '#686462',
    600,
    'center',
  )
  ctx.globalAlpha = 1
  const move = f(1.11, 1.65),
    pick = f(0.65, 1.18)
  let px = drag ? drag[0] : 338 - 154 * move,
    py = drag ? drag[1] : 179 - 25 * pick - 45 * move + 241 * enter
  if (releasedAt && t >= 1.8 && !drag) {
    px = mix(releasedAt[0], 184, enter)
    py = mix(releasedAt[1], 350, enter)
  }
  paper(px, py, 1 - 0.15 * move, (-0.083 - 0.06 * pick) * (1 - move), 1 - enter)
  if (!manual) {
    ctx.globalAlpha = 1 - f(1.92, 2.3)
    ctx.translate(px, py - 43 - 225 * enter)
    ctx.shadowColor = '#0003'
    ctx.shadowBlur = 6
    ctx.shadowOffsetY = 3
    const cursor = new Path2D('M0 0L22 21H13L17 30L11 32L7 23L0 29Z')
    ctx.fillStyle = ink
    ctx.fill(cursor)
    ctx.strokeStyle = 'white'
    ctx.lineWidth = 1.6
    ctx.stroke(cursor)
  }
})
