import footpaths from '../eco/footpaths.json' with {type:'json'}
import {roadLookup} from './street-geometry.js'
const pathLookup=roadLookup({footway:footpaths.polygons})
export const area=n=>n.toLocaleString('en-AU')+' m²'
const money=n=>'AUD '+n.toLocaleString('en-AU')
const litres=n=>n.toLocaleString('en-AU')+' L/week'
const signed=n=>(Math.abs(n)<.005?'0.00':(n>0?'+':'')+n.toFixed(2))
export const heatKey=[['#438bdb','<26°C'],['#e4ce68','26–<32°C'],['#ff9c45','32–<38°C'],['#e85f78','≥38°C']]
export const shadeKey=[['#eee9d8','Unshaded'],['#476e96','Existing shade'],['#50a582','New shade']]
export const heatBin=n=>n<26?0:n<32?1:n<38?2:3
export const meanChange=(before,after)=>after.reduce((sum,n,i)=>sum+(n-before[i]),0)/after.length
export const scoreLabel={heat:'Best modeled heat relief',water:'Save irrigation; retain ≥80% of best tested relief',canopy:'Expand canopy subject to the heat check'}
const district='Argyle Square & nearby footpaths · Carlton, Melbourne'
const sources={
 buildings:['City of Melbourne building footprints','https://data.melbourne.vic.gov.au/explore/dataset/2020-building-footprints/'],
 trees:['City of Melbourne tree inventory','https://data.melbourne.vic.gov.au/explore/dataset/trees-with-species-and-dimensions-urban-forest/'],
 canopy:['City of Melbourne historic canopy (2021)','https://data.melbourne.vic.gov.au/explore/dataset/tree-canopies-2021-urban-forest/'],
 scale:['Copernicus UTCI categories','https://climate.copernicus.eu/about-data-and-methods'],
 foot:['City of Melbourne footpaths','https://data.melbourne.vic.gov.au/explore/dataset/footpaths/'],
 solweig:['SOLWEIG thermal comfort method','https://umep-dev.github.io/solweig/guide/thermal-comfort/'],
 shade:['Solar and shade validation','https://github.com/ahpa5246-lgtm/Afforestation/blob/melbourne-operations-review/docs/VALIDATION_EXPANDED.md']
}
const notes=['Check ownership, underground utilities, sightlines and clearance before design or procurement.',
 'Measure street conditions and verify planting viability; crown profiles, costs and irrigation are planning assumptions.']

export function siteRows(picks,origin){
 const [lon,lat]=origin
 return picks.map(({p:[x,z],profile},i)=>({id:i+1,x,z,
  lon:lon+x/(111320*Math.cos(lat*Math.PI/180)),lat:lat-z/111000,profile:profile.name,
  height:profile.height,radius:profile.radius,cost:profile.cost,water:profile.water}))
}
export const sitesCSV=sites=>{
 const planting=sites.some(s=>s.scientific)
 const stem='site,longitude,latitude,crown_profile,height_m,radius_m,cost_aud,irrigation_l_week'
 const escape=value=>'"'+String(value??'').replaceAll('"','""')+'"'
 return [stem+(planting?',species_candidate,planting_stock,species_evidence,species_match_basis,site_verified':''),
  ...sites.map(s=>[s.id,s.lon.toFixed(7),s.lat.toFixed(7),s.profile,s.height,s.radius,s.cost,s.water,
   ...(planting?[s.scientific,s.stock,s.source,s.matchBasis??'illustrative-profile-only','false'].map(escape):[])].join(','))].join('\r\n')+'\r\n'
}
const heatMaps=(points,before,after,rightLabel)=>({points,before:before.map(heatBin),after:after.map(heatBin),
  legend:heatKey,legendTitle:'Modelled UTCI (°C)',leftLabel:'Existing district',rightLabel})
function weatherText(c){
 return `${c.label} · ${c.air}°C air · ${c.rh}% RH · ${c.wind} m/s wind · ${c.solar} W/m² solar · preset, not live weather`
}
function exceed(metric,b,a){
 return `${metric}: ${area(b)} → ${area(a)}.`
}
function heatRow(label,b,a){
 return [label,signed(meanChange(b.grid,a.grid))+'°C',area(b.above)+' → '+area(a.above),area(b.severe)+' → '+area(a.severe)]
}
const heatColumns=['Weather preset','Mean UTCI change','Area ≥32°C UTCI','Area ≥38°C UTCI']
const costTable=(actual,caps)=>[money(actual.cost)+' / '+money(caps.budget), litres(actual.water)+' / '+litres(caps.water)]

export function thermalPlaceSummary(points,b,a,containsFootway=(x,z)=>pathLookup('footway',x,z)){
 const groups={square:{count:0,sum:0},footway:{count:0,sum:0}}
 for(const [i,[x,z]] of points.entries()){
  const delta=a[i]-b[i]
  if(!Number.isFinite(delta))continue
  for(const [group,match] of [['square',x>=-42&&x<=42&&z>=-72&&z<=26],['footway',containsFootway(x,z)]]){
   if(match){groups[group].sum+=delta;groups[group].count++}
  }
 }
 return Object.fromEntries(Object.entries(groups).map(([k,g])=>[k,{count:g.count,mean:g.count?g.sum/g.count:null}]))
}

function walkingNote(points,b,a){
 const {square,footway}=thermalPlaceSummary(points,b,a)
 const display=({count,mean})=>count?`${signed(mean)}°C UTCI (${count} cells)`:'no sampled cells'
 return 'Selected preset: '+display(square)+' within the square study bounds; '+display(footway)+' on mapped footways, including those inside the bounds. These sets can overlap; neither is a walking-route or population estimate.'
}

export function plantingReport({model,layout,name,weather,cases,picks,dataset,layer,goal,schedule}){
 const chosen=model.result[layout],existing=model.result.existing
 const a=chosen.cases[weather],b=existing.cases[weather]
 const [cost,water]=costTable(chosen,model)
 const fallback=Object.keys(model.result).length===1
 const disposition=layout==='existing'?(fallback?'No feasible planting':'Existing district retained'):
  layout===model.best?'Recommended of tested layouts':'Alternative, not the recommended layout'
 const reading=`${exceed('Area at or above very strong heat stress (38°C UTCI)',b.severe,a.severe)} ${area(a.above)} remains at or above 32°C UTCI.`
 const summary=(!picks.length?(fallback?'No planting fits the selected constraints. ':layout===model.best?'No tested plan met the decision rule. ':'The existing district is selected for comparison. '):`${picks.length} proposed planting sites. `)+reading
 return {
  type:'planting',layout,headline:'Planting decision',label:name,disposition,district,focus:goal==='drought'?'Low-water compact-crown scenario · drought tolerance not modeled':scoreLabel[model.focus],
  scope:weatherText(cases[weather]), snapshot:dataset.accessed, layer:layer==='delta'?'Change from existing':'Absolute heat stress',
  summary, detail:walkingNote(model.points,b.grid,a.grid),
  method:`${model.engine||'SOLWEIG'} · ${area(model.points.length*(model.cellArea||4))} sampled. ${Object.keys(model.result).length} layouts evaluated in both presets; ${model.screened||0} candidate layouts screened before selection.`,
  reason:layout===model.best?model.why:`Recommended among tested layouts: ${model.best==='existing'?'existing district':model.best==='heat'?'heat-prioritized layout':model.best==='uniform'?'uniform layout':model.best==='shade'?'shade-led layout':model.best==='efficient'?'lower-water candidate':model.best==='canopy'?'canopy candidate':model.best==='learned'?'learned shortlist':'geometry shortlist'}. `+(chosen.nonworsening?'Selected layout passed the two-weather heat check.':'Selected layout worsens a modeled heat metric in at least one preset.'),
  cards:[['Planting used / cap',cost],['Irrigation used / cap',water],['Additional canopy',area(chosen.canopy.added)],['Proposed sites',String(picks.length)]],
  columns:heatColumns,rows:Object.entries(cases).map(([w,c])=>heatRow(c.label,existing.cases[w],chosen.cases[w])),
  maps:heatMaps(model.points,b.grid,a.grid,name),sites:siteRows(picks,dataset.origin).map((r,i)=>({...r,...(schedule?.sites[i]?{scientific:schedule.sites[i].scientific,stock:schedule.sites[i].stock,source:schedule.sites[i].source,matchBasis:schedule.sites[i].matchBasis}:{})})),
  actions:!picks.length?['If seeking a planting option, revise the caps or profile and rerun. Do not budget for benefits that this run did not find.']:
    ['Use the numbered sites as candidates to verify on the ground. Compare the remaining high-stress areas under both presets before choosing a layout.', ...notes],
  limits:'SOLWEIG estimates outdoor heat stress, not street air cooling, emissions, illness or headcounts. No field calibration, planting approval, global optimum or confirmed nursery costs. Species listed are examples for generic crowns, not site-specific recommendations. Germination, soil water and survival are not simulated.',
  sources:[sources.buildings,sources.canopy,sources.trees,sources.foot,sources.solweig,sources.scale,...(schedule?.groups??[]).map(g=>[g.name+" · "+g.credit,g.source]),
   ...(schedule?.groups?.[0]?.austraits?[['AusTraits · adult traits, not simulation parameters',schedule.groups[0].austraits.source]]:[])]
 }
}
export function lossReport({result:d,view,dataset}){
 const b=d.before,a=d.after
 const patterned=d.pattern==='square'?'Square-first':'Eastern-edge-first'
 return {
  type:'canopy-loss',headline:'Canopy-loss risk brief',label:`${d.percent}% canopy loss · ${patterned}`,district,disposition:'Controlled counterfactual',
  scope:weatherText(d.forcing),snapshot:dataset.accessed,layer:{delta:'Change from existing',before:'Historical baseline',after:'After canopy loss',trees:'Illustrated trees after loss','before-trees':'Illustrated trees before loss',removed:'Canopy removed'}[view],
  summary:d.percent===0?'No canopy removed. Baseline and experiment are identical.':`${area(d.impact.total.entered38)} newly reaches 38°C UTCI in the sampled area. ${area(a.severe)} is at or above that threshold after the loss.`,
  reason:'The same weather, buildings and assumptions are used on both maps. Only the mapped historical canopy changes.',
  detail:`${area(d.impact.total.entered32)} also newly reaches 32°C UTCI in this preset. The nearby-path mean covers mapped paths outside the square study bounds, not all paths or a group of people.`,
  method:d.engine||'SOLWEIG pedestrian heat model',
  cards:[['2021 canopy removed',area(d.canopy.removed)],['Mean UTCI change',signed(d.impact.total.deltaMean)+'°C'],
    ['Square mean change',signed(d.impact.square.deltaMean)+'°C'],['Paths outside square · mean change',signed(d.impact.paths.deltaMean)+'°C']],
  columns:heatColumns,rows:[heatRow(d.forcing.label,b,a)],maps:heatMaps(d.points,b.grid,a.grid,'After canopy loss'),sites:[],
  actions:d.percent===0?['Try another loss percentage or pattern to compare exposure.']:
   ['Check the highest-change square and footpath locations before prioritizing canopy protection or collecting pedestrian observations.'],
  limits:'Historical canopy (2021) is not current canopy. No individual trees, population, health outcomes, indoor conditions or future events are predicted.',
  sources:[sources.buildings,sources.canopy,sources.foot,sources.solweig,sources.scale]
 }
}
export function shadeReport({current,mode,name,dataset}){
 const p=current.plans[mode],study=current.study
 if(study.noSun||!study.points.length)return null
 const shade=study.shaded.map(v=>v?1:0),after=shade.map((v,i)=>p.covered.has(i)?2:v)
 const currentShade=shade.filter(Boolean).length*4
 const [cost,water]=costTable(p,current.params)
 return {
  type:'solar-shade',headline:'Solar shade comparison',label:name,district:'Argyle Square pilot plot · Carlton, Melbourne',
  disposition:mode==='exact'?'Best only on the verified candidate grid':'Geometric scenario',
  scope:current.params.date+' · '+current.clock+' fixed AEST (UTC+10) · sunlit scenario',snapshot:dataset.accessed,layer:'Solar geometry',
  summary:area(p.area)+' of additional modeled shade. This is not a heat-stress result.',
  reason:'Same weather-independent sun position, footprints and candidate grid are used. Overlapping new cells are counted once.',
  cards:[['Planting used / cap',cost],['Irrigation used / cap',water],['Additional shade',area(p.area)],['Proposed sites',String(p.picks.length)]],
  columns:['Measure','Existing','Selected'],rows:[['Geometric shaded area',area(currentShade),area(currentShade+p.area)]],
  maps:{points:study.points,before:shade,after,legend:shadeKey,legendTitle:'Projected solar shade',leftLabel:'Existing district',rightLabel:name},
  sites:siteRows(p.picks,dataset.origin),actions:p.picks.length?notes:['No additional shade on this layout; recheck time and resource caps before changing the plan.'],
  limits:'Geometric shade only. Does not estimate pedestrian heat stress, daily coverage, survival or suitability for planting.',
  sources:[sources.buildings,sources.canopy,sources.trees,sources.shade]
 }
}
