import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium,expect} from "@playwright/test";
const base=process.env.MAP_PREVIEW_URL??"http://127.0.0.1:5173/src/features/maps/preview.html";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto(base);
 const canvas=page.getByTestId("map-canvas");
 const png=Buffer.from(await page.evaluate(()=>{
   const c=document.createElement("canvas");c.width=512;c.height=320;const g=c.getContext("2d");
   for(let y=0;y<10;y++)for(let x=0;x<16;x++){g.fillStyle=(x+y)%2?"#59634e":"#4d5a45";g.fillRect(x*32,y*32,32,32);g.fillStyle="#879078";g.fillRect(x*32+1,y*32+1,30,1);}
   g.fillStyle="#7d796a";g.fillRect(8*32,0,32,9*32);
   return c.toDataURL("image/png").split(",")[1];
 }),"base64");
 await page.getByTestId("map-image-input").setInputFiles({name:"lighting.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("map-dimensions")).toContainText("16 × 10");
 async function cell(x,y){const r=await canvas.boundingBox();return {x:r.x+(x+.5)*r.width/16,y:r.y+(y+.5)*r.height/10};}
 async function click(x,y){const p=await cell(x,y);await page.mouse.click(p.x,p.y);}
 async function drag(ax,ay,bx,by){const a=await cell(ax,ay),b=await cell(bx,by);await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:5});await page.mouse.up();}
 const count=key=>page.getByTestId("vision-"+key);
 const sample=async(x,y)=>canvas.evaluate((c,p)=>Array.from(c.getContext("2d").getImageData(p.x*32+16,p.y*32+16,1,1).data),{x,y});
 await page.getByTestId("tool-brush").click();await page.getByTestId("layer-2").click();await drag(8,0,8,8);
 await expect(page.getByTestId("map-sight-count")).toHaveText("9");await expect(page.getByTestId("map-move-count")).toHaveText("0");
 await page.getByTestId("tool-spawn").click();await click(2,4);
 await page.getByTestId("tool-light").click();await click(3,4);
 await expect(page.getByRole("button",{name:"Luz 1 · 4,5"})).toHaveAttribute("aria-pressed","true");
 await page.getByLabel("Alcance da luz").selectOption("4");await page.getByLabel("Cor da luz").fill("#ff8855");
 await page.getByLabel("Fonte acesa").uncheck();
 await page.getByRole("button",{name:"Visão do jogador",exact:true}).click();
 await page.getByLabel("Tocha do personagem").selectOption("0");
 await expect(count("visible")).toHaveText("1");
 assert.deepEqual(await sample(11,4),[11,16,14,255]);
 await page.getByLabel("Visão no escuro").selectOption("4");
 assert.ok(Number(await count("visible").textContent())>1);
 await page.getByLabel("Visão no escuro").selectOption("0");
 await page.getByLabel("Tocha do personagem").selectOption("6");
 assert.ok(Number(await count("visible").textContent())>1);
 assert.deepEqual(await sample(11,4),[11,16,14,255]);
 // Dynamic light source enabled; ambient daylight allows testing memory across travel.
 await expect(page.getByTestId("tool-light")).toHaveCount(0);
 await page.getByRole("button",{name:"Voltar à visão do mestre"}).click();
 await page.getByTestId("tool-light").click();
 await page.getByRole("button",{name:"Luz 1 · 4,5"}).click();
 await page.getByLabel("Fonte acesa").check();
 await page.getByLabel("Luz ambiente").selectOption("day");
 await page.getByRole("button",{name:"Visão do jogador",exact:true}).click();
 await page.getByLabel("Alcance visual").selectOption("4");
 await page.getByRole("button",{name:"Esquecer exploração"}).click();
 await expect.poll(async()=>Number(await count("explored").textContent())===Number(await count("visible").textContent())).toBe(true);
 const before=Number(await count("explored").textContent());
 await click(6,4);
 await expect(page.getByTestId("map-avatar")).toHaveAttribute("data-position","6,4",{timeout:5000});
 await expect.poll(async()=>Number(await count("explored").textContent())).toBeGreaterThan(before);
 const after=Number(await count("explored").textContent());
 assert.ok(after>before);assert.ok(after>Number(await count("visible").textContent()));
 assert.deepEqual(await sample(11,4),[11,16,14,255],"sight wall occludes the far room in daylight");
 const remembered=await sample(0,4);assert.notDeepEqual(remembered,[11,16,14,255],"remembered tile differs from unexplored fog");
 if(process.env.MAP_LIGHT_SCREENSHOT)await page.screenshot({path:process.env.MAP_LIGHT_SCREENSHOT});
 await page.getByRole("button",{name:"Esquecer exploração"}).click();
 await expect.poll(async()=>Number(await count("explored").textContent())===Number(await count("visible").textContent())).toBe(true);
 await page.getByRole("button",{name:"Voltar à visão do mestre"}).click();
 const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Salvar projeto"}).click()]);
 const bytes=await readFile(await download.path()),doc=JSON.parse(bytes.toString());
 assert.equal(doc.lighting.ambient,"day");assert.equal(doc.lighting.lights[0].radius,4);assert.equal(doc.lighting.lights[0].color,"#ff8855");assert.equal(doc.lighting.lights[0].enabled,true);
 assert.equal(Object.hasOwn(doc.lighting,"explored"),false);
 await page.getByRole("button",{name:"Mapa de exemplo"}).click();
 await page.getByTestId("map-json-input").setInputFiles({name:"map.gnobos-map.json",mimeType:"application/json",buffer:bytes});
 await expect(page.getByTestId("map-dimensions")).toContainText("16 × 10");
 await page.getByTestId("tool-light").click();
 await page.getByRole("button",{name:"Luz 1 · 4,5"}).click();await expect(page.getByLabel("Alcance da luz")).toHaveValue("4");
 await page.getByRole("button",{name:"Remover luz selecionada"}).click();await expect(page.getByText("Nenhuma fonte de luz.")).toBeVisible();
 await page.getByRole("button",{name:"Desfazer",exact:false}).click();await expect(page.getByRole("button",{name:"Luz 1 · 4,5"})).toBeVisible();
 assert.deepEqual(errors,[]);console.log("Luzes e fog: configuração, visão por parede, tocha, darkvision, memória, reset, exportação e undo aprovados.");
}finally{await browser.close();}
