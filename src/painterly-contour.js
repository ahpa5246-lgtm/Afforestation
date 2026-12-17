// Bevel every corner in object space. Two points keep each original lobe
// legible; no screen filter is used and the contour never gains coverage.
export function softenContour(points,amount=.22){
 const take=(p,q)=>[p[0]+(q[0]-p[0])*amount,p[1]+(q[1]-p[1])*amount]
 return points.flatMap((p,i)=>[
  take(p,points[(i+points.length-1)%points.length]),take(p,points[(i+1)%points.length]),
 ])
}
