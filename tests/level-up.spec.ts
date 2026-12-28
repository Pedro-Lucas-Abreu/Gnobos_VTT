import {test,expect,type Page} from "@playwright/test";

async function join(page:Page,name:string,code?:string){
  await page.goto("/");await page.getByPlaceholder("Nome de aventureiro").fill(name);
  if(!code){await page.getByRole("button",{name:"Criar mesa como mestre"}).click();return page.getByTestId("room-code").innerText();}
  await page.getByPlaceholder("Código do convite").fill(code);
  await page.getByRole("button",{name:"Entrar como jogador"}).click();
  await expect(page.getByTestId(`avatar-${name}`)).toBeVisible();
  return code;
}
const choice=(page:Page,title:string)=>page.getByRole("region",{name:title,exact:true});

test("a fighter levels up on a phone: gains, locked options, before and after",async({browser})=>{
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:390,height:844}});
  const received:string[]=[];p.on("websocket",ws=>ws.on("framereceived",f=>received.push(String(f.payload))));
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    const code=await join(gm,"Mestre");await join(p,"Jogador",code);
    await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("fighter");await p.getByLabel("Nível").selectOption("3");
    await p.getByLabel(/^Força \(/).fill("16");
    await p.getByRole("button",{name:"Adicionar ataque"}).click();
    await p.getByLabel("Nome",{exact:true}).fill("Espada longa");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await p.getByRole("button",{name:"Subir de nível"}).click();
    await expect(p.getByRole("heading",{name:/Guerreiro 3 para 4|Guerreiro 3 → 4/})).toBeVisible();
    const confirm=p.getByRole("button",{name:"Confirmar nível 4"});
    await expect(confirm).toBeDisabled();
    await choice(p,"Subclasse").getByRole("button",{name:/Campeão/}).click();
    await choice(p,"Estilo de luta").getByRole("button",{name:/Defesa/}).click();
    await choice(p,"Maestria com armas").getByRole("button",{name:/Espada longa/}).click();
    const feats=choice(p,"Aumento de atributo ou talento");
    // A locked option stays in sight and says why.
    await expect(feats.getByRole("button",{name:/Dádiva do Destino.*Exige nível 19/})).toBeDisabled();
    await feats.getByRole("button",{name:/Aumento de Atributo/}).click();
    const strength=choice(p,"Aumento de Atributo: atributos").getByRole("button",{name:/^Força/});
    await strength.click();await expect(confirm).toBeDisabled();await strength.click();
    await expect(p.getByRole("row",{name:"Força 16 (+3) 18 (+4)"})).toBeVisible();
    await expect(p.getByRole("row",{name:/Ataque: Espada longa \+5 \+6/})).toBeVisible();
    // Nothing spills sideways on a phone.
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await p.screenshot({path:test.info().outputPath("level-up-phone.png")});
    await confirm.click();
    await expect(p.getByText(/Guerreiro 4 ·/)).toBeVisible();
    await expect(p.getByText("Nível 4 alcançado!")).toBeVisible();
    // One tap still rolls, now with the new number.
    await p.waitForTimeout(600);
    await p.getByRole("button",{name:/^Espada longa\s*\+6/}).click();
    await expect(p.locator(".roll-options output")).toContainText("Ataque: Espada longa");
    // The master follows the group; the player never receives that list.
    await gm.getByRole("button",{name:"Ficha",exact:true}).click();
    await gm.getByText("Jogador",{exact:true}).first().click();
    await gm.getByText(/Classe, traços e magias/).click();
    await expect(gm.getByText(/Maestrias: Espada longa/)).toBeVisible();
    expect(received.some(f=>f.includes("sheet:party"))).toBe(false);
    // Saved on the server, together with the choices.
    await p.reload();await join(p,"Jogador",code);await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByText(/Classe, traços e magias/).click();
    await expect(p.getByText("Crítico Aprimorado")).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
