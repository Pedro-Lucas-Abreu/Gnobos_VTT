import {test,expect,type Page} from "@playwright/test";

async function join(page:Page,name:string,code?:string){
  await page.goto("/",{waitUntil:"domcontentloaded",timeout:20000});
  await page.getByPlaceholder("Nome de aventureiro").fill(name);
  if(!code){
    await page.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await expect(page.getByTestId("room-code")).toBeVisible();
    return page.getByTestId("room-code").innerText();
  }
  await page.getByPlaceholder("Código do convite").fill(code);
  await page.getByRole("button",{name:"Entrar como jogador"}).click();
  await expect(page.getByTestId(`avatar-${name}`)).toBeVisible();
  return code;
}

const choice=(page:Page,title:string)=>page.getByRole("region",{name:title,exact:true});
const UUID=/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const tickets=(frames:readonly string[])=>frames.filter(f=>f.includes("sheet:preparation")).flatMap(f=>f.match(UUID)?.[0]??[]);

test("a long rest privately lets a wizard exchange prepared spells and one cantrip, once",async({browser})=>{
  test.setTimeout(90000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:390,height:844}});
  const receivedGM:string[]=[],receivedPlayer:string[]=[],errors:string[]=[];
  for(const [page,received] of [[gm,receivedGM],[p,receivedPlayer]] as const){
    page.on("websocket",ws=>ws.on("framereceived",frame=>received.push(String(frame.payload))));
    page.on("pageerror",e=>errors.push(e.message));
  }
  const openSheet=()=>p.getByRole("button",{name:"Ficha",exact:true}).click();
  const prepare=p.getByRole("button",{name:"Preparar magias",exact:true});
  const pick=async(title:string,names:RegExp[])=>{for(const name of names)await choice(p,title).getByRole("button",{name}).first().click();};
  try{
    const code=await join(gm,"Mestre");await join(p,"Mago",code);
    // Start with a mundane class and take a genuine level of Wizard. The rest must
    // honor this class's book, not the character's total level.
    await openSheet();
    await p.getByLabel("Classe").selectOption("fighter");
    await p.getByLabel(/^Força \(/).fill("15");
    await p.getByLabel(/^Inteligência \(/).fill("14");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await p.getByRole("button",{name:"Subir de nível"}).click();
    await p.locator(".level-class-picker").getByRole("button",{name:/^Mago/}).click();
    await pick("Truques",[/^Raio de Fogo/,/^Mãos Mágicas/,/^Prestidigitação/]);
    await pick("Magias para o grimório",[/^Mãos Flamejantes/,/^Detectar Magia/,/^Armadura Arcana/,/^Mísseis Mágicos/,/^Escudo Arcano/,/^Sono/]);
    await pick("Magias preparadas",[/^Armadura Arcana/,/^Mísseis Mágicos/,/^Escudo Arcano/,/^Sono/]);
    await p.getByRole("button",{name:"Confirmar nível 2"}).click();
    await expect(p.getByText(/Guerreiro 1 \/ Mago 1 · Proficiência/)).toBeVisible();
    await expect(prepare).toHaveCount(0);

    await gm.getByRole("tab",{name:"Combate"}).click();
    const rest=gm.getByRole("button",{name:"Descanso longo",exact:true});
    await rest.click();
    await expect(prepare).toBeVisible();
    await expect.poll(()=>tickets(receivedPlayer).length).toBeGreaterThan(0);
    const ticket=tickets(receivedPlayer).at(-1)!;
    expect(receivedGM.some(frame=>frame.includes(ticket))).toBe(false);

    await prepare.click();
    await expect(p.getByRole("heading",{name:"Preparação de magias",exact:true})).toBeVisible();
    await expect(p.getByRole("heading",{name:"Mago · nível 1",exact:true})).toBeVisible();
    await expect(choice(p,"Magias de Mago").getByRole("button",{name:/^Bola de Fogo/})).toHaveCount(0);
    await p.getByRole("button",{name:"Retirar Sono de Magias de Mago"}).click();
    const confirm=p.getByRole("button",{name:"Confirmar preparação"});
    await expect(confirm).toBeDisabled();
    await choice(p,"Magias de Mago").getByRole("button",{name:/^Detectar Magia/}).click();
    await p.getByRole("button",{name:"Retirar Raio de Fogo de Truques de Mago"}).click();
    await expect(p.getByRole("button",{name:"Retirar Mãos Mágicas de Truques de Mago"})).toBeDisabled();
    await expect(confirm).toBeDisabled();
    await choice(p,"Truques de Mago").getByRole("button",{name:/^Raio de Gelo/}).click();
    await expect(p.locator(".rest-summary")).toContainText("Sono");
    await expect(p.locator(".rest-summary")).toContainText("Detectar Magia");
    await expect(p.locator(".rest-summary")).toContainText("Raio de Gelo");
    await expect(confirm).toBeEnabled();
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await p.screenshot({path:test.info().outputPath("rest-preparation-phone.png")});
    await confirm.click();
    await expect(p.getByText("Escolhas de classe preparadas para este descanso longo.")).toBeVisible();
    await expect(prepare).toHaveCount(0);

    await p.getByText(/Classes, traços e magias/).click();
    const summary=p.locator(".hero-summary");
    await expect(summary.locator("p").filter({hasText:/^Truques:/})).toContainText("Raio de Gelo");
    await expect(summary.locator("p").filter({hasText:/^Truques:/})).not.toContainText("Raio de Fogo");
    await expect(summary.locator("p").filter({hasText:/^Magias preparadas:/})).toContainText("Detectar Magia");
    await expect(summary.locator("p").filter({hasText:/^Magias preparadas:/})).not.toContainText("Sono");
    await expect(summary.getByText(/Espaços nv\. 1:/)).toContainText("2");

    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    await p.getByRole("button",{name:"Grimório",exact:true}).click();
    const list=p.locator(".rules-list");
    await expect(list.getByRole("button")).toHaveCount(9);
    await list.getByRole("button",{name:/Detectar Magia/}).click();
    await expect(p.locator(".rules-known-detail")).toContainText("Mago: Preparada");
    await list.getByRole("button",{name:/Sono/}).click();
    await expect(p.locator(".rules-known-detail")).toContainText("Mago: No grimório · não preparada");
    await list.getByRole("button",{name:/Raio de Gelo/}).click();
    await expect(p.locator(".rules-known-detail")).toContainText("Mago: Truque");
    await expect(list.getByRole("button",{name:/Raio de Fogo/})).toHaveCount(0);

    // The server has consumed the ticket even across reconnect. A new long rest
    // opens a new one, retaining the previous selections.
    await p.reload();await join(p,"Mago",code);await openSheet();
    await expect(p.getByText(/Guerreiro 1 \/ Mago 1 · Proficiência/)).toBeVisible();
    await expect(prepare).toHaveCount(0);
    await rest.click();
    await expect(prepare).toBeVisible();
    await expect.poll(()=>tickets(receivedPlayer).at(-1)).not.toBe(ticket);
    await prepare.click();
    await expect(p.getByRole("button",{name:"Retirar Detectar Magia de Magias de Mago"})).toBeVisible();
    await expect(p.getByRole("button",{name:"Retirar Raio de Gelo de Truques de Mago"})).toBeVisible();
    await p.getByRole("button",{name:"Manter escolhas atuais"}).click();
    await expect(p.getByText("Escolhas de classe preparadas para este descanso longo.")).toBeVisible();
    await expect(p.getByText(/Guerreiro 1 \/ Mago 1 · Proficiência/)).toBeVisible();
    await expect(prepare).toHaveCount(0);
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
