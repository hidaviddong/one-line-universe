// The wall clock chooses a target tick. It never changes the law or skips ticks.
export const PERIOD=5000, STEPS=20, COUNT=2562, SIZE=COUNT*16
export const due=(born,now)=>Math.max(0,Math.floor((now-born)/PERIOD))*STEPS
export const nextAlarm=(born,tick,now)=>Math.max(now+1000,born+(tick/STEPS+1)*PERIOD)
export function simulation(law,origin){
  if(origin.byteLength!==184368)throw Error('Unexpected genesis size')
  const {m,u}=new WebAssembly.Instance(law).exports
  const memory=new Uint8Array(m.buffer), field=new Float64Array(m.buffer,COUNT*8,COUNT)
  memory.set(new Uint8Array(origin,SIZE),81984)
  return function advance(input,steps){
    if(input.byteLength!==SIZE||!Number.isInteger(steps)||steps<0)throw Error('Bad checkpoint')
    memory.set(new Uint8Array(input))
    for(let i=0;i<steps;i++)u()
    for(let i=0;i<COUNT;i++)if(!Number.isFinite(field[i]))throw Error('Non-finite field')
    return m.buffer.slice(0,SIZE)
  }
}
