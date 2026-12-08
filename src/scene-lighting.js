// Presentation light only. Keep Map, eye-level views, survey, and thermal overlays unchanged.
export function cityFill({architecture,holographic,analytical,camera}){
 if(!architecture||holographic)return 2.45
 return camera==='orbit'&&!analytical?2.32:1.68
}
