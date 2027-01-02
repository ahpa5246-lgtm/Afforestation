import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {profiles,sunAt,buildStudy,makeOptions} from '../src/model.js'

const read=file=>readFileSync(new URL('../public/'+file,import.meta.url))
const {trials,design,evaluation,snapshot}=JSON.parse(read('research/trials.json'))
const raw=read('data/carlton.json')
test('inventory identifiers, dictionaries and missing measurements survive import',()=>{
  const {fields,rows,labels}=JSON.parse(read('research/inventory.json'))
  assert.equal(rows.length,82064)
  assert.equal(new Set(rows.map(r=>r[0])).size,rows.length)
  assert.equal(rows.filter(r=>r[3]===null).length,44863)
  for(const r of rows){
    assert.equal(r.length,fields.length)
    assert.ok(r[1]>144.6&&r[1]<145.3&&r[2]>-38.1&&r[2]<-37.5)
    for(let i=4;i<fields.length;i++) assert.ok(labels[fields[i]][r[i]])
  }
})
test('trial matrix respects separation, spacing, budgets and relocation invariants',()=>{
  assert.equal(snapshot,createHash('sha256').update(raw).digest('hex'))
  assert.equal(new Set([...design,...evaluation].map(String)).size,24)
  assert.equal(new Set(trials.map(t=>t.budget+'/'+t.water)).size,35)
  for(const {budget,water,plans} of trials){
    assert.deepEqual(plans.map(p=>p.name),['uniform','medium','snapshot','seasonal','relocated'])
    for(const p of plans){
      const trees=p.sites.map(([x,z,name])=>({x,z,...profiles.find(t=>t.name===name)}))
      assert.equal(p.cost,trees.reduce((sum,t)=>sum+t.cost,0))
      assert.equal(p.water,trees.reduce((sum,t)=>sum+t.water,0))
      assert.ok(p.cost<=budget&&p.water<=water)
      assert.equal(p.areas.length,12)
      assert.ok(p.areas.every(a=>a>=0&&a%4===0&&(trees.length||a===0)))
      for(const [i,a] of trees.entries()) for(const b of trees.slice(i+1))
        assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=Math.max(8,.85*(a.radius+b.radius)))
    }
    assert.deepEqual(plans[4].sites.map(s=>s[2]),plans[2].sites.map(s=>s[2]))
    assert.ok(plans[4].designTotal>=plans[2].designTotal)
  }
})
test('reconstruct all test scores from saved coordinates and the live model',()=>{
  const data=JSON.parse(raw)
  for(const [i,[date,hour]] of evaluation.entries()){
    const sun=sunAt(data.origin,date,hour)
    const opts=makeOptions(buildStudy(data,sun),sun)
    for(const t of trials) for(const p of t.plans){
      const cells=new Set()
      for(const [x,z,name] of p.sites){
        const option=opts.find(o=>o.p[0]===x&&o.p[1]===z&&o.profile.name===name)
        for(const cell of option.covers) cells.add(cell)
      }
      assert.equal(cells.size*4,p.areas[i])
    }
  }
})
