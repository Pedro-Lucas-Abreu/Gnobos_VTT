import {test,expect} from "@playwright/test";
test("a player reads an SRD spell from the local catalog, with no outside request",async({page})=>{
  const outside:string[]=[],errors:string[]=[];
  page.on("request",r=>{const host=new URL(r.url()).hostname;if(host&&!["127.0.0.1","localhost"].includes(host))outside.push(r.url());});
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/");await page.getByPlaceholder("Nome de aventureiro").fill("Mestre");
  await page.getByRole("button",{name:"Criar mesa como mestre"}).click();
  await page.getByRole("button",{name:"Grimório"}).click();
  await expect(page.getByText("339 magias do SRD 5.2")).toBeVisible();
  await page.getByLabel("Buscar magia").fill("bola de fogo");
  await page.getByRole("button",{name:/Fireball/}).first().click();
  await expect(page.getByText(/8d6 Fire damage/)).toBeVisible();
  await expect(page.getByText(/System Reference Document 5\.2\.1/)).toBeVisible();
  await page.screenshot({path:"/tmp/night/grimoire.png"});
  expect(outside).toEqual([]);expect(errors).toEqual([]);
});
