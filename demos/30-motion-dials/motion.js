'use strict'

const faces = [
  timer,
  decibels,
  breathing,
  humidity,
  wind,
  laundry,
  road,
  compass,
  voice,
  flight,
  temperature,
  medication,
  payment,
  appointment,
  fingerprint,
  expenses,
  energy,
  keys,
  sleep,
  clock,
  translateVoice,
  distanceDial,
  satellite,
  ride,
  steps,
  glucose,
  speed,
  music,
]
const lightFaces = new Set([humidity, wind, road, temperature, appointment, energy, clock, ride, glucose])
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let frame = 0,
  playing = !reduced.matches,
  visible = false,
  drag = null
let request = 0,
  lastTime = 0

function draw(f) {
  const scale = canvas.width / 1080
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.fillStyle = '#9d9d9d'
  ctx.fillRect(0, 0, 1080, 1825)
  ctx.textAlign = 'center'
  faces.forEach((face, i) => {
    ctx.save()
    ctx.translate(167.57 + (i % 4) * 248.28, 167.5 + floor(i / 4) * 248.29)
    ctx.beginPath()
    ctx.arc(0, 0, 121.9, 0, turn)
    ctx.clip()
    ctx.fillStyle = lightFaces.has(face) ? paper : dark
    ctx.fillRect(-122, -122, 244, 244)
    face(f)
    ctx.restore()
  })
}

function resize() {
  const w = round(min(2160, canvas.clientWidth * max(2, devicePixelRatio)))
  if (!w) return
  canvas.width = w
  canvas.height = round((w * 1824) / 1080)
  draw(frame)
}

function animate(now) {
  if (lastTime) frame = mod(frame + (now - lastTime) * 0.06, 240)
  lastTime = now
  draw(frame)
  request = requestAnimationFrame(animate)
}

function sync() {
  cancelAnimationFrame(request)
  lastTime = 0
  canvas.setAttribute('aria-pressed', String(!playing))
  if (visible && playing && !drag && !document.hidden) request = requestAnimationFrame(animate)
}

function seek(f) {
  frame = mod(f, 240)
  draw(frame)
}

canvas.onpointerdown = (e) => {
  if (e.button !== 0 || !e.isPrimary) return
  canvas.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, start: frame, moved: false }
  sync()
}
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return
  const dx = e.clientX - drag.x
  if (abs(dx) > 4) drag.moved = true
  if (drag.moved) seek(round(drag.start + (dx * 240) / canvas.clientWidth))
}
canvas.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return
  playing = drag.moved ? false : !playing
  drag = null
  sync()
}
canvas.onlostpointercapture = (e) => {
  if (drag?.id !== e.pointerId) return
  drag = null
  sync()
}
canvas.onkeydown = (e) => {
  if (e.key === ' ' || e.key === 'Enter') playing = !playing
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    playing = false
    seek(round(frame) + (e.key === 'ArrowRight' ? 1 : -1))
  } else return
  e.preventDefault()
  sync()
}

new ResizeObserver(resize).observe(canvas)
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  sync()
}).observe(canvas)
document.addEventListener('visibilitychange', sync)
reduced.addEventListener('change', () => {
  playing = !reduced.matches
  sync()
})
document.fonts.load('340 48px Outfit').then(
  () => draw(frame),
  () => draw(frame),
)
resize()
