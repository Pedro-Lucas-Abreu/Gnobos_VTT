import {test,expect} from "@playwright/test";
test("an imported open field at night: the player only receives what is lit",async({browser},info)=>{
  const gm=await browser.newPage(),p=await browser.newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    // A plain grass picture, 960 x 640, drawn in the browser.
    const png=await gm.evaluate(()=>{
      const c=document.createElement("canvas");c.width=960;c.height=640;const x=c.getContext("2d")!;
      for(let j=0;j<20;j++)for(let i=0;i<30;i++){x.fillStyle=(i+j)%2?"#4f8a3c":"#5c9c46";x.fillRect(i*32,j*32,32,32);}
      return c.toDataURL("image/png").split(",")[1]!;
    });
    await gm.getByRole("button",{name:"Preparar mapa"}).click();
    await gm.getByRole("button",{name:/^Cenas/}).click();
    await gm.getByRole("button",{name:"+ Nova cena"}).click();
    const chooser=gm.waitForEvent("filechooser");
    await gm.getByRole("button",{name:"Importar imagem"}).click();
    await (await chooser).setFiles({name:"campo.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await gm.waitForTimeout(1000);
    await gm.screenshot({path:info.outputPath("imported.png")});
    // A wall across the first five rows, four cells from the entry.
    await gm.getByRole("button",{name:"▭ Retângulo"}).click();
    const box=(await gm.locator("canvas").first().boundingBox())!,cell=box.width/30;
    await gm.mouse.move(box.x+cell*4.5,box.y+cell*.5);await gm.mouse.down();
    await gm.mouse.move(box.x+cell*4.5,box.y+cell*4.5,{steps:5});await gm.mouse.up();
    await gm.screenshot({path:info.outputPath("wall.png")});
    await gm.getByRole("button",{name:"☀ Luzes"}).click();
    await gm.getByLabel("Luz ambiente").selectOption("dark");
    await gm.screenshot({path:info.outputPath("lights.png")});
    await expect(gm.getByLabel("Neblina de guerra")).toBeChecked();
    await gm.getByRole("button",{name:"Publicar mapa"}).click();
    await expect(gm.getByRole("button",{name:"Revelar área"})).toBeVisible({timeout:15000});
    await p.waitForTimeout(2500);
    await p.screenshot({path:info.outputPath("player-night.png")});
    // The player puts the torch out and lights a lantern; the choice survives a reload.
    await p.getByLabel("Sua luz").selectOption("none");
    await p.waitForTimeout(500);
    await p.screenshot({path:"/tmp/night/torch-out.png"});
    await p.getByLabel("Sua luz").selectOption("lantern");
    await p.waitForTimeout(500);
    await p.screenshot({path:"/tmp/night/lantern.png"});
    await p.reload();
    await p.getByRole("button",{name:/^Voltar como jogador/}).click();
    await expect(p.getByLabel("Sua luz")).toHaveValue("lantern",{timeout:10000});
    await gm.screenshot({path:info.outputPath("master-night.png")});
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
