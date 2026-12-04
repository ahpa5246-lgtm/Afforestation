import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
const to=new URL('../public/data/carlton.json',import.meta.url)
fs.mkdirSync(new URL('../public/data/',import.meta.url),{recursive:true})
fs.writeFileSync(to,gunzipSync(fs.readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
