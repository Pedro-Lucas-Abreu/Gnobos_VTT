// Run while Vite dev server is active: node apps/web/src/features/maps/preview-test.mjs
import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {readFile} from "node:fs/promises";
const base=process.env.MAP_PREVIEW_URL??"http://127.0.0.1:5173/src/features/maps/preview.html";
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",dialog=>dialog.accept());
 await page.goto(base);await page.getByRole("heading",{name:"Ferramentas"}).waitFor();
 const canvas=page.getByTestId("map-canvas");
 const count=async kind=>Number(await page.getByTestId(`map-${kind}-count`).innerText());
 const cell=async (x,y,docWidth=832,docHeight=544,size=32,ox=0,oy=0)=>{
   const r=await canvas.boundingBox();return {x:r.x+(ox+(x+.5)*size)/docWidth*r.width,y:r.y+(oy+(y+.5)*size)/docHeight*r.height};
 };
 const click=async(x,y,...opts)=>{const p=await cell(x,y,...opts);await page.mouse.click(p.x,p.y);};
 async function drag(a,b){const x=await cell(...a),y=await cell(...b);await page.mouse.move(x.x,x.y);await page.mouse.down();await page.mouse.move(y.x,y.y,{steps:4});await page.mouse.up();}
 const beforeMove=await count("move"),beforeSight=await count("sight");
 await page.getByTestId("layer-1").click();await drag([3,2],[6,2]);
 assert.equal(await count("move"),beforeMove+4);assert.equal(await count("sight"),beforeSight);
 await page.getByRole("button",{name:"Desfazer"}).click();assert.equal(await count("move"),beforeMove);
 await page.getByRole("button",{name:"Refazer"}).click();assert.equal(await count("move"),beforeMove+4);
 await page.getByTestId("tool-rectangle").click();await page.getByTestId("layer-2").click();await drag([3,2],[6,2]);
 assert.equal(await count("sight"),beforeSight+4);
 await page.getByTestId("tool-erase").click();await page.getByTestId("layer-1").click();await drag([3,2],[6,2]);
 assert.equal(await count("move"),beforeMove);assert.equal(await count("sight"),beforeSight+4);
 await page.getByTestId("tool-test").click();await click(6,14);
 await page.waitForFunction(()=>document.querySelector('[data-testid="map-avatar"]')?.getAttribute("data-position")==="6,14");
 await click(0,0);assert.match(await page.getByRole("status").innerText(),/bloqueado/);
 await page.getByTestId("tool-fill").click();await page.getByTestId("layer-1").click();await click(3,2);assert.ok(await count("move")>beforeMove);await page.getByRole("button",{name:"Desfazer"}).click();assert.equal(await count("move"),beforeMove);
 // Save the edited document and reload it in a fresh page.
 const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Salvar projeto"}).click()]);
 const saved=await readFile(await download.path());const json=JSON.parse(saved.toString());assert.equal(json.schemaVersion,1);
 await page.getByRole("button",{name:"Mapa de exemplo"}).click();
 await page.getByTestId("map-json-input").setInputFiles({name:"test.gnobos-map.json",mimeType:"application/json",buffer:saved});
 await page.waitForFunction(n=>Number(document.querySelector('[data-testid="map-sight-count"]')?.textContent)===n,beforeSight+4);
 // Import a genuine PNG generated from an original solid-color fixture.
 const png=Buffer.from(await page.evaluate(()=>{const c=document.createElement("canvas");c.width=320;c.height=240;const ctx=c.getContext("2d");ctx.fillStyle="#76906c";ctx.fillRect(0,0,320,240);return c.toDataURL("image/png").split(",")[1];}),"base64");
 await page.getByTestId("map-image-input").setInputFiles({name:"campo.png",mimeType:"image/png",buffer:png});
 await page.waitForFunction(()=>document.querySelector('[data-testid="map-dimensions"]')?.textContent?.includes("10 × 7"));
 assert.equal(await count("move"),0);
 for(const [mime,name] of [["image/jpeg","campo-jpg.jpg"],["image/webp","campo-webp.webp"]]){
   const data=await page.evaluate(m=>{const canvas=document.createElement("canvas");canvas.width=320;canvas.height=240;const ctx=canvas.getContext("2d");ctx.fillStyle="#76906c";ctx.fillRect(0,0,320,240);return canvas.toDataURL(m).split(",")[1];},mime);
   await page.getByTestId("map-image-input").setInputFiles({name,mimeType:mime,buffer:Buffer.from(data,"base64")});
   await page.waitForFunction(title=>document.querySelector(".map-stage-bar strong")?.textContent===title,name.replace(/\.[^.]+$/,""));
   assert.match(await page.getByTestId("map-dimensions").innerText(),/10 × 7/);
 }
 const [rasterDownload]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Salvar projeto"}).click()]);
 const rasterSaved=await readFile(await rasterDownload.path());assert.equal(JSON.parse(rasterSaved.toString()).image.mime,"image/webp");
 await page.getByRole("button",{name:"Mapa de exemplo"}).click();
 await page.getByTestId("map-json-input").setInputFiles({name:"raster.gnobos-map.json",mimeType:"application/json",buffer:rasterSaved});
 await page.waitForFunction(()=>document.querySelector('[data-testid="map-dimensions"]')?.textContent?.includes("10 × 7"));
 await page.getByLabel("Tamanho da célula (px)").fill("40");await page.getByLabel("Origem X").fill("8");
 await page.getByRole("button",{name:"Aplicar grade"}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid="map-dimensions"]')?.textContent?.includes("7 × 6"));
 await page.getByRole("button",{name:"Desfazer"}).click();
 assert.match(await page.getByTestId("map-dimensions").innerText(),/10 × 7/);
 await page.getByTestId("map-image-input").setInputFiles({name:"bad.png",mimeType:"image/png",buffer:Buffer.from("this is not an image")});
 await page.getByRole("status").filter({hasText:"formato real"}).waitFor();
 assert.match(await page.getByTestId("map-dimensions").innerText(),/10 × 7/);
 await page.getByRole("button",{name:"Mapa de exemplo"}).click();await page.getByTestId("tool-rectangle").click();
 if(process.env.MAP_SCREENSHOT)await page.screenshot({path:process.env.MAP_SCREENSHOT});
 assert.deepEqual(errors,[]);
 console.log("PASS: editor mouse drag, independent masks, undo/redo, route, JSON save/restore, PNG import, grid alignment and rejection; no page errors.");
}finally{await browser.close();}
