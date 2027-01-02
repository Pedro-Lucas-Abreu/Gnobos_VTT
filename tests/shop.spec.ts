import {test,expect} from "@playwright/test";

test("a seller on the map takes coins and hands over goods",async({browser})=>{
  test.setTimeout(60000);
  const gm=await (await browser.newContext()).newPage(),p=await (await browser.newContext()).newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  let wire="";p.on("websocket",ws=>ws.on("framereceived",f=>{wire+=f.payload.toString();}));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    const code=await gm.getByTestId("room-code").innerText();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(code);
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();

    await gm.getByRole("button",{name:"Editar pontos de interesse"}).click();
    await gm.getByRole("button",{name:"Novo ponto"}).click();
    await gm.getByLabel("Nome",{exact:true}).fill("Mercadora");
    await gm.getByLabel("Tipo").selectOption("npc");
    await gm.getByLabel("Alcance").fill("20");
    await gm.getByLabel("Visibilidade").selectOption("public");
    await gm.getByRole("button",{name:"Salvar ponto"}).click();
    await expect(gm.getByText("Pontos de interesse salvos.")).toBeVisible();
    await gm.getByLabel("Ouro",{exact:true}).fill("10");
    for(const [n,name,price] of [[1,"Corda","2.5"],[2,"Armadura de placas","1500"]] as const){
      await gm.getByRole("button",{name:"Adicionar mercadoria"}).click();
      await gm.getByLabel(`Mercadoria ${n}`,{exact:true}).fill(name);
      await gm.getByLabel("Preço (ouro)").nth(n-1).fill(price);
    }
    const png=await gm.evaluate(()=>{const c=document.createElement("canvas");c.width=40;c.height=40;const x=c.getContext("2d")!;x.fillStyle="#a06030";x.fillRect(5,5,30,30);return c.toDataURL("image/png").split(",")[1]!;});
    await gm.getByLabel("Foto de Corda",{exact:true}).setInputFiles({name:"corda.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await expect(gm.getByAltText("Foto de Corda")).toBeVisible();
    await gm.getByRole("button",{name:"Salvar foto, tesouro e loja"}).click();
    await expect(gm.getByText("Guardado.")).toBeVisible();

    await p.getByRole("tab",{name:"Pontos"}).click();
    await p.getByRole("button",{name:/Mercadora/}).click();
    const card=p.getByRole("dialog",{name:"Mercadora"});
    // The goods are only shown after talking to her.
    await expect(card.getByText("Corda")).toHaveCount(0);
    expect(wire).not.toContain("data:image/jpeg");
    await card.getByRole("button",{name:"Conversar"}).click();
    await expect(card.getByAltText("Foto de Corda")).toBeVisible();
    await card.getByRole("button",{name:"Comprar Armadura de placas"}).click();
    await expect(card.getByText("Dinheiro insuficiente.")).toBeVisible();
    await p.waitForTimeout(350);
    await card.getByRole("button",{name:"Comprar Corda"}).click();
    await expect(card.getByText("Comprado: Corda.")).toBeVisible();
    await expect(card.getByRole("button",{name:"Comprar Corda"})).toBeDisabled();
    // Selling it back: the master names the price on the spot and the player agrees.
    await p.waitForTimeout(350);
    await card.getByText("Vender algo meu").click();
    await card.getByRole("button",{name:"Oferecer Corda"}).click();
    await card.getByRole("button",{name:"Fechar"}).click();
    await gm.getByRole("button",{name:"Voltar à mesa"}).click();
    await gm.getByLabel("Preço de Corda").fill("1,5");
    await gm.getByRole("button",{name:"Oferecer",exact:true}).click();
    const haggle=p.getByRole("region",{name:"Negociações"});
    await expect(haggle.getByText(/paga 1,5 po/)).toBeVisible();
    await haggle.getByRole("button",{name:"Vender"}).click();
    await expect(haggle).toHaveCount(0);
    await p.getByRole("button",{name:"Inventário"}).click();
    await expect(p.locator("summary",{hasText:"Corda"})).toHaveCount(0);
    // 10 − 2,5 + 1,5 gold.
    await expect(p.getByLabel("Ouro",{exact:true})).toHaveValue("8");
    await expect(p.getByLabel("Prata",{exact:true})).toHaveValue("10");
    expect(errors).toEqual([]);
  }finally{await gm.context().close();await p.context().close();}
});
