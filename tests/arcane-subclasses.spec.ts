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
const CASES=[
  {classId:"fighter",className:"Guerreiro",subclass:"Cavaleiro Arcano",fixedHand:false},
  {classId:"rogue",className:"Ladino",subclass:"Trapaceiro Arcano",fixedHand:true},
] as const;

for(const scenario of CASES)test(`${scenario.subclass} gains Intelligence spellcasting at level 3 without duplicating a subclass or spell source`,async({browser})=>{
  test.setTimeout(90000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:430,height:900}});
  const errors:string[]=[];
  for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  const pick=async(title:string,names:RegExp[])=>{for(const name of names)await choice(p,title).getByRole("button",{name}).first().click();};
  const {classId,className,subclass,fixedHand}=scenario;
  try{
    const code=await join(gm,"Mestre");
    await gm.getByRole("button",{name:"Compêndio"}).click();
    await gm.getByRole("button",{name:"Subclasses",exact:true}).click();
    const subList=gm.locator(".rules-list").getByRole("button");
    await expect(subList).toHaveCount(156,{timeout:15000});
    await gm.getByRole("searchbox",{name:"Buscar"}).fill(subclass);
    await expect(subList).toHaveCount(1);
    await subList.first().click();
    await expect(gm.getByRole("heading",{name:new RegExp(subclass)})).toBeVisible();
    await expect(gm.locator(".rules-detail")).toContainText("Inteligência");
    await expect(gm.locator(".rules-detail")).toContainText(/dependem da mesa|aplicação manual/i);

    await join(p,"Aventureiro",code);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption(classId);
    await p.getByLabel("Nível").selectOption("2");
    await p.getByLabel(/^Força \(/).fill("15");
    await p.getByLabel(/^Destreza \(/).fill("15");
    // A distinct spellcasting modifier from Strength/Dexterity: INT +4.
    await p.getByLabel(/^Inteligência \(/).fill("18");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await p.getByRole("button",{name:"Subir de nível"}).click();
    const subs=choice(p,"Subclasse");
    const wanted=subs.getByRole("button",{name:new RegExp("^"+subclass)});
    await expect(wanted).toHaveCount(1);
    await wanted.click();
    if(classId==="fighter")await choice(p,"Estilo de luta").getByRole("button",{name:/^Defesa/}).click();
    const cantrips=choice(p,"Truques da lista de mago"),spells=choice(p,"Magias preparadas da lista de mago");
    const confirm=p.getByRole("button",{name:"Confirmar nível 3"});
    await expect(confirm).toBeDisabled();
    await expect(choice(p,"Magias para o grimório")).toHaveCount(0);
    await expect(spells.getByRole("heading",{name:"Nível 2",exact:true})).toHaveCount(0);
    await expect(spells.getByRole("button",{name:/^Bola de Fogo/})).toHaveCount(0);
    if(fixedHand){
      await expect(cantrips.getByText("Mãos Mágicas já está incluída automaticamente.")).toBeVisible();
      await expect(cantrips.getByRole("button",{name:/^Mãos Mágicas.*já tem/})).toBeDisabled();
    }
    await pick("Truques da lista de mago",[/^Raio de Fogo/,/^Raio de Gelo/]);
    await pick("Magias preparadas da lista de mago",[/^Mísseis Mágicos/,/^Escudo Arcano/,/^Armadura Arcana/]);
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(p.getByText(new RegExp(className+" 3 · Proficiência"))).toBeVisible();
    await p.getByText(/Classes, traços e magias/).click();
    const summary=p.locator(".hero-summary");
    await expect(summary.getByText(new RegExp(className+" · CD"))).toContainText("14");
    await expect(summary.getByText(new RegExp(className+" · CD"))).toContainText("+6");
    await expect(summary.getByText(/Espaços nv\. 1:/)).toContainText("2");
    await expect(summary.getByText(/Espaços nv\. 2:/)).toHaveCount(0);
    await expect(summary.locator("p").filter({hasText:/^Grimório:/})).toHaveCount(0);
    if(fixedHand)await expect(summary.locator("p").filter({hasText:/^Truques:/})).toContainText("Mãos Mágicas");

    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    await p.getByRole("button",{name:"Grimório",exact:true}).click();
    const list=p.locator(".rules-list");
    await expect(list.getByRole("button")).toHaveCount(fixedHand?6:5);
    await p.getByLabel("Classe de origem").selectOption(classId);
    await list.getByRole("button",{name:/Mísseis Mágicos/}).click();
    await expect(p.locator(".rules-known-detail")).toContainText(className+": Preparada");
    if(fixedHand){
      await list.getByRole("button",{name:/Mãos Mágicas/}).click();
      await expect(p.locator(".rules-known-detail")).toContainText("Ladino: Truque");
    }
    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByRole("button",{name:"Subir de nível"}).click();
    await p.locator(".level-class-picker").getByRole("button",{name:/^Mago/}).click();
    // The same spells may be learned independently in the original class and Mago.
    await pick("Truques",[/^Raio de Fogo/,/^Mãos Mágicas/,/^Prestidigitação/]);
    await pick("Magias para o grimório",[/^Mãos Flamejantes/,/^Detectar Magia/,/^Armadura Arcana/,/^Mísseis Mágicos/,/^Escudo Arcano/,/^Sono/]);
    await pick("Magias preparadas",[/^Armadura Arcana/,/^Mísseis Mágicos/,/^Escudo Arcano/,/^Sono/]);
    await p.getByRole("button",{name:"Confirmar nível 4"}).click();
    await expect(p.getByText(new RegExp(className+" 3 / Mago 1 · Proficiência"))).toBeVisible();
    await p.getByText(/Classes, traços e magias/).click();
    await expect(summary.getByText(new RegExp(className+" · CD"))).toContainText("+6");
    await expect(summary.getByText(/Mago · CD/)).toContainText("+6");
    await expect(summary.getByText(/Espaços nv\. 1:/)).toContainText("3");
    await expect(summary.getByText(/Espaços nv\. 2:/)).toHaveCount(0);
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(430);
    await p.screenshot({path:test.info().outputPath("two-casting-classes.png")});
    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    await p.getByRole("button",{name:"Grimório",exact:true}).click();
    await expect(list.getByRole("button")).toHaveCount(10);
    await list.getByRole("button",{name:/Mísseis Mágicos/}).click();
    await expect(p.locator(".rules-known-detail")).toContainText(className+": Preparada");
    await expect(p.locator(".rules-known-detail")).toContainText("Mago: Preparada");
    await list.getByRole("button",{name:fixedHand?/Mãos Mágicas/:/Raio de Fogo/}).click();
    await expect(p.locator(".rules-known-detail")).toContainText(className+": Truque");
    await expect(p.locator(".rules-known-detail")).toContainText("Mago: Truque");
    await p.getByLabel("Classe de origem").selectOption(classId);
    await expect(list.getByRole("button")).toHaveCount(fixedHand?6:5);
    await p.getByLabel("Classe de origem").selectOption("wizard");
    await expect(list.getByRole("button")).toHaveCount(9);
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
