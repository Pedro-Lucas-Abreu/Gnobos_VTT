import {test,expect,type Page,type Browser} from "@playwright/test";
import {mkdirSync} from "node:fs";
import {join as pathJoin} from "node:path";

const demoDir=process.env.GNOBOS_DEMO_DIR;
const recordDir=process.env.GNOBOS_RECORD_DIR;
if(demoDir)mkdirSync(demoDir,{recursive:true});
if(recordDir)mkdirSync(recordDir,{recursive:true});

async function open(browser:Browser,name:string,code?:string,phone=false){
  const viewport=phone?{width:390,height:844}:{width:1440,height:900};
  const ctx=await browser.newContext({viewport,...(recordDir&&!phone?{recordVideo:{dir:recordDir,size:{width:1280,height:800}}}:{})});
  const page=await ctx.newPage();
  const received:string[]=[]; const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("websocket",ws=>ws.on("framereceived",frame=>received.push(String(frame.payload))));
  await page.goto("/");
  await page.getByPlaceholder("Nome de aventureiro").fill(name);
  if(!code)await page.getByRole("button",{name:"Criar mesa como mestre"}).click();
  else {await page.getByPlaceholder("Código do convite").fill(code);await page.getByRole("button",{name:"Entrar como jogador"}).click();}
  const room=await page.getByTestId("room-code").innerText();
  await expect(page.getByTestId("avatar-"+name)).toBeVisible();
  return {ctx,page,room,received,errors};
}
async function pointAt(page:Page,x:number,y:number){
  const board=page.getByTestId("board");
  await expect(board.locator("canvas")).toBeVisible();
  // The flex panel can resize the map between target selections.
  await expect.poll(async()=>{const box=await board.boundingBox(),canvas=await board.locator("canvas").boundingBox();return !!box&&!!canvas&&Math.abs(box.height-canvas.height)<=2&&Math.abs(box.width-canvas.width)<=2;}).toBe(true);
  const box=(await board.boundingBox())!,zoom=Math.min(box.width/868,box.height/580);
  const position={x:box.width/2+((x+.5)*32-416)*zoom,y:box.height/2+((y+.5)*32-272)*zoom};
  await board.click({position});
}
function entry(page:Page,name:string){return page.locator(".combat-panel button.poi-entry").filter({hasText:name});}
async function addNpc(page:Page,name:string,x:number,initiative:number,attack=3){
  await page.getByRole("button",{name:"Novo inimigo"}).click();
  await page.getByLabel("Nome",{exact:true}).fill(name);
  await page.getByLabel("Iniciativa",{exact:true}).fill(String(initiative));
  await page.getByLabel("Bônus de ataque",{exact:true}).fill(String(attack));
  await page.getByLabel("PV máximos",{exact:true}).fill("200");
  await page.getByLabel("CD das magias").fill("40");
  await page.getByRole("button",{name:"Escolher casa no mapa"}).click();
  await pointAt(page,x,14);
  await expect(entry(page,name)).toBeVisible();
}
async function advanceTo(gm:Page,name:string){
  for(let i=0;i<10;i++){
    if((await gm.getByTestId("turn").innerText()).includes(name))return;
    const previous=await gm.getByTestId("turn").innerText();
    await gm.getByRole("button",{name:"Encerrar turno"}).click();
    await expect(gm.getByTestId("turn")).not.toHaveText(previous);
    await gm.waitForTimeout(180);
  }
  throw Error("Turn did not arrive: "+name);
}
async function chooseSpell(page:Page,query:string,match:RegExp,monster?:string){
  if(monster){await entry(page,monster).click();await page.getByRole("button",{name:"Conjurar como "+monster}).click();}
  else await page.getByRole("button",{name:"Grimório",exact:true}).click();
  await page.getByLabel("Buscar magia").fill(query);
  await page.locator(".rules-list-item").filter({hasText:match}).first().click();
  await page.getByRole("button",{name:"Conjurar na mesa"}).click();
}
const aim=(p:Page)=>p.getByTestId("multi-aim");
const confirm=(p:Page)=>p.getByTestId("confirm-multi-cast");
const count=(p:Page)=>aim(p).locator(".multi-aim-count");
async function selectName(page:Page,name:string){
  const list=aim(page).getByLabel("Escolher alvo");
  const option=list.locator("option").filter({hasText:name});
  await expect(option).toHaveCount(1);
  await list.selectOption(await option.getAttribute("value")??"");
  await aim(page).getByRole("button",{name:"Adicionar",exact:true}).click();
}
const hits=(received:string[])=>received.filter(f=>f.includes("spell:effect")).length;
async function shot(page:Page,file:string){
  if(demoDir)await page.screenshot({path:pathJoin(demoDir,file)});
  await page.screenshot({path:test.info().outputPath(file)});
}

test("GM can distribute an upcast ray, keep repeated targets, then select distinct chain targets",async({browser})=>{
  test.setTimeout(90000);
  const gm=await open(browser,"Mestre"),player=await open(browser,"Ranger",gm.room);
  const g=gm.page,p=player.page;
  try{
    await g.getByRole("tab",{name:"Combate"}).click();
    await addNpc(g,"Arcanista",7,20,30);
    await addNpc(g,"Sentinela",10,-20);
    await addNpc(g,"Guardião",12,-20);
    await addNpc(g,"Batedor",15,-20);
    await g.getByRole("button",{name:"Iniciar combate"}).click();
    await expect(g.getByTestId("turn")).toBeVisible();
    await advanceTo(g,"Arcanista");
    await chooseSpell(g,"Raio Ardente",/Raio Ardente\s*Scorching Ray/,"Arcanista");
    await expect(g.getByLabel("Conjurar a partir de").locator("option:checked")).toHaveText("Arcanista");
    await g.getByLabel("Círculo da conjuração").selectOption("3");
    await expect(g.getByText("4 raios · 2d6 de fogo cada")).toBeVisible();
    await g.getByRole("button",{name:"Mirar e resolver automaticamente",exact:true}).click();
    await expect(count(g)).toHaveText("0/4 raios");
    await expect(confirm(g)).toBeDisabled();
    await pointAt(g,10,14);await expect(count(g)).toHaveText("1/4 raios");
    await pointAt(g,10,14);await expect(count(g)).toHaveText("2/4 raios");
    await aim(g).getByRole("button",{name:"Remover raio 1"}).click();
    await expect(count(g)).toHaveText("1/4 raios");
    await aim(g).getByRole("button",{name:"Limpar"}).click();
    await expect(count(g)).toHaveText("0/4 raios");
    await pointAt(g,9,14);await expect(aim(g).getByRole("alert")).toContainText("Escolha uma criatura");
    await aim(g).getByRole("button",{name:"Cancelar"}).click();
    await expect(aim(g)).toHaveCount(0);
    await expect(g.getByText(/Movimento: .*Ação: disponível/)).toBeVisible();
    // Reopening starts fresh; neither target selection nor cancel spent the NPC's action.
    await chooseSpell(g,"Raio Ardente",/Raio Ardente\s*Scorching Ray/,"Arcanista");
    await g.getByLabel("Círculo da conjuração").selectOption("3");
    await g.getByRole("button",{name:"Mirar e resolver automaticamente",exact:true}).click();
    await pointAt(g,10,14);await expect(count(g)).toHaveText("1/4 raios");
    await pointAt(g,10,14);await expect(count(g)).toHaveText("2/4 raios");
    await selectName(g,"Guardião");await expect(count(g)).toHaveText("3/4 raios");
    await expect(confirm(g)).toBeDisabled();
    await selectName(g,"Batedor");await expect(count(g)).toHaveText("4/4 raios");
    await expect(aim(g).locator("li").filter({hasText:"Sentinela"})).toHaveCount(2);
    await expect(confirm(g)).toBeEnabled();
    await shot(g,"ray-aim-desktop.png");
    const beforeG=hits(gm.received),beforeP=hits(player.received);
    await confirm(g).click();
    await expect(aim(g)).toHaveCount(0);
    await expect(g.getByText(/Movimento: .*Ação: usada/)).toBeVisible();
    await expect.poll(()=>hits(gm.received)-beforeG).toBe(4);
    await expect.poll(()=>hits(player.received)-beforeP).toBe(4);
    await g.waitForTimeout(360);await shot(g,"ray-effect-desktop.png");
    await g.waitForTimeout(900);
    await g.getByRole("button",{name:"Encerrar turno"}).click();
    await expect(g.getByTestId("turn")).not.toContainText("Arcanista");
    await advanceTo(g,"Arcanista");

    await chooseSpell(g,"Relâmpago em Cadeia",/Corrente de Relâmpagos\s*Chain Lightning/,"Arcanista");
    await g.getByRole("button",{name:"Mirar e resolver automaticamente",exact:true}).click();
    await expect(count(g)).toHaveText("0/4 alvos");
    await pointAt(g,10,14);await expect(count(g)).toHaveText("1/4 alvos");
    await expect(confirm(g)).toBeEnabled();
    await pointAt(g,10,14);
    await expect(aim(g).getByRole("alert")).toContainText("já recebe");
    await expect(count(g)).toHaveText("1/4 alvos");
    await selectName(g,"Guardião");
    await selectName(g,"Batedor");
    await expect(count(g)).toHaveText("3/4 alvos");
    await aim(g).getByRole("button",{name:"Remover alvo primário e os demais"}).click();
    await expect(count(g)).toHaveText("0/4 alvos");
    await pointAt(g,10,14);await expect(count(g)).toHaveText("1/4 alvos");
    await selectName(g,"Guardião");
    await selectName(g,"Batedor");
    await expect(count(g)).toHaveText("3/4 alvos");
    await shot(g,"chain-aim-desktop.png");
    const chainG=hits(gm.received),chainP=hits(player.received);
    await confirm(g).click();
    await expect(aim(g)).toHaveCount(0);
    await expect.poll(()=>hits(gm.received)-chainG).toBe(3);
    await expect.poll(()=>hits(player.received)-chainP).toBe(3);
    await expect(g.getByText(/Movimento: .*Ação: usada/)).toBeVisible();
    await g.waitForTimeout(200);await shot(g,"chain-effect-desktop.png");
    await g.waitForTimeout(1500);
    expect([...gm.errors,...player.errors]).toEqual([]);
  }finally{await gm.ctx.close();await player.ctx.close();}
});

test("player on a phone selects repeated targets from own prepared spell and spends one slot",async({browser})=>{
  test.setTimeout(90000);
  const gm=await open(browser,"Mestre"),player=await open(browser,"Maga",gm.room,true);
  const g=gm.page,p=player.page;
  try{
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("wizard");
    await p.getByLabel("Nível").selectOption("2");
    await p.getByLabel(/^Inteligência \(/).fill("18");
    await p.getByRole("button",{name:"Salvar ficha"}).click();
    await p.getByRole("button",{name:"Subir de nível"}).click();
    const choice=(title:string)=>p.getByRole("region",{name:title,exact:true});
    await choice("Subclasse").getByRole("button",{name:/Evoca/}).click();
    await choice("Grimório: evocação grátis").getByRole("button",{name:/^Mãos Flamejantes/}).click();
    await choice("Grimório: evocação grátis").getByRole("button",{name:/^Despedaçar/}).click();
    const book=choice("Magias para o grimório");
    await book.getByRole("searchbox").fill("scorching ray");
    await book.getByRole("button",{name:/Raio Ardente/}).click();
    await book.getByRole("searchbox").fill("cloud of daggers");
    await book.getByRole("button",{name:/Nuvem de Adagas/}).click();
    await choice("Magias preparadas").getByRole("button",{name:/Raio Ardente/}).click();
    await p.getByRole("button",{name:"Confirmar nível 3"}).click();
    await expect(p.getByText(/Mago 3 ·/)).toBeVisible();
    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    await g.getByRole("tab",{name:"Combate"}).click();
    await addNpc(g,"Sentinela",8,-20);
    await addNpc(g,"Guardião",11,-20);
    await g.getByRole("button",{name:"Iniciar combate"}).click();
    await advanceTo(g,"Maga");
    await p.getByRole("tab",{name:"Combate"}).click();
    const resources=p.locator(".combat-panel p").filter({hasText:"Espaços de magia:"}).first();
    const slots=Number((await resources.innerText()).match(/Espaços de magia: (\d+)/)?.[1]);
    expect(slots).toBeGreaterThan(0);
    await chooseSpell(p,"Raio Ardente",/Raio Ardente\s*Scorching Ray/);
    await expect(p.getByLabel("Espaço de magia")).toHaveValue("normal:2");
    await p.getByRole("button",{name:/Mirar e resolver automaticamente/}).click();
    await selectName(p,"Sentinela");await expect(count(p)).toHaveText("1/3 raios");
    await selectName(p,"Sentinela");
    await expect(confirm(p)).toBeDisabled();
    await selectName(p,"Guardião");
    await expect(count(p)).toHaveText("3/3 raios");
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const b=await p.getByTestId("board").boundingBox();expect(b?.height??0).toBeGreaterThanOrEqual(210);
    await aim(p).scrollIntoViewIfNeeded();await shot(p,"ray-aim-phone.png");
    const before=hits(gm.received);
    await confirm(p).click();
    await expect(aim(p)).toHaveCount(0);
    await expect.poll(()=>hits(gm.received)-before).toBe(3);
    await expect(resources).toContainText("Ação: usada");
    await expect(resources).toContainText(`Espaços de magia: ${slots-1}`);
    await shot(p,"ray-result-phone.png");
    expect([...gm.errors,...player.errors]).toEqual([]);
  }finally{await gm.ctx.close();await player.ctx.close();}
});
