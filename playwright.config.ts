import {defineConfig} from "@playwright/test";
export default defineConfig({
  testDir:"./tests", use:{baseURL:"http://127.0.0.1:5173",viewport:{width:1440,height:900},launchOptions:{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}},
  webServer:{command:"pnpm dev",url:"http://127.0.0.1:5173",reuseExistingServer:!process.env.CI,timeout:20000}
});
