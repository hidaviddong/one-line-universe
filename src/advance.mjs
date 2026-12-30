import step from '../law.mjs'

// Only the clock and binary storage format live here. All particle motion is in law.mjs.
export const PERIOD=5000, STEPS=4, COUNT=192, SIZE=COUNT*4*8
export const due=(born,now)=>Math.max(0,Math.floor((now-born)/PERIOD))*STEPS
export const nextAlarm=(born,tick,now)=>Math.max(now+1000,born+(tick/STEPS+1)*PERIOD)
export function advance(input,steps){
  if(input.byteLength!==SIZE||!Number.isSafeInteger(steps)||steps<0)throw Error('Bad checkpoint')
  const data=new Float64Array(input)
  let particles=Array.from({length:COUNT},(_,i)=>Array.from(data.subarray(4*i,4*i+4)))
  for(let i=0;i<steps;i++)particles=step(particles)
  const output=new Float64Array(COUNT*4)
  for(let i=0;i<COUNT;i++)output.set(particles[i],4*i)
  if(!output.every(Number.isFinite))throw Error('Non-finite particle')
  return output.buffer
}
