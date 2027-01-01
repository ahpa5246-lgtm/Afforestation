import {test,expect} from '@playwright/test'

test('research evidence is accessible from planning and separates measurement from simulation',async({page})=>{
 await page.goto('/#plans')
 await page.getByRole('link',{name:'Research evidence',exact:true}).click()
 await expect(page).toHaveURL(/#evidence$/)
 const panel=page.locator('#research-evidence')
 await expect(panel).toBeVisible()
 await expect(panel.getByRole('heading',{name:'Research evidence',exact:true})).toBeVisible()
 for(const s of ['42,344','184','0.471°C','43','not measured cooling','not a reproduction of TreePlanter','Gothenburg, not Carlton','670','4,781','not causal species cooling or model validation']){
  await expect(panel).toContainText(s)
 }
 await expect(panel.locator('a[href*="e7e5f9197c8fece8e402d69d06cd2147d691a070"]')).toHaveCount(2)
 await expect(panel.getByRole('link',{name:'All derived results'})).toHaveAttribute('href',/c718a2dcd56d07d9bd5d6775018dc4bb74c9fa4b/)
 await panel.getByRole('link',{name:'Open planting planner'}).click()
 await expect(page.locator('#env-thermal')).toBeVisible()
 await page.locator('#env-thermal').getByRole('link',{name:'Research evidence',exact:true}).click()
 await expect(panel).toBeVisible()
})
test('research evidence remains readable within a phone-width viewport',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await page.goto('/#evidence')
 const panel=page.locator('#research-evidence')
 await expect(panel).toBeVisible()
 expect(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1)).toBeTruthy()
 await expect(panel.getByRole('heading',{name:'Independent field-fixture replay'})).toBeVisible()
})
