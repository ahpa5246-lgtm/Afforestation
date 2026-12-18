import {cell,inPoly,plan,profiles,shadowOffset} from './model.js'
import soil from '../data/carlton-soil-context.json' with {type:'json'}

export const soilSource=soil.sources[0].url
export const sensorSource=soil.sources[1].url
export const sampleSource=soil.sources[2].url
export const establishmentSource='https://participate.melbourne.vic.gov.au/carlton-urban-forest/community-consultation'
export const inventorySource='https://data.melbourne.vic.gov.au/explore/dataset/trees-with-species-and-dimensions-urban-forest/'

export function contextAt(p,origin=soil.origin){
 const sameOrigin=soil.origin.every((x,i)=>x===origin[i])
 const insideBox=p.every(x=>Math.abs(x)<=soil.radius)
 const regions=sameOrigin&&insideBox?soil.areas.filter(a=>inPoly(p,a.rings)):[]
 const matches=[...new Set(regions.map(r=>r.soil))]
 const nearby=sameOrigin&&insideBox?soil.samples.filter(s=>s.textures.some(Boolean)).map(s=>({
  name:s.name,depths:s.textures,distanceM:Math.round(Math.hypot(s.p[0]-p[0],s.p[1]-p[1]))
 })).sort((a,b)=>a.distanceM-b.distanceM||a.name.localeCompare(b.name))[0]??null:null
 const nearest=sameOrigin&&insideBox?soil.sensors.map(s=>({
  id:s.id,name:s.name,distanceM:Math.round(Math.hypot(s.p[0]-p[0],s.p[1]-p[1]))
 })).sort((a,b)=>a.distanceM-b.distanceM||a.id-b.id)[0]??null:null
 return {basis:matches.length===1?'mapped-historical':matches.length?'ambiguous':'outside-historic-map',
  mappedSoil:matches.length===1?matches[0]:null,siteVerified:false,sensor:nearest,nearbySample:nearby}
}

export function inventoryMatches(trees,query){
 const term=query.trim().toLowerCase()
 if(!term)return []
 const isID=/^\d+$/.test(term)
 return trees.filter(t=>isID?String(t.id)===term:`${t.name??''} ${t.species??''}`.toLowerCase().includes(term)).map(t=>({
  id:t.id,name:t.name||'Unnamed tree',species:t.species||null,p:t.p,
  dbhCm:Number.isFinite(t.dbh)&&t.dbh>0?t.dbh:null,health:null,isScan:false
 }))
}

// Unique new shade lost if this site alone were removed; other trees stay fixed.
export function exclusiveShade(study,sun,picks){
 if(!(sun.altitude>0))return picks.map(()=>0)
 const circles=picks.map(([x,z,k])=>{
  const profile=profiles[k], [dx,dz]=shadowOffset(profile.height,sun)
  return [x+dx,z+dz,profile.radius**2]
 })
 const marginal=picks.map(()=>0)
 for(const [i,[x,z]] of study.points.entries()){
  if(study.shaded[i])continue
  let owner=-1
  for(const [j,[cx,cz,r2]] of circles.entries()){
   if((x-cx)**2+(z-cz)**2>r2)continue
   if(owner!==-1){owner=-1;break}
   owner=j
  }
  if(owner!==-1)marginal[owner]+=cell**2
 }
 return marginal
}

export function geometricSensitivity(study,options,caps){
 const bounds=options.map(o=>{
  const [cx,cz]=o.c, r2=(o.profile.radius*.8)**2
  // Radius is unchanged for the spacing rule: do not shrink safety clearances.
  const covers=o.covers.filter(i=>!study.shaded[i]&&(study.points[i][0]-cx)**2+(study.points[i][1]-cz)**2<=r2)
  return {...o,covers,profile:{...o.profile,cost:Math.ceil(o.profile.cost*6/5),water:Math.ceil(o.profile.water*6/5)}}
 })
 const base=plan(options,caps),replanned=plan(bounds,caps)
 const signature=layout=>JSON.stringify(layout.picks.map(o=>[...o.p,o.k].join(',')).sort())
 return {base,replanned,changed:signature(base)!==signature(replanned)}
}

export function siteFeature(site,origin,uniqueShadeM2){
 const soil=contextAt(site.p,origin), profile=profiles[site.profile]
 return {type:'Feature',geometry:{type:'Point',coordinates:[site.lon,site.lat]},properties:{
  site_id:site.id,profile:profile.name,cost_aud:profile.cost,irrigation_l_week:profile.water,
  species_candidate:site.scientific,planting_stock:site.stock,species_evidence:site.source,
  species_match_basis:site.matchBasis,pilot_inventory_exact_matches:site.snapshotCount,
  species_trait_source:site.austraits.source,site_verified:false,
  unique_modeled_shade_m2:uniqueShadeM2,shade_method:'leave-one-out-geometric-not-utci',
  historical_soil_type:soil.mappedSoil,historic_soil_basis:soil.basis,soil_source:soilSource,
  nearest_pilot_sensor_id:soil.sensor?.id??null,nearest_pilot_sensor_m:soil.sensor?.distanceM??null,
  nearby_named_soil_sample:soil.nearbySample,soil_sample_source:sampleSource,
  soil_verified_at_site:false,time_to_shade_years:null,measured_first_summer_irrigation_l_week:null
 }}
}
const text=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value})
export function renderSiteData(panel,feature){
 const p=feature.properties,[lon,lat]=feature.geometry.coordinates
 const source=(label,href)=>Object.assign(text('a',label),{href})
 panel.replaceChildren(
  text('strong',`Site ${p.site_id} · ${p.species_candidate}`),
  text('p',`${lat.toFixed(6)}, ${lon.toFixed(6)} · ${p.planting_stock} · AUD ${p.cost_aud} · ${p.irrigation_l_week} L/week assumed.`),
  text('p',`Remove this site only: ${p.unique_modeled_shade_m2} m² of new geometric shade would be lost at the scenario time. This is not individual UTCI relief or proof the site is plantable.`),
  text('p',p.historical_soil_type?`Historic mapped soil: ${p.historical_soil_type}. Disturbed urban soil may differ.`:'No unique historic soil class matched here.'),
  text('p',p.nearest_pilot_sensor_id?`Listed soil sensor #${p.nearest_pilot_sensor_id} is about ${p.nearest_pilot_sensor_m} m away. Its location is not a soil reading for this site.`:'No soil sensor location in the clipped pilot data.'),
  text('p',p.nearby_named_soil_sample?`Nearest archived sample with a recorded texture in the clipped subset: ${p.nearby_named_soil_sample.name}, about ${p.nearby_named_soil_sample.distanceM} m away. Textures at 0–400 / 400–700 / 700–1000 mm: ${p.nearby_named_soil_sample.depths.map(s=>s??'not recorded').join(' / ')}. Not a measurement in this planting pit.`:'No archived sample from the named local subset falls inside the snapshot.'),
  text('p','Check soil texture, drainage, compaction, rooting space, and utilities in the field. Time to useful shade and first-summer irrigation are not measured here.'),
  source('Species reference',p.species_evidence),source('Municipal soil map',soilSource),source('Sensor register',sensorSource),source('Archived soil samples',sampleSource))
 panel.hidden=false
}
