import {test,expect} from "@playwright/test";
test("a player fills a D&D sheet and rolls a skill with one tap, seen by the GM",async({browser})=>{
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:390,height:844}});
  // What reaches the player over the wire, to prove that the group list is the GM's alone.
  const received:string[]=[];p.on("websocket",ws=>ws.on("framereceived",f=>received.push(String(f.payload))));
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    const code=await gm.getByTestId("room-code").innerText();
    await p.getByPlaceholder("Código do convite").fill(code);
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("rogue");
    await p.getByLabel("Nível").selectOption("5");
    await p.getByLabel(/^Carisma \(/).fill("16");
    await p.getByLabel("Intimidação").selectOption("1");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await p.getByRole("button",{name:/Intimidação\s*\+6/}).click();
    const result=p.locator(".roll-options output");
    await expect(result).toContainText("Intimidação");
    const total=Number(await result.locator("strong").innerText());
    expect(total).toBeGreaterThanOrEqual(7);expect(total).toBeLessThanOrEqual(26);
    await p.screenshot({path:"/tmp/night/dnd-ficha.png"});
    // A later roll pops up over the GM's map without opening any screen.
    await p.waitForTimeout(700);
    await p.getByRole("button",{name:/Intimidação\s*\+6/}).click();
    await expect(gm.getByTestId("roll-toast")).toContainText("Jogador · Intimidação");
    await gm.screenshot({path:"/tmp/night/toast.png"});
    await gm.getByRole("button",{name:"Dados"}).click();
    await expect(gm.locator(".gd-history")).toContainText("Intimidação");
    await gm.getByRole("button",{name:"Voltar à mesa"}).click();
    await gm.getByRole("button",{name:"Ficha",exact:true}).click();
    await gm.locator("summary",{hasText:"Jogador · Ladino 5"}).click();
    await expect(gm.getByText(/Intimidação \+6/)).toBeVisible();
    await gm.screenshot({path:"/tmp/night/party.png"});
    expect(received.some(f=>f.includes("sheet:view"))).toBe(true);
    expect(received.some(f=>f.includes("sheet:party"))).toBe(false);
    // The sheet lives on the server, so it survives a reload.
    await p.reload();
    await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(code);
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await expect(p.getByRole("button",{name:/Intimidação\s*\+6/})).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
