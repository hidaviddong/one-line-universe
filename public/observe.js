// Presentation only. No integrator, local world clock or write requests.
const $=id=>document.getElementById(id)
const canvas=$('world'),ctx=canvas.getContext('2d'),N=2562, TAU=Math.PI*2
let positions,faces,field,grid=false,spin=0,tilt=0,zoom=1,drawPending=false
const palette=['091733','125394','11aaac','b3e3ae','fec461','ff7854'].map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)))
const ramp=Array.from({length:1024},(_,i)=>{
  const x=i/1023*5,j=Math.min(4,Math.floor(x))
  const edge=Math.min(1,Math.abs((i%57)-28)/2)
  return palette[j].map((v,k)=>(v+(x-j)*(palette[j+1][k]-v))*(.78+.22*edge))
})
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
function render(){
  if(!field||!positions)return
  const w=Math.min(1200,2*Math.round(canvas.clientWidth*(window.devicePixelRatio||1)/2))
  if(!w)return
  if(canvas.width!==w)canvas.width=canvas.height=w
  const mid=w/2,R=w*.438*zoom, C=Math.cos(spin),S=Math.sin(spin),T=Math.cos(tilt),U=Math.sin(tilt)
  const mean=field.reduce((a,b)=>a+b,0)/N
  const half=Math.max(.05,Math.sqrt(field.reduce((a,b)=>a+(b-mean)**2,0)/N)*2.15)
  $('low').textContent=(mean-half).toFixed(2);$('high').textContent=(mean+half).toFixed(2)
  const vx=new Float32Array(N),vy=new Float32Array(N),vz=new Float32Array(N)
  for(let n=0;n<N;n++){
    const a=positions[n*3],b=positions[n*3+1],z=positions[n*3+2],d=C*a+S*b
    vx[n]=mid+R*(C*b-S*a);vy[n]=mid-R*(T*z-U*d);vz[n]=U*z+T*d
  }
  const img=ctx.createImageData(w,w),out=img.data
  let center=0
  for(let f=0;f<faces.length;f+=3){
    const i=faces[f],j=faces[f+1],k=faces[f+2]
    if(vz[i]<0&&vz[j]<0&&vz[k]<0)continue
    const x=vx[i],y=vy[i],a=vx[j],b=vy[j],c=vx[k],d=vy[k]
    const det=(a-x)*(d-y)-(b-y)*(c-x)
    if(Math.abs(det)<.0001)continue
    const x1=Math.max(0,Math.floor(Math.min(x,a,c))),x2=Math.min(w,Math.ceil(Math.max(x,a,c)))
    const y1=Math.max(0,Math.floor(Math.min(y,b,d))),y2=Math.min(w,Math.ceil(Math.max(y,b,d)))
    const delta=field[j]-field[i],other=field[k]-field[i]
    for(let h=y1;h<y2;h++)for(let l=x1;l<x2;l++){
      const px=l+.5-x,py=h+.5-y
      const m=(px*(d-y)-py*(c-x))/det,n=((a-x)*py-(b-y)*px)/det
      if(m<-.00001||n<-.00001||m+n>1.00001)continue
      const z=vz[i]*(1-m-n)+vz[j]*m+vz[k]*n
      if(z<0)continue
      const val=field[i]+m*delta+n*other
      if(l===mid&&h===mid)center=val
      const color=ramp[Math.max(0,Math.min(1023,Math.round(511.5+(val-mean)*511.5/half)))]
      const u=(l-mid)/R,v=(h-mid)/R
      const light=.46+.54*z-.24*u-.22*v, rim=(1-z)**6,sub=(h*w+l)*4
      let line=0
      if(grid){
        const lat=Math.asin(Math.max(-1,Math.min(1,U*z-T*v))),lon=Math.atan2(u,T*z+U*v)+spin
        const offset=Math.min(Math.abs(Math.sin(lat*6)),Math.abs(Math.sin(lon*6))*Math.cos(lat))
        line=Math.max(0,1-offset*R/9)*114
      }
      out[sub]=color[0]*light+rim*55+line
      out[sub+1]=color[1]*light+rim*142+line
      out[sub+2]=color[2]*light+rim*187+line
      out[sub+3]=255
    }
  }
  ctx.putImageData(img,0,0)
  const angle=((spin*360/TAU+180)%360+360)%360-180
  $('center').textContent=center.toFixed(3)
  $('geo').textContent=Math.abs(tilt*360/TAU).toFixed(1)+'°'+(tilt>=0?'N':'S')+'  '+Math.abs(angle).toFixed(1)+'°'+(angle>=0?'E':'W')
}
function scale(s){zoom=Math.min(3,Math.max(.55,zoom*s));requestDraw()}
function rotate(x,y){spin-=x;tilt=Math.max(-Math.PI/2,Math.min(Math.PI/2,tilt+y));requestDraw()}
const hands=new Map()
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);hands.set(e.pointerId,e)}
canvas.onpointermove=e=>{
  const prev=hands.get(e.pointerId)
  if(!prev)return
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
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>hands.delete(e.pointerId)
canvas.addEventListener('wheel',e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))},{passive:false})
canvas.onkeydown=e=>{
  const d={ArrowUp:[0,.12],ArrowDown:[0,-.12],ArrowLeft:[-.12,0],ArrowRight:[.12,0]}[e.key]
  if(d){e.preventDefault();rotate(...d)}
}
$('in').onclick=()=>scale(1.2);$('out').onclick=()=>scale(1/1.2)
$('grid').onclick=()=>{grid=!grid;$('grid').setAttribute('aria-pressed',String(grid));requestDraw()}
$('reset').onclick=()=>{spin=0;tilt=0;zoom=1;requestDraw()}
$('open').onclick=()=>$('about').showModal()
fetch('/law.txt').then(r=>r.text()).then(t=>$('eq').textContent=t.trim()).catch(()=>{})
window.addEventListener('resize',()=>{sky();requestDraw()})
sky()
const setStatus=(s,live=false)=>{$('link').textContent=s;$('link').classList.toggle('on',live)}
let last=-1,birth=0,lastPing=0,socket,timer,backoff=2500
function accept(buf){
  if(buf.byteLength!==16+4*N)return
  const [epoch,tick]=new Float64Array(buf,0,2)
  if(birth&&epoch!==birth){setStatus('时间线已变更');return}
  if(tick<last)return
  if(tick>last){lastPing=Date.now();last=tick;backoff=5000}
  birth=epoch;field=new Float32Array(buf,16)
  $('spinner').hidden=true;document.querySelector('.aim').hidden=false
  $('tick').textContent=tick.toLocaleString('en-US')
  $('born').textContent=new Date(epoch).toISOString().slice(0,16).replace('T',' ')+' UTC'
  if(Date.now()-lastPing<16000)setStatus('已同步 · 只读',true)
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
    setStatus('重连中')
    try{
      const reply=await fetch('/api/frame',{cache:'no-store'})
      if(socket!==ws||document.hidden)return
      if(reply.ok)accept(await reply.arrayBuffer())
      else if(reply.status===503){setStatus('等待首次定时任务');$('spinner').textContent='等待服务器启动'}
    }catch{setStatus('连接中断')}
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
fetch('/sphere.bin').then(r=>r.arrayBuffer()).then(buffer=>{
  positions=new Float32Array(buffer,0,N*3)
  faces=new Uint16Array(buffer,N*12)
  connect()
}).catch(()=>{setStatus('观测数据未加载');$('spinner').textContent='请刷新重试'})
