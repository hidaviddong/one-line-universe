import {readFileSync} from 'node:fs'
import {parse,verify} from './record.mjs'
const [file,earlier]=process.argv.slice(2)
if(!file)throw Error('Usage: npm run verify -- target.checkpoint [trusted-earlier.checkpoint]')
const target=parse(readFileSync(file)),start=earlier?parse(readFileSync(earlier)):null
verify(target,start)
console.log('Exact replay',start?.tick??0,'→',target.tick,'· birth',new Date(target.born).toISOString())
