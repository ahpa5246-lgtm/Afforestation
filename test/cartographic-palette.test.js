import test from 'node:test'
import assert from 'node:assert/strict'
import * as finishes from '../src/city-finishes-spec.js'

const rgb=hex=>hex.slice(1).match(/../g).map(n=>parseInt(n,16))
const tone=(hex)=>{const [r,g,b]=rgb(hex);return {r,g,b}}

test('brick reads red-orange, with rose limited to accent finishes',()=>{
 for(const i of [0,3]){
  const {r,g,b}=tone(finishes.facadeFinishes[i].wall)
  assert.ok(r-g>=68&&g-b>=19,'brick should read as warm red-orange rather than brown')
 }
 const rose=finishes.facadeFinishes.map(({wall})=>tone(wall)).filter(({r,g,b})=>r-g>43&&b>g+5)
 assert.equal(rose.length,1)
})

test('architecture lawn and crown shades stay olive and distinct',()=>{
 const lawn=finishes.architectureLawn
 assert.match(lawn,/^#[0-9a-f]{6}$/)
 const {r,g,b}=tone(lawn)
 assert.ok(g>r&&r>b&&g<150)
 const shades=finishes.architectureCrowns.flat()
 assert.ok(new Set(shades).size>=12)
 assert.ok(shades.every(hex=>tone(hex).g<143))
})
