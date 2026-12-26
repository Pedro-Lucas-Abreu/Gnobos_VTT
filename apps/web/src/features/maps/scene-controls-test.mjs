import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium,expect} from "@playwright/test";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto(process.env.MAP_PREVIEW_URL??"http://127.0.0.1:5173/src/features/maps/preview.html");
 const canvas=page.getByTestId("map-canvas");
 const png=Buffer.from(await page.evaluate(()=>{const c=document.createElement("canvas");c.width=320;c.height=160;const g=c.getContext("2d");g.fillStyle="#656857";g.fillRect(0,0,320,160);return c.toDataURL("image/png").split(",")[1];}),"base64");
 await page.getByTestId("map-image-input").setInputFiles({name:"door-room.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("map-dimensions")).toContainText("10 × 5");
 async function click(x,y){const r=await canvas.boundingBox();await page.mouse.click(r.x+(x+.5)*r.width/10,r.y+(y+.5)*r.height/5);}
 const sample=(x,y)=>canvas.evaluate((c,p)=>Array.from(c.getContext("2d").getImageData(p.x*32+16,p.y*32+16,1,1).data),{x,y});
 const tool=id=>page.getByTestId("tool-"+id);
 await tool("rectangle").click();await page.getByTestId("layer-3").click();
 const r=await canvas.boundingBox();await page.mouse.move(r.x+4.5*r.width/10,r.y+.5*r.height/5);await page.mouse.down();await page.mouse.move(r.x+4.5*r.width/10,r.y+4.5*r.height/5,{steps:4});await page.mouse.up();
 await tool("spawn").click();await click(3,2);
 await tool("door").click();await click(4,2);await expect(page.getByRole("button",{name:"Porta 1 · Fechada"})).toBeVisible();
 await page.getByRole("button",{name:"Abrir porta",exact:true}).click();await expect(page.getByTestId("map-move-count")).toHaveText("4");
 await page.getByRole("button",{name:"Fechar porta",exact:true}).click();await expect(page.getByTestId("map-move-count")).toHaveText("5");
 await tool("light").click();await click(2,2);await page.getByLabel("Tremulação de chama").check();await page.getByLabel("Luz ambiente").selectOption("day");
 await tool("fog").click();await click(6,2);await page.getByRole("button",{name:"Revelar",exact:true}).click();await click(8,2);
 await page.getByRole("button",{name:"Visão do jogador",exact:true}).click();
 await expect(page.getByTestId("map-avatar")).toHaveAttribute("data-position","3,2");
 assert.deepEqual(await sample(5,2),[11,16,14,255]);
 assert.notDeepEqual(await sample(8,2),[11,16,14,255]);
 await click(4,2);await expect(page.getByRole("status")).toHaveText("Porta aberta.");
 await expect.poll(async()=>JSON.stringify(await sample(5,2))).not.toBe("[11,16,14,255]");
 assert.deepEqual(await sample(6,2),[11,16,14,255]);
 await click(5,2);await expect(page.getByTestId("map-avatar")).toHaveAttribute("data-position","5,2");
 await click(4,2);await expect(page.getByRole("status")).toHaveText("Porta fechada.");
 await page.getByRole("button",{name:"Voltar à visão do mestre"}).click();await tool("door").click();
 await expect(page.getByRole("button",{name:"Porta 1 · Fechada"})).toBeVisible();
 const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Salvar projeto"}).click()]);
 const doc=JSON.parse(await readFile(await download.path(),"utf8"));assert.equal(doc.doors[0].open,false);assert.equal(doc.fog.cells[26],1);assert.equal(doc.fog.cells[28],2);assert.equal(doc.lighting.lights[0].flicker,true);
 assert.deepEqual(errors,[]);console.log("Manual fog, door collision/LOS, preview interaction, flicker flag and export passed.");
}finally{await browser.close();}
