import {test,expect} from "@playwright/test";
test("the master picks a ready monster and reads its sheet",async({page})=>{
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/");await page.getByPlaceholder("Nome de aventureiro").fill("Mestre");
  await page.getByRole("button",{name:"Criar mesa como mestre"}).click();
  await expect(page.getByRole("button",{name:"Preparar mapa"})).toBeEnabled();
  await page.waitForTimeout(1500);
  await page.getByRole("tab",{name:"Combate"}).click();
    await page.getByRole("button",{name:"Novo inimigo"}).click();
  await page.getByLabel("Procurar criatura").fill("owlbear");
  await page.getByRole("button",{name:/Urso-coruja/}).click();
  await expect(page.getByLabel("PV máximos")).toHaveValue("59");
  await page.getByText("Ficha completa: Owlbear").click();
  await expect(page.getByText("Multiattack.")).toBeVisible();
  await page.screenshot({path:"/tmp/night/bestiario.png"});
  expect(errors).toEqual([]);
});
