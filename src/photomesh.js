import {installCinema} from './cinema.js'
import {installAtlas,atlasPalette,atlasShaderText} from './photo-atlas.js'
// The City of Melbourne publishes these public, WGS84 2020 integrated mesh layers.
const prefix='https://tiles.arcgis.com/tiles/KGdHCCUjGBpOPPac/arcgis/rest/services/'
const layerUrl=s=>prefix+s+'_WGS84/SceneServer/layers/0'
export const meshUrls=['Melb_Uni','CBD'].map(layerUrl)
const skylineUrls=['Southbank','Hoddle'].map(layerUrl)
export const meshProfiles=Object.freeze({
 balanced:Object.freeze({maximumScreenSpaceError:13,dynamicScreenSpaceError:true,resolutionScale:1}),
 detail:Object.freeze({maximumScreenSpaceError:5,dynamicScreenSpaceError:false,resolutionScale:1.22}),
 ultra:Object.freeze({maximumScreenSpaceError:2.8,dynamicScreenSpaceError:false,resolutionScale:1.28})
})
export function getMeshProfile(name){return Object.hasOwn(meshProfiles,name)?meshProfiles[name]:meshProfiles.balanced}
let runtime
function loadEngine(){
 if(globalThis.Cesium)return Promise.resolve(globalThis.Cesium)
 if(!runtime)runtime=new Promise((resolve,reject)=>{
  const base=new URL(import.meta.env.BASE_URL+'runtime/cesium/',location.href).href
  globalThis.CESIUM_BASE_URL=base
  const css=document.createElement('link');css.rel='stylesheet';css.href=base+'Widgets/widgets.css';document.head.append(css)
  const script=document.createElement('script');script.src=base+'Cesium.js';script.onload=()=>globalThis.Cesium?resolve(globalThis.Cesium):reject(Error('Cesium API missing'));script.onerror=()=>reject(Error('Cesium runtime unavailable'))
  document.head.append(script)
 }).catch(e=>{runtime=null;throw e})
 return runtime
}
const cams={
 orbit:{lon:144.9710,lat:-37.8093,height:550,heading:318,pitch:-32},
 top:{lon:144.96576,lat:-37.80315,height:715,heading:0,pitch:-90},
 park:{lon:144.96741,lat:-37.80460,height:130,heading:318,pitch:-29},
 skyline:{lon:144.9775,lat:-37.8235,height:460,heading:308,pitch:-19}
}
export function toLonLat(origin,p){
 const [lon,lat]=origin
 return [lon+p[0]/(111320*Math.cos(lat*Math.PI/180)),lat-p[1]/111000]
}
// Cesium 1.141 does not descend through these layers' empty index-only
// ancestor nodes: they never become visible content and lack a resource base.
// Preload only the bounded index scaffold; preserve all actual municipal geometry.
async function primeEmptyIndex(layer){
 let budget=48
 const root=layer.rootNode
 const visit=async(node)=>{
  if(!node||node.data?.mesh||node.data?.geometryData||!node.data?.children?.length||budget--<=0)return
  if(!node.resource)node._resource=layer.resource.getDerivedResource({url:'nodes/root/'})
  await node._loadChildren()
  for(const child of node.children)await visit(child)
 }
 await visit(root)
}
export async function createPhotomesh(container,origin,onStatus,dataset){
 const C=await loadEngine()
 const viewer=new C.Viewer(container,{
  baseLayer:false,globe:false,sceneModePicker:false,baseLayerPicker:false,
  geocoder:false,homeButton:false,animation:false,timeline:false,fullscreenButton:false,
  navigationHelpButton:false,infoBox:false,selectionIndicator:false,requestRenderMode:false,
  skyAtmosphere:false,skyBox:false,shouldAnimate:false,
 })
 const scene=viewer.scene
 scene.backgroundColor=C.Color.fromCssColorString('#101b2c');if(scene.sun)scene.sun.show=false;if(scene.moon)scene.moon.show=false
 scene.fog.enabled=false
 scene.postProcessStages.fxaa.enabled=true
 const cinema=installCinema(C,scene);let grade='atlas'
 const atlas=installAtlas(C,viewer,container,origin,dataset)
 // Reflectance-independent presentation: texture already includes sunlight.
 // Do not darken it a second time with synthetic scene lighting.
 const captureShader=new C.CustomShader({
  lightingModel:C.LightingModel.UNLIT,
  uniforms:{u_atlasStyle:{type:C.UniformType.FLOAT,value:1}},
  fragmentShaderText:atlasShaderText
 })
 // The texture already contains captured illumination. Keep the viewport
 // legible at any viewer timezone; the simulation clock is independent.
 viewer.clock.currentTime=C.JulianDate.fromIso8601('2026-01-21T04:30:00Z')
 const [lon,lat]=origin
 const up=C.Ellipsoid.WGS84.geodeticSurfaceNormal(C.Cartesian3.fromDegrees(lon,lat),new C.Cartesian3())
 scene.light=new C.DirectionalLight({direction:C.Cartesian3.negate(up,new C.Cartesian3()),intensity:1.7})
 scene.screenSpaceCameraController.minimumZoomDistance=12
 scene.screenSpaceCameraController.maximumZoomDistance=12000
 scene.screenSpaceCameraController.enableCollisionDetection=true
 let quality=matchMedia('(max-width: 700px)').matches?'balanced':'detail'
 function applyQuality(t){
  const q=getMeshProfile(quality);t.maximumScreenSpaceError=q.maximumScreenSpaceError;t.dynamicScreenSpaceError=q.dynamicScreenSpaceError
  t.foveatedScreenSpaceError=quality==='balanced'
 }
 function setQuality(name){
  quality=Object.hasOwn(meshProfiles,name)?name:'balanced'
  viewer.resolutionScale=getMeshProfile(quality).resolutionScale
  container.dataset.detailMode=quality
  for(const t of tilesets)applyQuality(t)
  scene.requestRender()
 }
 let tileCount=0, available=0, errors=0,lastStatus='';const drawn=new WeakSet();const tilesets=[];const flags={shade:false,wireframe:false,pins:true,crowns:false};let overlay,pendingPlan,pendingStudy,drawnPlan,drawnStudy
 
 function report(status){if(status!==lastStatus){lastStatus=status;onStatus(status,{tileCount,available,errors})}container.dataset.meshTiles=String(tileCount)}
 function applyGrade(){
  const style=flags.shade?0:atlasPalette(grade)
  captureShader.setUniform('u_atlasStyle',style)
  scene.backgroundColor=C.Color.fromCssColorString(style===1?'#d7d5c4':style===2?'#e0cdb7':style===3?'#c1c9c4':'#101b2c')
  const film=cinema.apply(grade,flags.shade)
  container.dataset.cinemaGrade=flags.shade?'survey':style||film?grade:'survey'
  atlas.suspend(flags.shade)
  scene.requestRender()
 }
 let tourSerial=0,tourTimer
 function stopTour(){
  tourSerial++;clearTimeout(tourTimer);viewer.camera.cancelFlight()
  container.dataset.tour='off'
 }
 function playTour(){
  stopTour()
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){setView('park',true);container.dispatchEvent(new CustomEvent('tourview',{detail:'park'}));return false}
  const session=tourSerial,steps=['orbit','skyline','park'];let i=0
  container.dataset.tour='on'
  function next(){
   if(session!==tourSerial)return
   const key=steps[i++]
   if(!key){container.dataset.tour='off';container.dispatchEvent(new Event('tourend'));return}
   setView(key,false,2.5);container.dispatchEvent(new CustomEvent('tourview',{detail:key}));tourTimer=setTimeout(next,5500)
  }
  next();return true
 }
 function setView(key,immediate=false,duration=.85){
  if(key==='skyline')for(const url of skylineUrls)loadLayer(url,false)
  const c=cams[key]||cams.orbit
  const opts={destination:C.Cartesian3.fromDegrees(c.lon,c.lat,c.height),orientation:{heading:C.Math.toRadians(c.heading),pitch:C.Math.toRadians(c.pitch),roll:0}}
  if(immediate||matchMedia('(prefers-reduced-motion: reduce)').matches)viewer.camera.setView(opts)
  else viewer.camera.flyTo({...opts,duration})
  scene.requestRender()
 }
 setView('orbit',true)
 let markers,crowns
 function drawShade(){
  if(!flags.shade||!pendingStudy||(drawnPlan===pendingPlan&&drawnStudy===pendingStudy))return
  if(overlay)scene.groundPrimitives.remove(overlay)
  overlay=undefined;drawnPlan=pendingPlan;drawnStudy=pendingStudy
  const groups=[new Map(),new Map()]
  pendingStudy.points.forEach(([x,z],i)=>{
   const k=pendingPlan.covered.has(i)?1:pendingStudy.shaded[i]?0:-1
   if(k<0)return
   const row=groups[k].get(z)??[];row.push(x);groups[k].set(z,row)
  })
  const colors=[C.Color.fromCssColorString('#4f9af8').withAlpha(.48),C.Color.fromCssColorString('#adfa52').withAlpha(.68)]
  const instances=[]
  groups.forEach((rows,k)=>{for(const [z,row] of rows){
   const s=row.sort((a,b)=>a-b)
   for(let i=0;i<s.length;){
    let j=i;while(j+1<s.length&&s[j+1]-s[j]===2)j++
    const [west,north]=toLonLat(origin,[s[i]-1,z-1]),[east,south]=toLonLat(origin,[s[j]+1,z+1])
    instances.push(new C.GeometryInstance({geometry:new C.RectangleGeometry({rectangle:C.Rectangle.fromDegrees(west,south,east,north)}),attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(colors[k])}}))
    i=j+1
   }
  }})
  if(instances.length)overlay=scene.groundPrimitives.add(new C.GroundPrimitive({geometryInstances:instances,appearance:new C.PerInstanceColorAppearance({translucent:true,flat:true}),classificationType:C.ClassificationType.CESIUM_3D_TILE}))
 }
 function setPlan(plan,study){
  pendingPlan=plan;pendingStudy=study
  viewer.entities.removeAll();markers=[];crowns=[]
  plan.picks.forEach((p,i)=>{
   const [lon,lat]=toLonLat(origin,p.p)
   const e=viewer.entities.add({position:C.Cartesian3.fromDegrees(lon,lat),point:{pixelSize:12,color:C.Color.fromCssColorString('#d4ffaa'),outlineColor:C.Color.fromCssColorString('#102620'),outlineWidth:2,heightReference:C.HeightReference.CLAMP_TO_3D_TILE,disableDepthTestDistance:300},label:{text:String(i+1),font:'600 12px sans-serif',pixelOffset:new C.Cartesian2(0,-15),fillColor:C.Color.WHITE,outlineColor:C.Color.BLACK,outlineWidth:3,style:C.LabelStyle.FILL_AND_OUTLINE,heightReference:C.HeightReference.CLAMP_TO_3D_TILE,disableDepthTestDistance:300}})
   e.show=flags.pins;markers.push({lon,lat,e})
   const radius=p.profile.radius,height=p.profile.height
   const preview=viewer.entities.add({
    show:flags.crowns,position:C.Cartesian3.fromDegrees(lon,lat,height*.64),
    ellipsoid:{radii:new C.Cartesian3(radius,radius,height*.36),material:C.Color.fromCssColorString('#7ef7a6').withAlpha(.55),heightReference:C.HeightReference.RELATIVE_TO_3D_TILE,stackPartitions:12,slicePartitions:16}
   })
   crowns.push(preview)
  });drawShade();scene.requestRender()
 }
 scene.postRender.addEventListener(()=>{container.dataset.overlayReady=String(Boolean(flags.shade&&overlay?.ready))})
 const requests=new Map()
 function loadLayer(url,primary){
  if(requests.has(url))return requests.get(url)
  const work=(async()=>{try{
   const p=await C.I3SDataProvider.fromUrl(url,{cesium3dTilesetOptions:{
    maximumScreenSpaceError:getMeshProfile(quality).maximumScreenSpaceError,
    dynamicScreenSpaceError:getMeshProfile(quality).dynamicScreenSpaceError,
    cacheBytes:(primary?142:96)*1024*1024,
    maximumCacheOverflowBytes:56*1024*1024
   }})
   for(const layer of p.layers)await primeEmptyIndex(layer)
   scene.primitives.add(p);available++
   for(const layer of p.layers){
    tilesets.push(layer.tileset);applyQuality(layer.tileset);layer.tileset.customShader=captureShader;layer.tileset.debugWireframe=flags.wireframe
    layer.tileset.tileVisible.addEventListener(tile=>{if(!drawn.has(tile)&&tile.content?.trianglesLength>0&&tile.content.texturesByteLength>0){drawn.add(tile);tileCount++;report('streaming')}})
    layer.tileset.tileFailed.addEventListener(()=>{errors++;if(!tileCount)report('waiting')})
   }
   scene.requestRender()
  }catch(e){errors++;console.warn('Official photomesh service unavailable:',e);if(primary&&!available&&errors>=meshUrls.length)report('unavailable')}})()
  requests.set(url,work);return work
 }
 setQuality(quality)
 const done=meshUrls.map(url=>loadLayer(url,true))
 const deadline=setTimeout(()=>{if(!tileCount)report('unavailable')},40000)
 Promise.allSettled(done).then(()=>{if(!available)clearTimeout(deadline)})
 return {
  view(key,immediate){stopTour();setView(key,immediate)},setPlan,setQuality,playTour,stopTour,
  setGrade(name){grade=name;applyGrade()},setAtlasLayer(k,on){atlas.setLayer(k,on)},
  setLayer(k,on){flags[k]=on
   if(k==='wireframe')for(const t of tilesets)t.debugWireframe=on
   if(k==='pins')for(const m of markers??[])m.e.show=on
   if(k==='crowns')for(const e of crowns??[])e.show=on
   if(k==='shade'){
    applyGrade()
    if(overlay)overlay.show=on
    if(on)drawShade()
   }
   scene.requestRender()
  },
  focus(index){const t=markers?.[index];if(!t)return;stopTour();viewer.camera.flyTo({destination:C.Cartesian3.fromDegrees(t.lon+.00042,t.lat-.00067,126),orientation:{heading:C.Math.toRadians(333),pitch:C.Math.toRadians(-39),roll:0},duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:.7})},
  setActive(on){if(!on)stopTour();viewer.useDefaultRenderLoop=on;if(on){viewer.resize();scene.requestRender()}},
  destroy(){stopTour();clearTimeout(deadline);atlas.destroy();viewer.destroy();captureShader.destroy()},
 }
}
