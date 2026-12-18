import traits from '../data/carlton-species-evidence.json' with {type:'json'}

const bom='https://www.bom.gov.au/climate/dwo/202611/html/IDCJDW3033.202611.shtml'
const hume='https://www.hume.vic.gov.au/files/sharedassets/public/residents/health-waste-and-environment/hume-indigenous-plant-list.pdf#page=2'
export const epaAir='https://www.epa.vic.gov.au/check-air-and-water-quality?type=air'
export const airSensor='https://data.melbourne.vic.gov.au/explore/dataset/microclimate-sensors-data/'
export const precinct='https://participate.melbourne.vic.gov.au/carlton-urban-forest'
export const climateEvidence={
 station:'Melbourne (Olympic Park) · station 086338',period:'November 2026',source:bom,
 heat:{value:27.5,normal:26.8,peak:42.9,period:'January 2026',source:'https://www.bom.gov.au/climate/current/month/vic/archive/202601.melbourne.shtml'},
 rain:{value:107.6,normal:64.4,summer:1.6,summerNormal:57.6},
}
export const speciesPalette=[
 {scientific:'Allocasuarina verticillata',name:'Drooping sheoak',source:hume,credit:'Hume City Council',trait:'Published tolerance for dry sites; check soil and establishment water.'},
 {scientific:'Eucalyptus leucoxylon',name:'Yellow gum',source:hume,credit:'Hume City Council',trait:'Suited to dry, well-drained soils. Soil suitability at this site is unknown.'},
 {scientific:'Eucalyptus sideroxylon',name:'Red ironbark',source:'https://aprd.boroondara.vic.gov.au/services/environment-sustainability-and-climate-action/trees/choosing-suitable-tree-species',credit:'City of Boroondara',trait:'Listed as climate resilient with a 12 m canopy. Verify space at mature size.'},
]
export function decisionPolicy(goal,profile,stock){
 if(goal==='humidity')return {focus:null,profile,blocked:'No humidity or drainage treatment plan: air humidity and waterlogged soil are different. This model has no site drainage or soil-moisture measurements.'}
 if(goal==='air')return {focus:null,profile,blocked:'No planting plan for air pollution alone: there is no validated street-scale dispersion or pollutant-removal model.'}
 if(stock!=='nursery')return {focus:null,profile,blocked:'Direct seeding is not costed. Local germination, survival and time to canopy are unknown. Select nursery saplings to compare layouts.'}
 if(goal==='drought')return {focus:'water',profile:'0',blocked:null}
 return {focus:goal,profile,blocked:null}
}
export function speciesSchedule(picks,[lon,lat],snapshotTrees=null){
 const counts=Array.isArray(snapshotTrees)?new Map():null
 for(const tree of snapshotTrees??[]){
  const name=tree.species?.trim()
  if(name)counts.set(name,(counts.get(name)??0)+1)
 }
 const evidence=speciesPalette.map(spec=>({...spec,matchBasis:'illustrative-profile-only',
  snapshotCount:counts?(counts.get(spec.scientific)??0):null,
  austraits:{release:traits.release,source:traits.doi,rows:traits.species[spec.scientific],
   establishmentWater:null,crownWidth:null,growthRate:null,localDroughtTolerance:null}}))
 const sites=picks.map(([x,z,k],i)=>({...evidence[k],id:i+1,p:[x,z],profile:k,
  lon:lon+x/(111320*Math.cos(lat*Math.PI/180)),lat:lat-z/111000,
  stock:'Nursery sapling',siteVerified:false}))
 const groups=evidence.flatMap((spec,k)=>{
  const count=sites.filter(s=>s.profile===k).length
  return count?[{...spec,count}]:[]
 })
 return {groups,sites}
}

export function describeAdultHeight(rows){
 const low=rows.find(r=>r.kind==='minimum'), high=rows.find(r=>r.kind==='maximum')
 if(!high)return 'Adult height not available in this extract.'
 const height=low?`${low.value}–${high.value} m`:`up to ${high.value} m`
 return `Published adult height: ${height} (${high.dataset}); not an urban growth or crown estimate.`
}
export function airEvidence(sensor){
 if(!['recent','stale'].includes(sensor?.state)||!Number.isFinite(sensor.pm25)||!Number.isFinite(Date.parse(sensor.at)))
  return {status:'No verified reading',severity:'Not determined'}
 return {status:sensor.state==='stale'?'Archived sensor':sensor.feedError?'Last available sensor':'Recent sensor',
  value:sensor.pm25,at:sensor.at,severity:'Not determined'}
}


export function planReadiness(layout,caps,options){
 const cashLeft=caps.budget-layout.cost,waterLeft=caps.water-layout.water
 let status='modeled-only'
 if(cashLeft<0||waterLeft<0)status='over-limit'
 else if(!layout.picks.length){
  status=!options.length?'no-candidates':options.some(o=>o.profile.cost<=caps.budget&&o.profile.water<=caps.water)?'no-layout-selected':'no-affordable-option'
 }
 return {status,cashLeft,waterLeft}
}

// The bundled register has identity/diameter, not current condition observations.
export function inventoryEvidence(trees){
 const populations=new Map()
 let named=0,measuredDbh=0
 for(const t of trees){
  const name=t.species?.trim()||null
  if(name)named++
  if(Number.isFinite(t.dbh)&&t.dbh>0)measuredDbh++
  populations.set(name,(populations.get(name)??0)+1)
 }
 const species=[...populations].map(([name,count])=>({name,count}))
  .sort((a,b)=>b.count-a.count||(a.name??'').localeCompare(b.name??'','en'))
 return {total:trees.length,named,measuredDbh,healthUnknown:trees.length,species}
}
