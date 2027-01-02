import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium,expect} from "@playwright/test";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
 const page=await context.newPage(),errors=[];
 page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 const url=process.env.MAP_PREVIEW_URL??"http://127.0.0.1:5173/src/features/maps/preview.html";
 await page.goto(url);
 const open=()=>page.getByRole("button",{name:/Cenas \(/}).click();
 const saved=()=>expect(page.getByTestId("library-save-status")).toHaveText("Salvo neste navegador",{timeout:10000});
 await saved();await open();await page.getByLabel("Nome da aventura").fill("Campanha teste");
 await page.getByRole("button",{name:"+ Nova cena",exact:true}).click();
 await expect(page.getByTestId("map-dimensions")).toContainText("30 × 22");
 await page.getByLabel("Nome do mapa").fill("Taverna");await saved();
 await open();await page.getByRole("button",{name:"Abrir cena Cripta dos viajantes"}).click();await expect(page.getByTestId("map-dimensions")).toContainText("26 × 17");
 await saved();await page.reload();await saved();
 await open();await expect(page.getByLabel("Nome da aventura")).toHaveValue("Campanha teste");
 await page.getByRole("button",{name:"Abrir cena Taverna"}).click();await expect(page.getByLabel("Nome do mapa")).toHaveValue("Taverna");
 await page.getByTestId("tool-fog").click();await page.getByRole("button",{name:"Ocultar mapa inteiro"}).click();await saved();
 await open();await page.getByRole("button",{name:"Duplicar cena Taverna"}).click();await expect(page.getByRole("button",{name:"Abrir cena Taverna (cópia)"})).toBeVisible();
 const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Exportar aventura"}).click()]);
 const bytes=await readFile(await download.path()),doc=JSON.parse(bytes.toString());
 assert.equal(doc.scenes.length,3);assert.equal(doc.scenes[1].document.fog.cells[0],1);assert.equal(doc.scenes[2].document.fog.cells[0],1);
 await page.getByRole("button",{name:"Excluir cena Taverna"}).click();await expect(page.getByRole("button",{name:"Abrir cena Taverna",exact:true})).toHaveCount(0);
 await page.getByTestId("library-import").setInputFiles({name:"adventure.gnobos-adventure.json",mimeType:"application/json",buffer:bytes});
 await saved();await open();await expect(page.getByRole("button",{name:"Abrir cena Taverna",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Fechar biblioteca"}).click();
 // A second tab loaded the same revision, then the first tab commits a later revision.
 const other=await context.newPage();await other.goto(url);await expect(other.getByTestId("library-save-status")).toHaveText("Salvo neste navegador");
 await page.getByLabel("Nome do mapa").fill("Versão nova");await saved();
 await other.getByLabel("Nome do mapa").fill("Aba antiga");await expect(other.getByTestId("library-save-status")).toHaveText("Não salvo · exporte");
 await other.getByRole("button",{name:/Cenas \(/}).click();await expect(other.getByRole("alert")).toContainText("Outra aba atualizou");
 assert.deepEqual(errors,[]);console.log("Library: scene creation, switching, persistence, fog, duplication, export/import, deletion and stale-tab protection passed.");
 await other.close({runBeforeUnload:false});await context.close();
}finally{await browser.close();}
