const white = '#fff',
  gray = '#99999c',
  mint = '#85eba9'
const coupons = [70, 50, 30]
const fold = discount => (100 - discount) / 10 + '折'
const cards = coupons.map((discount, i) => {
  const tile = document.createElement('canvas')
  tile.width = 196
  tile.height = 66
  const c = tile.getContext('2d')
  const gradient = c.createLinearGradient(0, 0, 117, 165)
  const colors = [
    ['#eccaf0', '#d8e9fa', '#ffdfdc', '#c1fafa', '#eed9ff', '#fff0e0', '#c5dffc'],
    ['#ead4fa', '#dcd8ff', '#e7d9fb', '#d6cdfa'],
    ['#ecdef3', '#e3dfeb', '#faf1ea', '#d9eeed'],
  ][i]
  colors.forEach((color, j) => gradient.addColorStop(j / (colors.length - 1), color))
  c.fillStyle = gradient
  c.beginPath()
  c.roundRect(0, 0, 196, 66, 14)
  c.fill()
  c.strokeStyle = '#ffffff88'
  c.lineWidth = 1.5
  c.beginPath()
  c.roundRect(3, 3, 190, 60, 12)
  c.stroke()
  c.setLineDash([2, 3])
  c.strokeStyle = '#43345526'
  c.beginPath()
  c.moveTo(134, 5)
  c.lineTo(134, 61)
  c.stroke()
  c.fillStyle = '#201b2c'
  c.font = 'bold 10px Arial'
  c.fillText('麻薯商城', 14, 17)
  c.font = 'bold 22px Arial'
  c.letterSpacing = '-0.7px'
  c.fillText('全场优惠券', 13, 46)
  c.fillText(fold(discount), 146, 41)
  c.globalCompositeOperation = 'destination-out'
  for (const y of [0, 66]) {
    c.beginPath()
    c.ellipse(134, y, 4, 7, 0, 0, 7)
    c.fill()
  }
  return tile
})
let selected = 0,
  express = false,
  manual = reduced,
  start = reduced ? null : performance.now() / 1000,
  particles = [],
  phase = 0,
  offset = 0,
  down
function scatter() {
  const pixels = cards[selected].getContext('2d').getImageData(0, 0, 196, 66).data
  particles = []
  for (let y = 0; y < 66; y += 2)
    for (let x = 0; x < 196; x += 2) {
      const i = (y * 196 + x) * 4
      if (!pixels[i + 3]) continue
      particles.push({
        x,
        y,
        color: 'rgb(' + pixels.slice(i, i + 3).join(',') + ')',
        delay: (x / 196) * 0.46 + Math.random() * 0.22,
        spread: Math.random() - 0.5,
        wobble: Math.random() * 6.28,
        size: 0.65 + Math.random() * 1.45,
      })
    }
}
scatter()
function apply(i) {
  manual = true
  selected = i
  scatter()
  start = performance.now() / 1000 - 0.36
}
function remove() {
  manual = true
  start = null
  phase = 0
}
canvas.onkeydown = (e) => {
  if (e.key === 'Escape') remove()
  if (e.key === 'Enter' || e.key === ' ') phase > 2.4 ? remove() : apply(0)
}
canvas.onpointerdown = (e) => {
  const [x, y] = position(e)
  if (y > 318 && y < 530) {
    express = y > 426
    return
  }
  if (y < 82 || y > 202) return
  if (phase > 2.35) {
    remove()
    return
  }
  if (!manual || phase > 0.45) remove()
  canvas.setPointerCapture(e.pointerId)
  down = { x, offset }
}
canvas.onpointermove = (e) => {
  if (down) offset = Math.min(85, Math.max(0, down.offset + down.x - position(e)[0]))
}
canvas.onpointercancel = () => (down = null)
canvas.onpointerup = (e) => {
  if (!down) return
  const x = position(e)[0],
    i = Math.floor((x + offset - 86) / 225)
  if (Math.abs(x - down.x) < 8 && x >= 86 && x < 662 && i >= 0 && i < 3) apply(i)
  down = null
}
function dust(t, x0) {
  // A staggered peel follows a cubic curve, then contracts into the small coupon.
  for (const p of particles) {
    const u = clamp((t - 0.36 - p.delay) / 1.17)
    if (!u || u === 1) continue
    const v = 1 - u,
      k = Math.sin(Math.PI * u)
    const x = x0 + p.x,
      y = 111 + p.y
    const cx = v ** 3 * x + 3 * v * v * u * (x0 + 65) + 3 * v * u * u * 670 + u ** 3 * (86 + p.x * 0.39)
    const cy = v ** 3 * y + 3 * v * v * u * 58 + 3 * v * u * u * 550 + u ** 3 * (582 + p.y * 0.39)
    const dx = k * ((p.x - 98) * 0.12 + Math.sin(p.wobble + u * 9) * 14 + p.spread * 14)
    const dy = k * ((p.y - 33) * 0.52 + Math.cos(p.wobble + u * 7) * 14)
    ctx.globalAlpha = (0.92 - k * 0.38) * (1 - ease(t, 1.93, 2.1))
    ctx.fillStyle = p.color
    ctx.fillRect(cx + dx, cy + dy, p.size, p.size)
  }
  ctx.globalAlpha = 1
}
function money(n) {
  return '$' + n.toFixed(2)
}
animate((now) => {
  const t = (phase = manual ? (start === null ? 0 : now - start) : (now - start) % 5.35)
  const applied = ease(t, 2.28, 2.65),
    arrival = ease(t, 1.76, 2.09),
    roll = ease(t, 2.02, 2.43)
  const price = 134 + (express ? 12 : 0),
    saved = (134 * coupons[selected]) / 100
  ctx.shadowColor = '#0004'
  ctx.shadowBlur = 48
  ctx.shadowOffsetX = 13
  ctx.shadowOffsetY = 12
  const rim = ctx.createLinearGradient(39, 0, 681, 0)
  ;['#eee', '#606060', '#bbb', '#777', '#d3d3d3'].forEach((c, i) => rim.addColorStop(i / 4, c))
  box(39, -135, 642, 845, 114, rim, '#aaa')
  ctx.shadowColor = 'transparent'
  const screen = ctx.createLinearGradient(0, 0, 0, 706)
  screen.addColorStop(0, '#0b0a0b')
  screen.addColorStop(0.6, '#080808')
  screen.addColorStop(1, '#000')
  box(46, -130, 628, 833, 105, screen, '#ccc')
  label('优惠券', 86, 56, 23, white, 600)
  label('添加优惠券', 634, 56, 21, t > 0.4 ? '#606063' : gray, 500, 'right')
  ctx.save()
  ctx.beginPath()
  ctx.rect(85, 90, 577, 112)
  ctx.clip()
  ctx.globalAlpha = 1 - applied
  for (let i = 0; i < 3; i++) {
    const x = 86 + 225 * i - offset
    if (i === selected && t > 0.36) {
      ctx.save()
      ctx.beginPath()
      for (let y = 0; y < 66; y += 2) {
        const cut = 196 * clamp((t - 0.47 + Math.sin(y * 8) * 0.055) / 0.46)
        ctx.rect(x + cut, 111 + y, 196 - cut, 2)
      }
      ctx.clip()
      ctx.drawImage(cards[i], x, 111)
      ctx.restore()
    } else ctx.drawImage(cards[i], x, 111)
  }
  ctx.restore()
  ctx.globalAlpha = applied
  box(86, 100, 548, 85, 22, '#202023')
  for (let i = 0; i < 4; i++) {
    ctx.save()
    ctx.translate(127, 143)
    ctx.rotate((i * Math.PI) / 8)
    box(-14, -14, 28, 28, 6, mint)
    ctx.restore()
  }
  line('M122 143l4 5 7 -11', '#164323', 3)
  label('已使用全场优惠券', 164, 129, 22, white, 600)
  label(fold(coupons[selected]) + ' · 已减 ' + money(saved), 164, 160, 21, mint)
  box(575, 122, 42, 42, 21, '#333336')
  line('M590 137l12 12m0 -12l-12 12', '#bdbdbf', 2.6)
  ctx.globalAlpha = 1
  ctx.save()
  ctx.translate(0, -10 * applied)
  label('配送方式', 86, 238, 24, white, 600)
  label('修改', 634, 238, 21, white, 600, 'right')
  label('住宅', 86, 292, 22, white, 600)
  label('浙江省杭州市西湖区文三路 88 号', 158, 292, 20, gray)
  box(86, 332, 548, 195, 23, null, '#29292b', 1.3)
  box(156, 429, 456, 1, 0, '#161616')
  for (let i = 0; i < 2; i++) {
    const y = 380 + i * 98,
      on = !!i === express
    box(108, y - 14, 29, 29, 15, null, on ? white : '#666', 1.5)
    if (on) box(114, y - 8, 17, 17, 9, white)
    label(i ? '加急配送' : '标准配送', 157, y - 13, 22, white, 550)
    label(i ? '1–2 个工作日送达' : '3–5 个工作日送达', 157, y + 17, 20, gray)
    label(i ? money(12) : '免运费', 612, y, 21, white, 550, 'right')
  }
  box(58, 545, 604, 1, 0, '#222')
  ctx.restore()
  box(409, 562 - 5 * arrival, 225, 74, 37, white)
  label('提交订单', 521, 601 - 5 * arrival, 23, 'black', 600, 'center')
  label('合计', 86, 581 - arrival * 17, 18, gray)
  const tx = 86 + 88 * ease(t, 1.34, 1.81),
    ty = 612 - 17 * arrival
  ctx.save()
  ctx.beginPath()
  ctx.rect(tx, ty - 17, 185, 34)
  ctx.clip()
  label(money(price), tx, ty - 38 * roll, 27, white, 700)
  label(money(price - saved), tx, ty + 38 * (1 - roll), 27, white, 700)
  ctx.restore()
  ctx.globalAlpha = roll
  label('已优惠 ' + money(saved), 86, 626, 17, mint, 600)
  ctx.globalAlpha = arrival
  ctx.drawImage(cards[selected], 86, 582, 76, 26)
  ctx.globalAlpha = 1
  if (t > 0.36 && t < 2.1) dust(t, 86 + 225 * selected - offset)
  if (!manual && t > 0.12 && t < 0.94) {
    ctx.globalAlpha = 0.28 * (1 - ease(t, 0.55, 0.94))
    const r = 44 * ease(t, 0.12, 0.32)
    box(179 - r, 165 - r, 2 * r, 2 * r, r, '#aaa', 'white', 2)
  }
})
