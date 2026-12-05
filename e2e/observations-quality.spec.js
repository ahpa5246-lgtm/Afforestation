import {test,expect} from '@playwright/test'

test('stale, degraded and missing observations remain separate from simulation controls',async({page})=>{
 const old='2026-11-22T13:59:10+00:00'
 let status='stale', unavailable=false
 await page.route('**/api/capabilities',r=>r.fulfill({json:{solweig:true,observations:true}}))
 await page.route('**/api/environment',r=>r.fulfill({json:{
  air:unavailable?{state:'unavailable',feedError:true}:
   {state:status,pm25:7,at:old,name:'Verified reference station',coordinates:[144.96,-37.82],feedError:status==='recent'},
  weather:{state:'recent',name:'Weather reference station',at:old,temp:18,rh:70,wind:0,feedError:true}
 }}))
 await page.goto('/')
 await page.locator('#dock-observe').click()
 await expect(page.locator('#env-feed-tag')).toHaveText('PM₂.₅ STALE')
 await expect(page.locator('#env-air')).toContainText('archived')
 await expect(page.locator('#env-air-meta')).toContainText('Melbourne time')
 await expect(page.locator('#env-bom-meta')).toContainText('last refresh failed')
 await expect(page.locator('#env-bom')).toContainText('0 km/h')
 // A retained sample can still be recent by age; it must not look like a healthy live feed.
 status='recent'
 await page.locator('#inspector-close').click()
 await page.locator('#dock-observe').click()
 await expect(page.locator('#env-feed-tag')).toHaveText('PM₂.₅ FEED DEGRADED')
 await expect(page.locator('#env-air')).toContainText('last verified')
 await expect(page.locator('#env-alert')).toContainText('latest refresh failed')
 unavailable=true
 await page.locator('#inspector-close').click()
 await page.locator('#dock-observe').click()
 await expect(page.locator('#env-feed-tag')).toHaveText('NO CURRENT AIR DATA')
 await expect(page.locator('#env-air')).toHaveText('No sensor value')
 await page.locator('#inspector-toggle').click()
 await page.locator('[data-task="planting"]').click()
 await expect(page.locator('#env-weather')).toBeHidden()
 await expect(page.locator('#heat-forcing')).toContainText('Preset, not current weather')
})
