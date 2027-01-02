import {test,expect} from "@playwright/test";
test("the master places a foe, starts a fight and turns pass to the player",async({browser},info)=>{
  const gm=await browser.newPage(),p=await browser.newPage();
  const errors:string[]=[];
  const strikes={gm:0,player:0};
  for(const [side,page] of [["gm",gm],["player",p]] as const){
    page.on("pageerror",e=>errors.push(e.message));
    page.on("websocket",ws=>ws.on("framereceived",({payload})=>{
      const wire=String(payload);
      if(wire.includes("combat:impact")&&wire.includes("strike")&&wire.includes("slash"))strikes[side]++;
    }));
  }
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    await expect(p.getByRole("button",{name:"Iniciar combate"})).toHaveCount(0);
    await gm.getByRole("tab",{name:"Combate"}).click();
    await gm.getByRole("button",{name:"Novo inimigo"}).click();
    await gm.getByRole("button",{name:"Escolher casa no mapa"}).click();
    const board=gm.getByTestId("board");await expect(board.locator("canvas")).toBeVisible();
    const box=(await board.boundingBox())!,zoom=Math.min(box.width/(832+36),box.height/(544+36));
    await board.click({position:{x:box.width/2+(5.5*32-416)*zoom,y:box.height/2+(14.5*32-272)*zoom}});
    await expect(gm.getByRole("button",{name:/Goblin/})).toBeVisible();
    await p.getByRole("tab",{name:"Combate"}).click();
    await expect(p.getByRole("button",{name:/Goblin.*bem/})).toBeVisible();
    await gm.getByRole("button",{name:"Iniciar combate"}).click();
    await expect(p.getByTestId("turn")).toBeVisible();
    for(let i=0;i<3&&!(await p.getByTestId("turn").innerText()).includes("(você)");i++){
      await gm.getByRole("button",{name:"Encerrar turno"}).click();await gm.waitForTimeout(400);
    }
    await expect(p.getByTestId("turn")).toContainText("(você)");
    await p.getByText(/^Reação:/).click();
    await p.getByLabel("Outra reação").fill("Aparar");
    await p.getByRole("button",{name:"Usar reação"}).click();
    await expect(gm.getByText("Jogador usou a reação: Aparar.")).toBeVisible();
    await p.getByRole("button",{name:/Goblin/}).click();
    await p.getByRole("button",{name:"Atacar Goblin"}).click();
    await expect(p.getByText(/Jogador atacou Goblin/).first()).toBeVisible();
    await expect.poll(()=>strikes).toEqual({gm:1,player:1});
    await p.waitForTimeout(650);
    await p.screenshot({path:"/tmp/night/impact.png"});
    await p.screenshot({path:info.outputPath("player-combat.png")});
    await p.screenshot({path:"/tmp/night/reaction.png",fullPage:true});
    await gm.screenshot({path:info.outputPath("master-combat.png")});
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});

test("a bestiary foe arrives with its own picture",async({browser})=>{
  const gm=await browser.newPage();
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await gm.getByRole("tab",{name:"Combate"}).click();
    await gm.getByRole("button",{name:"Novo inimigo"}).click();
    await gm.getByLabel("Procurar criatura").fill("Ancient Red");
    await gm.locator(".poi-card button.poi-entry").first().click();
    await expect(gm.locator("img.monster-art")).toBeVisible();
    await gm.getByRole("button",{name:"Escolher casa no mapa"}).click();
    const board=gm.getByTestId("board");await expect(board.locator("canvas")).toBeVisible();
    const box=(await board.boundingBox())!,zoom=Math.min(box.width/(832+36),box.height/(544+36));
    await board.click({position:{x:box.width/2+(3.5*32-416)*zoom,y:box.height/2+(1.5*32-272)*zoom}});
    await gm.waitForTimeout(900);
    await gm.screenshot({path:"/tmp/night/foe.png"});
  }finally{await gm.close();}
});
