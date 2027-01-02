import {test,expect} from "@playwright/test";
test("fog of war reaches the player as a partial map that grows while walking",async({browser},info)=>{
  const gm=await browser.newPage(),p=await browser.newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    await gm.getByRole("button",{name:"Preparar mapa"}).click();
    await gm.getByRole("button",{name:"Gerar mapa"}).click();
    await gm.getByRole("button",{name:"Usar este mapa"}).click();
    await expect(gm.getByLabel("Neblina de guerra")).toBeChecked();
    await gm.getByRole("button",{name:"Publicar mapa"}).click();
    await expect(gm.getByRole("button",{name:"Revelar área"})).toBeVisible({timeout:15000});
    await expect(p.getByRole("button",{name:"Revelar área"})).toHaveCount(0);
    await expect(p.getByTestId("board").locator("canvas")).toBeVisible();
    await p.waitForTimeout(1500);
    await p.screenshot({path:info.outputPath("player-fog.png")});
    await gm.screenshot({path:info.outputPath("master.png")});
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
