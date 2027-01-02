import {test,expect,type Page} from "@playwright/test";

async function join(page:Page,name:string,code?:string){
  await page.goto("/",{waitUntil:"domcontentloaded",timeout:20000});await page.getByPlaceholder("Nome de aventureiro").fill(name,{timeout:10000});
  if(!code){await page.getByRole("button",{name:"Criar mesa como mestre"}).click({timeout:10000});await expect(page.getByTestId("room-code")).toBeVisible({timeout:10000});return page.getByTestId("room-code").innerText();}
  await page.getByPlaceholder("Código do convite").fill(code);
  await page.getByRole("button",{name:"Entrar como jogador"}).click({timeout:10000});
  await expect(page.getByTestId(`avatar-${name}`)).toBeVisible();
  return code;
}

test("a beginner makes a wizard step by step on a phone, goes back, and levels up",async({browser})=>{
  test.setTimeout(60000);
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:390,height:844}});
  const received:string[]=[];p.on("websocket",ws=>ws.on("framereceived",f=>received.push(String(f.payload))));
  const errors:string[]=[];p.on("pageerror",e=>errors.push(e.message));
  const pick=async(title:string,...names:(string|RegExp)[])=>{for(const name of names)await p.getByRole("region",{name:title,exact:true}).getByRole("button",{name}).first().click();};
  const step=(name:string)=>p.getByRole("navigation",{name:"Etapas"}).getByRole("button",{name:new RegExp(name)}).click();
  const shot=async(name:string)=>{expect(await p.evaluate(()=>document.documentElement.scrollWidth),name).toBeLessThanOrEqual(390);await p.screenshot({path:test.info().outputPath(`${name}.png`)});};
  const quick=p.locator(".quick");
  try{
    const code=await join(gm,"Mestre");await join(p,"Novata",code);await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByRole("button",{name:"Criar passo a passo"}).click();
    await pick("Espécie",/^Humano/);await pick("Tamanho",/^Médio/);await shot("1-especie");
    await p.getByRole("button",{name:"Próxima: Classe"}).click();
    await pick("Classe",/^Guerreiro/);await expect(quick).toContainText("PV 11");
    // Changing the class moves the numbers and says what changed.
    await pick("Classe",/^Mago/);await expect(quick).toContainText("PV 7");await expect(quick).toContainText("PV máximos 11 → 7");
    await p.getByRole("button",{name:"Próxima: Antecedente"}).click();
    await pick("Antecedente",/^Sábio/);
    await expect(p.getByLabel("O que mudou")).toContainText("Arcanismo");
    await p.getByRole("button",{name:"Próxima: Atributos"}).click();
    await expect(p.getByLabel(/^Inteligência/)).toHaveValue("15");
    await p.getByRole("button",{name:/^Compra de pontos/}).click();
    await expect(p.getByText("0 pontos livres")).toBeVisible();await expect(p.getByRole("button",{name:"Aumentar Força"})).toBeDisabled();
    await p.getByRole("button",{name:/^Conjunto padrão/}).click();
    await pick("Bônus do antecedente",/^Inteligência/,/^Inteligência/,/^Constituição/);await expect(quick).toContainText("PV 8");await shot("2-atributos");
    await p.getByRole("button",{name:"Próxima: Perícias"}).click();
    // Already trained by the background: in sight, locked, with the reason.
    await expect(p.getByRole("region",{name:"Perícias da classe"}).getByRole("button",{name:/Arcanismo.*já é proficiente/})).toBeDisabled();
    await pick("Perícias da classe",/^Investigação/,/^Intuição/);await pick("Habilidoso: uma perícia",/^Percepção/);await pick("Idiomas",/^Élfico/,/^Dracônico/);
    await p.getByRole("button",{name:"Próxima: Talento"}).click();
    await pick("Iniciado em Magia: lista de magias",/^Mago/);await pick("Iniciado em Magia: atributo de conjuração",/^Inteligência/);
    await pick("Iniciado em Magia: truques",/^Luz \(/,/^Reparar/);await pick("Iniciado em Magia: magia de nível 1",/^Encontrar Familiar/);
    await pick("Versátil: talento de origem",/^Alerta/);
    await p.getByRole("button",{name:"Próxima: Magias"}).click();
    // A magia concedida por talento pode também ter uma origem de classe independente.
    await expect(p.getByRole("region",{name:"Truques",exact:true}).getByRole("button",{name:/^Luz \(/})).toBeEnabled();
    await pick("Truques",/^Raio de Fogo/,/^Mãos Mágicas/,/^Prestidigitação/);
    await pick("Magias para o grimório",/^Mãos Flamejantes/,/^Detectar Magia/,/^Armadura Arcana/,/^Mísseis Mágicos/,/^Escudo Arcano/,/^Sono/);
    await pick("Magias preparadas",/^Armadura Arcana/,/^Mísseis Mágicos/,/^Escudo Arcano/,/^Sono/);await shot("3-magias");
    await p.getByRole("button",{name:"Próxima: Equipamento"}).click();
    await pick("Equipamento da classe",/^Conjunto A/);
    const create=p.getByRole("button",{name:"Criar personagem"});await expect(create).toBeDisabled();
    await pick("Equipamento do antecedente",/^Conjunto A/);await expect(create).toBeEnabled();
    // Going back, and even leaving the screen, loses nothing.
    await step("Espécie");await expect(p.getByRole("region",{name:"Espécie",exact:true}).getByRole("button",{name:/^Humano/})).toHaveAttribute("aria-pressed","true");
    await p.getByRole("button",{name:"Voltar à ficha"}).click();await p.getByRole("button",{name:"Criar passo a passo"}).click();
    await step("Equipamento");await shot("4-equipamento");
    await p.setViewportSize({width:1280,height:800});await step("Classe");await p.screenshot({path:test.info().outputPath("5-desktop.png")});
    await p.setViewportSize({width:390,height:844});await step("Equipamento");
    await create.click();
    await expect(p.getByText("Personagem criado!")).toBeVisible();await expect(p.getByText(/Mago 1 · Proficiência/)).toBeVisible();
    // The sheet reminds the player what the selected feat already applies.
    await p.getByText(/Classes, traços e magias/).click();
    await p.getByText("Lembrete de talentos e estilos",{exact:true}).click();
    await expect(p.getByText(/A proficiência entra na iniciativa/)).toBeVisible();
    await p.getByText(/Classes, traços e magias/).click();
    // Alert adds the proficiency bonus to initiative, and one tap still rolls.
    await expect(p.getByRole("button",{name:/^Iniciativa\s*\+3/})).toBeVisible();
    await p.waitForTimeout(600);await p.getByRole("button",{name:/Percepção\s*\+4/}).click();
    await expect(p.locator(".roll-options output")).toContainText("Percepção");
    await p.getByRole("button",{name:"Subir de nível"}).click();
    await pick("Especialização",/^Arcanismo/);await pick("Magias para o grimório",/^Área Escorregadia/,/^Onda Trovejante/);await pick("Magias preparadas",/^Área Escorregadia/);
    await p.getByRole("button",{name:"Confirmar nível 2"}).click();
    await expect(p.getByText(/Mago 2 · Proficiência/)).toBeVisible();
    expect(received.some(f=>f.includes("sheet:party"))).toBe(false);
    await gm.getByRole("button",{name:"Ficha",exact:true}).click();await expect(gm.getByText(/Mago 2/).first()).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
