import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {geometry} from './geometry.mjs'
const law=readFileSync('src/law.wasm')
const {m,u}=new WebAssembly.Instance(new WebAssembly.Module(law)).exports
const {X,Y,B,A,V,faces,q}=geometry()
if(X.length!==7680||V.length!==2562)throw Error('mesh mismatch')
const raw=new DataView(m.buffer), initial=new Float64Array(m.buffer,0,2562),current=new Float64Array(m.buffer,20496,2562)
new Float64Array(m.buffer,81984,2562).set(A)
for(let i=0;i<X.length;i++){
 const a=102480+i*16
 raw.setUint32(a,X[i]*8,true); raw.setUint32(a+4,Y[i]*8,true); raw.setFloat64(a+8,B[i],true)
}
initial.set(q);current.set(q);u()
for(let i=0;i<q.length;i++)initial[i]=(q[i]+current[i])/2
current.set(q)
const model=Buffer.concat([Buffer.from(m.buffer,0,40992),Buffer.from(m.buffer,81984,225360-81984)])
const mesh=Buffer.concat([Buffer.from(Float32Array.from(V.flat()).buffer),Buffer.from(Uint16Array.from(faces.flat()).buffer)])
writeFileSync('src/origin.bin',model)
writeFileSync('public/sphere.bin',mesh)
writeFileSync('src/id.mjs',"export const ID='"+createHash('sha256').update(law).update(model).digest('hex')+"'\n")
