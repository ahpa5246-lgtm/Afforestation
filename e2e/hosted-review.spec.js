import {test,expect} from '@playwright/test'

const url=process.env.VERDANTIQ_HOSTED_TEST_URL
const password=process.env.VERDANTIQ_REVIEW_PASSWORD
test.skip(!url||!password,'Set a hosted-review URL and corresponding private preview password')
test.setTimeout(420000)

test('normal sign-in form and actual budgeted plan work without holding one long request',async({page})=>{
 await page.goto(url)
 await expect(page.getByRole('heading',{name:'Sign in to VerdantIQ'})).toBeVisible()
 const username=page.getByLabel('Username',{exact:true})
 const pass=page.getByLabel('Review password',{exact:true})
 await username.fill('review')
 await expect(pass).toBeVisible()
 await pass.fill('wrong')
 await page.getByRole('button',{name:'Open VerdantIQ'}).click()
 await expect(page.getByRole('alert')).toContainText('incorrect')
 await expect(username).toHaveValue('review')
 await pass.fill(password)
 await page.getByRole('button',{name:'Open VerdantIQ'}).click()
 await page.getByRole('link',{name:'City workspace',exact:true}).click()
 await page.locator('#inspector-toggle').click()
 await page.locator('[data-task="planting"]').click()
 await page.locator('#heat-budget').fill('2')
 await page.locator('#heat-water').fill('0')
 let polls=0, submissions=0
 await page.route('**/api/jobs/*',async route=>{
  if(++polls===1){await route.fulfill({status:503,contentType:'text/plain',body:'Connection temporarily unavailable'});return}
  await route.continue()
 })
 page.on('request',req=>{if(req.method()==='POST'&&req.url().endsWith('/api/strategy'))submissions++})
 const queued=page.waitForResponse(r=>r.url().endsWith('/api/strategy')&&r.status()===202)
 await page.locator('#heat-run').click()
 const info=await (await queued).json()
 expect(info.state).toBe('running')
 await expect(page.locator('#heat-recommend')).toHaveText('Existing district',{timeout:180000})
 await expect(page.locator('#heat-export')).toBeDisabled()
 expect(polls).toBeGreaterThan(1)
 expect(submissions).toBe(1)
 await expect(page.locator('#heat-status')).toContainText('Zero trees')
})
