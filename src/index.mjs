import { DurableObject } from 'cloudflare:workers'
import origin from './origin.bin'
import boot from './boot.mjs'
import {ID} from './id.mjs'
import {advance,PERIOD,STEPS,SIZE,COUNT,due,nextAlarm} from './advance.mjs'

// Retire only the original scalar field. Never silently reset an unknown particle timeline.
const retired='be66651713feb3851844b07d8738a906f143626711c1634dde3672c8eca78a78'

const singleton=ctx=>ctx.exports.Universe.getByName('genesis')
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
const reply=(data,status=200)=>Response.json(data,{status,headers})
function metadata(s){
  return {id:ID,born:s.born,tick:s.tick,at:s.born+s.tick/STEPS*PERIOD,period:PERIOD,steps:STEPS,points:COUNT}
}
function view(s){
  const data=new ArrayBuffer(16+16*COUNT)
  new Float64Array(data,0,2).set([s.born,s.tick])
  new Float32Array(data,16).set(new Float64Array(s.state))
  return data
}
function archive(s){
  const meta=new TextEncoder().encode(JSON.stringify(metadata(s))+'\n')
  const bytes=new Uint8Array(meta.byteLength+SIZE)
  bytes.set(meta); bytes.set(new Uint8Array(s.state),meta.byteLength)
  return bytes
}
function valid(s){
  if(s?.id===retired)return null
  if(s&&(s.id!==ID||s.state.byteLength!==SIZE||!Number.isSafeInteger(s.born)||!Number.isSafeInteger(s.tick)||s.tick%STEPS!==0||s.tick<0))
    throw Error('State mismatch. Refusing to replace history.')
  return s
}
export class Universe extends DurableObject {
  // Cron and alarm are the only writers. Repeated deliveries have the same target tick.
  async wake(){
    return this.ctx.blockConcurrencyWhile(async()=>{
      const db=this.ctx.storage
      const now=Date.now(),old=valid(await db.get('head'))
      let s=old
      if(!s){
        const saved=await db.list({prefix:'hour-'})
        const obsolete=[]
        for(const [key,record] of saved){
          if(!valid(record)){obsolete.push(key);continue}
          if(!s||record.tick>s.tick)s=record
        }
        if(obsolete.length)await db.delete(obsolete)
        s??=boot?{...valid(boot)}:{born:now,tick:0,id:ID,state:origin.slice(0,SIZE)}
      }
      const delta=Math.max(0,Math.min(due(s.born,now)-s.tick,STEPS*4))
      if(delta){
        s.state=advance(s.state,delta)
        s.tick+=delta
      }
      if(!old||delta){
        const bucket=Math.floor(s.tick*PERIOD/STEPS/3600000)
        const records={head:s}
        if(!old||Math.floor((s.tick-delta)*PERIOD/STEPS/3600000)!==bucket)
          records['hour-'+bucket%72]=s
        await db.put(records)
      }
      const target=nextAlarm(s.born,s.tick,now),a=await db.getAlarm()
      if(a===null||a<=now||a>target)await db.setAlarm(target)
      if(!old||delta){
        const sockets=this.ctx.getWebSockets()
        if(sockets.length){
          const data=view(s)
          for(const ws of sockets)try{ws.send(data)}catch{}
        }
      }
    })
  }
  async alarm(){await this.wake()}
  async fetch(request){
    const path=new URL(request.url).pathname
    if(request.method!=='GET')return reply({error:'read only'},405)
    // No initialization, elapsed-time calculation, physics or writes on the read path.
    const s=valid(await this.ctx.storage.get('head'))
    if(!s)return reply({status:'waiting-for-cron'},503)
    if(path==='/api/status')return reply(metadata(s))
    if(path==='/api/frame')return new Response(view(s),{headers:{...headers,'Content-Type':'application/octet-stream'}})
    if(path==='/api/checkpoint')return new Response(archive(s),{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="universe-'+s.tick+'.checkpoint"'}})
    if(path==='/api/live' && request.headers.get('Upgrade')?.toLowerCase()==='websocket'){
      const [client,peer]=Object.values(new WebSocketPair())
      this.ctx.acceptWebSocket(peer)
      peer.send(view(s))
      return new Response(null,{status:101,webSocket:client})
    }
    return reply({error:'not found'},404)
  }
  webSocketMessage(socket){socket.close(1008,'Read only')}
  webSocketClose(socket,code){try{socket.close(code===1000?1000:1001)}catch{}}
  webSocketError(socket){try{socket.close(1011)}catch{}}
}
export default {
  async scheduled(_event,_env,ctx){await singleton(ctx).wake()},
  async fetch(request,_env,ctx){
    const url=new URL(request.url)
    if(request.method!=='GET')return reply({error:'read only'},405)
    if(!['/api/status','/api/frame','/api/live','/api/checkpoint'].includes(url.pathname))return reply({error:'not found'},404)
    if(url.pathname==='/api/live'&&request.headers.has('Origin')&&request.headers.get('Origin')!==url.origin)
      return reply({error:'same origin only'},403)
    return singleton(ctx).fetch(request)
  }
}
