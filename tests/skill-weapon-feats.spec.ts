import {test,expect,type Page} from "@playwright/test";

async function join(page:Page,name:string,code?:string){
  page.setDefaultTimeout(10000);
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
async function openFighterLevelUp(p:Page){
  await p.getByRole("button",{name:"Subir de nível"}).click();
  await choice(p,"Subclasse").getByRole("button",{name:/^Campeão/}).click();
  await choice(p,"Estilo de luta").getByRole("button",{name:/^Defesa/}).click();
  await choice(p,"Maestria com armas").getByRole("button",{name:/^Espada longa/}).click();
}
async function selectFeat(p:Page,name:string){
  const feats=choice(p,"Aumento de atributo ou talento");
  await feats.getByRole("searchbox").fill(name);
  const card=feats.getByRole("button",{name:new RegExp("^"+name)});
  await expect(card).toHaveCount(1);
  await card.click();
}
async function assertSummary(p:Page,name:string){
  await p.getByText(/Classes, traços e magias/).click();
  await p.getByText("Lembrete de talentos e estilos",{exact:true}).click();
  await expect(p.locator(".feat-reminders").getByRole("heading",{name})).toBeVisible();
}

const SKILL_FEATS=[
  {name:"Observador",id:"hb-f-observant",ability:"Sabedoria",skill:"Percepção",rank:"1",before:"+5",after:"+8",chooseAbility:true},
  {name:"Mente Aguçada",id:"hb-f-keen-mind",ability:"Inteligência",skill:"História",rank:"0",before:"+3",after:"+6",chooseAbility:false},
] as const;
for(const feat of SKILL_FEATS)test(`${feat.name} advances the selected skill and attribute and persists its roll modifier`,async({browser})=>{
  test.setTimeout(60000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:430,height:900}});
  const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
  try{
    const code=await join(gm,"Mestre");await join(p,"Jogador",code);
    await p.waitForTimeout(1000);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("fighter");
    await p.getByLabel("Nível").selectOption("3");
    await p.getByLabel(/^Força \(/).fill("16");
    await p.getByLabel(new RegExp("^"+feat.ability+" \\(")).fill("17");
    await p.locator("label").filter({hasText:new RegExp("^"+feat.skill)}).locator("select").selectOption(feat.rank);
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await openFighterLevelUp(p);
    await selectFeat(p,feat.name);
    const abilities=choice(p,feat.name+": atributos");
    if(feat.chooseAbility){await abilities.getByRole("button",{name:new RegExp("^"+feat.ability)}).click();}
    else await expect(abilities).toHaveCount(0);
    const skill=choice(p,feat.name+": perícia");
    await expect(skill.getByRole("button",{name:/^Atletismo/})).toHaveCount(0);
    await skill.getByRole("button",{name:new RegExp("^"+feat.skill)}).click();
    await expect(p.getByRole("row",{name:`${feat.ability} 17 (+3) 18 (+4)`,exact:true})).toBeVisible();
    await p.getByRole("button",{name:"Confirmar nível 4"}).click();
    const skillRow=p.locator(".sheet .check-button").filter({hasText:feat.skill});
    await expect(skillRow).toHaveText(new RegExp(feat.skill+"\\s*"+feat.after.replace("+","\\+")));
    await skillRow.click();
    const result=p.locator(".roll-options output");
    await expect(result).toContainText(feat.skill);
    await expect(result.locator("small")).toContainText("("+feat.after+")");
    await assertSummary(p,feat.name);
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});

test("Great Weapon Master requires Strength 13 and applies its Strength increase without an additional choice",async({browser})=>{
  test.setTimeout(60000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:430,height:900}});
  const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
  try{
    const code=await join(gm,"Mestre");await join(p,"Jogador",code);
    await p.waitForTimeout(1000);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("fighter");
    await p.getByLabel("Nível").selectOption("3");
    await p.getByLabel(/^Força \(/).fill("12");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await p.getByRole("button",{name:"Subir de nível"}).click();
    const feats=choice(p,"Aumento de atributo ou talento");
    await feats.getByRole("searchbox").fill("Mestre de Armas Grandes");
    await feats.getByText(/Bloqueadas agora/).click();
    await expect(feats.getByRole("button",{name:/^Mestre de Armas Grandes.*Força 13/})).toBeDisabled();
    await p.getByRole("button",{name:"Voltar à ficha"}).click();
    await p.getByRole("button",{name:"Editar ficha"}).click();
    await p.getByLabel(/^Força \(/).fill("13");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await openFighterLevelUp(p);
    await selectFeat(p,"Mestre de Armas Grandes");
    await expect(choice(p,"Mestre de Armas Grandes: atributos")).toHaveCount(0);
    await expect(p.getByRole("row",{name:"Força 13 (+1) 14 (+2)",exact:true})).toBeVisible();
    await p.getByRole("button",{name:"Confirmar nível 4"}).click();
    await expect(p.locator(".sheet .check-button").filter({hasText:/^Força\s*\+2$/})).toBeVisible();
    await assertSummary(p,"Mestre de Armas Grandes");
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
