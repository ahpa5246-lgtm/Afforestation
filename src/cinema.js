// Optional display-only postprocessing. Survey comparison remains ungraded.
const grades=Object.freeze({survey:0,golden:1,blueprint:2})
export function displayGrade(name,analyticalOverlay=false){
 return analyticalOverlay?0:Object.hasOwn(grades,name)?grades[name]:0
}
export function installCinema(C,scene){
 const settings={grade:0}
 const stage=scene.postProcessStages.add(new C.PostProcessStage({
  name:'verdantiq-presentation',
  uniforms:{grade:()=>settings.grade},
  fragmentShader:`
   uniform sampler2D colorTexture;
   uniform sampler2D depthTexture;
   uniform float grade;
   in vec2 v_textureCoordinates;
   void main() {
    vec2 uv=v_textureCoordinates;
    vec4 original=texture(colorTexture,uv);
    vec3 c=original.rgb;
    float luma=dot(c,vec3(.2126,.7152,.0722));
    float vignette=smoothstep(.46,.78,length(uv-.5));
    float depth=czm_readDepth(depthTexture,uv);
    float hasMesh=step(.00001,depth)*step(depth,.99999);
    if (grade < 1.5) {
     c=mix(vec3(luma), c, 1.22);
     c=pow(max(vec3(0.),c),vec3(.93,.98,1.09))*vec3(1.06,1.02,.97);
     // Mild atmospheric perspective and a broad highlight glow, no invented geometry.
     float h=smoothstep(.18,.90,uv.y)*.16;
     c=mix(c,vec3(.72,.54,.39),h*hasMesh);
     c+=vec3(.16,.09,.035)*smoothstep(.60,.98,luma);
     c*=1.-.12*vignette;
    } else {
     vec3 base=vec3(.025,.087,.14);
     c=mix(base,vec3(.42,.89,1.),smoothstep(.10,.82,luma));
     c+=vec3(.03,.13,.14)*smoothstep(.15,.88,uv.y);
     c*=1.-.18*vignette;
    }
    out_FragColor=vec4(clamp(c,0.,1.),original.a);
   }
  `,
 }))
 stage.enabled=false
 return {
  apply(name,overlay){
   settings.grade=displayGrade(name,overlay);stage.enabled=settings.grade!==0
   scene.requestRender();return stage.enabled
  },
 }
}
