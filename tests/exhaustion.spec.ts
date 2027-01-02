import {test,expect} from "@playwright/test";

test("the master marks exhaustion and the player's sheet rolls come out lower",async({browser})=>{
  test.setTimeout(60000);
  const gm=await (await browser.newContext()).newPage(),p=await (await browser.newContext()).newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();

    await gm.getByRole("tab",{name:"Combate"}).click();
    await gm.getByRole("button",{name:/^Jogador/}).click();
    await gm.getByLabel("Exaustão").selectOption("1");
    await expect(gm.getByText("−2 em testes").first()).toBeVisible();

    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await expect(p.getByText("Exaustão 1:")).toBeVisible();
    await p.getByRole("button",{name:/Intimidação/}).click();
    await expect(p.getByText("Intimidação (exaustão −2)").first()).toBeVisible();
    await p.screenshot({path:"/tmp/night/exhaustion.png"});
    expect(errors).toEqual([]);
  }finally{await gm.context().close();await p.context().close();}
});
