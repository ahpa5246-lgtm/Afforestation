// Presentation light only. Keep Map, eye-level views, survey, and thermal overlays unchanged.
export function cityFill({architecture,holographic,analytical,camera}){
 if(!architecture||holographic)return 2.45
 return analytical?1.68:camera==='orbit'?2.64:2.04
}
