import {test,expect} from "@playwright/test";

test("a point holds a photo and treasure that reach a player only when examined",async({browser})=>{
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
    await gm.getByLabel("Nome",{exact:true}).fill("Arca antiga");
    await gm.getByLabel("Tipo").selectOption("chest");
    await gm.getByLabel("Texto público").fill("Uma arca coberta de poeira.");
    await gm.getByLabel("Alcance").fill("20");
    await gm.getByLabel("Visibilidade").selectOption("public");
    await gm.getByRole("button",{name:"Salvar ponto"}).click();
    await expect(gm.getByText("Pontos de interesse salvos.")).toBeVisible();
    const png=await gm.evaluate(()=>{const c=document.createElement("canvas");c.width=64;c.height=48;const x=c.getContext("2d")!;x.fillStyle="#3070c0";x.fillRect(0,0,64,48);return c.toDataURL("image/png").split(",")[1]!;});
    await gm.getByLabel("Foto",{exact:true}).setInputFiles({name:"mapa.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await gm.getByRole("button",{name:"Adicionar item"}).click();
    await gm.getByLabel("Item 1",{exact:true}).fill("Chave de ferro");
    await gm.getByLabel("Ouro",{exact:true}).fill("15");
    await gm.getByRole("button",{name:"Salvar foto, tesouro e loja"}).click();
    await expect(gm.getByText("Guardado.")).toBeVisible();
    await gm.getByRole("button",{name:"Voltar à mesa"}).click();

    await p.getByRole("tab",{name:"Pontos"}).click();
    await p.getByRole("button",{name:/Arca antiga/}).click();
    const card=p.getByRole("dialog",{name:"Arca antiga"});
    await expect(card.getByText("Uma arca coberta de poeira.")).toBeVisible();
    // Seeing the chest reveals neither the photo nor what is inside.
    await expect(card.locator("img")).toHaveCount(0);
    expect(wire).not.toContain("data:image/jpeg");
    expect(wire).not.toContain("Chave de ferro");

    await card.getByRole("button",{name:"Abrir"}).click();
    await expect(card.getByText("Chave de ferro")).toBeVisible();
    await expect(card.getByText("15 de ouro")).toBeVisible();
    await expect(card.locator("img")).toBeVisible();
    await p.setViewportSize({width:390,height:780});await p.screenshot({path:"/tmp/night/poi.png"});
    await p.setViewportSize({width:1280,height:720});
    await card.getByRole("button",{name:"Fechar"}).click();
    await p.getByRole("button",{name:"Inventário"}).click();
    await expect(p.locator("summary",{hasText:"Chave de ferro"})).toBeVisible();
    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    // Reading it again keeps the photo but gives nothing twice.
    await p.getByRole("button",{name:/Arca antiga/}).click();
    await expect(card.locator("img")).toBeVisible();
    await card.getByRole("button",{name:"Fechar"}).click();

    // The master can place a point by tapping the map and hand it to the players.
    await gm.getByRole("button",{name:"Colocar ponto no mapa"}).click();
    const board=gm.getByTestId("board"),box=(await board.boundingBox())!;
    await board.click({position:{x:box.width/2,y:box.height/2}});
    const name=gm.getByLabel("Nome",{exact:true});
    await expect(name).toHaveValue("Novo ponto");
    await name.fill("Carta rasgada");
    await gm.getByLabel("Texto público").fill("Encontrem-me na ponte.");
    await gm.getByRole("button",{name:"Salvar ponto"}).click();
    await expect(gm.locator(".poi-list-item[aria-pressed=true]")).toContainText("Carta rasgada");
    await expect(gm.locator(".poi-list-item")).toContainText(["Arca antiga","Carta rasgada"]);
    await gm.getByRole("button",{name:"Mostrar aos jogadores agora"}).click();
    await expect(p.getByRole("dialog",{name:"Carta rasgada"}).getByText("Encontrem-me na ponte.")).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.context().close();await p.context().close();}
});
