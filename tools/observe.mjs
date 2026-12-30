// Read-only end-to-end check. Compare two independent clients, then a full-precision save.
import assert from 'node:assert/strict'
import {parse,advance} from './record.mjs'
import {SIZE,COUNT,STEPS} from '../src/advance.mjs'
const base=new URL(process.argv[2]||'http://127.0.0.1:8791')
async function read(){
  const r=await fetch(new URL('/api/checkpoint',base),{signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error('Checkpoint unavailable: '+r.status)
  return parse(Buffer.from(await r.arrayBuffer()))
}
const before=await read()
const stream=new URL('/api/live',base)
stream.protocol=base.protocol==='https:'?'wss:':'ws:'
const sockets=[new WebSocket(stream),new WebSocket(stream)]
const frames=[new Map(),new Map()]
let common
try{
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('No two matching live samples in 35s')),35000)
    sockets.forEach((s,i)=>{
      s.binaryType='arraybuffer'
      s.onerror=()=>{clearTimeout(timeout);reject(Error('WebSocket failed'))}
      s.onmessage=({data})=>{
        try{
          const [born,tick]=new Float64Array(data,0,2)
          assert.equal(born,before.born)
          assert.equal(data.byteLength,16+COUNT*4)
          const buf=Buffer.from(data)
          frames[i].set(tick,buf)
          if(frames[1-i].has(tick)){
            assert.ok(frames[1-i].get(tick).equals(buf))
            if(common!==undefined&&tick>common){clearTimeout(timeout);resolve()}
            common=tick
          }
        }catch(e){clearTimeout(timeout);reject(e)}
      }
    })
  })
}finally{for(const s of sockets)s.close()}
const after=await read()
assert.equal(after.born,before.born)
assert.ok(after.tick>=common&&common>=before.tick+STEPS)
const state=advance(before.state,common-before.tick)
const expected=Float32Array.from(new Float64Array(state,SIZE/2))
assert.ok(Buffer.from(expected.buffer).equals(frames[0].get(common).subarray(16)))
assert.ok(Buffer.from(advance(state,after.tick-common)).equals(Buffer.from(after.state)))
console.log('Two matching observers and exact replay',before.tick,'→',common,'→',after.tick)
