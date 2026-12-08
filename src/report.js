import {sitesCSV} from './report-data.js'
import './report.css'

const $=id=>document.getElementById(id)
const NS='http://www.w3.org/2000/svg'
function el(name,value,className){
 const node=document.createElement(name)
 if(value!=null)node.textContent=value
 if(className)node.className=className
 return node
}
function svg(name,attrs={},value){
 const node=document.createElementNS(NS,name)
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v))
 if(value!=null)node.textContent=value
 return node
}
const fixed=n=>Math.round(n*10)/10
function extent(points){
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
 const edge=[Math.min(...xs)-9,Math.min(...zs)-9,Math.max(...xs)+9,Math.max(...zs)+9]
 const w=edge[2]-edge[0],h=edge[3]-edge[1]
 const side=Math.max(w,h)
 return [edge[0]-(side-w)/2,edge[1]-(side-h)/2,side]
}
function outlines(layer,x0,z0,side){
 return layer.map(({rings})=>{
  const outer=rings[0]
  if(outer.every(([x])=>x<x0)||outer.every(([x])=>x>x0+side)||
      outer.every(([,z])=>z<z0)||outer.every(([,z])=>z>z0+side))return ''
  return rings.map(r=>r.map(([x,z],i)=>(i?'L':'M')+fixed(x)+' '+fixed(z)).join('')+'Z').join('')
 }).join('')
}
function plot(m,vals,label,sites,dataset){
 const [x,z,side]=extent(m.points)
 const fig=el('figure',null,'decision-map')
 fig.append(el('figcaption',label))
 const node=svg('svg',{viewBox:`${x} ${z} ${side} ${side}`,role:'img','aria-label':label+' — '+m.legendTitle+' map'})
 node.append(svg('title',{},label),svg('rect',{x,y:z,width:side,height:side,fill:'#edf0e9'}))
 node.append(svg('path',{d:outlines(dataset.roads,x,z,side),fill:'#d2dbdb','fill-rule':'evenodd'}))
 node.append(svg('path',{d:outlines(dataset.buildings,x,z,side),fill:'#9faeb0','fill-rule':'nonzero',stroke:'#6e8387','stroke-width':'.15'}))
 const byBin=m.legend.map(()=>[])
 for(const [[px,pz],i] of m.points.map((p,i)=>[p,i])){
  const bin=vals[i]
  if(!Number.isInteger(bin)||!byBin[bin])continue
  byBin[bin].push('M'+(px-1)+' '+(pz-1)+'h2v2h-2z')
 }
 for(const [i,[color]] of m.legend.entries())if(byBin[i].length)node.append(svg('path',{d:byBin[i].join(''),fill:color}))
 for(const s of sites){
  const g=svg('g');g.append(svg('circle',{cx:s.x,cy:s.z,r:side*.014,fill:'#132a2d',stroke:'#fff','stroke-width':'.65'}))
  g.append(svg('text',{x:s.x,y:s.z+.9,fill:'#fff','font-size':side*.015,'text-anchor':'middle','font-weight':'700'},s.id))
  node.append(g)
 }
 const bar=side>130?20:10, y=z+side-6, sx=x+5
 const scaled=svg('g',{'aria-hidden':'true'})
 scaled.append(svg('rect',{x:sx-2,y:y-4,width:bar+12,height:8,rx:1,fill:'#fff','fill-opacity':'.9'}))
 scaled.append(svg('path',{d:`M${sx} ${y}h${bar}`,stroke:'#122734','stroke-width':'1'}))
 scaled.append(svg('text',{x:sx+bar+2,y:y+1.15,fill:'#122734','font-size':'3'},bar+' m'))
 scaled.append(svg('rect',{x:x+side-12,y:z+3,width:8,height:12,rx:1,fill:'#fff','fill-opacity':'.9'}))
 scaled.append(svg('text',{x:x+side-8,y:z+8,fill:'#122734','font-size':'4','text-anchor':'middle'},'N'))
 scaled.append(svg('path',{d:`M${x+side-8} ${z+9}l-1.5 3h3z`,fill:'#122734'}))
 node.append(scaled)
 fig.append(node);return fig
}
function table(columns,rows,caption){
 const node=el('table',null,'decision-table')
 node.append(el('caption',caption))
 const head=el('thead'),row=el('tr')
 for(const v of columns){const c=el('th',v);c.scope='col';row.append(c)}
 head.append(row);node.append(head)
 const body=el('tbody')
 for(const r of rows){
  const tr=el('tr')
  for(const [i,v] of r.entries()){const cell=el(i?'td':'th',v);if(!i)cell.scope='row';tr.append(cell)}
  body.append(tr)
 }
 node.append(body);return node
}
function bodyOf(d,dataset){
 const sheet=el('div',null,'decision-sheet'), top=el('header',null,'decision-heading')
 top.append(el('span','VERDANTIQ / DECISION REPORT','decision-kicker'),el('span',d.disposition,'decision-tag'),
  el('h2',d.headline,'decision-title'),el('p',d.label+' · '+d.district,'decision-location'))
 const scope=el('div',null,'decision-scope')
 scope.append(el('p',d.scope),el('p','Input snapshot retrieved '+d.snapshot+' · Workspace overlay: '+d.layer))
 if(d.focus)scope.append(el('p','Decision priority: '+d.focus))
 if(d.method)scope.append(el('p',d.method))
 const summary=el('section',null,'decision-lede')
 summary.append(el('h3','Decision summary'),el('p',d.summary),el('p',d.reason,'decision-sub'))
 const cards=el('dl',null,'decision-cards')
 for(const [label,value] of d.cards){const b=el('div');b.append(el('dt',label),el('dd',value));cards.append(b)}
 const maps=el('section',null,'decision-maps'), comparison=el('div',null,'decision-map-pair')
 comparison.append(plot(d.maps,d.maps.before,d.maps.leftLabel,[],dataset),plot(d.maps,d.maps.after,d.maps.rightLabel,d.sites,dataset))
 const legend=el('ul',null,'decision-legend')
 for(const [color,name] of d.maps.legend){
  const li=el('li',name),swatch=el('i');swatch.style.backgroundColor=color;li.prepend(swatch);legend.append(li)
 }
 maps.append(el('h3','Before and after · same map extent'),comparison,el('p',d.maps.legendTitle+(d.sites.length?' · numbered marks: proposed trees':'')+' · map aligned to local north'),legend)
 const action=el('section',null,'decision-actions'),ul=el('ul')
 for(const a of d.actions)ul.append(el('li',a))
 action.append(el('h3','Next checks'),ul)
 const limits=el('section',null,'decision-limits')
 limits.append(el('h3','Limits'),el('p',d.limits))
 const sourceList=el('div',null,'decision-sources')
 sourceList.append(el('strong','Sources: '))
 for(const [i,[label,url]] of d.sources.entries()){if(i)sourceList.append(document.createTextNode(' · '));const a=el('a',label);a.href=url;sourceList.append(a)}
 limits.append(sourceList)
 sheet.append(top,scope,summary,cards,maps,table(d.columns,d.rows,'Model comparison · existing → selected'))
 if(d.detail)sheet.append(el('p',d.detail,'decision-detail'))
 sheet.append(action,limits)
 if(d.sites.length){
  const annex=el('section',null,'decision-annex')
  annex.append(el('h3','Appendix · candidate planting sites'),el('p','Positions use WGS84 longitude and latitude. They are not field survey marks or approved planting sites.'))
  const stock=d.sites.some(s=>s.scientific)
  annex.append(table(['Site','Longitude','Latitude','Crown profile',...(stock?['Species candidate','Stock']:[]),'Cost (AUD)','Irrigation (L/week)'],
   d.sites.map(s=>[s.id,s.lon.toFixed(6),s.lat.toFixed(6),s.profile,...(stock?[s.scientific,s.stock]:[]),s.cost,s.water]),'Numbered sites used by the selected layout'))
  sheet.append(annex)
 }
 return sheet
}
export function setupReport(readReport,getDataset){
 const dialog=$('decision-report'), slot=$('decision-report-content'), open=$('report-open')
 let shown=null, opener=null
 open.addEventListener('click',()=>{
  const report=readReport(),dataset=getDataset()
  if(!report||!dataset)return
  opener=document.activeElement
  slot.replaceChildren(bodyOf(report,dataset))
  dialog.dataset.reportType=report.type;dialog.dataset.reportLayout=report.layout??''
  $('report-sites').hidden=!report.sites.length
  shown=report
  dialog.showModal()
  dialog.scrollTop=0
  $('report-close').focus()
 })
 $('report-close').addEventListener('click',()=>dialog.close())
 dialog.addEventListener('close',()=>{
  if(opener?.getClientRects().length)opener.focus()
 })
 $('report-print').addEventListener('click',()=>window.print())
 $('report-sites').addEventListener('click',()=>{
  if(!shown?.sites.length)return
  const blob=URL.createObjectURL(new Blob([sitesCSV(shown.sites)],{type:'text/csv;charset=utf-8'}))
  const a=el('a');a.href=blob;a.download='verdantiq-'+shown.type+'-sites.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(blob),1000)
 })
}
