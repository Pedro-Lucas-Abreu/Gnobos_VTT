// Run against standalone production preview or Vite dev server.
import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const url=process.env.MAP_PREVIEW_URL??"http://127.0.0.1:5173/src/features/maps/preview.html";
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto(url);await page.getByRole("heading",{name:"Ferramentas"}).waitFor();
 const image=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=320;c.height=224;const ctx=c.getContext("2d");ctx.fillStyle="#62765d";ctx.fillRect(0,0,320,224);return c.toDataURL("image/png").split(",")[1];});
 const fixture={format:0.3,resolution:{map_origin:{x:10,y:20},map_size:{x:10,y:7},pixels_per_grid:32},image,line_of_sight:[[{x:15,y:20},{x:15,y:27}]],portals:[]};
 const upload=async(value,name="bosque.dd2vtt")=>page.getByTestId("map-uvtt-input").setInputFiles({name,mimeType:"application/json",buffer:Buffer.from(JSON.stringify(value))});
 await upload(fixture);
 await page.waitForFunction(()=>document.querySelector('[data-testid="map-dimensions"]')?.textContent?.includes("10 × 7"));
 const count=()=>page.getByTestId("map-move-count").innerText();
 assert.equal(await count(),"7");
 await page.getByTestId("tool-test").click();
 const canvas=page.getByTestId("map-canvas");
 const click=async(x,y)=>{const r=await canvas.boundingBox();await page.mouse.click(r.x+x*r.width/320,r.y+y*r.height/224);};
 await click(7.5*32,3.5*32);
 assert.match(await page.getByRole("status").innerText(),/bloqueado ou inacessível/);
 await upload({...fixture,image:"invalid"});
 await page.getByRole("status").filter({hasText:/inválida/}).waitFor();
 assert.equal(await count(),"7");
 const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Salvar projeto"}).click()]);
 const saved=await readFile(await download.path());
 assert.equal(JSON.parse(saved.toString()).grid.cells.filter(x=>x===3).length,7);
 await page.getByRole("button",{name:"Alinhar com o mouse"}).click();
 await click(8,8);await click(48,8);
 await page.waitForFunction(()=>document.querySelector('[data-testid="map-dimensions"]')?.textContent?.includes("40px"));
 assert.equal(await count(),"0");
 await page.getByRole("button",{name:"Desfazer"}).click();
 assert.equal(await count(),"7");
 await page.getByTestId("map-json-input").setInputFiles({name:"saved.gnobos-map.json",mimeType:"application/json",buffer:saved});
 await page.getByRole("status").filter({hasText:"Mapa carregado"}).waitFor();
 assert.equal(await count(),"7");assert.deepEqual(errors,[]);
 console.log("UVTT preview: import, collision, invalid file, save, visual alignment, undo and restore passed.");
}finally{await browser.close();}
