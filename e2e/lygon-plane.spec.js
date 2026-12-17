import {test,expect} from '@playwright/test'

test('inspect the rooted London plane from three directions and without its leaves',async({page})=>{
 test.setTimeout(115000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text())})
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.goto('/?tree-study=1#twin')
 const scene=page.locator('#scene')
 await expect(scene).toHaveAttribute('data-plane-specimen','1023114',{timeout:65000})
 await page.locator('#lygon').click()
 const canvas=scene.locator('canvas')
 const out=process.env.VQ_CAPTURES
 if(out)await page.screenshot({path:out+'/01-Lygon-Plane.png'})
 for(const [angle,foliage] of [['front',true],['side',true],['back',true],['front',false]]){
  const frame=Number(await scene.getAttribute('data-frames'))
  await scene.evaluate((el,detail)=>el.dispatchEvent(new CustomEvent('plane-study',{detail})),{angle,foliage})
  await expect(scene).toHaveAttribute('data-tree-study',angle+(foliage?'-foliage':'-branches'))
  await expect.poll(async()=>Number(await scene.getAttribute('data-frames')),{timeout:12000}).toBeGreaterThan(frame)
  if(out)await page.screenshot({path:out+'/'+angle+(foliage?'-foliage':'-branches')+'.png'})
 }
 await page.locator('#lygon').click()
 await expect(scene).not.toHaveAttribute('data-tree-study',/./)
 await page.getByRole('button',{name:'Scene layers'}).click()
 await page.getByRole('checkbox',{name:'Painted materials'}).uncheck()
 await expect(scene).toHaveAttribute('data-plane-specimen','')
 await expect(canvas).toBeVisible()
 expect(errors).toEqual([])
})
