import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {assertSnapshot} from '../src/snapshot.js'
const to=new URL('../public/data/carlton.json',import.meta.url)
const bytes=gunzipSync(fs.readFileSync(new URL('../data/carlton.json.gz',import.meta.url)))
const expected=fs.readFileSync(new URL('../data/carlton.sha256',import.meta.url),'utf8').trim()
if(createHash('sha256').update(bytes).digest('hex')!==expected)throw new Error('Carlton snapshot checksum mismatch')
assertSnapshot(JSON.parse(bytes.toString('utf8')))
fs.mkdirSync(new URL('../public/data/',import.meta.url),{recursive:true})
fs.writeFileSync(to,bytes)
