const $=id=>document.getElementById(id)
const fmt=value=>value.toLocaleString('en-AU')
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length
function row(id,values){
  const tr=$(id).insertRow()
  for(const v of values) tr.insertCell().textContent=v
  return tr
}
async function load(file){
  const res=await fetch(file+'.json')
  if(!res.ok) throw Error('HTTP '+res.status)
  return res.json()
}
function inventory({labels,rows,fields,modified,license,source}){
  const names=labels.scientific_name
  const label=(r,i)=>labels[fields[i]][r[i]]
  const searches=rows.map(r=>[r[0],...[4,5,6,7].map(i=>label(r,i))].join(' ').toLowerCase())
  for(const p of [...labels.precinct].sort()) $('precinct').add(new Option(p,p))
  $('precinct').value='Carlton'
  const link=(url,title)=>{
    const a=document.createElement('a')
    a.href=url
    a.textContent=title
    return a
  }
  $('credit').replaceChildren(link(source,'City of Melbourne · Trees, with species and dimensions'),
    ' · ',link(license,'CC BY 4.0'),' · Catalogue modified '+modified.slice(0,10)+
    '. Selected fields, coordinates rounded to six decimals. The plot fits the selection and changes scale. Counts describe records, not canopy cover or species suitability.')
  let matches,page
  function paginate(){
    $('records').replaceChildren()
    for(const r of matches.slice(page*20,page*20+20)){
      row('records',[r[0],label(r,5),label(r,4),label(r,10),r[3]??'—',r[2]+', '+r[1]])
    }
    $('page').textContent=matches.length?(page+1)+' / '+Math.ceil(matches.length/20):'No records'
    $('prev').disabled=!page
    $('next').disabled=(page+1)*20>=matches.length
  }
  $('prev').onclick=()=>{page--;paginate()}
  $('next').onclick=()=>{page++;paginate()}
  function draw(){
    const canvas=$('map'),ctx=canvas.getContext('2d')
    const {width:w,height:h}=canvas
    ctx.clearRect(0,0,w,h)
    if(!matches.length) return
    let west=180,east=-180,north=-90,south=90
    for(const [,x,y] of matches){
      west=Math.min(x,west);east=Math.max(x,east)
      north=Math.max(y,north);south=Math.min(y,south)
    }
    const aspect=Math.cos((north+south)*Math.PI/360)
    const scale=Math.min((w-50)/Math.max(.0001,(east-west)*aspect),(h-50)/Math.max(.0001,north-south))
    const radius=matches.length>10000?1.3:matches.length>500?2.5:5
    for(const r of matches){
      ctx.fillStyle=label(r,9)==='Park'?'#e4eea4':'#ffb179'
      ctx.beginPath()
      ctx.arc(w/2+(r[1]-(west+east)/2)*aspect*scale,h/2-(r[2]-(north+south)/2)*scale,radius,0,Math.PI*2)
      ctx.fill()
    }
  }
  function update(){
    const precinct=$('precinct').value, setting=$('setting').value, q=$('query').value.trim().toLowerCase()
    matches=rows.filter((r,i)=>(!precinct||label(r,8)===precinct)&&(!setting||label(r,9)===setting)&&searches[i].includes(q))
    const counts=new Map()
    let missing=0
    for(const r of matches){
      counts.set(names[r[4]],(counts.get(names[r[4]])||0)+1)
      if(r[3]===null) missing++
    }
    const n=matches.length
    $('total').textContent=fmt(n)+' trees'
    $('quality').textContent=n?counts.size+' scientific labels · '+fmt(missing)+' missing diameters':'Try another name or reset the filters.'
    $('ranking').replaceChildren()
    for(const [name,count] of [...counts].sort((a,b)=>b[1]-a[1]).slice(0,5)){
      const div=document.createElement('div'),b=document.createElement('b'),meter=document.createElement('meter')
      b.textContent=fmt(count)+' · '+(100*count/n).toFixed(1)+'%'
      meter.value=count/n
      meter.setAttribute('aria-label',name)
      div.append(b,name,meter)
      $('ranking').append(div)
    }
    page=0
    paginate()
    draw()
    $('download').disabled=!n
  }
  $('download').onclick=()=>{
    const features=matches.map(r=>({type:'Feature',id:r[0],geometry:{type:'Point',coordinates:[r[1],r[2]]},
      properties:Object.fromEntries(fields.slice(3).map((field,i)=>[field,i?label(r,i+3):r[3]]))}))
    const blob=new Blob([JSON.stringify({type:'FeatureCollection',attribution:'City of Melbourne, CC BY 4.0, subset with rounded coordinates',source,license,modified,features})],{type:'application/geo+json'})
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='melbourne-trees.geojson'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  $('reset').onclick=()=>{
    $('precinct').value='Carlton'
    $('query').value=$('setting').value=''
    update()
  }
  $('precinct').onchange=$('setting').onchange=$('query').oninput=update
  update()
}
function trials({trials,evaluation,origin:[lon,lat],snapshot}){
  const titles=['Uniform','Medium only','Single time','Seasonal','Relocated']
  titles.forEach((title,i)=>$('layout').add(new Option(title,i)))
  $('layout').value='3'
  function update(){
    const {plans}=trials.find(t=>t.budget===+$('budget').value&&t.water===+$('water').value)
    const sync=()=>{$('sites').disabled=!plans[+$('layout').value].sites.length}
    $('layout').onchange=sync
    sync()
    $('sites').onclick=()=>{
      const p=plans[+$('layout').value]
      const features=p.sites.map(([x,z,profile])=>({type:'Feature',
        geometry:{type:'Point',coordinates:[lon+x/(111320*Math.cos(lat*Math.PI/180)),lat-z/111000]},
        properties:{profile,field_verified:false}}))
      const data={type:'FeatureCollection',snapshot,layout:p.name,budget_aud:+$('budget').value,
        water_limit_l_week:+$('water').value,cost_aud:p.cost,used_l_week:p.water,
        evaluation_aest:evaluation,added_shade_m2:p.areas,features}
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/geo+json'}))
      a.download='carlton-'+p.name+'.geojson'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }
    $('results').replaceChildren()
    $('times').replaceChildren()
    plans.forEach(({areas,cost,water,sites},i)=>row('results',[titles[i],sites.length,'$'+fmt(cost),water,
      mean(areas).toFixed(1),Math.min(...areas)+'–'+Math.max(...areas)]))
    let wins=0,losses=0
    evaluation.forEach(([date,time],i)=>{
      const areas=plans.map(p=>p.areas[i]),delta=areas[3]-areas[2]
      const stamp=date.slice(5)+' · '+(time===14.5?'14:30':time+':00')
      const tr=row('times',[stamp,...areas,(delta>0?'+':'')+delta])
      if(delta<0){losses++;tr.lastChild.className='loss'}
      if(delta>0) wins++
    })
    $('finding').textContent=plans.every(p=>!p.sites.length)?'No trees fit these limits. Added shade is zero at every test time.':
      'Compared with the single-time plan, the seasonal layout gives more shade at '+wins+' times, less at '+losses+' and the same at '+(evaluation.length-wins-losses)+'.'
  }
  for(const id of ['budget','water']){
    for(const value of new Set(trials.map(t=>t[id]))) $(id).add(new Option(fmt(value),value))
    $(id).onchange=update
  }
  $('budget').value='8000'
  $('water').value='350'
  update()
}
load('trials').then(trials).catch(()=>{$('finding').textContent='Trials unavailable. Reload to retry.'})
load('inventory').then(inventory).catch(()=>{$('total').textContent='Inventory unavailable. Reload to retry.'})
