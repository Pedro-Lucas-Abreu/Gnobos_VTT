// With preview Vite server or its static build running, exercise actual browser generation.
import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {readFile} from "node:fs/promises";
const url=process.env.MAP_PREVIEW_URL??"http://127.0.0.1:5173/src/features/maps/preview.html";
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox","--disable-dev-shm-usage"]});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto(url);
 await page.getByRole("button",{name:"Gerar mapa",exact:true}).click();
 const dialog=page.getByRole("dialog");
 await dialog.getByRole("button",{name:"Pequena"}).click();
 await dialog.getByLabel("Semente (reproduzível)").fill("");
 assert.equal(await dialog.getByRole("button",{name:"Usar este mapa"}).isDisabled(),true);
 await dialog.getByLabel("Semente (reproduzível)").fill("gnobos-teste");
 await dialog.getByLabel("Ambiente").selectOption("moss");
 await dialog.getByLabel("Largura do corredor").selectOption("3");
 assert.equal(await dialog.getByTestId("generated-dimensions").innerText(),"30 × 22 células");
 const roomCount=parseInt(await dialog.getByTestId("generated-room-count").innerText());assert.ok(roomCount>=2&&roomCount<=6);
 if(process.env.MAP_GENERATOR_SCREENSHOT)await page.screenshot({path:process.env.MAP_GENERATOR_SCREENSHOT});
 await dialog.getByRole("button",{name:"Usar este mapa"}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid="map-dimensions"]')?.textContent?.startsWith("30 × 22"));
 assert.ok(Number(await page.getByTestId("map-move-count").innerText())>0);
 async function save(){const [dl]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Salvar projeto"}).click()]);const buffer=await readFile(await dl.path());return {buffer,doc:JSON.parse(buffer.toString())};}
 const first=await save();
 assert.equal(first.doc.generation.seed,"gnobos-teste");assert.equal(first.doc.generation.corridorWidth,3);assert.equal(first.doc.image.kind,"raster");assert.equal(first.doc.image.width,960);
 const start=first.doc.spawn,grid=first.doc.grid,open=(x,y)=>grid.cells[y*grid.width+x]===0;
 assert.ok(open(start.x,start.y));const adjacent=[{x:start.x+1,y:start.y},{x:start.x-1,y:start.y},{x:start.x,y:start.y+1},{x:start.x,y:start.y-1}].find(p=>open(p.x,p.y));
 assert.ok(adjacent);
 const canvas=page.getByTestId("map-canvas");
 async function clickCell(p){const box=await canvas.boundingBox();await page.mouse.click(box.x+(p.x+.5)*box.width/grid.width,box.y+(p.y+.5)*box.height/grid.height);}
 await page.getByTestId("tool-test").click();await clickCell(adjacent);
 await page.waitForFunction(p=>document.querySelector('[data-testid="map-avatar"]')?.getAttribute("data-position")===p,`${adjacent.x},${adjacent.y}`);
 // Reopening the generator preserves parameters and recreates the exact mask and art.
 await page.getByRole("button",{name:"Gerar mapa",exact:true}).click();
 assert.equal(await dialog.getByLabel("Semente (reproduzível)").inputValue(),"gnobos-teste");
 await dialog.getByRole("button",{name:"Usar este mapa"}).click();
 await dialog.waitFor({state:"hidden"});
 const second=await save();assert.deepEqual(first.doc.grid,second.doc.grid);assert.equal(first.doc.image.dataUrl,second.doc.image.dataUrl);
 // Generated maps behave exactly like imported ones: paint, save, restore.
 const before=Number(await page.getByTestId("map-move-count").innerText());
 await page.getByTestId("tool-brush").click();await page.getByTestId("layer-1").click();await clickCell(adjacent);
 assert.equal(Number(await page.getByTestId("map-move-count").innerText()),before+1);
 const edited=await save();assert.equal(edited.doc.grid.cells[adjacent.y*grid.width+adjacent.x]&1,1);
 await page.getByRole("button",{name:"Gerar mapa",exact:true}).click();await dialog.getByRole("button",{name:"Mapa vazio"}).click();await dialog.getByRole("button",{name:"Usar este mapa"}).click();
 await dialog.waitFor({state:"hidden"});assert.equal(Number(await page.getByTestId("map-move-count").innerText()),0);
 await page.getByTestId("map-json-input").setInputFiles({name:"generated.gnobos-map.json",mimeType:"application/json",buffer:edited.buffer});
 await page.waitForFunction(n=>Number(document.querySelector('[data-testid="map-move-count"]')?.textContent)===n,before+1);
 const restored=await save();assert.deepEqual(restored.doc.grid,edited.doc.grid);assert.deepEqual(restored.doc.generation,edited.doc.generation);
 if(process.env.MAP_GENERATED_SCREENSHOT)await page.screenshot({path:process.env.MAP_GENERATED_SCREENSHOT});
 assert.deepEqual(errors,[]);
 console.log("PASS: generator presets, invalid seed, seed reproducibility in raster and mask, click test, paint, blank map, save/restore, no page errors.");
} finally {await browser.close();}
