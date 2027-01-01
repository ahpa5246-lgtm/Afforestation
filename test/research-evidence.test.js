import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {renderResearchEvidence} from '../scripts/render-research-evidence.mjs'
const root=new URL('../',import.meta.url)
const read=path=>readFileSync(new URL(path,root),'utf8')
const data=path=>JSON.parse(read(path))
const main=read('index.html')
test('the published evidence block regenerates exactly from pinned research data',()=>{
 const generated=renderResearchEvidence(root)
 const html=main.split('<!-- BEGIN GENERATED RESEARCH EVIDENCE -->\n')[1]?.split('\n<!-- END GENERATED RESEARCH EVIDENCE -->')[0]
 assert.equal(html,generated)
 const geo=data('docs/geometry-evidence-summary.json'),w=data('docs/argyle-weather-sensitivity.json'),t=data('docs/tmrt-search-comparison.json'),f=data('docs/solweig-field-replay.json')
 for(const n of [geo.totals.points,geo.scenarioCount,geo.totals.previousFalseShade,geo.totals.correctedFalseShade,
   Object.keys(w.cases).length*(w.feasibleSingleTreeLayouts+1),t.feasiblePairs,
   f.scores.reduce((a,x)=>a+x.matched,0)]) assert.ok(html.includes(n.toLocaleString('en-AU')))
 assert.ok(html.includes(t.algorithms.exact.score.toFixed(3)))
 for(const s of Object.values(t.algorithms)) assert.ok(html.includes(String(s.uniqueLayoutsEvaluated)))
 assert.ok(html.includes('e7e5f9197c8fece8e402d69d06cd2147d691a070'))
 assert.ok(html.includes('c718a2dcd56d07d9bd5d6775018dc4bb74c9fa4b'))
 assert.match(html,/not measured cooling|not a measured cooling/)
 assert.match(html,/not a reproduction of TreePlanter/)
 assert.match(html,/Gothenburg.*not Carlton/s)
 assert.match(html,/archive.*units.*height/is)
 assert.match(html,/post-submission research/i)
})
test('research evidence is discoverable from both planting and shade planner, inside Evidence route',()=>{
 const page=main.split('<section data-page="evidence"')[1]
 assert.match(page,/id="research-evidence"/)
 assert.match(main.split('id="env-thermal"')[1].split('id="task-sketch"')[0],/href="#evidence"[^>]*>Research evidence/)
 assert.match(main.split('<section data-page="plans"')[1].split('<section data-page="evidence"')[0],/href="#evidence"[^>]*>Research evidence/)
})

test('local sensor observations remain descriptive and expose matching coverage',()=>{
 const summary=data('docs/argyle-microclimate-summary.json')
 const html=renderResearchEvidence(root)
 assert.ok(html.includes(summary.total_rows.toLocaleString('en-AU')))
 assert.ok(html.includes(summary.matched_all_four_within_10_min.toLocaleString('en-AU')))
 assert.match(html,/none is matched within 5 minutes/)
 assert.match(html,/not causal species cooling or model validation/)
 assert.match(html,/no shadow score is reported/)
 assert.equal(summary.policy.causalSpeciesEffect,false)
 assert.equal(summary.policy.modelValidation,false)
 assert.equal(summary.policy.rawRowsRedistributed,false)
})
