import {test,expect} from '@playwright/test'

test('Carlton street details are sourced and remain separate from analytical views',async({page})=>{
 await page.goto('/')
 await expect(page.locator('#scene')).toHaveAttribute('data-street-footpaths','224',{timeout:20000})
 await expect(page.locator('#scene')).toHaveAttribute('data-street-piazza','true')
 await expect(page.locator('#scene')).toHaveAttribute('data-street-trees','685')
 expect(Number(await page.locator('#scene').getAttribute('data-street-facade-triangles'))).toBeGreaterThan(1000)
 await page.getByRole('button',{name:'Street',exact:true}).click()
 await expect(page.locator('#scene')).toHaveAttribute('data-camera','street')
 await expect(page.locator('#scene canvas')).toBeVisible()
 await page.getByRole('button',{name:'Lygon',exact:true}).click()
 await expect(page.locator('#scene')).toHaveAttribute('data-camera','lygon')
 await page.getByRole('button',{name:'Analysis grid',exact:true}).click()
 await expect(page.getByRole('button',{name:'Lygon',exact:true})).toBeHidden()
 await expect(page.locator('#scene')).toHaveAttribute('data-camera','orbit')
})

test('Lygon camera stays usable at phone width',async({page})=>{
 await page.setViewportSize({width:390,height:744})
 await page.goto('/')
 await page.getByRole('button',{name:'Lygon',exact:true}).click()
 await expect(page.locator('#scene canvas')).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
 await expect(page.getByRole('button',{name:'Lygon',exact:true})).toHaveAttribute('aria-pressed','true')
})
