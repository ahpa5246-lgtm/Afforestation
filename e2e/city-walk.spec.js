import {test,expect} from '@playwright/test'
test.use({reducedMotion:'reduce'})
test.setTimeout(100000)
const stage=page=>page.locator('#scene')
async function ready(page){
 await page.goto('/#twin')
 await expect(stage(page)).toHaveAttribute('data-walk-mode','overview',{timeout:30000})
 await expect(stage(page)).toHaveAttribute('data-painted-sky','true')
}
async function groundTap(page,click){
 const r=await stage(page).locator('canvas').boundingBox()
 for(const [x,y] of [[.5,.52],[.48,.52],[.49,.58],[.55,.5],[.54,.57]]){
  await click(r.x+x*r.width,r.y+y*r.height)
  if(await stage(page).getAttribute('data-walk-mode')==='street')break
 }
 await expect(stage(page)).toHaveAttribute('data-walk-mode','street')
 await expect(page.getByRole('button',{name:'Street',exact:true})).toHaveAttribute('aria-pressed','true')
}
test('primary input pans overhead, enters the street, walks and leaves analysis intact',async({page})=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await ready(page)
 const node=stage(page), r=await node.locator('canvas').boundingBox(),x=r.x+r.width*.50,y=r.y+r.height*.49
 const image=await node.evaluate(e=>getComputedStyle(e).backgroundImage)
 const art=await page.request.get(new URL(image.match(/url\("?(.*?)"?\)/)[1],page.url()).href)
 expect(art.ok()).toBeTruthy()
 await page.mouse.move(x,y);await page.mouse.down()
 await page.mouse.move(x+21,y+16,{steps:3})
 await expect(node).toHaveAttribute('data-walk-status','dragging')
 await page.mouse.up()
 await expect(node).toHaveAttribute('data-camera','orbit')
 await page.getByRole('button',{name:'Orbit',exact:true}).click()
 await groundTap(page,(xx,yy)=>page.mouse.click(xx,yy))
 const entered=await node.getAttribute('data-walk-point')
 await page.keyboard.press('ArrowUp')
 const keyed=await node.getAttribute('data-walk-point')
 expect(keyed).not.toEqual(entered)
 await page.mouse.move(x,y);await page.mouse.down()
 await page.mouse.move(x,y+42,{steps:4});await page.mouse.up()
 expect(await node.getAttribute('data-walk-point')).not.toEqual(keyed)
 await page.getByRole('button',{name:'Analysis grid',exact:true}).press('Enter')
 await expect(node).toHaveAttribute('data-walk-mode','off')
 await expect(node).toHaveAttribute('data-painted-sky','false')
 expect(errors).toEqual([])
})
test.describe('touch input',()=>{
 test.use({viewport:{width:390,height:744},hasTouch:true,isMobile:true})
 test('one-finger tap enters and moves at street level',async({page})=>{
  await ready(page)
  await groundTap(page,(x,y)=>page.touchscreen.tap(x,y))
  const node=stage(page),r=await node.locator('canvas').boundingBox()
  const first=await node.getAttribute('data-walk-point')
  for(const [x,y] of [[.5,.68],[.48,.67],[.52,.66],[.48,.79],[.5,.72]]){
   await page.touchscreen.tap(r.x+x*r.width,r.y+y*r.height)
   if(await node.getAttribute('data-walk-point')!==first)break
  }
  expect(await node.getAttribute('data-walk-point')).not.toEqual(first)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
 })
})
