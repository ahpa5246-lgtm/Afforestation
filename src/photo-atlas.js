// Presentation-only palette on the original captured mesh. No semantic texture segmentation.
const palettes=Object.freeze({atlas:1,terracotta:2,contrast:3})
export const atlasPalette=name=>Object.hasOwn(palettes,name)?palettes[name]:0
export const atlasShaderText=`
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
 vec3 src=clamp(material.diffuse,0.0,1.0);
 if(u_atlasStyle<0.5){material.diffuse=min(vec3(1.0),src*1.08);return;}
 float l=dot(src,vec3(.2126,.7152,.0722));
 float relief=pow(max(l,.002),.53);
 float green=smoothstep(.015,.12,src.g-max(src.r,src.b));
 float warm=smoothstep(.025,.18,src.r-src.b)*(1.-green);
 vec3 shadow=vec3(.27,.31,.32), light=vec3(.91,.86,.70);
 vec3 foliage=vec3(.17,.37,.12), clay=vec3(.72,.39,.32);
 if(u_atlasStyle>1.5&&u_atlasStyle<2.5){
  shadow=vec3(.28,.23,.23);light=vec3(.98,.84,.68);foliage=vec3(.25,.40,.16);clay=vec3(.79,.31,.24);
 }else if(u_atlasStyle>2.5){
  shadow=vec3(.12,.19,.26);light=vec3(.85,.88,.76);foliage=vec3(.19,.39,.28);clay=vec3(.49,.43,.36);
 }
 vec3 neutral=mix(shadow,light,relief);
 vec3 vegetation=mix(foliage*.5,foliage*1.65,relief);
 vec3 terracotta=mix(clay*.54,clay*1.34,relief);
 vec3 styled=mix(neutral,terracotta,warm*.78);
 styled=mix(styled,vegetation,green*.95);
 // Retain high-frequency source contrast (facades, windows, roofs and captured shadows).
 material.diffuse=clamp(mix(styled,src,.24),0.,1.);
}
`
export function installAtlas(C,viewer,container,origin,dataset){
 const scene=viewer.scene, layers=new Map(), flags={roads:true,canopy:true,trees:false,labels:true}
 let suspended=false
 const color=(hex,alpha=1)=>C.Color.fromCssColorString(hex).withAlpha(alpha)
 const position=([x,z])=>C.Cartesian3.fromDegrees(origin[0]+x/(111320*Math.cos(origin[1]*Math.PI/180)),origin[1]-z/111000)
 function polygonLayer(key,features,hex,alpha){
  if(!features?.length)return
  const instances=[]
  for(const f of features){
   const rings=f.rings?.filter(r=>r.length>=4)
   if(!rings?.length)continue
   const hierarchy=new C.PolygonHierarchy(rings[0].slice(0,-1).map(position),rings.slice(1).map(r=>new C.PolygonHierarchy(r.slice(0,-1).map(position))))
   instances.push(new C.GeometryInstance({geometry:new C.PolygonGeometry({polygonHierarchy:hierarchy,vertexFormat:C.PerInstanceColorAppearance.VERTEX_FORMAT}),attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(color(hex,alpha))}}))
  }
  if(instances.length)layers.set(key,scene.groundPrimitives.add(new C.GroundPrimitive({geometryInstances:instances,appearance:new C.PerInstanceColorAppearance({flat:true,translucent:true}),classificationType:C.ClassificationType.CESIUM_3D_TILE,show:flags[key],allowPicking:false})))
 }
 // Bounded, source-backed overlays only. Never recolor the analysis grid.
 polygonLayer('roads',dataset?.roads,'#74859a',.42)
 polygonLayer('canopy',dataset?.canopy,'#56804d',.38)
 const trees=new C.CustomDataSource('Municipal tree inventory'),labels=new C.CustomDataSource('Atlas place labels')
 viewer.dataSources.add(trees);viewer.dataSources.add(labels)
 layers.set('trees',trees);layers.set('labels',labels)
 for(const t of dataset?.trees??[]){
  const e=trees.entities.add({id:'atlas-tree-'+t.id,name:t.name||'Municipal tree record',position:position(t.p),point:{pixelSize:7,color:color('#d1a171'),outlineColor:color('#25362b'),outlineWidth:1,heightReference:C.HeightReference.CLAMP_TO_3D_TILE,distanceDisplayCondition:new C.DistanceDisplayCondition(0,650)}})
  e.properties={atlasTree:true,treeName:t.name||'Tree record',species:t.species||'Species not recorded',recordId:String(t.id)}
 }
 labels.entities.add({position:C.Cartesian3.fromDegrees(...origin),label:{text:'ARGYLE SQUARE · CARLTON',font:'700 15px sans-serif',showBackground:true,backgroundColor:color('#252e3a',.9),fillColor:color('#fff9ea'),pixelOffset:new C.Cartesian2(0,-22),heightReference:C.HeightReference.CLAMP_TO_3D_TILE,distanceDisplayCondition:new C.DistanceDisplayCondition(100,3500)}})
 function sync(){for(const [key,layer] of layers)layer.show=Boolean(flags[key]&&!suspended);scene.requestRender()}
 sync()
 const handler=new C.ScreenSpaceEventHandler(scene.canvas)
 const emit=(name,detail)=>container.dispatchEvent(new CustomEvent(name,{detail}))
 handler.setInputAction(({position:screen})=>{
  const picked=scene.pick(screen),entity=picked?.id
  if(entity?.properties?.atlasTree?.getValue()){
   const p=entity.properties;emit('atlaspick',p.treeName.getValue()+' · '+p.species.getValue()+' · ID '+p.recordId.getValue());return
  }
  if(!scene.pickPositionSupported)return
  const hit=scene.pickPosition(screen);if(!C.defined(hit))return
  const p=C.Cartographic.fromCartesian(hit)
  emit('atlaspick',C.Math.toDegrees(p.latitude).toFixed(5)+'°, '+C.Math.toDegrees(p.longitude).toFixed(5)+'°')
 },C.ScreenSpaceEventType.LEFT_CLICK)
 let last=-1
 const remove=scene.postRender.addEventListener(()=>{
  const h=Math.round((C.Math.toDegrees(viewer.camera.heading)+360)%360)%360
  if(h===last)return;last=h;emit('atlasbearing',['N','NE','E','SE','S','SW','W','NW'][Math.round(h/45)%8]+' · '+String(h).padStart(3,'0')+'°')
 })
 return {setLayer(k,on){if(Object.hasOwn(flags,k)){flags[k]=Boolean(on);sync()}},suspend(on){suspended=Boolean(on);sync()},destroy(){remove();handler.destroy()}}
}
