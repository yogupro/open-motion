// Square, 720-unit artboard shared by the three interaction studies.
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
function resize() {
  const scale = Math.min(2.5, (canvas.clientWidth * devicePixelRatio) / 720)
  canvas.width = canvas.height = Math.round(scale * 720)
  ctx.scale(scale, scale)
}
resize()
addEventListener('resize', resize)
function position(event) {
  const r = canvas.getBoundingClientRect()
  return [((event.clientX - r.left) * 720) / r.width, ((event.clientY - r.top) * 720) / r.height]
}
const clamp = (n) => Math.max(0, Math.min(1, n))
const mix = (a, b, t) => a + (b - a) * t
function ease(t, a, b) {
  const u = clamp((t - a) / (b - a))
  return u * u * (3 - 2 * u)
}
function box(x, y, w, h, r, fill, stroke, width = 1) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke()
  }
}
function label(str, x, y, size, color, weight = 500, align = 'left') {
  ctx.fillStyle = color
  ctx.font =
    weight + ' ' + size + 'px -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif'
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(str, x, y)
}
function line(path, color, width = 2) {
  ctx.strokeStyle = color
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.lineWidth = width
  ctx.stroke(new Path2D(path))
}
function animate(draw) {
  let active = true,
    last = 0
  function frame(now) {
    if (!active) return
    if (now - last >= 15) {
      ctx.clearRect(0, 0, 720, 720)
      ctx.save()
      draw(now / 1000)
      ctx.restore()
      last = now
    }
    requestAnimationFrame(frame)
  }
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !active) requestAnimationFrame(frame)
    active = entry.isIntersecting
  }).observe(canvas)
  requestAnimationFrame(frame)
}
