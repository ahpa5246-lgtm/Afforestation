import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
const server=process.env.ECO_URL
test.skip(!server,'Run against the local Python thermal service.')
test.setTimeout(180000)
test('real strategy and GeoJSON expose baseline and bounded model ranking; zero-threshold fixture remains honest',async({page})=>{
 await page.goto(new URL('#twin',server).href)
 await page.locator('#inspector-toggle').click()
 await page.locator('[data-task="planting"]').click()
 await page.locator('#heat-budget').fill('750')
 await page.locator('#heat-water').fill('110')
 const response=page.waitForResponse(r=>r.url().endsWith('/api/strategy')&&r.request().method()==='POST'&&r.status()===200)
 await page.locator('#heat-run').click()
 const real=await (await response).json()
 expect(real.method).toBe('exhaustive-single-site')
 expect(real.selectionBasis.fieldBenefitEstablished).toBe(false)
 expect(real.best).toBe('exact')
 await expect(page.locator('#heat-result')).toBeVisible({timeout:105000})
 await expect(page.locator('.recommend-card')).toContainText('not approval to plant')
 await expect(page.locator('#heat-why')).toContainText('modelled threshold area decreased')
 await expect(page.locator('#heat-gap')).toContainText('field significance has not been established')
 const download=page.waitForEvent('download')
 await page.locator('#heat-export').click()
 const g=JSON.parse(await readFile(await (await download).path(),'utf8'))
 expect(g.verdantiq.weather.hot.baseline_strong_area_m2).toBe(real.result.existing.cases.hot.above)
 expect(g.verdantiq.weather.hot.mean_utci_change_c).toBe(real.result.exact.heatEvidence.cases.hot.meanChangeC)
 expect(g.verdantiq.selection.planting_approval).toBe(false)
 expect(g.verdantiq.assumptions.cost).toContain('not nursery')
 expect(g.features.length).toBe(1)
 // A controlled response fixture verifies the low-exposure UX; not field input
 // and never substituted for the real simulation above.
 const fixture=structuredClone(real)
 delete fixture.selectionBasis
 fixture.why='Controlled UI fixture: model rank only.'
 for(const [name,row] of Object.entries(fixture.result)){
  delete row.heatEvidence
  for(const c of Object.values(row.cases)){
   c.grid=c.grid.map(()=>name==='existing'?30:29.999)
   c.mean=30;c.above=0;c.severe=0
   delete c.spatial
  }
  row.nonworsening=true
 }
 await page.route('**/api/strategy',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fixture)}))
 await page.locator('#heat-run').click()
 await expect(page.locator('#heat-gap')).toContainText('No baseline area at or above 32°C')
 await expect(page.locator('#heat-gap')).toContainText('0.001°C')
 await expect(page.locator('#heat-why')).toContainText('does not establish a planting benefit')
 await expect(page.locator('#heat-gap')).toContainText('No threshold-area reduction')
})
