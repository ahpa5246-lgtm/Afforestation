import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const dir='site-captures';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1});
const base='http://127.0.0.1:4173/';
const log=[];
async function capture(name,action){
 try{await action();await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(500);await page.screenshot({path:dir+'/'+name+'.png',fullPage:true,timeout:30000});log.push(name+': captured')}
 catch(e){log.push(name+': '+e.message)}
}
async function go(hash){await page.goto(base+hash,{waitUntil:'domcontentloaded'});await page.waitForTimeout(400)}
async function city(){await page.locator('#loader').waitFor({state:'hidden',timeout:45000});await page.locator('#scene canvas').waitFor({state:'visible',timeout:15000})}
try{
 await capture('01-briefing',async()=>{await go('#overview')});
 await capture('02-city-orbit',async()=>{await go('#twin');await city()});
 await capture('03-city-park',async()=>{await page.locator('#park').click();await page.waitForTimeout(1300)});
 await capture('04-city-map',async()=>{await page.locator('#top').click();await page.waitForTimeout(1300)});
 await capture('05-city-street',async()=>{await page.locator('#street').click();await page.waitForTimeout(1300)});
 await capture('06-analysis-grid',async()=>{await page.locator('#analysis-mode').click();await page.locator('#orbit').click();await city()});
 await capture('07-planting-inspector',async()=>{await page.locator('.planting-entry').click();await page.locator('#decision-inspector').waitFor({state:'visible'})});
 await capture('08-solar-comparison',async()=>{await go('#plans');await page.locator('#run').waitFor({state:'visible'});await page.waitForTimeout(1000)});
 await capture('09-evidence',async()=>{await go('#evidence')});
 await go('#twin');await page.locator('#visual-mode').click();
 try{
  await page.waitForFunction(()=>Number(document.querySelector('#photo-scene').dataset.meshTiles)>0,{},{timeout:85000});
  await page.waitForTimeout(3000);
  for(const grade of ['atlas','terracotta','contrast','survey']){
   await capture('10-photomesh-'+grade,async()=>{await page.locator('#atlas-palette').selectOption(grade);await page.waitForTimeout(1600)})
  }
  await capture('11-photomesh-top',async()=>{await page.locator('#atlas-palette').selectOption('atlas');await page.locator('#top').click();await page.waitForTimeout(2500)});
 }catch(e){log.push('Photomesh: live tiles not verified: '+e.message);await capture('10-photomesh-unavailable',async()=>{})}
 await page.setViewportSize({width:390,height:844});
 await capture('12-mobile-city',async()=>{await go('#twin');await city()});
 await capture('13-mobile-controls',async()=>{await go('#plans')});
}finally{await writeFile(dir+'/capture-status.txt',log.join('\n'));await browser.close()}
