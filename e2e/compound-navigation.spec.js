import {test,expect} from '@playwright/test'

test.use({reducedMotion:'reduce'})
test.beforeEach(async({page})=>{
 // These are interface-state tests, independent of successful GPU initialization.
 await page.addInitScript(()=>{
  const native=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,...args){
   return /^webgl/i.test(type)?null:native.call(this,type,...args)
  }
 })
})
test('a delayed weather result does not replace a different map',async({page})=>{
 let arrived,release
 const started=new Promise(r=>arrived=r), held=new Promise(r=>release=r)
 await page.route('**/api/capabilities',route=>route.fulfill({json:{solweig:true,compoundWeather:true}}))
 await page.route('**/api/compound-weather',async route=>{
  arrived();await held
  await route.fulfill({json:{engine:'SOLWEIG',best:'existing',budget:8000,waterAvailable:0,
   points:[[0,0]],result:{existing:{mean:42,above:4,water:0,cost:0,picks:[],grid:[42]}}}})
 })
 await page.goto('/#twin')
 await page.locator('.planting-entry').click()
 await page.locator('#compound-weather > summary').click()
 await page.locator('#compound-run').click()
 await started
 try{
  await page.locator('[data-task="shade"]').click()
  await page.getByLabel('Visible plan').selectOption('baseline')
  await expect(page.locator('#short-mode')).toHaveText('Uniform placement')
 }finally{release()}
 await expect.poll(()=>page.locator('#compound-result').getAttribute('hidden')).toBeNull()
 await expect(page.locator('#short-mode')).toHaveText('Uniform placement')
 await page.locator('[data-task="planting"]').click()
 await expect(page.locator('#compound-result')).toBeVisible()
 await expect(page.locator('#short-mode')).toHaveText('Uniform placement',{timeout:3500})
 await page.locator('#compound-show').click()
 await expect(page.locator('#heat-key')).toBeVisible()
 await expect(page.locator('#short-mode')).toContainText('Compound weather')
})

test('evidence-only and direct seed choices cannot launch a generic sapling simulation',async({page})=>{
 await page.route('**/api/capabilities',route=>route.fulfill({json:{solweig:true,compoundWeather:true}}))
 await page.goto('/#twin')
 await page.locator('.planting-entry').click()
 const details=page.locator('#compound-weather')
 await expect(details).toBeVisible()
 for(const goal of ['air','humidity']){
  await page.locator('#heat-focus').selectOption(goal)
  await expect(details).toBeHidden({timeout:2500})
 }
 await page.locator('#heat-focus').selectOption('heat')
 await page.locator('#heat-stock').selectOption('seed')
 await expect(details).toBeHidden()
 await page.locator('#heat-stock').selectOption('nursery')
 await expect(details).toBeVisible()
})
