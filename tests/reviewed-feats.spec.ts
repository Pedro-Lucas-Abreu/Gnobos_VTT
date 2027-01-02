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
const pick=(page:Page,title:string,name:RegExp)=>choice(page,title).getByRole("button",{name}).first().click();
async function levelThree(page:Page,classId:string){
  await page.getByRole("button",{name:"Ficha",exact:true}).click();
  await page.getByLabel("Classe").selectOption(classId);
  await page.getByLabel("Nível").selectOption("3");
  await page.getByLabel(/^Força \(/).fill("16");
  await page.getByLabel(/^Inteligência \(/).fill("17");
  await page.getByRole("button",{name:"Salvar ficha"}).click();
  await page.getByRole("button",{name:"Subir de nível"}).click();
}

test("War Caster raises a chosen mental attribute and automatically gives concentration advantage",async({browser})=>{
  test.setTimeout(90000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:430,height:900}});
  const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
  try{
    const code=await join(gm,"Mestre");await join(p,"Conjurador",code);
    await levelThree(p,"wizard");
    await pick(p,"Subclasse",/^Evoca/);
    const feats=choice(p,"Aumento de atributo ou talento");
    await feats.getByRole("searchbox").fill("Conjurador de Guerra");
    await feats.getByRole("button",{name:/^Conjurador de Guerra/}).click();
    await pick(p,"Conjurador de Guerra: atributos",/^Inteligência/);
    await expect(p.getByRole("row",{name:"Inteligência 17 (+3) 18 (+4)"})).toBeVisible();
    await pick(p,"Truques",/^Raio de Fogo/);
    await pick(p,"Magias para o grimório",/^Mísseis Mágicos/);
    await pick(p,"Magias para o grimório",/^Escudo Arcano/);
    await pick(p,"Magias preparadas",/^Mísseis Mágicos/);
    const confirm=p.getByRole("button",{name:"Confirmar nível 4"});
    await expect(confirm).toBeEnabled();await confirm.click();
    await expect(p.getByText(/Mago 4 · Proficiência/)).toBeVisible();
    await expect(p.getByRole("button",{name:/^Inteligência\s*\+4/})).toBeVisible();
    const concentration=p.getByRole("button",{name:/^Testar concentração/});
    await expect(p.getByText(/Conjurador de Guerra: vantagem automática neste teste/)).toBeVisible();
    await p.getByRole("button",{name:"Normal",exact:true}).click();
    await concentration.click();
    const result=p.locator(".roll-options output");
    await expect(result).toContainText(/Concentração/i);
    await expect(result.locator("small")).toHaveText(/\d+,\s*\d+/);
    // Only concentration gains the feat's advantage, and manual disadvantage cancels it.
    await p.waitForTimeout(600);
    await p.getByRole("button",{name:"Desvantagem",exact:true}).click();
    await concentration.click();
    await expect(result.locator("small")).toHaveText(/^\d+(?: \([+-]\d+\))?$/);
    await p.waitForTimeout(600);
    await p.getByRole("button",{name:/^Resist\. Constituição/}).click();
    await expect(result).toContainText(/Constituição/i);
    await expect(result.locator("small")).toHaveText(/^\d+(?: \([+-]\d+\))?$/);
    await p.getByText(/Classes, traços e magias/).click();
    await p.getByText("Lembrete de talentos e estilos",{exact:true}).click();
    await expect(p.locator(".feat-reminders").getByRole("heading",{name:"Conjurador de Guerra"})).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});

const TOUCHED=[
  {name:"Tocado pelas Fadas",id:"hb-f-fey-touched",fixed:"Passo Nebuloso",fixedId:"misty-step",selected:"Enfeitiçar Pessoa",selectedId:"charm-person",wrong:"Vitalidade Falsa"},
  {name:"Tocado pelas Sombras",id:"hb-f-shadow-touched",fixed:"Invisibilidade",fixedId:"invisibility",selected:"Vitalidade Falsa",selectedId:"false-life",wrong:"Enfeitiçar Pessoa"},
] as const;

for(const feat of TOUCHED)test(`${feat.name} grants independent spell sources and separate long-rest free uses without a casting class`,async({browser})=>{
  test.setTimeout(90000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:1280,height:900}});
  const received:string[]=[],errors:string[]=[];
  p.on("websocket",ws=>ws.on("framereceived",f=>received.push(String(f.payload))));
  p.on("pageerror",e=>errors.push(e.message));
  const registered=()=>received.filter(f=>f.includes("Conjuração sem espaço registrada.")).length;
  const openGrimoire=()=>p.getByRole("button",{name:"Grimório",exact:true}).click();
  const castSource=p.getByLabel("Origem e atributo de conjuração"),resource=p.getByLabel("Espaço de magia");
  const list=p.locator(".rules-list");
  async function openSpell(name:string){
    await list.getByRole("button",{name:new RegExp(name)}).click();
    await expect(p.locator(".rules-known-detail")).toContainText(feat.name);
    await p.getByRole("button",{name:"Conjurar na mesa",exact:true}).click();
    await expect(castSource).toHaveValue(`feat:${feat.id}`);
    await expect(castSource.locator("option:checked")).toContainText("(+4)");
  }
  async function spend(){
    const before=registered();
    await p.getByRole("button",{name:"Mirar e resolver materiais manualmente"}).click();
    await expect(p.getByText(/Toque no mapa para mirar/)).toBeVisible();
    await p.getByTestId("board").click();
    await expect.poll(registered).toBeGreaterThan(before);
  }
  try{
    const code=await join(gm,"Mestre");await join(p,"Explorador",code);
    await levelThree(p,"fighter");
    await pick(p,"Subclasse",/^Campeão/);await pick(p,"Estilo de luta",/^Defesa/);await pick(p,"Maestria com armas",/^Espada longa/);
    const feats=choice(p,"Aumento de atributo ou talento");
    await feats.getByRole("searchbox").fill("Conjurador de Guerra");
    await feats.getByText(/Bloqueadas agora/).click();
    await expect(feats.getByRole("button",{name:/^Conjurador de Guerra.*Exige/})).toBeDisabled();
    await feats.getByRole("searchbox").fill(feat.name);
    await feats.getByRole("button",{name:new RegExp("^"+feat.name)}).click();
    await pick(p,feat.name+": atributos",/^Inteligência/);
    const spellChoice=choice(p,feat.name+": magia de nível 1");
    await expect(spellChoice.getByRole("button",{name:new RegExp("^"+feat.wrong)})).toHaveCount(0);
    await spellChoice.getByRole("button",{name:new RegExp("^"+feat.selected)}).click();
    await p.getByRole("button",{name:"Confirmar nível 4"}).click();
    await expect(p.getByText(/Guerreiro 4 · Proficiência/)).toBeVisible();
    await expect(p.getByRole("button",{name:/^Inteligência\s*\+4/})).toBeVisible();
    await p.getByRole("button",{name:"Voltar à mesa"}).click();

    await openGrimoire();await expect(list.getByRole("button")).toHaveCount(2);
    await openSpell(feat.fixed);
    await expect(resource).toHaveValue(`free:${feat.id}:${feat.fixedId}`);
    await spend();

    await openGrimoire();await openSpell(feat.fixed);
    // The fixed spell is spent, but the chosen spell still has its own free use.
    await expect(resource.locator("option",{hasText:"Uso gratuito"})).toHaveCount(0);
    await p.getByRole("button",{name:"Voltar ao grimório"}).click();
    await openSpell(feat.selected);
    await expect(resource).toHaveValue(`free:${feat.id}:${feat.selectedId}`);
    await p.waitForTimeout(1100);
    await spend();
    await openGrimoire();await openSpell(feat.selected);
    await expect(resource.locator("option",{hasText:"Uso gratuito"})).toHaveCount(0);

    await gm.getByRole("tab",{name:"Combate"}).click();
    await gm.getByRole("button",{name:"Descanso longo",exact:true}).click();
    await expect(resource).toHaveValue(`free:${feat.id}:${feat.selectedId}`);
    await p.getByRole("button",{name:"Voltar ao grimório"}).click();
    await openSpell(feat.fixed);
    await expect(resource).toHaveValue(`free:${feat.id}:${feat.fixedId}`);
    await p.screenshot({path:test.info().outputPath("feat-free-spell.png")});
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
