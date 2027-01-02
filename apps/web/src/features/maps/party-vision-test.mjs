import assert from "node:assert/strict";
import {chromium,expect} from "@playwright/test";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto(process.env.MAP_PREVIEW_URL??"http://127.0.0.1:5173/src/features/maps/preview.html");
 const canvas=page.getByTestId("map-canvas"),png=Buffer.from(await page.evaluate(()=>{const c=document.createElement("canvas");c.width=512;c.height=128;const g=c.getContext("2d");g.fillStyle="#657657";g.fillRect(0,0,512,128);return c.toDataURL("image/png").split(",")[1];}),"base64");
 await page.getByTestId("map-image-input").setInputFiles({name:"party.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("map-dimensions")).toContainText("16 × 4");
 const click=async(x,y)=>{const r=await canvas.boundingBox();await page.mouse.click(r.x+(x+.5)*r.width/16,r.y+(y+.5)*r.height/4);};
 const sample=(x,y)=>canvas.evaluate((c,p)=>Array.from(c.getContext("2d").getImageData(p.x*32+16,p.y*32+16,1,1).data),{x,y});
 const hidden=[11,16,14,255],position=page.getByTestId("map-avatar");
 await page.getByTestId("tool-spawn").click();await click(1,1);
 await page.getByTestId("tool-light").click();await page.getByLabel("Luz ambiente").selectOption("day");
 await page.getByRole("button",{name:"Visão do jogador",exact:true}).click();
 await page.getByLabel("Alcance visual").selectOption("4");await page.getByLabel("Tocha do personagem").selectOption("0");
 await page.getByRole("button",{name:"Adicionar segundo personagem"}).click();
 await page.getByRole("button",{name:"Alternar personagem"}).click();await expect(page.getByTestId("active-observer")).toHaveText("Aventureiro 2");
 await expect(position).toHaveAttribute("data-position","2,1");await page.getByLabel("Alcance visual").selectOption("4");
 for(const x of [6,10,12]){await click(x,1);await expect(position).toHaveAttribute("data-position",x+",1",{timeout:5000});}
 assert.notDeepEqual(await sample(14,1),hidden);
 await page.getByRole("button",{name:"Alternar personagem"}).click();await expect(page.getByTestId("active-observer")).toHaveText("Aventureiro 1");
 await expect(position).toHaveAttribute("data-position","1,1");await expect(page.getByLabel("Alcance visual")).toHaveValue("4");
 assert.deepEqual(await sample(14,1),hidden);
 await page.getByLabel("Compartilhar visão do grupo").check();await expect.poll(async()=>JSON.stringify(await sample(14,1))).not.toBe(JSON.stringify(hidden));
 await page.getByLabel("Compartilhar visão do grupo").uncheck();await expect.poll(async()=>JSON.stringify(await sample(14,1))).toBe(JSON.stringify(hidden));
 await page.getByRole("button",{name:"Alternar personagem"}).click();await expect(position).toHaveAttribute("data-position","12,1");
 assert.notDeepEqual(await sample(14,1),hidden);
 assert.deepEqual(errors,[]);console.log("Group preview: independent position/profile/memory, shared current visibility, disabling sharing hides the other's area.");
}finally{await browser.close();}
