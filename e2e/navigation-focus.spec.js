import {test,expect} from '@playwright/test'

test('keyboard navigation keeps the selected route and lands at footway results',async({page})=>{
 await page.goto('/#plans')
 await page.keyboard.press('Tab')
 const skip=page.getByRole('link',{name:'Skip to workspace'})
 await expect(skip).toBeFocused()
 await page.keyboard.press('Enter')
 await expect(page).toHaveURL(/#plans$/)
 await expect(page.locator('#workspace')).toBeFocused()
 const jump=page.getByRole('link',{name:'Jump to shade on footways'})
 await jump.focus()
 await page.keyboard.press('Enter')
 await expect(page).toHaveURL(/#plans$/)
 await expect(page.getByRole('heading',{name:'Shade on mapped footways'})).toBeFocused()
 await expect(page.getByRole('region',{name:'Planting comparison table'})).toHaveAttribute('tabindex','0')
})

test('mobile Briefing exposes clear destinations without horizontal overflow',async({page})=>{
 await page.setViewportSize({width:320,height:720})
 await page.goto('/#overview')
 await page.getByRole('link',{name:/Compare shade/}).click()
 await expect(page.getByRole('heading',{name:/Solar shade comparison/})).toBeVisible()
 await page.getByRole('link',{name:/Jump to shade on footways/}).click()
 await expect(page.getByRole('heading',{name:'Shade on mapped footways'})).toBeInViewport()
 await expect(page).toHaveURL(/#plans$/)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
})

test('returning to Photo applies the displayed camera preset rather than a stale pose',async({page})=>{
 // Stub only the external renderer: assert real controls call its camera API.
 await page.route('**/assets/photomesh-*.js',route=>route.fulfill({contentType:'text/javascript',body:`
 export async function createPhotomesh(node,origin,status){
  status('streaming')
  return {...Object.fromEntries(['setActive','setQuality','setGrade','setAtlasLayer','setLayer','setShade','show','stopTour','overlay','setBasemap','setPlan','setData','setPicks'].map(k=>[k,()=>{}])),
   view(key){node.dataset.verifiedPreset=key}}
 }`}))
 await page.goto('/#twin')
 await page.locator('#visual-mode').click()
 const photo=page.locator('#photo-scene')
 await expect(photo).toHaveAttribute('data-verified-preset','orbit')
 await page.locator('#park').click()
 await expect(photo).toHaveAttribute('data-verified-preset','park')
 await page.locator('#architecture-mode').click()
 await page.locator('#street').click()
 await page.locator('#visual-mode').click()
 await expect(page.locator('#orbit')).toHaveAttribute('aria-pressed','true')
 await expect(photo).toHaveAttribute('data-verified-preset','orbit')
})
