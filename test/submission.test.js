import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sunAt, buildStudy, makeOptions, compareShadePlans } from '../src/model.js'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const data=JSON.parse(read('public/data/carlton.json'))
const sun=sunAt(data.origin,'2026-01-21',14.5)
const options=makeOptions(buildStudy(data,sun),sun)

test('the competition comparison isolates profile choice and handles irrigation limits',()=>{
 const normal=compareShadePlans(options,{budget:8000,water:900})
 assert.deepEqual([normal.baseline.area,normal.optimized.area,normal.sameProfile.area],[460,500,460])
 assert.ok(normal.sameProfile.picks.every(p=>p.k===1))
 const low=compareShadePlans(options,{budget:8000,water:350})
 assert.deepEqual([low.optimized.picks.length,low.optimized.water,low.optimized.area],[3,335,208])
 for(const plan of Object.values(compareShadePlans(options,{budget:8000,water:0}))) assert.equal(plan.picks.length,0)
})

test('current competition walkthrough is traceable to the published workbench and avoids historical results',()=>{
 const demo=read('docs/DEMO.md'), readme=read('README.md'), html=read('index.html')
 for(const n of [460,500,208]) assert.match(demo,new RegExp(n+' m²'))
 assert.doesNotMatch(demo,/456 m²|572 m²|596 m²/)
 assert.match(readme,/verdantiq-carlton-film\.amazingatlas8\.chatgpt\.site\/#plans/)
 assert.match(readme,/separate, post-submission research build/)
 assert.match(readme,/not deployed to that frozen URL/)
 assert.match(html,/id="same-profile-note"/)
})
