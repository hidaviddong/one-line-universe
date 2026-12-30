// Run once when creating a new universe. Runtime inputs are frozen binary coordinates and phases.
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {COUNT} from '../src/advance.mjs'
const law=readFileSync('law.mjs')
if(law.length>256||law.toString().trim().includes('\n'))throw Error('Expected one line of at most 256 bytes')
let seed=1
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
const state=new Float64Array(COUNT*4)
for(let i=0;i<COUNT;i++){
  const z=random()*2-1, a=random()*2*Math.PI, r=Math.sqrt(1-z*z)
  state.set([r*Math.cos(a),r*Math.sin(a),z,random()*2*Math.PI],4*i)
}
const bytes=Buffer.from(state.buffer)
writeFileSync('src/origin.bin',bytes)
writeFileSync('src/id.mjs',"export const ID='"+createHash('sha256').update(law).update(bytes).digest('hex')+"'\n")
writeFileSync('public/law.txt',law)
