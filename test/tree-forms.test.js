import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {treeForm,treeForms,treeVisualSeed} from '../src/tree-forms.js'

const {trees}=JSON.parse(gunzipSync(readFileSync(new URL('../data/carlton.json.gz',import.meta.url))))
test('actual Carlton inventory exercises at least twelve distinct 3D crown recipes',()=>{
 const forms=new Set(trees.map(treeForm))
 assert.ok(forms.size>=12)
 assert.equal(new Set([...forms].map(form=>JSON.stringify(form.bands))).size,forms.size)
 assert.ok(trees.filter(tree=>treeForm(tree)!==treeForms.fallback).length/trees.length>.90)
})
test('scientific names select distinct forms and unknown records have a safe fallback',()=>{
 const names=['Platanus x acerifolia','Ginkgo biloba','Ulmus procera','Angophora costata','Corymbia maculata','Pyrus calleryana','Quercus palustris','Quercus canariensis','Celtis australis','Ficus macrophylla','Liriodendron tulipifera','Populus x canadensis aurea','Livistona australis','Araucaria columnaris','Flindersia australis']
 assert.equal(new Set(names.map(species=>treeForm({species}))).size,names.length)
 assert.equal(treeForm({species:'unknown'}),treeForms.fallback)
 const [a,b]=trees
 assert.equal(treeVisualSeed(a.id),treeVisualSeed(a.id))
 assert.notEqual(treeVisualSeed(a.id),treeVisualSeed(b.id))
})
