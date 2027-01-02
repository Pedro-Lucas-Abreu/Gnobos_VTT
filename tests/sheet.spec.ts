import {test,expect} from "@playwright/test";
test("a player picks class and level and the numbers are suggested and saved",async({browser},info)=>{
  const gm=await browser.newPage(),p=await browser.newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    await p.waitForTimeout(1500);
    await p.getByRole("tab",{name:"Combate"}).click();
    await p.getByRole("button",{name:"Minha ficha de combate"}).click();
    await p.getByLabel("Classe").selectOption("wizard");
    await p.getByLabel("Nível").selectOption("3");
    await p.getByLabel("Mod. Constituição").selectOption("2");
    await p.getByRole("button",{name:"Calcular números"}).click();
    await expect(p.getByLabel("PV máximos")).toHaveValue("20");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await expect(p.getByRole("button",{name:/Jogador.*Mago 3 · 20\/20 PV/})).toBeVisible();
    await p.screenshot({path:"/tmp/night/ficha.png"});
    await p.getByRole("button",{name:"Grimório"}).click();
    await expect(p.getByLabel("Classe")).toHaveValue("wizard");
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
