import {test,expect} from '@playwright/test'
test.use({reducedMotion:'reduce'})

test('Carlton renders its recorded trees in distinct painterly forms from street and park',async({page})=>{
 test.setTimeout(90000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text())})
 await page.goto('/#twin')
 const scene=page.locator('#scene')
 const street=page.locator('#lygon')
 await street.click()
 await expect(scene).toHaveAttribute('data-tree-form-groups','15',{timeout:25000})
 await expect(scene).toHaveAttribute('data-tree-form-matched','634')
 await expect(scene).toHaveAttribute('data-street-trees','655')
 await expect(scene).toHaveAttribute('data-brush-crowns','on')
 await expect(scene.locator('canvas')).toBeVisible()
 const out=process.env.VQ_CAPTURES
 if(out)await page.screenshot({path:out+'/Carlton-Lygon-tree-forms.png'})
 const frames=Number(await scene.getAttribute('data-frames'))
 await page.locator('#park').click()
 await expect(scene).toHaveAttribute('data-camera','park')
 await expect(scene).toHaveAttribute('data-brush-crowns','on')
 await expect.poll(async()=>Number(await scene.getAttribute('data-frames')),{timeout:20000}).toBeGreaterThan(frames)
 if(out)await page.screenshot({path:out+'/Carlton-Argyle-tree-forms.png'})
 expect(errors).toEqual([])
})
