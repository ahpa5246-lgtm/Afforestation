import {test,expect} from '@playwright/test'
test.use({reducedMotion:'reduce'})
test('Lygon and Orbit screenshots from identical camera presets', async ({page},info)=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGLRenderer/i.test(m.text()))errors.push(m.text())})
 await page.goto('/')
 const scene=page.locator('#scene')
 await expect(scene).toHaveAttribute('data-street-furniture','113',{timeout:30000})
 for(const preset of ['Orbit','Lygon']){
  await page.getByRole('button',{name:preset,exact:true}).click()
  await expect(scene).toHaveAttribute('data-camera',preset.toLowerCase())
  await expect(scene.locator('canvas')).toBeVisible()
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
  await scene.locator('canvas').screenshot({path:info.outputPath(preset+'.png')})
 }
 expect(errors).toEqual([])
})
