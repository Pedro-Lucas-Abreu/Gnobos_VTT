import {test,expect,type Page} from "@playwright/test";

async function join(page:Page,name:string,code?:string){
  await page.goto("/",{waitUntil:"domcontentloaded",timeout:20000});await page.getByPlaceholder("Nome de aventureiro").fill(name,{timeout:10000});
  if(!code){await page.getByRole("button",{name:"Criar mesa como mestre"}).click({timeout:10000});await expect(page.getByTestId("room-code")).toBeVisible({timeout:10000});return page.getByTestId("room-code").innerText();}
  await page.getByPlaceholder("Código do convite").fill(code);
  await page.getByRole("button",{name:"Entrar como jogador"}).click({timeout:10000});
  await expect(page.getByTestId(`avatar-${name}`)).toBeVisible();
  return code;
}
const choice=(page:Page,title:string)=>page.getByRole("region",{name:title,exact:true});

test("a fighter levels up on a phone: gains, locked options, before and after",async({browser})=>{
  test.setTimeout(60000);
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
    await expect(p.getByRole("heading",{name:/Nível 3 para 4|Nível 3 → 4/})).toBeVisible();
    const confirm=p.getByRole("button",{name:"Confirmar nível 4"});
    await expect(confirm).toBeDisabled();
    await choice(p,"Subclasse").getByRole("button",{name:/Campeão/}).click();
    await choice(p,"Estilo de luta").getByRole("button",{name:/Defesa/}).click();
    await choice(p,"Maestria com armas").getByRole("button",{name:/Espada longa/}).click();
    const feats=choice(p,"Aumento de atributo ou talento");
    // A locked option can be inspected even in the large, folded catalog.
    await feats.getByRole("searchbox").fill("Dádiva do Destino");
    await feats.getByText(/Bloqueadas agora/).click();
    await expect(feats.getByRole("button",{name:/Dádiva do Destino.*Exige nível 19/})).toBeDisabled();
    await feats.getByRole("searchbox").fill("Aumento de Atributo");
    await feats.getByRole("button",{name:/^Aumento de Atributo/}).click();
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
    await gm.getByText(/Classes, traços e magias/).click();
    await expect(gm.getByText(/Maestrias: Espada longa/)).toBeVisible();
    expect(received.some(f=>f.includes("sheet:party"))).toBe(false);
    // Saved on the server, together with the choices.
    await p.reload();await join(p,"Jogador",code);await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByText(/Classes, traços e magias/).click();
    await expect(p.getByText("Crítico Aprimorado")).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});

test("a wizard finds, reads and prepares spells while levelling up",async({browser})=>{
  test.setTimeout(60000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:390,height:844}});
  const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
  try{
    const code=await join(gm,"Mestre");await join(p,"Jogador",code);await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("wizard");await p.getByLabel("Nível").selectOption("2");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await p.getByRole("button",{name:"Subir de nível"}).click();
    await choice(p,"Subclasse").getByRole("button",{name:/Evoca/}).click();
    const gift=choice(p,"Grimório: evocação grátis"),book=choice(p,"Magias para o grimório"),ready=choice(p,"Magias preparadas");
    await gift.getByRole("button",{name:/Mãos Flamejantes/}).click();await gift.getByRole("button",{name:/Despedaçar/}).click();
    // The big list is searched, and what is out of reach is folded with its reason.
    await expect(book.getByText(/Bloqueadas agora/)).toBeVisible();
    await book.getByRole("searchbox").fill("magic missile");
    const missile=book.getByRole("button",{name:/^Mísseis Mágicos/});
    const missileDetails=missile.locator("..").locator(".choice-spell-details");
    // Read the Portuguese summary, range and requirements before choosing. Opening details is not a pick.
    await expect(missile).toHaveAttribute("aria-pressed","false");
    await expect(missileDetails.getByText(/projéteis de energia/)).not.toBeVisible();
    await missileDetails.locator("summary").first().click();
    await expect(missileDetails.getByText(/projéteis de energia/)).toBeVisible();
    await expect(missileDetails.getByText("36 m / 120 pés",{exact:true})).toBeVisible();
    await expect(missileDetails.getByText("V (verbal) · S (somático)",{exact:true})).toBeVisible();
    await expect(missile).toHaveAttribute("aria-pressed","false");
    await expect(book.getByRole("button",{name:"Retirar Mísseis Mágicos de Magias para o grimório"})).toHaveCount(0);
    // Priced, consumed materials can also be checked without taking the spell.
    await book.getByRole("searchbox").fill("encontrar familiar");
    const familiar=book.getByRole("button",{name:/^Encontrar Familiar/});
    const familiarDetails=familiar.locator("..").locator(".choice-spell-details");
    await familiarDetails.locator("summary").first().click();
    await expect(familiarDetails.getByText("V (verbal) · S (somático) · M (material)",{exact:true})).toBeVisible();
    await expect(familiarDetails.getByText(/Incenso aceso de no mínimo 10 PO, consumido/)).toBeVisible();
    await expect(familiar).toHaveAttribute("aria-pressed","false");
    await book.getByRole("searchbox").fill("magic missile");
    await missile.click();await expect(missile).toHaveAttribute("aria-pressed","true");
    await missile.hover();
    // Hovering a selected dark card must not inherit the global opaque gold button background.
    await expect(missile).toHaveCSS("background-color","rgba(240, 180, 90, 0.09)");
    await book.getByRole("searchbox").fill("shield");
    await expect(missile).toHaveCount(0);
    // Search hides the card, but its chip remains accessible and removes it from the draft.
    const chip=book.getByRole("button",{name:"Retirar Mísseis Mágicos de Magias para o grimório"});
    await expect(chip).toBeVisible();await chip.click();await expect(chip).toHaveCount(0);
    await expect(ready.locator(".choice-card")).toHaveCount(2);
    await book.getByRole("searchbox").fill("magic missile");
    await missile.click();await expect(chip).toBeVisible();
    await book.getByRole("searchbox").fill("shield");await book.getByRole("button",{name:/^Escudo Arcano/}).click();
    // Only what is in the spellbook can be prepared, including what was just added.
    await expect(ready.locator(".choice-card")).toHaveCount(4);
    await ready.getByRole("button",{name:/^Mísseis Mágicos/}).click();
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await p.screenshot({path:test.info().outputPath("wizard-phone.png")});
    await p.getByRole("button",{name:"Confirmar nível 3"}).click();
    await expect(p.getByText(/Mago 3 ·/)).toBeVisible();
    await p.getByText(/Classes, traços e magias/).click();
    await expect(p.getByText(/Magias preparadas.*Mísseis Mágicos/)).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});

test("multiclass level-up unlocks a new class, keeps the original, and registers spells by origin",async({browser})=>{
  test.setTimeout(60000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:430,height:900}});
  const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
  const pick=async(title:string,names:RegExp[])=>{for(const name of names)await choice(p,title).getByRole("button",{name}).first().click();};
  try{
    const code=await join(gm,"Mestre");await join(p,"Multiclasse",code);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("fighter",{timeout:10000});
    await p.getByLabel(/^Força \(/).fill("15");
    await p.getByLabel(/^Inteligência \(/).fill("14");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await p.getByRole("button",{name:"Subir de nível"}).click();
    const picker=p.locator(".level-class-picker");
    await expect(picker.getByRole("button")).toHaveCount(12);
    await expect(picker.getByRole("button",{name:/^Druida/})).toBeDisabled();
    await expect(picker.getByRole("button",{name:/^Mago/})).toBeEnabled();
    await picker.getByRole("button",{name:/^Mago/}).click();
    await expect(p.getByRole("heading",{name:/Nível 1 para 2|Nível 1 → 2/})).toBeVisible();
    await expect(p.getByText("Mago · nível 1",{exact:true})).toBeVisible();
    await pick("Truques",[/^Raio de Fogo/,/^Mãos Mágicas/,/^Prestidigitação/]);
    await pick("Magias para o grimório",[/^Mãos Flamejantes/,/^Detectar Magia/,/^Armadura Arcana/,/^Mísseis Mágicos/,/^Escudo Arcano/,/^Sono/]);
    await pick("Magias preparadas",[/^Armadura Arcana/,/^Mísseis Mágicos/,/^Escudo Arcano/,/^Sono/]);
    const confirm=p.getByRole("button",{name:"Confirmar nível 2"});
    await expect(confirm).toBeEnabled();
    // Inspecting another class or tapping the current one does not discard choices.
    await picker.getByRole("button",{name:/^Guerreiro/}).click();
    await picker.getByRole("button",{name:/^Mago/}).click();
    await expect(confirm).toBeEnabled();
    await picker.getByRole("button",{name:/^Mago/}).click();
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(p.getByText(/Guerreiro 1 \/ Mago 1 · Proficiência/)).toBeVisible();
    await p.getByText(/Classes, traços e magias/).click();
    await expect(p.locator(".hero-summary").getByText(/Espaços nv\. 1:/)).toContainText("2");
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(430);
    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    await p.getByRole("button",{name:"Grimório"}).click();
    await expect(p.getByRole("button",{name:/Minhas magias/})).toHaveAttribute("aria-pressed","true");
    const list=p.locator(".rules-list");
    await expect(list.getByRole("button")).toHaveCount(9);
    await p.getByLabel("Classe de origem").selectOption("wizard");
    await list.getByRole("button",{name:/Mísseis Mágicos/}).click();
    await expect(p.getByRole("heading",{name:"Mísseis Mágicos",exact:true})).toBeVisible();
    await expect(p.locator(".rules-known-detail")).toContainText("Mago: Preparada");
    await list.getByRole("button",{name:/Detectar Magia/}).click();
    await expect(p.locator(".rules-known-detail")).toContainText("Mago: No grimório · não preparada");
    await p.getByLabel("Só preparadas, truques e concedidas").check();
    await expect(list.getByRole("button")).toHaveCount(7);
    await expect(list.getByRole("button",{name:/Detectar Magia/})).toHaveCount(0);
    await p.getByRole("button",{name:"Catálogo completo"}).click();
    await p.getByLabel("Buscar magia").fill("bola de fogo");
    await expect(list.getByRole("button",{name:/Bola de Fogo/}).first()).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});

test("the master imports one latest version and the player chooses the shared manual options",async({browser})=>{
  test.setTimeout(60000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:430,height:900}});
  const feat=(edition:number)=>({id:`sentinela-${edition}`,lineage:"sentinela-da-ponte",name:`Sentinela da Ponte ${edition}`,category:"general",edition,source:"Criação da mesa",requires:"",text:"Benefício narrativo conferido pelo mestre."});
  const subclass=(edition:number)=>({id:`guarda-${edition}`,lineage:"guarda-do-vale",classId:"fighter",name:`Guarda do Vale ${edition}`,edition,source:"Criação da mesa",summary:"Vigie o vale junto de seus aliados."});
  try{
    const code=await join(gm,"Mestre");
    await gm.getByRole("button",{name:"Compêndio"}).click();
    await gm.getByRole("button",{name:"Importar JSON"}).click();
    await gm.getByLabel("Arquivo de catálogo").setInputFiles({name:"opcoes-da-mesa.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({feats:[feat(2014),feat(2024)],subclasses:[subclass(2014),subclass(2024)]}))});
    await expect(gm.getByText("1 talentos e 1 subclasses válidos para importar.")).toBeVisible();
    await gm.getByRole("button",{name:"Importar opções da mesa"}).click();
    await expect(gm.locator(".rules-list").getByRole("button",{name:/Guarda do Vale 2024/})).toBeVisible();
    await expect(gm.locator(".rules-list").getByRole("button",{name:/Guarda do Vale 2014/})).toHaveCount(0);
    await join(p,"Guardião",code);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("fighter");
    await p.getByLabel("Nível").selectOption("3");
    await p.getByLabel(/^Força \(/).fill("16");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await p.getByRole("button",{name:"Subir de nível"}).click();
    const sub=choice(p,"Subclasse");
    await expect(sub.getByRole("button",{name:/Guarda do Vale 2014/})).toHaveCount(0);
    await sub.getByRole("button",{name:/Guarda do Vale 2024.*Aplicação manual/}).click();
    await choice(p,"Estilo de luta").getByRole("button",{name:/Defesa/}).click();
    await choice(p,"Maestria com armas").getByRole("button",{name:/Espada longa/}).click();
    const feats=choice(p,"Aumento de atributo ou talento");
    await feats.getByRole("searchbox").fill("Sentinela da Ponte");
    await expect(feats.getByRole("button",{name:/Sentinela da Ponte 2014/})).toHaveCount(0);
    await feats.getByRole("button",{name:/Sentinela da Ponte 2024.*Aplicação manual/}).click();
    await p.getByRole("button",{name:"Confirmar nível 4"}).click();
    await expect(p.getByText(/Guerreiro 4 · Proficiência/)).toBeVisible();
    await p.getByText(/Classes, traços e magias/).click();
    await expect(p.locator(".hero-summary").getByText("Guarda do Vale 2024",{exact:true}).first()).toBeVisible();
    await expect(p.locator(".hero-summary").getByText(/Talentos:.*Sentinela da Ponte 2024/)).toBeVisible();
    await p.getByText("Lembrete de talentos e estilos",{exact:true}).click();
    await expect(p.locator(".feat-reminders").getByText(/Benefício narrativo.*Aplicação manual/)).toBeVisible();
    await expect(p.getByRole("button",{name:/^Força\s*\+3/})).toBeVisible();
  }finally{await gm.close();await p.close();}
});

test("a Battle Master chooses and saves three maneuvers at level 3",async({browser})=>{
  test.setTimeout(60000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:390,height:844}});
  const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
  try {
    const code=await join(gm,"Mestre");await join(p,"Guerreiro",code);await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("fighter");await p.getByLabel("Nível").selectOption("2");
    await p.getByRole("button",{name:"Salvar ficha"}).click();await p.getByRole("button",{name:"Subir de nível"}).click();
    await choice(p,"Subclasse").getByRole("button",{name:/Mestre de Batalha/}).click();
    const maneuvers=choice(p,"Manobras do Mestre de Batalha"),confirm=p.getByRole("button",{name:"Confirmar nível 3"});
    await expect(confirm).toBeDisabled();
    await choice(p,"Estudioso da Guerra: perícia").getByRole("button",{name:/Atletismo/}).click();
    await choice(p,"Estudioso da Guerra: ferramenta de artesão").getByRole("button",{name:/Ferramentas de ferreiro/}).click();
    await maneuvers.getByRole("button",{name:/^Emboscada/}).click();
    await maneuvers.getByRole("button",{name:/^Ataque desarmante/}).click();
    await expect(confirm).toBeDisabled();
    await maneuvers.getByRole("button",{name:/^Aparar/}).click();
    await choice(p,"Estilo de luta").getByRole("button",{name:/Defesa/}).click();
    await expect(confirm).toBeEnabled();
    await confirm.click();await expect(p.getByText("Nível 3 alcançado!")).toBeVisible();
    await p.getByText(/Classes, traços e magias/).click();
    await expect(p.locator(".hero-summary")).toContainText("Emboscada");
    await expect(p.locator(".hero-summary")).toContainText("Aparar");
    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    await p.getByRole("tab",{name:"Combate"}).click();
    await p.getByRole("region",{name:"Combate"}).getByRole("button",{name:/^Guerreiro.*PV/}).click({timeout:10000});
    const die=p.getByRole("button",{name:/Dado de superioridade/});
    await expect(die).toContainText("4d8");
    await die.click();await expect(die).toContainText("3d8");
    await expect(p.getByText(/d8 = [1-8]\./)).toBeVisible();
    await gm.getByRole("tab",{name:"Combate"}).click();
    await gm.getByRole("button",{name:"Descanso curto",exact:true}).click();
    await expect(die).toContainText("4d8");

    expect(errors).toEqual([]);
  } finally {await gm.close();await p.close();}
});
