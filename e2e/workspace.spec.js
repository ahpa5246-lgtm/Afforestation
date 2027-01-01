import {test,expect} from '@playwright/test'
const online=process.env.ECO_URL

test('existing district is the default, and the static build explains which tools need the review service',async({page})=>{
 await page.goto('/#twin')
 await expect(page.locator('#short-mode')).toHaveText('Existing district')
 await expect(page.locator('#short-results')).toBeHidden()
 await expect(page.locator('#reset-analysis')).toBeHidden()
 await page.locator('#inspector-toggle').click()
 await expect(page.locator('#task-start')).toBeVisible()
 await expect(page.locator('#env-thermal')).toBeHidden()
 await page.locator('[data-task="planting"]').click()
 await expect(page.locator('#task-service')).toContainText('The city and solar shade still work')
 await expect(page.locator('#task-service')).toBeVisible()
 await page.locator('[data-task="shade"]').click()
 await expect(page.locator('#task-service')).toBeHidden()
 await page.getByLabel('Visible plan').selectOption('baseline')
 await expect(page.locator('#short-mode')).toHaveText('Uniform placement')
 await page.locator('#reset-analysis').click()
 await expect(page.locator('#short-mode')).toHaveText('Existing district')
 await expect(page.getByLabel('Visible plan')).toHaveValue('existing')
 await page.locator('#dock-observe').click()
 await page.keyboard.press('Escape')
 await expect(page.locator('#dock-observe')).toBeFocused()
})

test('a completed background analysis does not replace a map that the user has moved on from',async({page})=>{
 test.skip(!online,'Set ECO_URL for the live simulation flow')
 // This workflow checks background-response isolation, not scene animation.
 // Keep the shared 120s deadline and use the real reduced-motion preference.
 await page.emulateMedia({reducedMotion:'reduce'})
 let release, arrive
 const held=new Promise(r=>release=r), seen=new Promise(r=>arrive=r)
 await page.route('**/api/canopy-loss',async route=>{
  const response=await route.fetch()
  arrive()
  await held
  await route.fulfill({response})
 })
 await page.goto(new URL('#twin',online).href)
 await page.locator('#inspector-toggle').click()
 await page.locator('[data-task="loss"]').click()
 await page.locator('#loss-run').click()
 await seen
 await page.locator('[data-task="shade"]').click()
 await page.getByLabel('Visible plan').selectOption('baseline')
 expect(await page.locator('#short-mode').textContent()).toBe('Uniform placement')
 release()
 await expect(page.locator("#loss-status")).toContainText("30% tree-cover loss")
 await page.locator('[data-task="loss"]').click()
 await expect(page.locator('#loss-results')).toBeVisible()
 await expect(page.locator('#heat-key')).toBeHidden()
 await expect(page.locator('#inspector-map-name')).toHaveText('Uniform placement')
 await page.locator('#loss-clear').click()
 await expect(page.locator('#heat-key')).toBeHidden()
 await page.locator('#loss-view').selectOption('delta')
 await expect(page.locator('#heat-key')).toBeVisible()
 await expect(page.locator('#short-mode')).toHaveText('30% tree-cover loss')
 await page.locator('#reset-analysis').click()
 await expect(page.locator('#short-mode')).toHaveText('Existing district')
 await expect(page.locator('#loss-results')).toBeVisible()
 await expect(page.locator('#heat-key')).toBeHidden()
})

test('temporary service failures offer a retry without asking visitors to launch a local server',async({page})=>{
 let attempts=0
 await page.route('**/api/capabilities',route=>{
  attempts++
  return route.fulfill({status:attempts===1?503:200,json:{solweig:attempts!==1}})
 })
 await page.goto('/#twin')
 await page.locator('#inspector-toggle').click()
 await page.locator('[data-task="planting"]').click()
 await expect(page.locator('#task-connection-state')).toHaveText(/did not respond/)
 await expect(page.locator('#task-service')).toBeHidden()
 await page.getByRole('button',{name:'Retry connection'}).click()
 await expect(page.locator('#task-connection')).toBeHidden()
 expect(attempts).toBe(2)
})

test('mobile sketch retries the candidate request and restores focus after locating a site',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 let attempts=0
 await page.route('**/api/heat-preview',route=>{
  attempts++
  return route.fulfill(attempts===1?{status:503,json:{error:'Candidate request failed.'}}:{json:{available:true,sites:[[4,8]],maxTrees:6}})
 })
 await page.goto('/#twin')
 await page.locator('#inspector-toggle').click()
 await page.locator('[data-task="sketch"]').click()
 await expect(page.locator('#sketch-capability')).toHaveText('Candidate request failed.')
 await page.getByRole('button',{name:'Reload candidate sites'}).click()
 await expect(page.locator('#sketch-capability')).toContainText('Neural preview available')
 expect(attempts).toBe(2)
 await page.locator('#sketch-locate').press('Enter')
 await expect(page.locator('#decision-inspector')).toBeHidden()
 await expect(page.locator('#inspector-toggle')).toBeFocused()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
})

test('closing Photomesh settings returns keyboard focus to its Layers tool',async({page})=>{
 await page.goto('/#twin')
 await page.locator('#visual-mode').click()
 const layers=page.getByRole('button',{name:'Scene layers'})
 await layers.click()
 await page.getByRole('button',{name:'Photomesh settings'}).click()
 await expect(page.locator('#inspector-close')).toBeFocused()
 await page.keyboard.press('Escape')
 await expect(layers).toBeFocused()
})

test('editing the sketch while a response is pending prevents the previous overlay and export',async({page})=>{
 let release, entered
 const held=new Promise(resolve=>release=resolve)
 const started=new Promise(resolve=>entered=resolve)
 const result={case:'hot',kind:'neural-preview',picks:[[4,8,0]],delta:[-1],points:[[4,8]],evaluation:{allMae:.1,affectedMae:.2}}
 await page.route('**/api/heat-preview',async route=>{
  if(route.request().method()==='GET')return route.fulfill({json:{available:true,sites:[[4,8]],maxTrees:6}})
  entered()
  await held
  await route.fulfill({json:result}).catch(()=>{})
 })
 await page.goto('/#twin')
 await page.locator('#inspector-toggle').click()
 await page.locator('[data-task="sketch"]').click()
 await page.locator('#sketch-add').click()
 await page.locator('#sketch-preview').click()
 await started
 await page.locator('#sketch-case').selectOption('warm')
 release()
 await expect(page.locator('#sketch-status')).toHaveText('Inputs changed. The previous map no longer applies.')
 await expect(page.locator('#heat-key')).toBeHidden()
 await expect(page.locator('#report-open')).toBeHidden()
 await expect(page.locator('#sketch-show-nn')).toBeDisabled()
})
