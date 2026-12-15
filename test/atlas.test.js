import test from 'node:test'
import assert from 'node:assert/strict'
import {atlasPalette,atlasShaderText} from '../src/photo-atlas.js'
import {rangeFraction} from '../src/range-controls.js'
test('atlas palettes are distinct; original and invalid values use survey',()=>{
 assert.deepEqual(['atlas','terracotta','contrast','survey','constructor'].map(atlasPalette),[1,2,3,0,0])
 assert.match(atlasShaderText,/u_atlasStyle/)
})
test('instrument sliders respect existing min, max and value',()=>{
 assert.equal(rangeFraction({min:'0',max:'3500',value:'900'}),900/3500)
 assert.equal(rangeFraction({min:'6',max:'20',value:'13'}),.5)
 assert.equal(rangeFraction({min:'0',max:'100',value:'200'}),1)
})
