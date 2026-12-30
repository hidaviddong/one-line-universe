// Offline recovery only. Never overwrite a live Durable Object or deploy here.
import {readFileSync,writeFileSync} from 'node:fs'
import {parse,verify} from './record.mjs'
const [file,earlier]=process.argv.slice(2)
if(!file)throw Error('Usage: npm run restore -- target.checkpoint [trusted-earlier.checkpoint]')
const {state,...metadata}=parse(readFileSync(file))
verify({...metadata,state},earlier?parse(readFileSync(earlier)):null)
if(!readFileSync('src/boot.mjs','utf8').trim().endsWith('export default null'))
  throw Error('Use a fresh working tree')
writeFileSync('src/recovery.bin',new Uint8Array(state),{flag:'wx'})
writeFileSync('src/boot.mjs',"import state from './recovery.bin'\nexport default {..."+JSON.stringify(metadata)+",state}\n")
console.log('Verified recovery prepared at tick',metadata.tick,'for an empty namespace only. No deployment performed.')
