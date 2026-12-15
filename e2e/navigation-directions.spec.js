import {test,expect} from '@playwright/test'
test.use({reducedMotion:'reduce',viewport:{width:1080,height:840}})
test.setTimeout(125000)
const scene=page=>page.locator('#scene')
async function pos(node){return (await node.getAttribute('data-walk-point')).split(',').map(Number)}
async function head(node){return Number(await node.getAttribute('data-walk-heading'))}
function progress(a,b,h){return (b[0]-a[0])*Math.sin(h)-(b[1]-a[1])*Math.cos(h)}
async function openView(page,name){
 await page.goto('/#twin')
 await expect(scene(page)).toHaveAttribute('data-walk-mode','overview',{timeout:30000})
 await page.getByRole('button',{name,exact:true}).press('Enter')
 await expect(scene(page)).toHaveAttribute('data-camera',name.toLowerCase())
}
async function center(page){
 const box=await scene(page).locator('canvas').boundingBox()
 return [box.x+box.width*.52,box.y+box.height*.55]
}
async function drag(page,dx,dy,button='left'){
 const [x,y]=await center(page)
 await page.mouse.move(x,y);await page.mouse.down({button})
 await page.mouse.move(x+dx,y+dy);await page.mouse.up({button})
}
for(const name of ['Street','Lygon'])test(name+' follows actual facing rather than going backwards',async({page})=>{
 await openView(page,name)
 const n=scene(page), a=await pos(n),h=await head(n)
 await drag(page,0,27)
 const b=await pos(n)
 expect(progress(a,b,h)).toBeGreaterThan(.5)
 expect(await head(n)).toBe(h)
 await drag(page,0,-25)
 expect(progress(b,await pos(n),h)).toBeLessThan(-.5)
 await page.keyboard.press('ArrowUp')
 expect(progress(a,await pos(n),h)).toBeGreaterThan(.5)
})
test('right drag, Shift drag and a trackpad-style sideways scroll turn without walking',async({page})=>{
 await openView(page,'Street')
 const n=scene(page),a=await pos(n),h=await head(n)
 await drag(page,26,0,'right')
 expect(await head(n)).toBeGreaterThan(h)
 expect(await pos(n)).toEqual(a)
 const rightHead=await head(n)
 await page.keyboard.down('Shift');await drag(page,28,0);await page.keyboard.up('Shift')
 expect(await head(n)).toBeGreaterThan(rightHead)
 const shiftHead=await head(n)
 await page.mouse.wheel(37,2)
 await expect.poll(()=>head(n)).toBeGreaterThan(shiftHead)
 expect(await pos(n)).toEqual(a)
 await page.getByRole('button',{name:'Orbit',exact:true}).press('Enter')
 const orbitHead=await head(n)
 await drag(page,24,0,'right')
 expect(await head(n)).not.toBe(orbitHead)
})
test.describe('touchscreen',()=>{
 test.use({viewport:{width:390,height:744},hasTouch:true,isMobile:true})
 test('two simultaneous touch points turn at street level without walking',async({page})=>{
  await openView(page,'Street')
  const n=scene(page), a=await pos(n),h=await head(n),[x,y]=await center(page)
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-31,y,id:1},{x:x+31,y,id:2}]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-3,y,id:1},{x:x+59,y,id:2}]})
  await expect.poll(()=>head(n)).toBeGreaterThan(h)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  expect(await pos(n)).toEqual(a)
 })
})
