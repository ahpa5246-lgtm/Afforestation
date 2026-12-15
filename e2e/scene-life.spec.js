import {test,expect} from '@playwright/test'

test('default Orbit geometry actually animates and the Layers switch freezes it',async({page})=>{
 test.setTimeout(180000)
 await page.setViewportSize({width:820,height:570})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error'&&/shader|webgl|three|GL_INVALID/i.test(e.text()))errors.push(e.text())})
 // Keep the actual WebGL frame readable for assertions in headless Chromium.
 await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,options){
   return get.call(this,type,type==='webgl2'?{...options,preserveDrawingBuffer:true}:options)
  }
 })
 await page.goto('/#twin')
 const scene=page.locator('#scene')
 const capture=()=>scene.locator('canvas').evaluate(el=>el.toDataURL('image/png'))
 await expect(scene).toHaveAttribute('data-camera','orbit')
 await expect(scene).toHaveAttribute('data-scene-motion','animated')
 await expect(scene).toHaveAttribute('data-scenic-embers','210')
 await expect(scene).toHaveAttribute('data-loose-grass','120')
 await expect(scene).toHaveAttribute('data-scenic-birds','35')
 await expect(scene).toHaveAttribute('data-scenic-flocks','5')
 expect(Number(await scene.getAttribute('data-grass-blades'))).toBeGreaterThan(4000)
 const a=await capture()
 await page.waitForTimeout(350)
 expect(await capture()).not.toBe(a)
 await page.getByRole('button',{name:'Scene layers'}).click()
 const toggle=page.getByRole('checkbox',{name:'Landscape motion'})
 await toggle.uncheck()
 await expect(scene).toHaveAttribute('data-scene-motion','still')
 const prev=await scene.getAttribute('data-motion-frames')
 const still=await capture()
 await page.waitForTimeout(300)
 expect(await capture()).toBe(still)
 await expect(scene).toHaveAttribute('data-motion-frames',prev)
 await toggle.check()
 await page.getByRole('button',{name:'Holographic survey'}).click()
 await expect(scene).toHaveAttribute('data-scene-motion','off')
 await page.getByRole('button',{name:'Analysis grid',exact:true}).click()
 await expect(toggle).toBeHidden()
 await expect(scene).toHaveAttribute('data-scene-motion','off')
 expect(errors).toEqual([])
})

test('reduced motion uses still geometry by default on mobile',async({page})=>{
 await page.setViewportSize({width:390,height:744})
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.goto('/#twin')
 await page.getByRole('button',{name:'Street',exact:true}).click()
 const scene=page.locator('#scene')
 await expect(scene).toHaveAttribute('data-scene-motion','still')
 await expect(scene).not.toHaveAttribute('data-motion-frames',/./)
 await page.getByRole('button',{name:'Scene layers'}).click()
 await expect(page.getByRole('checkbox',{name:'Landscape motion'})).not.toBeChecked()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
