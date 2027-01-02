import {test,expect} from "@playwright/test";

test("a bestiary dragon spends its own action and waits for its breath to recharge",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/");
  await page.getByPlaceholder("Nome de aventureiro").fill("Mestre");
  await page.getByRole("button",{name:"Criar mesa como mestre"}).click();
  await page.getByRole("tab",{name:"Combate"}).click();
  await page.getByRole("button",{name:"Novo inimigo"}).click();
  await page.getByLabel("Procurar criatura").fill("adult red dragon");
  await page.locator(".bestiary button.poi-entry").first().click();
  await expect(page.getByLabel("CD das magias")).toHaveValue("20");
  await page.getByLabel("Nome",{exact:true}).fill("Rubro");
  // A Huge footprint does not fit this square of the demo map; the breath is what is tested here.
  await page.getByLabel("Tamanho").selectOption("1");
  await page.getByRole("button",{name:"Escolher casa no mapa"}).click();
  const board=page.getByTestId("board");
  await expect(board.locator("canvas")).toBeVisible();
  const box=(await board.boundingBox())!, zoom=Math.min(box.width/868,box.height/580);
  const at=(x:number)=>({x:box.width/2+((x+.5)*32-416)*zoom,y:box.height/2+(14.5*32-272)*zoom});
  await board.click({position:at(7)});
  const enemy=page.locator(".combat-panel button.poi-entry").filter({hasText:"Rubro"});
  await expect(enemy).toBeVisible();
  await page.getByRole("button",{name:"Iniciar combate"}).click();
  await expect(page.getByTestId("turn")).toContainText("Rubro");
  await enemy.click();
  const breath=page.getByRole("button",{name:/Sopro de Fogo · CD 21/});
  await breath.click();
  await expect(page.locator(".casting")).toContainText("Rubro · Sopro de Fogo");
  await board.click({position:at(7)});
  await expect(page.locator(".casting")).toContainText("direção livre");
  await board.hover({position:at(12)});
  await board.click({position:at(12)});
  await expect(breath).toContainText("recarregando");
  await expect(breath).toBeDisabled();
  await expect(page.getByText(/Movimento: .*Ação: usada/)).toBeVisible();
  expect(errors).toEqual([]);
});
