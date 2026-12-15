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
 await page.goto('/#twin')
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
 await expect(page.locator('#env-feed-tag')).toHaveText('NO MUNICIPAL SENSOR DATA')
 await expect(page.locator('#env-air')).toHaveText('No sensor value')
 await page.locator('#inspector-toggle').click()
 await page.locator('[data-task="planting"]').click()
 await expect(page.locator('#env-weather')).toBeHidden()
 await expect(page.locator('#heat-forcing')).toContainText('Preset, not current weather')
})


test('regional model, measured station and modeled weather retain independent labels and values',async({page})=>{
 const at='2026-12-05T08:00:00+00:00'
 let failed=false
 await page.route('**/api/capabilities',r=>r.fulfill({json:{solweig:true,observations:true,regionalAir:true}}))
 await page.route('**/api/environment',r=>r.fulfill({json:{
  air:{state:'stale',pm25:7,at,name:'Swanston Street',coordinates:[144.9678,-37.8184]},
  weather:{kind:'model',source:failed?'met-no':'open-meteo',state:'recent',at,temp:20.5,rh:51,wind:0},
  regionalAir:failed?{state:'unavailable',feedError:true}:{kind:'model',state:'recent',at,pm25:0,pm10:14.9,gridKm:45}
 }}))
 await page.goto('/#twin')
 await page.locator('#dock-observe').click()
 await expect(page.locator('#env-air')).toHaveText('7 · archived reading')
 await expect(page.locator('#env-air-meta')).toContainText('from Argyle Square')
 await expect(page.locator('#env-weather-title')).toHaveText('Weather model · Open-Meteo')
 await expect(page.locator('#env-bom-meta')).toContainText('model estimate, not a sensor')
 await expect(page.locator('#env-cams')).toHaveText('PM₂.₅ 0 · PM₁₀ 14.9 μg/m³')
 await expect(page.locator('#env-cams-meta')).toContainText('≈45 km grid')
 await expect(page.locator('#env-model-credit')).toContainText('CC BY 4.0')
 failed=true
 await page.locator('#inspector-close').click()
 await page.locator('#dock-observe').click()
 await expect(page.locator('#env-cams')).toHaveText('Regional model unavailable')
 await expect(page.locator('#env-weather-title')).toHaveText('Weather forecast · MET Norway')
 await expect(page.locator('#env-met-credit')).toBeVisible()
 await expect(page.locator('#env-air')).toHaveText('7 · archived reading')
})
