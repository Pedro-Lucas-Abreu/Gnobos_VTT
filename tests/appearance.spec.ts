import {test,expect} from "@playwright/test";
test("player's modular appearance reaches the master and a late joiner",async({browser},testInfo)=>{
  const gm=await browser.newPage(),player=await browser.newPage(),late=await browser.newPage();
  const errors:string[]=[];
  for(const page of [gm,player,late])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    const code=await gm.getByTestId("room-code").innerText();
    const join=async(page:typeof gm,name:string)=>{await page.goto("/");await page.getByPlaceholder("Nome de aventureiro").fill(name);
      await page.getByPlaceholder("Código do convite").fill(code);await page.getByRole("button",{name:"Entrar como jogador"}).click();};
    await join(player,"Jogador");
    await player.getByRole("button",{name:"Meu personagem"}).click();
    await player.getByLabel("Espécie",{exact:true}).selectOption("orc");
    await player.getByRole("button",{name:"Usar na mesa"}).click();
    await expect(gm.getByTestId("avatar-Jogador")).toHaveAttribute("data-appearance",/:orc\./);
    await expect(gm.getByTestId("avatar-Mestre")).toHaveAttribute("data-appearance","");
    await player.getByRole("button",{name:"Meu personagem"}).click();
    await expect(player.getByLabel("Espécie",{exact:true})).toHaveValue("orc");
    await player.getByRole("button",{name:"Voltar à mesa"}).click();
    await join(late,"Atrasado");
    await expect(late.getByTestId("avatar-Jogador")).toHaveAttribute("data-appearance",/:orc\./);
    await expect(gm.getByTestId("board").locator("canvas")).toBeVisible();
    await gm.waitForTimeout(500);
    await gm.screenshot({path:process.env.APPEARANCE_SHOT??testInfo.outputPath("appearance.png")});
    expect(errors).toEqual([]);
  }finally{await gm.close();await player.close();await late.close();}
});

test("a full LPC generator sheet is cut to size and used at the table",async({browser})=>{
  const gm=await browser.newPage(),player=await browser.newPage();
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await player.goto("/");await player.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await player.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await player.getByRole("button",{name:"Entrar como jogador"}).click();
    await player.getByRole("button",{name:"Meu personagem"}).click();
    const url=await player.evaluate(()=>{
      const c=document.createElement("canvas");c.width=832;c.height=3456;const g=c.getContext("2d")!;
      g.fillStyle="#a33";for(let y=0;y<54;y++)for(let x=0;x<13;x++)g.fillRect(x*64+20,y*64+14,24,48);
      return c.toDataURL("image/png");
    });
    await player.getByLabel("Carregar PNG").setInputFiles({name:"lpc.png",mimeType:"image/png",buffer:Buffer.from(url.split(",")[1]!,"base64")});
    await expect(player.getByLabel("Formato")).toHaveValue("lpc");
    await player.getByRole("button",{name:"Usar sprite"}).click();
    await player.getByRole("button",{name:"Usar na mesa"}).click();
    await expect(gm.getByTestId("avatar-Jogador")).toHaveAttribute("data-appearance",/^sprite:/);
  }finally{await gm.close();await player.close();}
});
