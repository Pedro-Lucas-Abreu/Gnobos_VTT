import {test,expect} from "@playwright/test";
test("the master keeps several scenes and publishes the chosen one",async({page})=>{
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/");await page.getByPlaceholder("Nome de aventureiro").fill("Mestre");
  await page.getByRole("button",{name:"Criar mesa como mestre"}).click();
  await page.getByRole("button",{name:"Preparar mapa"}).click();
  await page.getByRole("button",{name:/Cenas|Biblioteca/}).first().click();
  await page.getByRole("button",{name:"+ Nova cena"}).click();
  await expect(page.getByTestId("map-dimensions")).toContainText("30");
  await page.getByRole("button",{name:"Publicar mapa"}).click();
  await expect(page.getByText("30 × 22 · Grade quadrada")).toBeVisible({timeout:15000});
  // Both scenes are still there after leaving the editor.
  await page.getByRole("button",{name:"Preparar mapa"}).click();
  await page.getByRole("button",{name:/Cenas|Biblioteca/}).first().click();
  await expect(page.getByText("2 de 24 cenas")).toBeVisible();
  await page.getByRole("button",{name:"Abrir cena Cripta dos viajantes"}).click();
  await page.waitForTimeout(3000); // the server limits how often a map can be published
  await page.getByRole("button",{name:"Publicar mapa"}).click();
  await expect(page.getByText("26 × 17 · Grade quadrada")).toBeVisible({timeout:15000});
  expect(errors).toEqual([]);
});
