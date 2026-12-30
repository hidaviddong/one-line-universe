import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {ID} from '../src/id.mjs'
import {COUNT, SIZE, STEPS, PERIOD, simulation} from '../src/advance.mjs'

const law=readFileSync('src/law.wasm')
const origin=Uint8Array.from(readFileSync('src/origin.bin')).buffer
if(createHash('sha256').update(law).update(new Uint8Array(origin)).digest('hex')!==ID)
  throw Error('The kernel or initial conditions have changed')
export const advance=simulation(new WebAssembly.Module(law),origin)
export const genesis=origin.slice(0,SIZE)

export function parse(data){
  const i=data.indexOf(10)
  if(i<1||i>1024||data.length!==i+1+SIZE)throw Error('Invalid checkpoint size')
  const {id,born,tick,at,period,steps,points}=JSON.parse(data.subarray(0,i).toString('utf8'))
  if(id!==ID||period!==PERIOD||steps!==STEPS||points!==COUNT||
     !Number.isSafeInteger(born)||born<=0||!Number.isSafeInteger(tick)||tick<0||tick%STEPS||
     !Number.isSafeInteger(at)||at!==born+tick/STEPS*PERIOD)throw Error('Invalid checkpoint metadata')
  const state=Uint8Array.from(data.subarray(i+1)).buffer
  if(!new Float64Array(state).every(Number.isFinite))throw Error('Invalid field')
  return {id,born,tick,state}
}
export function verify(target,start){
  if(start&&(start.born!==target.born||start.tick>target.tick))throw Error('Unrelated timeline or later baseline')
  const repeated=advance(start?.state??genesis,target.tick-(start?.tick??0))
  if(!Buffer.from(repeated).equals(Buffer.from(target.state)))throw Error('Field differs from replay')
}
