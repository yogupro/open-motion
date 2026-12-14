const scene = document.querySelector('main')
function resize() {
  scene.style.setProperty('--scale', Math.min(innerWidth / scene.offsetWidth, innerHeight / scene.offsetHeight))
}
resize()
addEventListener('resize', resize)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const options = [
  ['Aurora Veil', ['#8840ff','#a976fa','#db52d9','#50d4d5']],
  ['Ember Rite', ['#db3510','#ff5317','#fe9330','#ffc13c']],
  ['Obsidian Omen', ['#101010','#221f1d','#393536','#524e49']],
  ['Tidecaller', ['#0364da','#2363ef','#107ced','#15a6ce']],
  ['Verdant Sigil', ['#44cb0e','#5ee515','#75f008','#a6ec28']]
]
const menu = document.querySelector('#menu')
const trigger = document.querySelector('#trigger')
const ctx = document.querySelector('canvas').getContext('2d')
let current = 2, open = false, auto = !reduced, animation
const rows = options.map(([name],i) => {
  const row = document.createElement('button')
  row.textContent = name
  row.setAttribute('aria-pressed', i === current)
  row.onclick = () => {
    toggle(false,i)
    trigger.focus({preventScroll:true})
  }
  menu.append(row)
  return row
})
// One cell per visible pixel block. Keep noise fixed during each sweep.
const cells = Array.from({length:5000}, () => ({
  x:Math.random()*2-1, offset:(Math.random()+Math.random()+Math.random()-1.5),
  jitter:Math.random()-.5, tone:Math.floor(Math.random()*4), fade:Math.random()
}))
const clamp = x => Math.max(0, Math.min(1,x))
function sweep(t,index) {
  ctx.clearRect(0,0,760,570)
  const colors = options[index][1]
  const travel = t*370
  const edge = 129 + travel
  const reveal = clamp((edge-317)/133)
  menu.style.opacity = clamp(reveal*2.8)
  menu.style.maskImage = reveal >= 1 ? '' :
    `linear-gradient(black ${reveal*280-72}px, transparent ${reveal*280}px)`
  if (t<=0 || t>=1) return
  const intensity = clamp(t*10)*clamp((1-t)*5)
  const arc = Math.sin(t*Math.PI)
  const drift = Math.sin(t*9+index)*12
  for (const cell of cells) {
    const u = cell.x
    const x = 380 + u*(130+arc*28) + cell.jitter*30 + drift
    const y = edge - arc*(u*u*85 + Math.sin(5*u+index+t*6)*12)
      + cell.offset*(43+arc*40)
    if (y>423+cell.jitter*14 || y<113 || (y>153 && y<201 && Math.abs(x-380)<127)) continue
    const alpha = intensity * clamp((y-118)/40) * clamp((427-y)/38)
      * clamp(1+cell.offset*1.55) * (.58+.42*cell.fade)
    if (alpha < .04) continue
    ctx.globalAlpha = alpha
    ctx.fillStyle = colors[cell.tone]
    ctx.fillRect(Math.round(x/4)*4,Math.round(y/4)*4,4,4)
  }
  ctx.globalAlpha = 1
}
function toggle(next,index=current) {
  cancelAnimationFrame(animation)
  open = next
  current = index
  trigger.querySelector('strong').textContent = options[index][0]
  trigger.setAttribute('aria-expanded',next)
  menu.inert = !next
  rows.forEach((row,i) => row.setAttribute('aria-pressed',i===index))
  const start = performance.now()
  function draw(now) {
    const p = reduced ? 1 : clamp((now-start)/(next ? 770 : 615))
    sweep(next ? p : 1-p,index)
    if (p<1) animation = requestAnimationFrame(draw)
  }
  draw(start)
}
trigger.onclick = () => toggle(!open)
function stop() {
  auto = false
  rows.forEach(row=>row.classList.remove('hover'))
}
document.addEventListener('pointerdown', e => {
  stop()
  if (open && !e.target.closest('#select')) toggle(false)
})
document.addEventListener('keydown', e => {
  stop()
  if (e.key === 'Escape' && open) {
    toggle(false)
    trigger.focus()
  }
  if (!['ArrowUp','ArrowDown'].includes(e.key)) return
  e.preventDefault()
  const i = rows.indexOf(document.activeElement)
  if (!open) toggle(true)
  rows[i<0 ? current : (i+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length].focus()
})
document.querySelector('#select').onfocusout = e => {
  if (open && e.relatedTarget && !e.relatedTarget.closest('#select')) toggle(false)
}
function cycle(step) {
  if (!auto) return
  const i = [3,4,2][step%3]
  toggle(true)
  setTimeout(() => { if(auto) rows[i].classList.add('hover') },1080)
  setTimeout(() => {
    if (!auto) return
    rows[i].classList.remove('hover')
    toggle(false,i)
    setTimeout(()=>cycle(step+1),1150)
  },1530)
}
setTimeout(()=>cycle(0),480)
