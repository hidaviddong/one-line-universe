import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import step from '../law.mjs'
import {advance,genesis} from '../tools/record.mjs'
import {COUNT,SIZE,STEPS} from '../src/advance.mjs'

test('the displayed rule is the entire one-line executable',()=>{
  const law=readFileSync('law.mjs')
  assert.equal(law.length,256)
  assert.equal(law.toString().trim().split('\n').length,1)
  assert.ok(law.equals(readFileSync('public/law.txt')))
})

test('nearby phase, distance and crowding control motion',()=>{
  const pair=(angle,t)=>[[1,0,0,0],[Math.cos(angle),Math.sin(angle),0,t]]
  const [attract]=step(pair(.24,0))
  assert.ok(attract[1]>0)
  assert.ok(step(pair(.24,Math.PI))[0][1]<0)
  assert.ok(step(pair(.05,0))[0][1]<0)
  const [alone]=step(pair(.5,0))
  assert.equal(alone[1],0)
  assert.ok(attract[3]<alone[3])
})

test('resume on the same unit sphere',()=>{
  assert.equal(genesis.byteLength,SIZE)
  const state=advance(genesis,STEPS)
  assert.deepEqual(advance(state,STEPS),advance(genesis,2*STEPS))
  const values=new Float64Array(state)
  for(let i=0;i<COUNT;i++){
    const [x,y,z,t]=values.subarray(i*4,i*4+4)
    assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-12)
    assert.ok(t>=0&&t<2*Math.PI)
  }
})
