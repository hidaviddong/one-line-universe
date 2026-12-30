import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import wabt from 'wabt'
import {COUNT,STEPS,PERIOD,SIZE,due,nextAlarm} from '../src/advance.mjs'
import {ID} from '../src/id.mjs'
import {advance,genesis,parse,verify} from '../tools/record.mjs'

test('kernel is reproducible, self-contained and paired with the public one-liner',async()=>{
  const bytes=readFileSync('src/law.wasm')
  const compiler=await wabt()
  const mod=compiler.parseWat('law.wat',readFileSync('src/law.wat','utf8'))
  assert.ok(bytes.equals(mod.toBinary({}).buffer))
  assert.equal(bytes.length,667)
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(bytes)),[])
  const source=readFileSync('law.py')
  assert.equal(source.length,189)
  assert.equal(source.toString().trim().split('\n').length,1)
  assert.ok(source.equals(readFileSync('public/law.txt')))
  assert.equal(readFileSync('public/sphere.bin').length,COUNT*12+5120*6)
})

test('the Python line and Wasm agree for 200 steps within floating-point error',()=>{
  const expected=execFileSync('python3',['-B','-c',`
from law import U
import struct,sys
data=open('src/origin.bin','rb').read()
p,q,a=(struct.unpack_from('<2562d',data,i*20496) for i in range(3))
g=[(x,[]) for x in a]
for i,j,w in struct.iter_unpack('<IId',data[61488:]):
    g[i//8][1].append((j//8,w))
    g[j//8][1].append((i//8,w))
for _ in range(200):
    p,q=q,U(p,q,g)
sys.stdout.buffer.write(struct.pack('<2562d',*q))
`])
  const actual=new Float64Array(advance(genesis,200),SIZE/2)
  const error=Math.max(...actual.map((v,i)=>Math.abs(v-expected.readDoubleLE(i*8))))
  assert.ok(error<1e-10,'max difference '+error)
})

test('checkpoint restores the exact trajectory and does not share scratch space',()=>{
  const a=advance(genesis,120),b=advance(genesis,300)
  assert.ok(Buffer.from(advance(a,180)).equals(Buffer.from(b)))
  assert.ok(Buffer.from(advance(genesis,120)).equals(Buffer.from(a)))
  assert.throws(()=>advance(a,-1))
  assert.throws(()=>advance(a.slice(8),10))
})
test('archives reject mismatched origin, corruption, truncation and non-finite values',()=>{
  const meta={id:ID,born:1000,tick:STEPS,at:1000+PERIOD,points:COUNT,period:PERIOD,steps:STEPS}
  const body=Buffer.from(advance(genesis,STEPS))
  const file=()=>Buffer.concat([Buffer.from(JSON.stringify(meta)+'\n'),body])
  verify(parse(file()))
  assert.throws(()=>parse(file().subarray(0,-1)))
  body[0]^=1
  assert.throws(()=>verify(parse(file())))
  body.writeDoubleLE(NaN)
  assert.throws(()=>parse(file()))
  meta.id='another world'
  assert.throws(()=>parse(file()),/metadata/)
})
test('delayed or duplicate wakeups target the same clock',()=>{
  const start=123456
  assert.equal(due(start,start-1),0)
  assert.equal(due(start,start+PERIOD-1),0)
  assert.equal(due(start,start+PERIOD),STEPS)
  assert.equal(due(start,start+PERIOD+1000),STEPS)
  assert.equal(nextAlarm(start,STEPS,start+PERIOD),start+2*PERIOD)
  assert.equal(nextAlarm(start,STEPS,start+20*PERIOD),start+20*PERIOD+1000)
})
