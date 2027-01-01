import {defineConfig} from '@playwright/test'
export default defineConfig({
 // SwiftShader renders on the runner's CPU. Keep one browser worker in CI
 // and await actual readiness rather than racing concurrent WebGL contexts.
 testDir:'e2e',timeout:120000,expect:{timeout:20000},workers:process.env.CI?1:undefined,
 use:{baseURL:'http://127.0.0.1:4173',viewport:{width:1440,height:960},
 launchOptions:{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}},
 webServer:[
  {command:'python3 -m http.server 4173 --bind 127.0.0.1 --directory dist',url:'http://127.0.0.1:4173',reuseExistingServer:!process.env.CI},
  ...(process.env.CI && process.env.ECO_URL==='http://127.0.0.1:4174'?[{command:'python3 eco/serve.py --port 4174',url:'http://127.0.0.1:4174/api/capabilities',timeout:120000,reuseExistingServer:false}]:[])
 ]
})
