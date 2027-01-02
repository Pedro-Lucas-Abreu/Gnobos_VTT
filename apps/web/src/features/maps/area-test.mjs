import assert from "node:assert/strict";
import {chromium,expect} from "@playwright/test";
const base=process.env.MAP_PREVIEW_URL??"http://127.0.0.1:5173/src/features/maps/preview.html";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto(base);const canvas=page.getByTestId("map-canvas"),viewport=page.getByTestId("map-viewport");
 await expect(canvas).toBeVisible();
 const count=kind=>page.getByTestId("map-"+kind+"-count");
 async function cell(x,y){const r=await canvas.boundingBox();return {x:r.x+(x+.5)*r.width/26,y:r.y+(y+.5)*r.height/17};}
 async function click(x,y){const p=await cell(x,y);await page.mouse.click(p.x,p.y);}
 async function drag(ax,ay,bx,by){const a=await cell(ax,ay),b=await cell(bx,by);await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:5});await page.mouse.up();}
 await page.getByRole("button",{name:"Bloquear tudo e escavar"}).click();
 await expect(count("move")).toHaveText("442");await expect(count("sight")).toHaveText("442");
 await expect(page.getByTestId("tool-rectangle")).toHaveAttribute("aria-pressed","true");
 await expect(page.getByRole("button",{name:"Liberar",exact:true})).toHaveAttribute("aria-pressed","true");
 await drag(2,2,5,5);
 await expect(count("move")).toHaveText("426");await expect(count("sight")).toHaveText("426");
 await page.getByTestId("tool-brush").click();await page.getByLabel("Espessura do pincel").selectOption("3");
 await drag(6,3,9,3);
 await expect(count("move")).toHaveText("411");
 await page.getByTestId("tool-polygon").click();
 for(const p of [[10,2],[14,2],[14,4],[12,4],[12,6],[10,6]])await click(...p);
 await expect(page.getByRole("button",{name:"Aplicar polígono"})).toBeEnabled();
 await page.getByRole("button",{name:"Aplicar polígono"}).click();
 const after=Number(await count("move").textContent());
 assert.ok(after<411);await expect(count("sight")).toHaveText(String(after));
 await page.getByRole("button",{name:"Desfazer",exact:false}).click();await expect(count("move")).toHaveText("411");
 await page.getByRole("button",{name:"Refazer",exact:false}).click();await expect(count("move")).toHaveText(String(after));
 await page.getByTestId("tool-polygon").click();await click(16,2);await click(17,2);
 await page.getByRole("button",{name:"Cancelar contorno"}).click();await expect(count("move")).toHaveText(String(after));
 await page.getByTestId("layer-2").click();await page.getByRole("button",{name:"Inverter",exact:true}).click();
 await expect(count("move")).toHaveText(String(after));await expect(count("sight")).toHaveText(String(442-after));
 await page.getByRole("button",{name:"Desfazer",exact:false}).click();
 await page.getByTestId("tool-test").click();await click(12,3);
 await expect(page.getByTestId("map-avatar")).toHaveAttribute("data-position","12,3",{timeout:8000});
 await click(16,16);await expect(page.getByRole("status")).toContainText("bloqueado");
 // Zoom in from the center, then verify the pointer stays on the same content as we zoom further.
 const v=await viewport.boundingBox(),x=v.x+v.width/2,y=v.y+v.height/2;
 for(let i=0;i<5;i++){await page.mouse.move(x,y);await page.mouse.wheel(0,-100);await page.waitForTimeout(45);}
 const before=await canvas.boundingBox();await page.mouse.wheel(0,-100);await page.waitForTimeout(120);const next=await canvas.boundingBox();
 assert.ok(next.width>before.width);
 assert.ok(Math.abs((x-before.x)/before.width-(x-next.x)/next.width)<.02,"zoom anchored at cursor");
 const scrollBefore=await viewport.evaluate(v=>[v.scrollLeft,v.scrollTop]);
 await page.getByTestId("tool-pan").click();await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-70,y-45,{steps:4});await page.mouse.up();
 const scrollAfter=await viewport.evaluate(v=>[v.scrollLeft,v.scrollTop]);assert.ok(scrollAfter[0]>scrollBefore[0]||scrollAfter[1]>scrollBefore[1],"pan changed scroll");
 await expect(count("move")).toHaveText(String(after));
 await page.getByRole("button",{name:"Enquadrar",exact:true}).click();
 const opacity=page.getByRole("slider",{name:"Opacidade das colisões"});
 await opacity.fill("20");await expect(page.getByText("20%",{exact:true})).toBeVisible();await expect(count("move")).toHaveText(String(after));
 if(process.env.MAP_AREA_SCREENSHOT)await page.screenshot({path:process.env.MAP_AREA_SCREENSHOT});
 assert.deepEqual(errors,[]);console.log("Área jogável: retângulo, pincel, polígono, undo/redo, inverter camada, rota, zoom no cursor e pan aprovados.");
}finally{await browser.close();}
