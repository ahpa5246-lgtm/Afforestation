// Illustrative crown archetypes, not measured heights, crown extents or planting recommendations.
// Bands: relative height, radial offset, width, thickness, depth, and cluster count.
const define=(rise,width,lean,bark,colors,bands,geometry=0)=>({rise,width,lean,bark,colors,bands,geometry})
export const treeForms={
 plane:define(2.02,1.09,.16,'#959481',['#506948','#627b4e','#7a9054','#a6aa62'],[[.71,.48,.44,.15,.42,5],[.90,.28,.44,.16,.43,4],[1,0,.34,.115,.33,1]]),
 ginkgo:define(2.65,.63,.13,'#8d7c62',['#596737','#748245','#a3a34e','#b9a75b'],[[.63,.60,.48,.074,.45,4],[.80,.41,.43,.085,.38,3],[.94,.14,.33,.12,.29,3],[1.03,0,.21,.10,.19,1]],1),
 elm:define(2.08,1.02,.33,'#776553',['#414f3c','#5b744a','#799050','#939e5c'],[[.65,.56,.30,.11,.27,5],[.84,.44,.40,.18,.38,5],[1.0,.10,.42,.14,.37,2]],2),
 apple:define(2.12,1.10,.76,'#be8d78',['#536c55','#688469','#7e9a76','#9fa78b'],[[.66,.57,.30,.08,.27,3],[.83,.72,.29,.093,.24,4],[1,.22,.38,.14,.32,2]],1),
 gum:define(2.75,.86,.39,'#c4b09c',['#566a58','#718577','#839985','#a5aaa0'],[[.70,.49,.30,.075,.25,3],[.85,.53,.29,.082,.26,4],[1,.17,.35,.13,.30,2]],1),
 pear:define(2.13,.67,.10,'#796c57',['#465d43','#5c7445','#7b8e53','#adb26a'],[[.66,.45,.43,.20,.39,3],[.86,.29,.44,.22,.38,3],[1,.03,.32,.17,.27,1]]),
 pinOak:define(2.47,.88,.12,'#736354',['#50583d','#627446','#77894d','#9aa35b'],[[.54,.70,.39,.065,.31,5],[.73,.53,.42,.09,.36,4],[.88,.34,.40,.11,.35,3],[1,0,.36,.13,.33,1]],1),
 oak:define(1.88,1.18,.33,'#76634a',['#4c613d','#658247','#80964f','#a2a768'],[[.66,.58,.47,.14,.42,5],[.83,.42,.53,.19,.46,4],[.96,.10,.45,.15,.41,2]]),
 nettle:define(1.87,1.07,.31,'#aba18f',['#657445','#788954','#92a26a','#aeb582'],[[.71,.60,.47,.14,.36,4],[.89,.47,.51,.16,.41,5],[1,.07,.40,.12,.36,1]]),
 fig:define(1.77,1.27,.32,'#9a8a77',['#324e43','#465e48','#617a55','#839267'],[[.69,.69,.45,.12,.38,6],[.84,.51,.55,.18,.54,5],[.95,.17,.56,.16,.51,2]],2),
 tulip:define(2.64,.82,.13,'#938575',['#53764a','#678953','#91a760','#abba6b'],[[.65,.48,.39,.14,.37,4],[.83,.34,.38,.18,.34,4],[1,.06,.32,.13,.28,1]],2),
 poplar:define(3.02,.56,.13,'#a29783',['#617443','#849045','#9ea755','#bfb666'],[[.64,.49,.35,.17,.33,3],[.84,.40,.38,.17,.33,3],[1,.08,.37,.16,.29,2]],2),
 palm:define(2.33,.74,.10,'#8d7b66',['#406950','#587b56','#77935a','#99aa6e'],[[.93,.62,.50,.035,.31,7],[1.01,.40,.46,.04,.29,5]],1),
 conifer:define(2.76,.64,.11,'#766450',['#3d5750','#4d6b5b','#6c8267','#91a184'],[[.53,.51,.59,.08,.45,4],[.70,.40,.51,.083,.40,4],[.85,.29,.44,.10,.36,3],[1,0,.3,.18,.25,1]],1),
 flindersia:define(2.05,.94,.30,'#897c63',['#4b684a','#64845a','#7e9762','#9aa978'],[[.71,.57,.34,.13,.31,5],[.86,.36,.43,.14,.36,4],[.98,.08,.39,.14,.38,2]],2),
 fallback:define(1.98,.94,.24,'#81715b',['#526748','#677b51','#83935c','#9baa70'],[[.70,.52,.37,.14,.35,5],[.9,.32,.43,.16,.41,4],[1,0,.37,.13,.34,1]]),
}
const rules=[[/platanus|london plane/, 'plane'],[/ginkgo|maidenhair/, 'ginkgo'],[/ulmus|\belm\b|zelkova/, 'elm'],[/angophora|smooth.barked apple/, 'apple'],[/corymbia|eucalyptus|\bgum\b/, 'gum'],[/pyrus|callery pear/, 'pear'],[/quercus palustris|pin oak/, 'pinOak'],[/quercus|\boak\b/, 'oak'],[/celtis|nettle tree/, 'nettle'],[/ficus|moreton bay fig/, 'fig'],[/liriodendron|tulip tree/, 'tulip'],[/populus|poplar/, 'poplar'],[/livistona|washingtonia|phoenix|howea|\bpalm\b/, 'palm'],[/cupressus|pinus|cedrus|araucaria|cypress|pine|cedar/, 'conifer'],[/flindersia|crow.s ash/, 'flindersia']]
export function treeForm(tree){
 const latin=String(tree?.species??'').trim().toLowerCase(),common=String(tree?.name??'').trim().toLowerCase()
 return treeForms[(rules.find(([rx])=>rx.test(latin))??rules.find(([rx])=>rx.test(common)))?.[1]||'fallback']
}
export function treeVisualSeed(id){
 let n=2166136261
 for(const c of String(id??''))n=Math.imul(n^c.charCodeAt(0),16777619)
 return n>>>0
}
