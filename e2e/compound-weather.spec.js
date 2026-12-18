import {test,expect} from '@playwright/test'
const server=process.env.ECO_URL
test.skip(!server,'Use the hosted SOLWEIG test service')
test.use({reducedMotion:'reduce'})
test.setTimeout(155000)

test('joint weather controls change real UTCI maps and irrigation limits, without a fire prediction',async({page})=>{
 await page.goto(new URL('#twin',server).href)
 await page.locator('.planting-entry').click()
 await page.locator('#compound-weather summary').click()
 const submit=async()=>{
  const response=page.waitForResponse(r=>r.url().endsWith('/api/compound-weather')&&r.request().method()==='POST',{timeout:60000})
  await page.locator('#compound-run').click()
  const r=await response
  expect(r.ok()).toBeTruthy()
  await expect(page.locator('#compound-result')).toBeVisible({timeout:25000})
  return r.json()
 }
 const baseline=await submit()
 expect(baseline.settings).toEqual({air:34,rh:32,wind:2.5,irrigationLoss:0})
 await page.locator('#compound-hot').click()
 await expect(page.locator('#compound-wind-value')).toHaveText('11 m/s')
 await expect(page.locator('#compound-result')).toBeHidden()
 await expect(page.locator('#compound-readout')).toContainText('360 L/week')
 const hot=await submit()
 expect(hot.settings).toEqual({air:41,rh:14,wind:11,irrigationLoss:60})
 expect(hot.waterAvailable).toBe(360)
 expect(hot.result.existing.grid).not.toEqual(baseline.result.existing.grid)
 expect(hot.vpd).toBeGreaterThan(baseline.vpd)
 expect(Object.values(hot.result).every(r=>r.water<=360&&r.cost<=8000)).toBeTruthy()
 await expect(page.locator('#heat-map-title')).toContainText('COMPOUND WEATHER')
 await expect(page.locator('#compound-benefit')).toContainText('UTCI')
 await expect(page.locator('#compound-weather')).toContainText('No ignition, flood or fire-danger prediction.')
 // With no irrigation the heat overlay stays, but new tree geometry must disappear.
 await page.locator('#compound-loss').focus()
 await page.keyboard.press('End')
 const zero=await submit()
 expect(zero.waterAvailable).toBe(0)
 expect(zero.best).toBe('existing')
 expect(Object.keys(zero.result)).toEqual(['existing'])
 await expect(page.locator('#scene')).toHaveAttribute('data-proposed-sites','[]')
 await expect(page.locator('#heat-key')).toBeVisible()
})
