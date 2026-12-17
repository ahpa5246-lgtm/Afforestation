import { test, expect } from '@playwright/test'

test('judge can reproduce both water scenarios without opening the 3D renderer',async({page})=>{
 await page.goto('/#plans')
 await expect(page.locator('#bars')).toContainText('500 m²')
 const note=page.locator('#same-profile-note')
 await expect(note).toContainText('460 m² uniform vs 460 m² shade-aware')
 await page.getByLabel('Irrigation cap').fill('350')
 await expect(note).toBeHidden()
 await expect(page.getByRole('button',{name:'Download GeoJSON'})).toBeDisabled()
 await page.getByRole('button',{name:'Run comparison'}).click()
 await expect(page.locator('#bars')).toContainText('208 m²')
 await expect(page.locator('#strategy-table')).toContainText('335 L')
 await expect(note).toContainText('168 m² uniform vs 204 m² shade-aware')
 await page.getByLabel('Irrigation cap').fill('0')
 await page.getByRole('button',{name:'Run comparison'}).click()
 await expect(page.locator('#strategy-table')).not.toContainText('335 L')
 await expect(note).toBeHidden()
})
