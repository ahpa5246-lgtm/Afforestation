import {test} from 'node:test'
import assert from 'node:assert/strict'
import cases from '../eco/cases.json' with {type:'json'}
import {heatBin,heatKey,meanChange,plantingReport,lossReport,shadeReport,siteRows,sitesCSV} from '../src/report-data.js'

const dataset={origin:[144.965761,-37.803148],accessed:'2026-12-04'}
const p={p:[-2,16],profile:{name:'Broad',height:9,radius:6,cost:1100,water:155}}
const stat=(mean,above,severe,grid)=>({mean,above,severe,grid})
const old={cost:0,water:0,canopy:{added:0},nonworsening:true,
 cases:{hot:stat(35.75,12144,4332,[25,26,32,39]),warm:stat(27.9,88,0,[22,26,30,32])}}
const testPlan={...old,cost:1100,water:155,canopy:{added:108},nonworsening:false,
 cases:{hot:stat(35.3,12144,3612,[22,25,32,38]),warm:stat(28,112,0,[22,26,32,32])}}
const model={budget:8000,water:900,best:'existing',focus:'water',why:'No eligible improvement',
 result:{existing:old,uniform:testPlan},points:[[0,0],[2,0],[4,0],[6,0]]}
test('thermal report follows the displayed alternative, both presets and true resource totals',()=>{
 const r=plantingReport({model,layout:'uniform',name:'Uniform layout',weather:'hot',cases,picks:[p],dataset,layer:'delta'})
 assert.equal(r.layout,'uniform')
 assert.match(r.disposition,/Alternative/)
 assert.match(r.reason,/worsens/)
 assert.match(r.summary,/4,332 m² → 3,612 m²/)
 assert.deepEqual(r.maps.before,[0,1,2,3])
 assert.deepEqual(r.maps.after,[0,0,2,3])
 assert.match(r.rows[1][2],/88 m² → 112 m²/)
 assert.deepEqual(r.cards.slice(0,2),[['Planting used / cap','AUD 1,100 / AUD 8,000'],['Irrigation used / cap','155 L/week / 900 L/week']])
 assert.equal(r.sites.length,1)
 assert.equal(heatBin(37.99),2)
 assert.equal(heatBin(38),3)
})
test('an insufficient budget remains a zero-benefit decision, with no sites to export',()=>{
 const outcome={...model,budget:2,result:{existing:old}}
 const r=plantingReport({model:outcome,layout:'existing',name:'Existing district',weather:'hot',cases,picks:[],dataset,layer:'absolute'})
 assert.match(r.summary,/No planting fits/)
 assert.match(r.summary,/4,332 m² → 4,332 m²/)
 assert.deepEqual(r.maps.before,r.maps.after)
 assert.deepEqual(r.sites,[])
 assert.match(r.cards[0][1],/AUD 0 \/ AUD 2/)
})
test('zero loss remains an identical baseline, printable without inventing cases or planting',()=>{
 const testResult={pattern:'square',forcing:cases.hot,percent:0,canopy:{removed:0},impact:{total:{entered32:0,entered38:0,deltaMean:0},square:{deltaMean:0},paths:{deltaMean:0}},
  before:old.cases.hot,after:old.cases.hot,points:model.points}
 const r=lossReport({result:testResult,view:'removed',dataset})
 assert.match(r.summary,/identical/)
 assert.match(r.limits,/No individual trees, population/)
 assert.equal(r.rows.length,1)
 assert.equal(r.sites.length,0)
})
test('shade report does not call extra shade heat relief and refuses a no-daylight result',()=>{
 const current={study:{noSun:false,points:[[0,0],[2,0],[4,0]],shaded:[false,true,false]},
  plans:{exact:{cost:1100,water:155,picks:[p],area:4,covered:new Set([2])}},params:{date:'2026-01-21',budget:8000,water:900},clock:'14:30'}
 const r=shadeReport({current,mode:'exact',name:'Verified solver plan',dataset})
 assert.deepEqual(r.maps.after,[0,1,2])
 assert.match(r.summary,/not a heat-stress result/)
 assert.match(r.disposition,/candidate grid/)
 assert.equal(shadeReport({current:{...current,study:{...current.study,noSun:true}},mode:'exact',name:'Verified solver plan',dataset}),null)
})
test('CSV coordinates and economics are the same as the selected plan',()=>{
 const rows=siteRows([p],dataset.origin)
 const lines=sitesCSV(rows).trim().split('\r\n')
 assert.equal(lines.length,2)
 const [id,x,y,profile,h,r,c,w]=lines[1].split(',')
 assert.equal(+id,1);assert.equal(profile,'Broad');assert.equal(+w,155);assert.equal(+c,1100)
 assert.ok(Math.abs(+x-rows[0].lon)<1e-7&&Math.abs(+y-rows[0].lat)<1e-7)
 assert.ok(+x<dataset.origin[0]&&+y<dataset.origin[1])
 assert.equal(+h,9);assert.equal(+r,6)
})

test('threshold bins stay below a boundary until the full-precision sample crosses it',()=>{
 assert.deepEqual([25.999,26,31.999,32,37.999,38].map(heatBin),[0,1,1,2,2,3])
 assert.equal(heatKey.length,4)
 assert.equal(meanChange([30,31.999],[30,30.999]),-.5)
})

test('exact thermal report discloses complete single-tree search and local tradeoffs',()=>{
 const exact={...testPlan,nonworsening:true,cases:{...testPlan.cases,hot:{...testPlan.cases.hot,spatial:{newVeryStrongHeatM2:4,warmerBy1CM2:8}}}}
 const result={...model,best:'exact',evaluatedSingleTreeLayouts:22,result:{existing:old,exact},why:'Exact model comparison'}
 const r=plantingReport({model:result,layout:'exact',name:'Exact single-tree solution',weather:'hot',cases,picks:[p],dataset,layer:'delta'})
 assert.match(r.detail,/4 m² newly at or above 38°C/)
 assert.match(r.detail,/8 m² warmer by at least 1°C/)
 assert.match(r.method,/All 22 feasible single-tree layouts/)
})

test('a feasible evaluated tree with no accepted result is not an infeasible budget',()=>{
 const outcome={...model,affordableSingleTreeOptions:22,evaluatedSingleTreeLayouts:22,result:{existing:old}}
 const r=plantingReport({model:outcome,layout:'existing',name:'Existing district',weather:'hot',cases,picks:[],dataset,layer:'absolute'})
 assert.equal(r.disposition,'Existing district retained')
 assert.match(r.summary,/No tested plan met the decision rule/)
 assert.doesNotMatch(r.summary,/No planting fits/)
})
