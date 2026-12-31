const canvas = document.querySelector('canvas')
const c = canvas.getContext('2d')
const clamp = (x) => Math.min(1, Math.max(0, x))
const mix = (a, b, t) => a + (b - a) * t
function ease(t, a, b) {
  const u = clamp((t - a) / (b - a))
  return u * u * (3 - 2 * u)
}
function track(t, keys) {
  for (let i = 1; i < keys.length; i++) {
    const [a, x] = keys[i - 1],
      [b, y] = keys[i]
    if (t <= b) return mix(x, y, clamp((t - a) / (b - a)))
  }
  return keys.at(-1)[1]
}
const blue = '#2361b8',
  white = '#fafbf9'
function box(x, y, w, h, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function label(str, x, y, size, color, weight = 500) {
  c.fillStyle = color
  c.font = weight + ' ' + size + 'px "PingFang SC",sans-serif'
  c.textBaseline = 'middle'
  c.fillText(str, x, y)
}
function shadow(blur, offset, color) {
  c.shadowBlur = blur
  c.shadowOffsetY = offset
  c.shadowColor = color
}
function pearl(x, y, r) {
  c.save()
  c.translate(x, y)
  c.scale(r, r * 1.035)
  const g = c.createRadialGradient(-0.38, -0.48, 0.13, -0.1, -0.12, 1.15)
  ;['#fff', '#fffbf2', '#dfd9d8', '#b5afb6', '#828782', '#434747'].forEach(
    (color, i) => g.addColorStop(i / 5, color),
  )
  shadow(r * 0.32, r * 0.19, '#12152664')
  box(-1, -1, 2, 2, 1, g)
  shadow(0, 0, 'transparent')
  c.clip()
  c.scale(1, 0.32)
  for (const [x, y, color] of [
    [0.2, 0.98, 'rgba(49,34,46,.42)'],
    [-0.17, 2, 'rgba(255,252,255,.88)'],
  ]) {
    const shine = c.createRadialGradient(x, y, 0, x, y, 1.18)
    shine.addColorStop(0, color)
    shine.addColorStop(1, 'transparent')
    c.fillStyle = shine
    c.fillRect(-1, -3.2, 2, 6.4)
  }
  c.restore()
}
function icon(x, y, check, color, scale = 1) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.strokeStyle = color
  c.lineWidth = check ? 5 : 8
  c.lineJoin = c.lineCap = 'round'
  c.stroke(
    new Path2D(check ? 'M-13 0L-3 10L14 -10' : 'M-22 0H21M4 -17L21 0L4 17'),
  )
  c.restore()
}
const hand = new Path2D(
  'M-9 47L-24 27Q-29 16 -19 17L-9 25V-7C-9 -18 5 -18 5 -7V14Q14 9 18 17Q26 13 30 21Q43 18 42 31V47Q40 66 23 66H12Q1 65 -9 47ZM5 27V43M17 29V43M29 30V43',
)
function cursor(x, y) {
  c.save()
  c.translate(x, y)
  c.fillStyle = '#fff'
  c.lineWidth = 4
  c.lineCap = 'round'
  shadow(12, 6, '#0003')
  c.fill(hand)
  c.shadowColor = 'transparent'
  c.stroke(hand)
  c.restore()
}
const picture = new Image(),
  rays = new Image()
let paint,
  time = 0,
  playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
let manual = false,
  pointer = null,
  progress = 0,
  last = 0
if (!playing) time = 2.95
function render(t) {
  const open =
    track(t, [
      [0, 0],
      [0.85, 0],
      [0.95, 0.14],
      [1, 0.33],
      [1.1, 0.6],
      [1.2, 0.82],
      [1.34, 0.94],
      [1.54, 1],
    ]) *
    (1 - ease(t, 9, 9.35))
  const success = t >= 5.23 && t < 9.35
  progress = manual
    ? progress
    : track(t, [
        [0, 0],
        [3.12, 0],
        [3.38, 0.062],
        [3.7, 0.21],
        [4, 0.55],
        [4.24, 0.67],
        [4.57, 0.9],
        [4.83, 1],
        [8.62, 1],
        [8.9, 0.82],
        [9.12, 0.13],
        [9.35, 0],
      ])
  const p = progress
  canvas.setAttribute('aria-valuenow', Math.round(p * 100))
  const top = mix(601, 103, open),
    h = 1350 - 2 * top
  const sy = mix(675, 1180, open),
    sx = 157 + 766 * p
  c.fillStyle = '#f0ebdf'
  c.fillRect(0, 0, 1080, 1350)
  c.save()
  shadow(110, 46, '#70522c38')
  box(100, top, 880, h, 43, white)
  shadow(29, 14, '#70522c18')
  box(100, top, 880, h, 43, white)
  c.shadowColor = 'transparent'
  c.clip()
  if (open < 1) paint.ring(c, t, 1 - open)
  if (open > 0) {
    c.globalAlpha = ease(open, 0.36, 0.7)
    if (success) {
      box(147, 140, 42, 42, 21, blue)
      icon(168, 161, true, white, 0.78)
    }
    label(
      success ? '验证通过' : '把珍珠还给她',
      success ? 204 : 148,
      162,
      38,
      '#151616',
      700,
    )
    c.globalAlpha = 1
    box(114, top + 112, 852, Math.max(0, h - 254), 32, '#f0eee6')
  }
  const width = mix(560, 852, open),
    height = mix(96, 86, open)
  box(
    mix(126, 114, open),
    sy - height / 2,
    width,
    height,
    height / 2,
    '#ece8df',
  )
  c.globalAlpha = 1 - ease(open, 0, 0.28)
  label('拖动珍珠，完成验证', 246, 677, 31, '#79766e')
  if (open > 0) {
    c.globalAlpha = ease(open, 0.69, 0.94)
    label('向右滑动', 478, sy, 31, '#79766e')
    if (p > 0 || (!manual && t > 2.87))
      box(114, sy - 43, 86 + p * 766, 86, 43, blue)
    shadow(14, 5, '#2222')
    box(sx - 38, sy - 38, 76, 76, 38, white)
    c.shadowColor = 'transparent'
    icon(sx, sy, success && t < 8.5, blue)
  }
  c.restore()
  paint.portrait(c, t)
  const fly = ease(t, 1.08, 1.64) * (1 - ease(t, 8.98, 9.42))
  const lock = ease(t, 4.88, 5.3) * (1 - ease(t, 8.47, 8.85))
  let x = mix(
    173,
    track(p, [
      [0, 206],
      [0.55, 440],
      [0.7, 490],
      [1, 578],
    ]) -
      12 * lock,
    fly,
  )
  let y = mix(
    sy,
    track(p, [
      [0, 859],
      [0.24, 939],
      [0.46, 956],
      [0.62, 933],
      [1, 797],
    ]) -
      9 * lock,
    fly,
  )
  let radius = mix(37, 52 - 38 * Math.pow(p, 4) - 4 * lock, fly)
  if (t > 8.48) {
    x = track(t, [
      [8.48, 566],
      [8.6, 500],
      [8.8, 393],
      [9, 270],
      [9.3, 170],
      [9.5, 173],
    ])
    y = track(t, [
      [8.48, 788],
      [8.62, 885],
      [8.85, 937],
      [9.1, 974],
      [9.4, 675],
    ])
    radius = track(t, [
      [8.48, 10],
      [8.6, 40],
      [8.75, 53],
      [9.12, 53],
      [9.4, 37],
    ])
  }
  if (t >= 1.15 && t < 1.9) {
    x = track(t, [
      [1.15, 173],
      [1.36, 181],
      [1.56, 200],
      [1.86, 206],
    ])
    y = track(t, [
      [1.15, 1009],
      [1.25, 1000],
      [1.4, 937],
      [1.56, 879],
      [1.8, 859],
    ])
  }
  paint.halo(
    c,
    x,
    y,
    p,
    ease(t, 2.31, 2.65) * (1 - ease(t, 5.05, 5.23)) * (1 - 0.26 * p),
  )
  if (fly > 0 && t > 2.28 && t < 8.5) {
    const glow = c.createRadialGradient(x, y, 0, x, y, 126 - 70 * p)
    glow.addColorStop(0, '#fff9')
    glow.addColorStop(1, 'transparent')
    c.globalAlpha = ease(t, 2.28, 2.68) * (1 - ease(t, 5.24, 5.6) * 0.76)
    c.fillStyle = glow
    c.fillRect(x - 126, y - 126, 252, 252)
    c.globalAlpha = 1
  }
  if (lock > 0) {
    c.save()
    c.globalAlpha = lock * 0.7
    const reflection = c.createRadialGradient(
      x + 1,
      y + 23,
      0,
      x + 1,
      y + 23,
      25,
    )
    reflection.addColorStop(0, '#fff6daac')
    reflection.addColorStop(1, '#ffffff00')
    c.fillStyle = reflection
    c.fillRect(x - 25, y - 4, 52, 53)
    c.restore()
  }
  pearl(x, y, radius)
  if (!manual && playing && (t < 5.78 || t > 10.15)) {
    const approach = ease(t, 0, 0.34)
    const drag = open
    const leave = ease(t, 5.46, 5.78)
    c.globalAlpha = t > 10.15 ? ease(t, 10.15, 10.4) : 1 - ease(t, 5.69, 5.78)
    cursor(
      mix(mix(370, 173, approach), sx, drag) + leave * 30,
      mix(854, 688, approach) + 501 * drag + leave * 120,
    )
    c.globalAlpha = 1
  }
}
function loop(now) {
  if (playing && !manual) {
    time = (time + (now - last) / 1000) % 10.4
    render(time)
  }
  last = now
  requestAnimationFrame(loop)
}
function slide(p) {
  manual = true
  progress = clamp(p)
  time = 3
  render(time)
}
function release() {
  pointer = null
  if (progress >= 0.98) {
    manual = false
    playing = true
    time = 4.83
  }
}
function position(e) {
  const rect = canvas.getBoundingClientRect()
  return [
    ((e.clientX - rect.left) * 1080) / rect.width,
    ((e.clientY - rect.top) * 1350) / rect.height,
  ]
}
picture.src = 'portrait.webp'
rays.src = 'rays.webp'
Promise.all([picture.decode(), rays.decode()]).then(async () => {
  paint = await createPaint(picture, rays)
  render(time)
  last = performance.now()
  requestAnimationFrame(loop)
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return
    const [x, y] = position(e)
    if ((time < 1 || time > 9.3) && Math.abs(y - 675) < 100) {
      time = 0.82
      playing = true
      return
    }
    if (time >= 1 && time < 9.3 && Math.abs(y - 1180) < 100) {
      pointer = e.pointerId
      canvas.setPointerCapture(pointer)
      slide((x - 157) / 766)
    } else if (!manual) {
      playing = !playing
      render(time)
    }
  }
  canvas.onpointermove = (e) => {
    if (pointer === e.pointerId) slide((position(e)[0] - 157) / 766)
  }
  canvas.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) release()
  }
  canvas.onkeydown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      slide(progress + (e.key === 'ArrowRight' ? 0.05 : -0.05))
      release()
    } else if (e.key === 'Enter') {
      manual = false
      playing = true
      time = 0
    } else if (e.key === ' ') {
      if (manual)
        time = track(progress, [
          [0, 3.12],
          [0.062, 3.38],
          [0.21, 3.7],
          [0.55, 4],
          [0.67, 4.24],
          [0.9, 4.57],
          [1, 4.83],
        ])
      playing = manual || !playing
      manual = false
      render(time)
    } else return
    e.preventDefault()
  }
})
