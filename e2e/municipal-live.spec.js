import {test,expect} from '@playwright/test'
test('official municipal surfaces appear in the command deck',async({page})=>{
 test.skip(process.env.TEST_MUNICIPAL_MESH!=='1','Optional networked smoke: TEST_MUNICIPAL_MESH=1')
 test.setTimeout(120000)
 await page.goto('/')
 await expect.poll(async()=>Number(await page.locator('#photo-scene').getAttribute('data-mesh-tiles')),{timeout:95000}).toBeGreaterThan(0)
 await expect(page.locator('#mesh-state')).toContainText('PHOTOMESH ACTIVE')
 await page.screenshot({path:'test-results/command-deck-live.png',fullPage:true})
 await page.getByRole('button',{name:'Skyline',exact:true}).click()
 await expect(page.getByRole('button',{name:'Skyline',exact:true})).toHaveAttribute('aria-pressed','true')
})
