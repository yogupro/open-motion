const button = document.querySelector('button')
const thumb = button.querySelector('span')
const canvas = button.querySelector('canvas')
const ctx = canvas.getContext('2d')
function resize(){
  const scale = Math.min(innerWidth/958,innerHeight/720)
  button.style.transform = 'scale('+scale+')'
  const d = Math.min(3,Math.max(1,devicePixelRatio*scale))
  canvas.width = 800*d
  canvas.height = 600*d
  canvas.style.width='800px'
  canvas.style.height='600px'
  ctx.setTransform(d,0,0,d,400*d,300*d)
}
onresize=resize
resize()

// 两端共用同一批像素，路径中段再叠加散射。
const sun=[], moon=[]
for(let y=-8;y<=8;y++) for(let x=-8;x<=8;x++){
  const a=Math.abs(x), b=Math.abs(y)
  if(x*x+y*y<=13 || (a+b>=6 && (!a||!b)) || (a===b && (a===4||a===5))) sun.push([x,y,1])
  if(x*x+y*y<=44){
    const cut=(x-3.6)**2+(y+3.6)**2<39
    if(!cut || (x+y)%2===0) moon.push([x,y,cut?.14:1])
  }
}
moon.push([7,-7,1],[6,-7,.45],[8,-7,.45],[7,-8,.45],[7,-6,.45],[8,-3,.8],[3,-8,.8])
const dots=Array.from({length:Math.max(sun.length,moon.length)},(_,i)=>({
  from:sun[i]||[0,0,0],to:moon[i]||[0,0,0],
  dx:(Math.random()-.5)*106,dy:(Math.random()-.5)*106,spin:Math.random()*7
}))
let p=0,target=0,pixels=0,last=performance.now(),autoAt=last+1350,drag=null
const clamp=x=>Math.max(0,Math.min(1,x))
function choose(value){
  target=value
  button.setAttribute('aria-checked',String(!!value))
}
button.onpointerdown=e=>{
  autoAt=Infinity
  button.setPointerCapture(e.pointerId)
  drag={x:e.clientX,start:p,moved:false}
}
button.onpointermove=e=>{
  if(!drag)return
  const delta=e.clientX-drag.x
  if(Math.abs(delta)>4)drag.moved=true
  if(drag.moved)p=clamp(drag.start-delta*2/button.getBoundingClientRect().width)
}
button.onpointerup=()=>{if(drag)choose(drag.moved?Math.round(p):1-target);drag=null}
button.onpointercancel=()=>drag=null
button.onclick=e=>{if(!e.detail){autoAt=Infinity;choose(1-target)}}
function frame(t){
  const dt=t-last
  last=t
  if(t>autoAt){choose(1-target);autoAt=t+2150}
  // 滑块先落位，像素在落位后继续聚拢。反向操作从当前帧接续。
  const approach=(from,to,ms)=>from+Math.sign(to-from)*Math.min(Math.abs(to-from),dt/ms)
  if(!drag)p=approach(p,target,180)
  pixels=drag?p:approach(pixels,target,340)
  const u=drag?p:p*p*(3-2*p)
  const burst=Math.sin(Math.PI*pixels)
  const x=100-200*u, w=172+34*Math.sin(Math.PI*p)
  document.querySelector('#night').style.opacity=u
  button.style.setProperty('--dark',u)
  thumb.style.transform='translateX('+(100+x)+'px) scaleX('+w/172+')'
  ctx.clearRect(-400,-300,800,600)
  ctx.save()
  ctx.translate(x,0)
  const dark=p>.5
  const tint='rgb('+(255-124*u)+' '+(175-37*u)+' '+(10+245*u)+')'
  ctx.beginPath()
  ctx.roundRect(-w/2-6,-96,w+12,192,59)
  const perimeter=2*(w+204)-59*(8-2*Math.PI)
  ctx.setLineDash([178,perimeter-178])
  ctx.lineDashOffset=-((t%2900)/2900*perimeter)+45
  for(const [width,blur,alpha] of [[53,35,.64],[21,11,.94],[6,3,1],[3,0,1]]){
    ctx.lineWidth=width
    ctx.strokeStyle=width===3?(dark?'#f2ffff':'#fffdb4'):tint
    ctx.globalAlpha=alpha
    ctx.filter=blur?'blur('+blur*ctx.getTransform().a+'px)':'none'
    ctx.stroke()
    if(!blur){
      ctx.beginPath()
      ctx.roundRect(-w/2,-90,w,180,53)
      ctx.lineWidth=2
      ctx.globalAlpha=.7
      ctx.setLineDash([168,perimeter-12*Math.PI-168])
      ctx.lineDashOffset*=1-12*Math.PI/perimeter
      ctx.stroke()
    }
  }
  ctx.filter='none'
  ctx.fillStyle='rgb('+(73+182*u)+' '+(70+180*u)+' '+(64+179*u)+')'
  if(dark){ctx.shadowBlur=10;ctx.shadowColor='#ffe7d977'}
  for(const {from:a,to:b,dx,dy,spin} of dots){
    ctx.save()
    ctx.translate((a[0]*(1-pixels)+b[0]*pixels)*5.55+dx*burst*.7,(a[1]*(1-pixels)+b[1]*pixels)*5.55+dy*burst*.7)
    ctx.rotate(spin*burst)
    ctx.globalAlpha=(a[2]*(1-pixels)+b[2]*pixels)*(1-.45*burst)
    const s=4.3+.6*u-burst*1.5
    ctx.fillRect(-s/2,-s/2,s,s)
    ctx.restore()
  }
  ctx.restore()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
