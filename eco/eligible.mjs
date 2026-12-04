import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { buildStudy, sunAt } from '../src/model.js'
const snapshot=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
const keys=buildStudy(snapshot,sunAt(snapshot.origin,'2026-01-21',14.5)).candidates.map(x=>x.join(','))
writeFileSync(new URL('./eligible.json',import.meta.url),JSON.stringify({keys})+'\n')
