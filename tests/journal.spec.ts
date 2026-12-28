import {test,expect} from "@playwright/test";
test("the master's notes stay secret until shown; the party writes its own",async({browser})=>{
  const gm=await browser.newPage(),p=await browser.newPage();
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
    const write=async(page:typeof p,title:string,text:string)=>{
      await page.getByRole("button",{name:"Nova anotação"}).click();
      await page.getByLabel("Título").fill(title);await page.getByLabel("Texto").fill(text);
      await page.getByRole("button",{name:"Salvar"}).click();
      await expect(page.locator("summary",{hasText:title})).toBeVisible();
    };
    await gm.getByRole("button",{name:"Diário"}).click();
    await write(gm,"Vilao","O prefeito e o culpado.");
    await p.getByRole("button",{name:"Diário"}).click();
    await write(p,"Pistas","Pegadas perto do poço.");
    await expect(gm.locator("summary",{hasText:"Pistas"})).toBeVisible();
    await expect(p.locator("summary",{hasText:"Vilao"})).toHaveCount(0);
    expect(wire.join()).not.toContain("O prefeito e o culpado.");
    await gm.locator("summary",{hasText:"Vilao"}).click();
    await gm.waitForTimeout(300);
    await gm.getByRole("button",{name:"Mostrar aos jogadores"}).click();
    await expect(p.locator("summary",{hasText:"Vilao"})).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
