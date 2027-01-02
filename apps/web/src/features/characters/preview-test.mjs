// Run Vite dev server in apps/web first; set CHROMIUM_PATH if needed.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium} from "@playwright/test";
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
  const page=await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(process.env.CHAR_PREVIEW_URL??"http://127.0.0.1:5191/src/features/characters/preview.html");
  await page.getByRole("heading",{name:"Forje seu aventureiro"}).waitFor();
  const canvas=page.getByTestId("char-canvas");
  await page.waitForFunction(()=>document.querySelector('[data-testid="char-canvas"]').getContext("2d").getImageData(0,0,256,256).data.some(n=>n!==0));
  await page.getByLabel("Espécie",{exact:true}).selectOption("elf");
  await page.getByLabel("Arma",{exact:true}).selectOption("staff");
  await page.getByLabel("Movimento").selectOption("idle");
  const download=async()=>{const [d]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Salvar aparência"}).click()]);return await readFile(await d.path());};
  const config=await download(),parsed=JSON.parse(config);
  assert.equal(parsed.species,"elf");assert.equal(parsed.weapon,"staff");
  await page.getByLabel("Espécie",{exact:true}).selectOption("orc");
  await page.getByLabel("Restaurar JSON").setInputFiles({name:"config.json",mimeType:"application/json",buffer:config});
  await page.waitForFunction(()=>[...document.querySelectorAll("label")].find(el=>el.textContent?.startsWith("Espécie"))?.querySelector("select")?.value==="elf");
  const png=Buffer.from(await page.evaluate(()=>{
    const c=document.createElement("canvas");c.width=64;c.height=32;
    const ctx=c.getContext("2d");ctx.fillStyle="#eeaa11";ctx.fillRect(0,0,32,32);ctx.fillStyle="#22cc88";ctx.fillRect(32,0,32,32);
    return c.toDataURL("image/png").split(",")[1];
  }),"base64");
  await page.getByLabel("Carregar PNG").setInputFiles({name:"sprite.png",mimeType:"image/png",buffer:png});
  await page.getByLabel("Formato").selectOption("rows");
  await page.getByLabel("Créditos e licença").fill("Fixture original");
  await page.getByRole("button",{name:"Usar sprite"}).click();
  await page.getByText("Sprite importado ·", {exact:false}).waitFor();
  const imported=JSON.parse(await download());assert.equal(imported.kind,"sprite");
  assert.equal(imported.credits,"Fixture original");assert.equal(imported.clips.south.walk.frames.length,2);
  const apply=page.getByRole("button",{name:"Usar sprite"});
  await page.getByLabel("Carregar PNG").setInputFiles({name:"sprite.png",mimeType:"image/png",buffer:png});
  await apply.waitFor();
  await page.getByLabel("Carregar PNG").setInputFiles({name:"bad.png",mimeType:"image/png",buffer:Buffer.from("not a PNG")});
  await page.getByRole("status").filter({hasText:"PNG"}).waitFor();
  assert.equal(await apply.count(),0,"a failed selection must discard the older pending import");
  assert.equal(JSON.parse(await download()).kind,"sprite");
  if(process.env.CHAR_SCREENSHOT)await page.screenshot({path:process.env.CHAR_SCREENSHOT,fullPage:true});
  assert.deepEqual(errors,[]);
  console.log("PASS: preview, species/equipment, JSON roundtrip, PNG spritesheet, credits, invalid import and no page errors.");
}finally{await browser.close();}
