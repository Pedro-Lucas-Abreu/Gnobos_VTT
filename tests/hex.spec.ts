import {test,expect} from "@playwright/test";
test("a hex map: the master chooses hexagons and a player walks diagonally",async({browser},info)=>{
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
      x.fillStyle="#57943f";x.fillRect(0,0,960,640);
      return c.toDataURL("image/png").split(",")[1]!;
    });
    await gm.getByRole("button",{name:"Preparar mapa"}).click();
    await gm.getByRole("button",{name:/^Cenas/}).click();
    await gm.getByRole("button",{name:"+ Nova cena"}).click();
    const chooser=gm.waitForEvent("filechooser");
    await gm.getByRole("button",{name:"Importar imagem"}).click();
    await (await chooser).setFiles({name:"campo.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await gm.waitForTimeout(1000);
    await gm.getByLabel("Formato da grade").selectOption("hex");
    await expect(gm.getByTestId("map-dimensions")).toContainText("29 × 22");
    await gm.screenshot({path:"/tmp/night/hex-editor.png"});
    await gm.getByRole("button",{name:"Publicar mapa"}).click();
    await expect(gm.getByRole("button",{name:"Revelar área"})).toBeVisible({timeout:15000});
    await expect(p.getByText("Grade hexagonal")).toBeVisible();
    await p.waitForTimeout(2000);
    await p.screenshot({path:"/tmp/night/hex-player.png"});
    // Click a few cells away, down and to the side.
    const position=p.locator(".stage-footer span").nth(1),before=await position.innerText();
    const box=(await p.getByTestId("board").boundingBox())!;
    for(const [dx,dy] of [[-130,-90],[-230,-180]]){
      const avatar=await position.innerText();
      await p.mouse.click(box.x+box.width/2+dx!,box.y+box.height/2+dy!);
      await p.waitForTimeout(3000);
      expect(await position.innerText()).not.toBe(avatar);
    }
    expect(await position.innerText()).not.toBe(before);
    await p.screenshot({path:"/tmp/night/hex-walked.png"});
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
