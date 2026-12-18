import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'

const server=process.env.ECO_URL
test.skip(!server,'Use the local hosted SOLWEIG service')
test.use({reducedMotion:'reduce'})
test.setTimeout(175000)

test('a map tree opens the same site evidence as its plan and GeoJSON',async({page})=>{
 await page.goto(new URL('#twin',server).href)
 await page.locator('#dock-observe').click()
 await page.getByText('Municipal tree inventory',{exact:true}).click()
 await page.locator('#tree-register-find').fill('1023114')
 await expect(page.locator('#tree-register-records')).toContainText('27 cm')
 await expect(page.locator('#tree-register-records')).toContainText('not a scan')
 await page.getByRole('button',{name:'Locate record'}).click()
 await page.locator('.planting-entry').click()
 await page.locator('#heat-focus').selectOption('drought')
 await page.locator('#heat-water').fill('350')
 await page.locator('#heat-run').click()
 const row=page.locator('#planting-locations li button').first()
 await page.getByText('Proposed locations',{exact:true}).click({timeout:120000})
 await row.click()
 const panel=page.locator('#proposal-site-evidence')
 await expect(panel).toContainText('Historic mapped soil')
 await expect(panel).toContainText('Archived soil samples')
 await expect(panel).toContainText('not individual UTCI')
 await page.locator('#inspector-close').click()
 const canvas=page.locator('#scene canvas')
 const r=await canvas.boundingBox()
 // Locate the selected site sets its crown centre at the centre of the canvas.
 const centre={x:r.x+r.width/2,y:r.y+r.height/2}
 await page.mouse.click(centre.x,centre.y)
 await expect(panel).toBeVisible()
 await expect(panel).toContainText('Site 1')
 const output=page.waitForEvent('download')
 await page.locator('#heat-export').click()
 const doc=JSON.parse(await readFile(await (await output).path(),'utf8'))
 const site=doc.features[0].properties
 await expect(panel).toContainText(site.species_candidate)
 await expect(panel).toContainText(`${site.unique_modeled_shade_m2} m²`)
 expect(site.site_verified).toBe(false)
 expect(site.soil_verified_at_site).toBe(false)
 expect(site.time_to_shade_years).toBe(null)
 expect(site.nearby_named_soil_sample.depths.some(Boolean)).toBeTruthy()
 await page.locator('#planting-stress summary').click()
 await expect(page.locator('#placement-counterfactual')).toContainText('Keeping the selected sites')
 await expect(page.locator('#weather-replan-proof')).toContainText('separate geometric run')
})
