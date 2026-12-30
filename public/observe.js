// Presentation only. No integrator, local world clock or write requests.
const $=id=>document.getElementById(id)
const canvas=$('world'),ctx=canvas.getContext('2d'),N=192, TAU=Math.PI*2
let grid=true,spin=0,tilt=0,zoom=1,drawPending=false
function sky(){
  const s=$('sky'),z=s.getContext('2d')
  s.width=innerWidth*1.5;s.height=innerHeight*1.5
  let seed=55
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
  for(let n=0;n<s.width*s.height/3600;n++){
    z.fillStyle='rgba(190,218,243,'+(.1+rand()*.53)+')'
    z.beginPath();z.arc(s.width*rand(),s.height*rand(),.25+rand()*.9,0,TAU);z.fill()
  }
}
function requestDraw(){
  if(drawPending)return
  drawPending=true
  requestAnimationFrame(()=>{drawPending=false;render()})
}
const palette=['52eece','61baff','9a86ff','fa83b6','ffb363','e4ee87','52eece'].map(s=>s.match(/../g).map(v=>parseInt(v,16)))
function tint(t){
  const f=t*6/TAU,i=Math.min(5,Math.floor(f))
  return 'rgb('+palette[i].map((a,k)=>Math.round(a+(palette[i+1][k]-a)*(f-i))).join(',')+')'
}
let particles,selected=-1,visible=[],touch
function project(x,y,z){
  const plane=x*Math.cos(spin)+y*Math.sin(spin)
  return [y*Math.cos(spin)-x*Math.sin(spin),plane*Math.sin(tilt)-z*Math.cos(tilt),z*Math.sin(tilt)+plane*Math.cos(tilt)]
}
function disk(x,y,r,fill){
  ctx.fillStyle=fill
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
}
function render(){
  if(!particles||!canvas.clientWidth)return
  const w=canvas.clientWidth,d=Math.min(3,window.devicePixelRatio||1),m=w/2,R=.438*w*zoom
  canvas.width=canvas.height=Math.round(w*d)
  ctx.scale(d,d);ctx.translate(m,m)
  const globe=ctx.createRadialGradient(-R*.28,-R*.36,0,0,0,R)
  globe.addColorStop(0,'#153349');globe.addColorStop(.57,'#0b1b32')
  globe.addColorStop(.89,'#081326');globe.addColorStop(.976,'#123047');globe.addColorStop(1,'#4c8897')
  disk(0,0,R,globe)
  ctx.strokeStyle='#c4fcff80';ctx.lineWidth=1;ctx.stroke()
  const dots=particles.map(([x,y,z,t],i)=>{
    const [u,v,h]=project(x,y,z)
    return {i,x:R*u,y:R*v,h,t,color:tint(t),count:0}
  })
  visible=dots.filter(a=>a.h>=0).sort((a,b)=>a.h-b.h)
  const focus=selected>=0?dots[selected]:visible.at(-1)
  for(const a of dots){
    const p=particles[a.i]
    for(let j=0;j<a.i;j++){
      const b=dots[j],q=particles[j],r=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
      if(!r||r>=1/3)continue
      a.count++;b.count++
      if(!grid||a.h<0||b.h<0)continue
      const active=selected===a.i||selected===j
      ctx.strokeStyle=active?'#f5fffe':'#a3dae8'
      ctx.globalAlpha=active ? .88 : (.14+.45*(1-3*r))*(.5+.5*Math.min(a.h,b.h))
      ctx.lineWidth=active?1.45:.95
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()
    }
  }
  for(const a of visible){
    const s=Math.min(9,Math.max(3.2,w/118)*Math.sqrt(zoom))*(.54+.46*a.h)
    ctx.globalAlpha=.55+.45*a.h
    ctx.shadowColor=a.color;ctx.shadowBlur=3*s*d
    disk(a.x,a.y,s*1.15,a.color)
    ctx.shadowBlur=0
    disk(a.x,a.y,s*.58,'#f0ffff')
    ctx.strokeStyle=a.color;ctx.lineWidth=1.4
    ctx.beginPath();ctx.moveTo(a.x,a.y)
    ctx.lineTo(a.x+s*2.35*Math.sin(a.t),a.y-s*2.35*Math.cos(a.t));ctx.stroke()
    if(focus===a){
      ctx.strokeStyle=selected>=0?'#fff':'#b8e2eb90';ctx.lineWidth=1
      ctx.beginPath();ctx.arc(a.x,a.y,s*2.85+2,0,TAU);ctx.stroke()
    }
  }
  ctx.globalAlpha=1
  if(!focus)return
  $('focus').textContent='#'+String(focus.i+1).padStart(3,'0')
  $('center').textContent=(focus.t*360/TAU).toFixed(1)+'°'
  const note=focus.h<0?'背面':selected>=0?'已選取':'近中心'
  $('geo').textContent=note+' · '+focus.count+' 個鄰居'
}
function pick(e){
  const bounds=canvas.getBoundingClientRect()
  const x=e.clientX-bounds.left-bounds.width/2,y=e.clientY-bounds.top-bounds.height/2
  let best=22,hit=-1
  for(const a of visible){
    const distance=Math.hypot(a.x-x,a.y-y)
    if(distance<best){best=distance;hit=a.i}
  }
  selected=hit===selected?-1:hit
  requestDraw()
}
function scale(s){zoom=Math.min(6,Math.max(.55,zoom*s));requestDraw()}
function rotate(x,y){spin-=x;tilt=Math.max(-Math.PI/2,Math.min(Math.PI/2,tilt+y));requestDraw()}
const hands=new Map()
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);hands.set(e.pointerId,e);touch=hands.size===1?e:null}
canvas.onpointermove=e=>{
  const prev=hands.get(e.pointerId)
  if(!prev)return
  if(touch&&Math.hypot(touch.clientX-e.clientX,touch.clientY-e.clientY)>5)touch=null
  if(hands.size===2){
    const p=Array.from(hands.values()).find(a=>a.pointerId!==e.pointerId)
    const dist=a=>Math.hypot(p.clientX-a.clientX,p.clientY-a.clientY)
    if(dist(prev)>2)scale(dist(e)/dist(prev))
  }else{
    const k=2.7/(canvas.clientWidth*zoom)
    rotate((e.clientX-prev.clientX)*k,(e.clientY-prev.clientY)*k)
  }
  hands.set(e.pointerId,e)
}
canvas.onpointerup=e=>{if(touch?.pointerId===e.pointerId)pick(e);touch=null;hands.delete(e.pointerId)}
canvas.onlostpointercapture=canvas.onpointercancel=e=>{hands.delete(e.pointerId);touch=null}
canvas.addEventListener('wheel',e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))},{passive:false})
canvas.onkeydown=e=>{
  const d={ArrowUp:[0,.12],ArrowDown:[0,-.12],ArrowLeft:[-.12,0],ArrowRight:[.12,0]}[e.key]
  if(d){e.preventDefault();rotate(...d)}
}
$('in').onclick=()=>scale(1.2);$('out').onclick=()=>scale(1/1.2)
$('grid').onclick=()=>{grid=!grid;$('grid').setAttribute('aria-pressed',String(grid));requestDraw()}
$('reset').onclick=()=>{spin=0;tilt=0;zoom=1;selected=-1;requestDraw()}
$('open').onclick=()=>$('about').showModal()
fetch('/law.txt?v=2').then(r=>r.text()).then(t=>$('eq').textContent=t.trim()).catch(()=>{})
window.addEventListener('resize',()=>{sky();requestDraw()})
sky()
const setStatus=(s,live=false)=>{$('link').textContent=s;$('link').classList.toggle('on',live)}
let last=-1,birth=0,lastPing=0,socket,timer,backoff=2500
function accept(buf){
  if(buf.byteLength!==16+16*N)return
  const [epoch,tick]=new Float64Array(buf,0,2)
  if(birth&&epoch!==birth){setStatus('時間線已變更');return}
  if(tick<last)return
  if(tick>last){lastPing=Date.now();last=tick;backoff=5000}
  birth=epoch
  const state=new Float32Array(buf,16)
  particles=Array.from({length:N},(_,i)=>state.subarray(4*i,4*i+4))
  $('spinner').hidden=true
  $('tick').textContent=tick.toLocaleString('en-US')
  $('born').textContent=new Date(epoch).toISOString().slice(0,16).replace('T',' ')+' UTC'
  if(Date.now()-lastPing<16000)setStatus('已同步 · 唯讀',true)
  requestDraw()
}
function connect(){
  if(document.hidden||socket&&socket.readyState<2)return
  clearTimeout(timer)
  const ws=socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/live')
  ws.binaryType='arraybuffer'
  const timeout=setTimeout(()=>{if(ws.readyState===0)ws.close()},15000)
  ws.onmessage=e=>{if(socket===ws)accept(e.data)}
  ws.onclose=async()=>{
    clearTimeout(timeout)
    if(document.hidden||socket!==ws)return
    setStatus('重新連線中')
    try{
      const reply=await fetch('/api/frame',{cache:'no-store'})
      if(socket!==ws||document.hidden)return
      if(reply.ok)accept(await reply.arrayBuffer())
      else if(reply.status===503){setStatus('等待首次排程');$('spinner').textContent='等待伺服器啟動'}
    }catch{setStatus('連線中斷')}
    if(socket===ws){timer=setTimeout(connect,backoff);backoff=Math.min(30000,backoff*1.7)}
  }
}
setInterval(()=>{
  if(!document.hidden&&lastPing&&Date.now()-lastPing>16000){
    setStatus('等待新快照')
    if(socket?.readyState===1)socket.close()
  }
},5000)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){socket?.close();clearTimeout(timer)}else connect()
})
connect()
