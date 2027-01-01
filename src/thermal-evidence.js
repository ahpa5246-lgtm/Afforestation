/** A model ranking is not an instruction to spend on planting. */
const area=n=>n.toLocaleString('en-AU')+' m²'
const rankNotes={
 worsened:'At least one modelled heat metric worsened in a tested preset.',
 'baseline-no-threshold-exposure':'No baseline area reaches either heat threshold in the tested presets. A calculated mean difference alone does not establish a planting benefit.',
 'threshold-relief':'At least one modelled threshold area decreased. This supports comparison, not a measured benefit or approval to plant.',
 'mean-only':'No threshold-area reduction in the tested presets. A calculated mean difference alone does not establish a planting benefit.',
 'no-modeled-relief':'No modelled threshold-area or mean heat relief was detected.'
}
function thresholdArea(b,a){
 return {baselineM2:b,planM2:a,reliefM2:b-a,state:a>b?'increased':a<b?'reduced':b===0?'baseline-zero':'unchanged'}
}
const mean=(before,after)=>after.reduce((sum,n,i)=>sum+(n-before[i]),0)/after.length
export function thermalEvidence(model,layout){
 const row=model.result[layout], baseline=model.result.existing
 // Authoritative new API data; a compatible calculation supports earlier
 // cached backend versions without making stronger claims.
 if(row.heatEvidence)return row.heatEvidence
 const cases=Object.fromEntries(Object.entries(row.cases).map(([w,after])=>{
  const before=baseline.cases[w]
  return [w,{strong:thresholdArea(before.above,after.above),veryStrong:thresholdArea(before.severe,after.severe),meanChangeC:mean(before.grid,after.grid)}]
 }))
 const entries=Object.values(cases)
 const anyBaselineThresholdExposure=entries.some(c=>c.strong.baselineM2>0||c.veryStrong.baselineM2>0)
 const anyThresholdRelief=entries.some(c=>c.strong.reliefM2>0||c.veryStrong.reliefM2>0)
 const anyMeanRelief=entries.some(c=>c.meanChangeC<0)
 const safe=entries.every(c=>c.meanChangeC<=0&&c.strong.reliefM2>=0&&c.veryStrong.reliefM2>=0)&&row.nonworsening!==false
 const classification=!safe?'worsened':!anyBaselineThresholdExposure?'baseline-no-threshold-exposure':anyThresholdRelief?'threshold-relief':anyMeanRelief?'mean-only':'no-modeled-relief'
 return {classification,anyBaselineThresholdExposure,anyThresholdRelief,anyMeanRelief,cases,fieldBenefitEstablished:false}
}
/** Display small nonzero mean changes as small values, not false zero.
 * Precision here is formatting, not estimated model accuracy.
 */
export function meanText(change){
 if(change===0)return '0°C'
 const value=Math.abs(change),sign=change<0?'−':'+'
 if(value<0.000001)return sign+'<0.000001°C'
 return sign+(value<0.01?Number(value.toPrecision(3)).toString():value.toFixed(2))+'°C'
}
function describe(label,threshold,c){
 if(c.baselineM2===0&&c.planM2>0)return `No baseline area at or above ${threshold}°C UTCI; ${area(c.planM2)} now reaches it.`
 if(c.state==='baseline-zero')return `No baseline area at or above ${threshold}°C UTCI; none after this layout.`
 const end=`${area(c.planM2)} still at or above ${threshold}°C UTCI.`
 if(c.state==='unchanged')return `${label} area unchanged. ${end}`
 return `${area(Math.abs(c.reliefM2))} ${c.state==='reduced'?'less':'more'} at or above ${threshold}°C UTCI. ${end}`
}
export function caseEvidenceText(c){
 const eitherRelief=c.strong.reliefM2>0||c.veryStrong.reliefM2>0
 return [describe('Strong-heat',32,c.strong),describe('Very-strong heat',38,c.veryStrong),
  'Modelled mean change: '+meanText(c.meanChangeC)+' UTCI. '+(!eitherRelief?'No threshold-area reduction in this preset. ':'')+
  'A calculated difference is not measured cooling; field significance has not been established.'].join(' ')
}
export function rankingEvidenceText(e){return rankNotes[e.classification]||'Model ranking only; field significance is unverified.'}
export function plantingGeoJSON({model,layout,goal,dataset,cases,features}){
 const row=model.result[layout],base=model.result.existing,evidence=thermalEvidence(model,layout)
 const weather=Object.fromEntries(Object.entries(row.cases).map(([w,{above,severe,mean,spatial}])=>[w,{
  strong_area_m2:above,very_strong_area_m2:severe,mean_utci_c:mean,
  baseline_strong_area_m2:base.cases[w].above,baseline_very_strong_area_m2:base.cases[w].severe,
  baseline_mean_utci_c:base.cases[w].mean,mean_utci_change_c:evidence.cases[w].meanChangeC,
  threshold_evidence:evidence.cases[w],spatial_diagnostics:spatial,scenario:cases[w]
 }]))
 return {type:'FeatureCollection',verdantiq:{
  layout,method:model.method,engine:model.engine,sample_cell_m2:model.cellArea,snapshot_retrieved:dataset.accessed,
  objective:goal,solver_objective:model.focus,cost_aud:row.cost,irrigation_l_week:row.water,
  planting_budget_aud:model.budget,irrigation_cap_l_week:model.water,
  passed_nonworsening_screen:row.nonworsening,canopy_m2:row.canopy,weather,heat_evidence:evidence,
  selection:{kind:'model-ranking-only',highest_ranked_layout:model.best,is_highest_ranked:layout===model.best,field_benefit_established:false,planting_approval:false},
  assumptions:{cost:'Assumed planting prices, not nursery quotes or procurement costs.',irrigation:'Assumed weekly irrigation cap and profile demand; not modelled soil moisture or survival.',weather:'Fixed scenario presets, not observed on-site weather.'},
  not_field_validated:true},features}
}
