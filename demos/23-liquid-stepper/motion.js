const nav=document.querySelector('nav')
const buttons=[...nav.querySelectorAll('button')]
const c=nav.querySelector('canvas').getContext('2d')
c.setTransform(2,0,0,2,800,288)
const clamp=x=>Math.min(1,Math.max(0,x))
const colors=['#ff2dbb','#c856ff','#65ff83']
function gradient(x,y,X,Y,stops){
  const g=c.createLinearGradient(x,y,X,Y)
  stops.forEach(([t,color])=>g.addColorStop(t,color))
  return g
}
const spectrum=gradient(-208,0,208,0,[[0,colors[0]],[.32,colors[0]],[.5,colors[1]],[.72,colors[1]],[1,colors[2]]])
const glass=gradient(0,-36,0,36,[[0,'#ffffff35'],[.28,'#ffffff0a'],[.55,'#00000009'],[1,'#ffffff30']])
const rim=gradient(0,-36,0,36,[[0,'#ffffffc9'],[.4,'#ffffff26'],[.85,'#ffffff12'],[1,'#ffffff80']])
let progress=-.83,step=0,previous=performance.now(),start=previous
let automatic=true,changed=start,origin=progress
let pointerX=Infinity,pointerY=0
const checks=[0,0,0]
const joints=[{x:-104,bend:0,pull:0},{x:104,bend:0,pull:0}]
function select(i){
  if(i!==step){
    origin=progress
    step=i
    changed=performance.now()
  }
  buttons.forEach((b,j)=>b.setAttribute('aria-current',j===i?'step':'false'))
}
select(0)
function locate(e){
  const r=nav.getBoundingClientRect()
  pointerX=(e.clientX-r.left)*624/r.width-312
  pointerY=(e.clientY-r.top)*72/r.height-36
  if(Math.abs(pointerX)<330 && Math.abs(pointerY)<75)automatic=false
}
window.addEventListener('pointermove',locate)
document.documentElement.onpointerleave=()=>{pointerX=Infinity}
buttons.forEach((b,i)=>{
  b.onclick=e=>{
    automatic=false
    if(e.detail)locate(e)
    // 接缝左右两侧属于同一个热区，连接时回退，分离时向前填充。
    const seam=e.detail?joints.findIndex(j=>Math.abs(j.x-pointerX)<32):-1
    if(seam>=0 && seam<=step)select(step===seam?seam+1:seam)
    else select(i)
  }
})

// 用同一条轮廓绘制填充、反射和描边，连接处的上下曲线共享腰线。
function liquid(inset){
  const path=new Path2D()
  const h=35-inset, left=-312+inset, right=-104+progress*208-inset
  const radius=Math.min(h,30+inset/2,(right-left)/2)
  path.moveTo(left+radius,-h)
  function side(sign){
    const dir=-sign
    for(const n of (sign<0?[1,2]:[2,1])){
      const x=-312+208*n
      const k=clamp((right-x-60)/30)
      if(!k)continue
      const joint=joints[n-1]
      const y=sign*h
      const neck=y+k*(joint.bend+sign*(13-inset*.65)-y)
      path.lineTo(x-34*dir,y)
      path.bezierCurveTo(x-16*dir,y,x-13*dir,neck,x,neck)
      path.bezierCurveTo(x+13*dir,neck,x+16*dir,y,x+34*dir,y)
    }
  }
  side(-1)
  path.arcTo(right,-h,right,0,radius)
  path.arcTo(right,h,left,h,radius)
  side(1)
  path.arcTo(left,h,left,0,radius)
  path.arcTo(left,-h,right,-h,radius)
  path.closePath()
  return path
}
function shine(x,y,w,h,color){
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color)
  g.addColorStop(1,'#ffffff00')
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}
function paint(){
  c.clearRect(-400,-144,800,288)
  for(let i=0;i<3;i++){
    c.beginPath()
    c.roundRect((i-1)*208-99,-35,198,70,35)
    c.fillStyle='#e8e4dc27'
    c.fill()
    c.strokeStyle='#ffffff24'
    c.lineWidth=1.4
    c.stroke()
  }
  const edge=-104+208*progress
  const shape=liquid(0)
  c.fillStyle=spectrum
  c.filter='blur(26px)'
  c.globalAlpha=.58
  c.fill(shape)
  c.filter='none'
  c.globalAlpha=1
  c.fill(shape)
  c.save()
  c.clip(shape)
  c.fillStyle=glass
  c.fillRect(-312,-36,624,72)
  for(let x=-208;x<=208;x+=208){
    shine(x,-14,74,11,'#ffffffee')
    shine(x,21,105,12,'#ffffff40')
  }
  shine(edge-13,0,23,53,'#ffffffef')
  c.lineWidth=3
  c.strokeStyle=rim
  c.stroke(liquid(6))
  c.restore()
  c.strokeStyle='#ffffff55'
  c.lineWidth=1.5
  c.stroke(shape)

  // 未填充的下一步向亮边拉出一条随指针上下移动的细液桥。
  const next=Math.round(progress)+1
  if(next>0 && next<3){
    const {bend,pull}=joints[next-1]
    c.save()
    c.globalAlpha=pull*clamp(1-Math.abs(progress-Math.round(progress))*7)
    c.translate(-104+208*(next-1),0)
    c.fillStyle=gradient(-35,0,44,0,[[0,colors[next-1]+'00'],[.43,'#ffffffed'],[.6,colors[next]+'99'],[1,colors[next]+'00']])
    c.beginPath()
    c.moveTo(-34,-35)
    c.bezierCurveTo(-12,-35,-9,bend-5,3,bend-5)
    c.bezierCurveTo(16,bend-5,12,-35,45,-35)
    c.lineTo(45,35)
    c.bezierCurveTo(12,35,16,bend+5,3,bend+5)
    c.bezierCurveTo(-9,bend+5,-12,35,-34,35)
    c.fill()
    shine(8,bend,36,24,colors[next]+'88')
    shine(-4,bend,8,13,'#ffffff')
    c.restore()
  }
  buttons.forEach((b,i)=>{
    c.save()
    c.translate((i-1)*208,0)
    const check=checks[i]
    const ink=clamp((progress-i+.65)*3)
    c.fillStyle='rgb('+Math.round(255-229*ink)+' '+Math.round(255-238*ink)+' '+Math.round(255-227*ink)+')'
    c.font='500 23px "Helvetica Neue",Arial,sans-serif'
    c.textAlign='center'
    c.globalAlpha=1-check
    c.fillText(b.textContent,0,8+13*check)
    c.globalAlpha=check
    c.translate(0,-12*(1-check))
    c.strokeStyle='#201327'
    c.lineWidth=3.6
    c.lineCap=c.lineJoin='round'
    c.beginPath()
    c.moveTo(-8,0)
    c.lineTo(-2,5)
    c.lineTo(8,-6)
    c.stroke()
    c.restore()
  })
}
// 按参考片的节奏依次演示靠近、填充、撤回、再次连接。
const sequence=[
  [0,0,-208],[800,0,-104],[2600,0,Infinity],[3000,0,-104],
  [3440,1,-104],[3950,1,0],[4350,1,104],[5100,1,-104],
  [5400,1,Infinity],[5800,1,-104],[6120,0,-104],[7350,0,Infinity],
  [7950,0,-104],[8250,1,-104],[9150,1,104],[9650,2,104],
  [10300,2,Infinity],[11000,2,104],[11300,1,104],[11900,1,Infinity],
  [12800,1,104],[14850,2,104],[15400,2,Infinity],[16100,1,-104],[16800,0,Infinity]
]
function frame(t){
  const dt=t-previous
  previous=t
  if(automatic){
    const phase=(t-start)%17500
    const [,i,x]=sequence.findLast(([ms])=>ms<=phase) || sequence[0]
    if(i!==step)select(i)
    pointerX=x
    pointerY=34*Math.sin(t/171)
  }
  const elapsed=Math.max(0,t-changed)
  const fraction=clamp(elapsed/(360*Math.max(1,Math.abs(step-origin))))
  progress=origin+(step-origin)*(1-(1-fraction)**3)
  joints.forEach(j=>{
    const distance=Math.hypot(pointerX-j.x,pointerY*.72)
    const pull=clamp((100-distance)/57)
    const follow=1-Math.exp(-dt/65)
    j.pull+=(pull-j.pull)*follow
    j.bend+=(Math.max(-17,Math.min(17,pointerY*.55))*pull-j.bend)*follow
  })
  checks.forEach((v,i)=>{
    const done=i<step || (i===step && elapsed>860)
    checks[i]=clamp(v+(done?1:-1)*dt/175)
  })
  paint()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
