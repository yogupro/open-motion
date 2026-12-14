const scene = document.querySelector('main')
function resize() {
  scene.style.setProperty('--scale', Math.min(innerWidth / scene.offsetWidth, innerHeight / scene.offsetHeight))
}
resize()
addEventListener('resize', resize)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const $ = selector => document.querySelector(selector)
const pill = $('#pill'), panel = $('#panel'), pause = $('#pause'), view = $('#view')
const steps = [...document.querySelectorAll('#steps span')]
const phases = ['Building','Signing','Notarizing','Uploading','Live']
const limits = [0,29,46,69,100]
let elapsed = reduced ? 5500 : 0, paused = reduced, manual = false
let version = 5, live = false, detail = false
$('#skeleton').innerHTML = '<i></i>'.repeat(32)
function expand(on) {
  scene.classList.toggle('expanded',on)
  panel.inert = !on
  pill.setAttribute('aria-expanded',on)
}
function celebrate() {
  if (reduced) return
  for (let i=0;i<26;i++) {
    const dot = document.createElement('i')
    dot.className = 'spark'
    const side = i%2 ? 1 : -1
    dot.style.cssText = `left:${380+155*side}px;top:131px;--dx:${side*(15+Math.random()*60)}px;--dy:${Math.random()*80-40}px`
    scene.append(dot)
    dot.onanimationend = () => dot.remove()
  }
}
function render() {
  const t = Math.max(0,elapsed/1000-.38)
  // The last third slows as the upload finishes.
  const p = Math.min(100, t<7 ? t*10 : t<9 ? 70+(t-7)*8 : t<10 ? 86+(t-9)*6 : 92+(t-10)*4)
  const phase = limits.filter(v=>p>=v).length-1
  const name = 'Atlas 2.'+version
  if (!manual) expand(elapsed>405 && elapsed<13110)
  if (live !== (phase===4)) {
    live = !live
    scene.classList.toggle('live',live)
    if (live) celebrate()
  }
  const logs = ['compiling modules','signing with developer id','waiting on notary service','uploading atlas-2.'+version+'.zip','release published']
  const age = phase===4 ? t-12 : t-limits[phase]/10
  const stats = [Math.round(p/29*1284).toLocaleString('en-US')+' / 1,284',
    Math.min(3,Math.floor(age*1.95)+1)+' / 3',(age*4.1).toFixed(1)+'s',
    Math.round(84+11*Math.cos(age*4))+' MB/s','']
  $('#title').textContent = name+(live?' is live':p===0?' release':'')
  $('#status').textContent = paused?'Paused':p===0?'0%':phases[phase]
  $('#badge path').setAttribute('d',live?'M3 8l4 4 6-8':'M8 13V2M4 7l4-5 4 5')
  pill.style.setProperty('--progress',p+'%')
  pill.style.setProperty('--fill',(-30+3.8*p)+'px')
  steps.forEach((step,i) => {
    const fraction = (p-limits[i])/(limits[i+1]-limits[i])
    step.style.setProperty('--pct', Math.min(100,Math.max(0,fraction*100))+'%')
    step.className = phase>i?'done':phase===i?'active':''
  })
  $('code').textContent = detail ? name+' · '+phases[phase] : logs[phase].slice(0,1+Math.floor(age*40))
  $('output').textContent = detail ? '' : stats[phase]
  $('#eta span').innerHTML = live?'Shipped <em>just now</em>':'About <em>'+Math.max(1,Math.round(11.2-t))+'s</em> left'
  $('strong').textContent = Math.round(p)+'%'
  view.textContent = detail?'Back':live?'Open release':'View build'
  pause.textContent = live?'Ship 2.'+(version+1):paused?'Resume':'Pause'
}
pill.onclick = () => {
  manual = true
  expand(panel.inert)
}
pause.onclick = () => {
  manual = true
  if (live) {
    elapsed = 0
    version++
    detail = false
    paused = false
  } else paused = !paused
  render()
}
view.onclick = () => {
  manual = true
  detail = !detail
  render()
}
$('#share').onclick = () => {
  manual = true
  expand(true)
  detail = true
  render()
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') {
    manual = true
    expand(false)
    pill.focus()
  }
})
let last = performance.now()
function tick(now) {
  if (now-last>=30) {
    if (!paused && (!manual || !live)) {
      elapsed += Math.min(now-last,100)
      if (elapsed>=16950 && !manual) elapsed = 0
      render()
    }
    last = now
  }
  requestAnimationFrame(tick)
}
if (reduced) expand(true)
render()
requestAnimationFrame(tick)
