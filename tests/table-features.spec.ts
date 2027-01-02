import {test,expect,type Page} from "@playwright/test";

async function table(gm:Page,p:Page){
  await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
  await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
  const code=await gm.getByTestId("room-code").innerText();
  await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
  await p.getByPlaceholder("Código do convite").fill(code);
  await p.getByRole("button",{name:"Entrar como jogador"}).click();
  await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
}

test("imported sprite, saved look, spell and point of interest work between two browsers",async({browser})=>{
  const gmContext=await browser.newContext(),playerContext=await browser.newContext();
  const gm=await gmContext.newPage(),p=await playerContext.newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await table(gm,p);
    // Sprite import.
    const image=await p.evaluate(()=>{const c=document.createElement("canvas");c.width=32;c.height=32;const x=c.getContext("2d")!;x.fillStyle="#e0407a";x.fillRect(6,2,20,30);return c.toDataURL("image/png").split(",")[1]!;});
    await p.getByRole("button",{name:"Meu personagem"}).click();
    await p.getByLabel("Carregar PNG").setInputFiles({name:"a.png",mimeType:"image/png",buffer:Buffer.from(image,"base64")});
    await p.getByRole("button",{name:"Usar sprite"}).click();
    await p.getByRole("button",{name:"Usar na mesa"}).click();
    await expect(gm.getByTestId("avatar-Jogador")).toHaveAttribute("data-appearance",/^sprite:[0-9a-f]{32}$/);

    // Points of interest: the master creates one, the player sees and uses it.
    await gm.getByRole("button",{name:"Editar pontos de interesse"}).click();
    await gm.getByRole("button",{name:"Novo ponto"}).click();
    await gm.getByLabel("Nome",{exact:true}).fill("Placa do bosque");
    await gm.getByLabel("Texto público").fill("Siga ao norte.");
    // A new point starts hidden.
    await expect(p.getByText("Nenhum ponto revelado.")).toHaveCount(1);
    await gm.getByLabel("Visibilidade").selectOption("public");
    await gm.getByRole("button",{name:"Salvar ponto"}).click();
    await p.getByRole("tab",{name:"Pontos"}).click();
    await expect(p.getByRole("button",{name:/Placa do bosque/})).toBeVisible();
    await gm.getByRole("button",{name:"Voltar à mesa"}).click();
    await p.getByRole("tab",{name:"Pontos"}).click();
    await p.getByRole("button",{name:/Placa do bosque/}).click();
    await expect(p.getByText("Siga ao norte.")).toBeVisible();
    await p.getByRole("button",{name:"Fechar"}).click();

    // Spell from the grimoire, seen by the other browser.
    await p.getByRole("button",{name:"Grimório"}).click();
    await p.getByLabel("Nível", {exact:true}).selectOption("3");
    await p.getByRole("button", {name:/^3\s+Bola de Fogo\s+Fireball\b/}).click();
    await p.getByRole("button",{name:"Conjurar na mesa"}).click();
    await p.getByRole("button", {name:"Mirar e resolver materiais manualmente"}).click();
    const board=p.getByTestId("board");const box=(await board.boundingBox())!;
    await board.click({position:{x:box.width/2,y:box.height/2}});
    // An area spell is previewed first; the second tap on the same square casts it.
    await expect(p.getByText(/Toque de novo na mesma casa/)).toBeVisible();
    await board.click({position:{x:box.width/2,y:box.height/2}});
    // The master is taken to the panel where the area's damage is settled.
    await expect(gm.getByRole("group",{name:"Área de Bola de Fogo"})).toBeVisible();
    await gm.getByRole("tab",{name:"Mesa"}).click();
    await expect(gm.getByText("Jogador conjurou Bola de Fogo.")).toBeVisible();
    await gm.screenshot({path:"/tmp/features.png"});

    // Saved look comes back in a new table.
    await p.getByRole("button",{name:"Sair"}).click();
    await gm.getByRole("button",{name:"Sair"}).click();
    await table(gm,p);
    await expect(gm.getByTestId("avatar-Jogador")).toHaveAttribute("data-appearance",/^sprite:/);
    await gm.waitForTimeout(600);await gm.screenshot({path:"/tmp/labels.png"});
    expect(errors).toEqual([]);
  }finally{await gmContext.close();await playerContext.close();}
});
