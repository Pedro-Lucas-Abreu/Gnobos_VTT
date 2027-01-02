import {test,expect} from "@playwright/test";
test("a player equips and attunes; the master hands out a reward",async({browser})=>{
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:390,height:844}});
  const wire:string[]=[];p.on("websocket",ws=>ws.on("framereceived",f=>wire.push(String(f.payload))));
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Inventário"}).click();
    await p.getByLabel("Nome do item").fill("Colar da sorte");
    await p.getByRole("button",{name:"Adicionar"}).click();
    await p.locator("summary",{hasText:"Colar da sorte"}).click();
    await p.getByLabel("Onde está").selectOption("necklace");
    await p.waitForTimeout(300);
    await p.getByLabel("Sintonizado").check();
    await expect(p.getByText("Sintonizados: 1 de 3")).toBeVisible();
    await p.waitForTimeout(300);
    await gm.getByRole("button",{name:"Inventário"}).click();
    await gm.getByLabel(/^Para/).selectOption({label:"Jogador"});
    await gm.getByLabel("Item",{exact:true}).fill("Poção de cura");
    await gm.getByLabel("Moedas").fill("50");
    await gm.getByRole("button",{name:"Entregar"}).click();
    await expect(p.locator("summary",{hasText:"Poção de cura"})).toBeVisible();
    await expect(p.getByLabel("Ouro")).toHaveValue("50");
    await expect(p.getByText("Sintonizados: 1 de 3")).toBeVisible();
    await p.screenshot({path:"/tmp/night/inventory.png"});
    expect(wire.some(f=>f.includes("inv:view"))).toBe(true);
    expect(wire.some(f=>f.includes("inv:party"))).toBe(false);
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
