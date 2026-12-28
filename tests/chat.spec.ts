import {test,expect} from "@playwright/test";
test("table chat with secrets that reach only those meant",async({browser})=>{
  const gm=await browser.newPage(),a=await browser.newPage(),b=await browser.newPage();
  const wire:string[]=[];b.on("websocket",ws=>ws.on("framereceived",f=>wire.push(String(f.payload))));
  const errors:string[]=[];for(const page of [gm,a,b])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    const code=await gm.getByTestId("room-code").innerText();
    for(const [page,name] of [[a,"Ana"],[b,"Bia"]] as const){
      await page.goto("/");await page.getByPlaceholder("Nome de aventureiro").fill(name);
      await page.getByPlaceholder("Código do convite").fill(code);
      await page.getByRole("button",{name:"Entrar como jogador"}).click();
      await expect(page.getByTestId(`avatar-${name}`)).toBeVisible();
    }
    await a.waitForTimeout(1600);
    const say=async(page:typeof a,text:string,to="Para todos")=>{
      await page.getByLabel("Para quem").selectOption({label:to});
      await page.getByLabel("Mensagem").fill(text);
      await page.getByRole("button",{name:"Enviar"}).click();
      await page.waitForTimeout(700);
    };
    const log=(page:typeof a)=>page.getByRole("log");
    await say(a,"ola a todos");
    await expect(log(b)).toContainText("ola a todos");
    await say(a,"segredo da ana","Só para o mestre");
    await say(gm,"recado para ana","Só para Ana");
    await expect(log(gm)).toContainText("segredo da ana");
    await expect(log(a)).toContainText("recado para ana");
    await say(a,"/r 2d6+3");
    await expect(log(b)).toContainText("2d6+3 =");
    expect(wire.join()).toContain("ola a todos");
    expect(wire.join()).not.toContain("segredo da ana");
    expect(wire.join()).not.toContain("recado para ana");
    await a.screenshot({path:"/tmp/night/chat.png"});
    expect(errors).toEqual([]);
  }finally{await gm.close();await a.close();await b.close();}
});
