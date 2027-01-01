/** Generate only the small static evidence panel; raw archives and grids are
 * deliberately not duplicated into the browser bundle. */
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const repo='https://github.com/ahpa5246-lgtm/Afforestation/blob/'
const weatherCommit='c718a2dcd56d07d9bd5d6775018dc4bb74c9fa4b'
const fieldCommit='18a254981ff40b081b63bcfb6769cbcd10149292'
const policyCommit='beaae4f4938c18784fb89ba9c35a236321cc7dd3'
const observationBranch='review/carlton-observational-context'
const read=(root,path)=>JSON.parse(readFileSync(new URL(path,root),'utf8'))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const n=value=>value.toLocaleString('en-AU')
const number=(value,places)=>Number(value).toFixed(places)
const link=(url,title)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(title)+'</a>'
const row=values=>'<tr>'+values.map((v,i)=>'<'+(i===0?'th scope="row"':'td')+'>'+esc(v)+'</'+(i===0?'th':'td')+'>').join('')+'</tr>'
function table(caption,columns,rows){
 return '<div class="research-table-scroll" role="region" aria-label="'+esc(caption)+'" tabindex="0"><table><caption>'+esc(caption)+'</caption><thead><tr>'+columns.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'
}
const date=d=>d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6)
export function renderResearchEvidence(root=new URL('../',import.meta.url)){
 const g=read(root,'docs/geometry-evidence-summary.json'),w=read(root,'docs/argyle-weather-sensitivity.json')
 const t=read(root,'docs/tmrt-search-comparison.json'),f=read(root,'docs/solweig-field-replay.json')
 const m=read(root,'docs/argyle-microclimate-summary.json')
 const elmGum=(g)=>g.pairs.find(p=>p.pair==='Elm minus Gum')
 const observationRows=[1,2].flatMap(month=>['day','hot_day'].map(kind=>{const g=m.groups['month'+month+'_'+kind],p=elmGum(g);return row([(month===1?'Jan':'Feb')+' 2024 · '+(kind==='day'?'daytime':'hot subset'),n(g.hours),n(g.days),number(p.median,2)+'°C',number(p.daily_median,2)+'°C'])}))
 const geometryIssuesBefore=g.totals.previousFalseShade+g.totals.previousMissedShade
 const geometryIssuesAfter=g.totals.correctedFalseShade+g.totals.correctedMissedShade
 const runs=Object.values(w.cases).reduce((sum,c)=>sum+c.rows.length+1,0)
 const primary=w.combined.primary.best,stable=['presets','brightest','wind150'].every(k=>JSON.stringify(w.combined[k].best?.pick)===JSON.stringify(primary?.pick))
 const selected=(key,caseName)=>{const c=w.cases[caseName],best=w.combined[key].best,r=c.rows.find(v=>JSON.stringify(v.pick)===JSON.stringify(best.pick));if(!r)throw Error('Reported weather layout missing');return row([caseName.split(':')[0]+' · '+(key==='primary'?'nearest 12:30 AEST':'brightest recorded row'),number(-r.meanChangeC,4)+'°C',n(c.baseline.strongM2)+' → '+n(r.strongM2)+' m²'])}
 const weatherRows=['2024-01-15','2024-02-15'].flatMap(day=>[selected('primary',day+':primary'),selected('brightest',day+':brightest')])
 const algoNames={staticGreedy:'Static greedy',dynamicGreedy:'Dynamic greedy',hillClimb:'Hill climb (4 starts)',exact:'Exhaustive pairs'}
 const algos=Object.entries(t.algorithms).map(([key,v])=>row([algoNames[key],n(v.uniqueLayoutsEvaluated),number(v.score,3)+'°C',number(t.algorithms.exact.score-v.score,3)+'°C']))
 const fieldCount=f.scores.reduce((sum,v)=>sum+v.matched,0)
 const rmseRange=number(Math.min(...f.scores.map(v=>v.rmseC)),2)+'–'+number(Math.max(...f.scores.map(v=>v.rmseC)),2)
 const fieldRows=f.scores.map(v=>row([date(v.day),n(v.matched),number(v.rmseC,2)+'°C',number(v.maeC,2)+'°C']))
 const links=(...a)=>'<div class="research-links">'+a.join(' · ')+'</div>'
 return [
 '<section id="research-evidence" class="research-evidence" aria-labelledby="research-evidence-title">',
 ' <div class="research-head"><p class="research-eyebrow">Research notebook · 30/12/2026–01/01/2027</p><h2 id="research-evidence-title">Research evidence</h2><p>What we verified, what changed in the model, and what remains unmeasured. These are post-submission research checks; the competition version is frozen.</p></div>',
 ' <div class="research-grid">',
 '  <article aria-labelledby="research-geometry-title"><p class="research-type">Independent numerical reference</p><h3 id="research-geometry-title">Building-shadow geometry</h3><div class="research-number">'+n(geometryIssuesBefore)+' → '+n(geometryIssuesAfter)+'</div><p class="research-label">mismatched sample classifications before and after correction</p>',
 '   <p>'+n(g.totals.points)+' sampled points across '+n(g.scenarioCount)+' scenarios in Argyle Square and four nearby windows. '+esc(g.geometryReference)+' checked only building-shadow geometry using shared solar inputs. This is not a field shadow measurement.</p>',
 '   <p><b>Used in VerdantIQ:</b> corrected raised building tiers previously over-counting shade.</p>',
 '   '+links(link(repo+g.sourceCommit+'/docs/SHADOW_VALIDATION.md','Method and limits'),link(repo+g.sourceCommit+'/'+g.sourcePath,'Full reference results')),
 '  </article>',
 '  <article aria-labelledby="research-weather-title"><p class="research-type">Recorded inputs · simulated outcomes</p><h3 id="research-weather-title">Weather-input sensitivity</h3><div class="research-number">'+n(runs)+'</div><p class="research-label">SOLWEIG runs · 8 cases × '+n(w.feasibleSingleTreeLayouts+1)+' layouts</p>',
 '   <p>Two fixed 2024 daytime windows from the city ATMOS 41 archive, plus brighter rows, wind sensitivity and original presets. The logger units, sensor height/siting, calibration and redistribution terms are unverified. Nominal sensor units are assumed; no raw observations are republished.</p>',
 '   '+table('Simulated full-mask UTCI relief and strong-heat area, selected Medium candidate (AUD '+n(primary.cost)+'; '+n(primary.water)+' L/week).',['Window / condition','Mean relief','Area ≥32°C, before → after'],weatherRows),
 '   <p><b>Used in VerdantIQ:</b> tiny changes in mean are not treated as evidence of field benefit; the planner now displays baseline threshold area and model rank separately. '+(stable?'The same candidate ranked first across the tested two-window and wind-sensitivity pairs.':'Top candidates differed across scenario pairs.')+' These are modeled outcomes, not measured cooling.</p>',
 '   '+links(link('https://data.melbourne.vic.gov.au/explore/dataset/meshed-sensor-type-1/information/','City archive'),link(repo+weatherCommit+'/docs/WEATHER_AND_TREE_SEARCH.md','Method and source limitations'),link(repo+weatherCommit+'/docs/argyle-weather-sensitivity.json','All derived results')),
 '  </article>',
 '  <article aria-labelledby="research-search-title"><p class="research-type">Controlled algorithm comparison</p><h3 id="research-search-title">Which plant search is sufficient?</h3><div class="research-number">'+number(t.algorithms.exact.score,3)+'°C</div><p class="research-label">best modeled mean Tmrt reduction across the two presets</p>',
 '   <p>Fixed two Medium trees (AUD '+n(t.algorithms.exact.result.costAUD)+'; '+n(t.algorithms.exact.result.waterLWeek)+' L/week), '+n(t.feasiblePairs)+' valid pairs, identical '+n(t.areaM2)+' m² evaluation mask, identical SOLWEIG calculations. All four search methods found the same pair in this small test.</p>',
 '   '+table('Comparable search results, including unique queried layouts.',['Method','Layouts queried','Mean Tmrt relief','Gap to exact'],algos),
 '   <p>Cheap static greedy matched exact enumeration here. This is a TreePlanter-inspired Carlton test, not a reproduction of TreePlanter: the published Gothenburg dataset download was blocked, and objectives differ. No claim of universal greedy optimality or competing model superiority.</p>',
 '   '+links(link(t.paper,'TreePlanter paper'),link(t.officialDataset,'Published test dataset'),link(repo+weatherCommit+'/docs/tmrt-search-comparison.json','All modeled layouts')),
 '  </article>',
 '  <article aria-labelledby="research-field-title"><p class="research-type">Actual observations · external site</p><h3 id="research-field-title">Independent field-fixture replay</h3><div class="research-number">'+n(fieldCount)+'</div><p class="research-label">matched hourly observed Tmrt samples, Gothenburg, not Carlton</p>',
 '   <p>Upstream SOLWEIG '+esc(f.engine)+' was replayed against the published observation fixture in Gustav Adolfs torg, Sweden. No parameters fitted. Error remains: daily RMSE '+rmseRange+'°C mean radiant temperature. This does not validate Carlton UTCI or tree cooling.</p>',
 '   '+table('External-site Tmrt errors against observations.',['Date','Matched hours','RMSE','MAE'],fieldRows),
 '   <p><b>Evidence boundary:</b> a local Carlton field study, survey and cost quotations are still needed. Software accuracy on a fixture does not establish an exact real-world planting benefit.</p>',
 '   '+links(link('https://doi.org/10.1007/s00484-008-0162-7','Observation study'),link('https://github.com/UMEP-dev/solweig/tree/'+f.sourceCommit,'Pinned upstream fixture'),link(repo+fieldCommit+'/docs/solweig-field-replay.json','Replay results'),link(repo+fieldCommit+'/docs/THERMAL_DECISION_AUDIT.md','Verification method')),
 '  </article>',
 '  <article aria-labelledby="research-local-observations-title"><p class="research-type">Local field readings · descriptive comparison</p><h3 id="research-local-observations-title">Argyle Square microclimate observations</h3><div class="research-number">'+n(m.matched_all_four_within_10_min)+'</div><p class="research-label">matched hours across four named stations, January–February 2024</p>',
 '   <p>From '+n(m.total_rows)+' readings, '+n(m.matched_all_four_within_10_min)+' of '+n(m.potential_local_hours)+' possible hours contain all four locations within 10 minutes; none is matched within 5 minutes. Temperature units are nominal, sensor accuracy and siting unverified. No raw data are republished.</p>',
 '   '+table('Observed Elm station minus Gum station (nominal °C); not a species effect.',['Period','Hours','Days','Hourly median','Median of daily medians'],observationRows),
 '   <p><b>Planning implication:</b> measure local canopy and exposure before calibrating species. These are location contrasts, not causal species cooling or model validation. The 2021 place audit supplies dated shade photographs, but precise photo locations and historical geometry are not verified, so no shadow score is reported.</p>',
 '   '+links(link(m.source,'City readings archive'),link(m.reference,'Device reference list'),link(repo+observationBranch+'/docs/ARGYLE_OBSERVATIONAL_CONTEXT.md','Method and evidence limits'),link(repo+observationBranch+'/docs/argyle-microclimate-summary.json','All station-pair aggregates')),
 '  </article>',
 ' </div>',
 ' <div class="research-foot"><b>Planning rule.</b> Use the simulations to compare layouts, not approve planting or promise measured benefits. '+link(repo+policyCommit+'/docs/THERMAL_DECISION_EVIDENCE.md','See how these findings changed the decision interface')+'. <a href="#twin" data-open-task="planting">Open planting planner</a> · <a href="#plans">Compare shade plans</a>.</div>',
 '</section>'
 ].join('\n')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=new URL('../',import.meta.url),path=new URL('index.html',root),html=readFileSync(path,'utf8')
 const start='<!-- BEGIN GENERATED RESEARCH EVIDENCE -->',end='<!-- END GENERATED RESEARCH EVIDENCE -->'
 const a=html.indexOf(start),b=html.indexOf(end)
 if(a===-1||b<=a)throw Error('Evidence marker missing')
 const updated=html.slice(0,a+start.length)+'\n'+renderResearchEvidence(root)+'\n'+html.slice(b)
 if(process.argv.includes('--write'))writeFileSync(path,updated)
 else if(updated!==html)throw Error('Evidence is stale; rerun with --write')
}
