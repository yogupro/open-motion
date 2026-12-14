const scene = document.querySelector('main')
function resize() {
  scene.style.setProperty('--scale', Math.min(innerWidth / scene.offsetWidth, innerHeight / scene.offsetHeight))
}
resize()
addEventListener('resize', resize)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const $ = selector => document.querySelector(selector)
const menu = $('.menu'), add = $('.menu button:last-child')
const share = $('.share'), guest = $('button.orb')
const form = $('form'), range = $('input[type=range]')
let auto = !reduced, second = false, dragging = false
let x = 267, y = -62, tx = x, ty = y, stretch = 0, last = 50
function expand(open) {
  menu.classList.toggle('open', open)
  add.setAttribute('aria-expanded', open)
  for (const button of menu.querySelectorAll('button:not(:last-child)')) button.inert = !open
}
function switchScene(value) {
  second = value
  $('#actions').inert = value
  $('#controls').inert = !value
}
function dock(join) {
  tx = join ? 257 : 267
  ty = join ? 47 : -62
}
function stop(event) {
  if (!auto) return
  auto = false
  if (event.target !== guest) dock(y > 0)
  form.classList.remove('active')
}
scene.addEventListener('pointerdown', stop, true)
scene.addEventListener('keydown', stop, true)
$('.brand').onclick = () => switchScene(!second)
menu.onclick = e => {
  if (e.target.closest('button')) expand(!menu.classList.contains('open'))
}
$('#share').onclick = () => dock(ty !== 47)
guest.onpointerdown = e => {
  dragging = true
  guest.setPointerCapture(e.pointerId)
}
guest.onpointermove = e => {
  if (!dragging) return
  const r = share.getBoundingClientRect(), scale = r.width / 255
  tx = Math.max(-80, Math.min(307, (e.clientX - r.left) / scale))
  ty = Math.max(-113, Math.min(188, (e.clientY - r.top) / scale))
}
guest.onlostpointercapture = () => {
  dragging = false
  dock(Math.hypot(tx - 130, ty - 47) < 166)
}
guest.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') dock(ty !== 47) }
form.onsubmit = e => {
  e.preventDefault()
  form.reset()
  document.activeElement.blur()
}
expand(false)
// Recorded drag path, relative to the share pill.
const path = [[0,267,-62],[.46,8,-13],[1,48,48],[1.58,97,-51],[2,167,42],[2.55,261,-34],[3.05,260,48],[3.45,284,48],[3.9,282,108],[4.3,267,-62]]
const start = performance.now()
let previous = start
function frame(now) {
  const dt = Math.min(64, now - previous)
  previous = now
  const t = ((now - start) / 1000) % 10.4
  if (auto) {
    const field = t >= 4.25 && t < 9.15
    if (field !== second) switchScene(field)
    const open = (t > .12 && t < 1.22) || (t > 2 && t < 3.3) || (t > 9.28 && t < 10.15)
    if (open !== menu.classList.contains('open')) expand(open)
    const i = path.findIndex(p => p[0] > t)
    if (i > 0) {
      const [a,u,v] = path[i-1], [b,w,z] = path[i]
      const k = .5 - .5*Math.cos(Math.PI*(t-a)/(b-a))
      tx = u + (w-u)*k
      ty = v + (z-v)*k
    } else dock(false)
    form.classList.toggle('active', (t>4.7 && t<5.6) || (t>6.2 && t<7.15) || (t>8.5 && field))
    range.value = 50 + 34*Math.sin(t*4.4)
  }
  if (!auto && Math.abs(tx-x)+Math.abs(ty-y)<.01 && last===+range.value && Math.abs(stretch)<.01 && share.style.length) {
    requestAnimationFrame(frame)
    return
  }
  const k = 1 - Math.exp(-dt / (dragging || auto ? 34 : 86))
  x += (tx-x)*k
  y += (ty-y)*k
  const distance = Math.hypot(x-Math.max(47,Math.min(x,208)), y-47)
  const contact = Math.max(0,Math.min(1,(110-distance)/55))
  share.style.cssText = `--x:${x}px;--y:${y}px;--extra:${contact*42}px;--size:${1-.18*contact};--blur:${Math.sin(contact*Math.PI)*.78}px`
  const value = +range.value
  stretch = Math.max(-21,Math.min(21,stretch*Math.exp(-dt/100)+(value-last)*2))
  last = value
  $('label svg').style.left = (17+value*2.86)+'px'
  const l = 18+Math.min(0,stretch), r = 52+Math.max(0,stretch)
  $('label path').setAttribute('d',`M35 6 C${r-6} 6 ${r} 14 ${r} 23 S${r-6} 40 35 40 C${l+6} 40 ${l} 32 ${l} 23 S${l+6} 6 35 6`)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
