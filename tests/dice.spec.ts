import {test,expect} from "@playwright/test";

test("a player's roll reaches the master's table",async({browser})=>{
  const gmContext=await browser.newContext(),playerContext=await browser.newContext();
  const gm=await gmContext.newPage(),p=await playerContext.newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    const code=await gm.getByTestId("room-code").innerText();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(code);
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await p.getByRole("button",{name:"Dados",exact:true}).click();
    await p.getByRole("button",{name:"Lançar dados",exact:true}).click();
    await expect(p.getByText("TOTAL")).toBeVisible();
    await expect(gm.getByText(/Jogador: 1d20\+3 =/)).toBeVisible();
    await p.screenshot({path:"/tmp/dice.png"});
    expect(errors).toEqual([]);
  }finally{await gmContext.close();await playerContext.close();}
});
