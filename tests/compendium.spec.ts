import {test,expect} from "@playwright/test";
test("classes and feats can be read at the table",async({page})=>{
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/");await page.getByPlaceholder("Nome de aventureiro").fill("Mestre");
  await page.getByRole("button",{name:"Criar mesa como mestre"}).click();
  // The sidebar moves while the table loads; wait before clicking in it.
  await expect(page.getByRole("button",{name:"Preparar mapa"})).toBeEnabled();
  await page.waitForTimeout(1500);
  await page.getByRole("button",{name:"Compêndio"}).click();
  await page.getByRole("button",{name:/Mago/}).click();
  await expect(page.getByRole("heading",{name:/Mago/})).toBeVisible();
  await page.getByText("Nível 1",{exact:true}).click();
  await expect(page.getByText("Conjuração",{exact:true})).toBeVisible();
  await page.getByText("Regra integral do SRD (inglês)").click();
  await page.getByText(/Nível 1 · Spellcasting/).click();
  await expect(page.getByText(/System Reference Document 5\.2\.1/)).toBeVisible();
  await page.screenshot({path:"/tmp/night/compendio.png"});
  await page.getByRole("button",{name:"Talentos"}).click();
  await page.getByRole("button",{name:/Agarrador|Grappler/}).click();
  await page.getByText("Regra integral do SRD (inglês)").click();
  await expect(page.getByText(/Pré-requisito: Level 4\+/)).toBeVisible();
  // Default references are shared from the start, deduplicated by class and lineage.
  await page.getByRole("button",{name:"Subclasses",exact:true}).click();
  const subclasses=page.locator(".rules-list").getByRole("button");
  await expect(subclasses).toHaveCount(156,{timeout:15000});
  await page.getByRole("searchbox",{name:"Buscar"}).fill("Fogo Selvagem");
  await expect(subclasses).toHaveCount(1);
  await subclasses.first().click();
  await expect(page.getByRole("heading",{name:/Fogo Selvagem/})).toBeVisible();
  await expect(page.locator(".rules-detail").getByText(/2014.*Aplicação manual/)).toBeVisible();
  await page.getByRole("searchbox",{name:"Buscar"}).fill("Círculo das Estrelas");
  await expect(subclasses).toHaveCount(1);
  await subclasses.first().click();
  await expect(page.getByRole("heading",{name:/Círculo das Estrelas/})).toBeVisible();
  await expect(page.locator(".rules-detail").getByText(/2024.*Aplicação manual/)).toBeVisible();
  expect(errors).toEqual([]);
});
