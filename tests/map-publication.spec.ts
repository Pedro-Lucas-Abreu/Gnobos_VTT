import {test,expect} from "@playwright/test";
test("GM edits privately and publishes a map; players walk on active mask",async({browser},info)=>{
  const gm=await browser.newPage(),p=await browser.newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await expect(gm.getByTestId("room-code")).toBeVisible();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    await expect(p.getByRole("button",{name:"Preparar mapa"})).toHaveCount(0);
    await gm.getByRole("button",{name:"Preparar mapa"}).click();
    await gm.getByRole("button",{name:"Gerar mapa"}).click();
    await gm.getByRole("button",{name:"Mapa vazio"}).click();
    await gm.getByRole("button",{name:"Pequena"}).click();
    await gm.getByRole("button",{name:"Usar este mapa"}).click();
    await expect(gm.getByTestId("map-dimensions")).toContainText("30");
    const editor=gm.getByTestId("map-canvas"),b=(await editor.boundingBox())!;
    await editor.click({position:{x:b.width*17.5/30,y:b.height*11.5/22}});
    await expect(gm.getByTestId("map-move-count")).toHaveText("1");
    await expect(p.getByText("Cripta dos viajantes",{exact:true}).first()).toBeVisible();
    await gm.getByRole("button",{name:"Publicar mapa"}).click();
    await expect(gm.getByTestId("board").locator("canvas")).toBeVisible({timeout:15000});
    await expect(p.getByText("30 × 22 · Grade quadrada")).toBeVisible();
    await expect(p.getByTestId("avatar-Jogador")).toHaveAttribute("data-position","16,11");
    const board=p.getByTestId("board");await expect(board.locator("canvas")).toBeVisible();
    const box=(await board.boundingBox())!,zoom=Math.min(box.width/(960+36),box.height/(704+36));
    const click=async(x:number,y:number)=>board.click({position:{x:box.width/2+((x+.5)*32-480)*zoom,y:box.height/2+((y+.5)*32-352)*zoom}});
    await click(17,11);await expect(p.getByText("Esse destino não é acessível.")).toBeVisible();
    await click(16,12);
    await expect(gm.getByTestId("avatar-Jogador")).toHaveAttribute("data-position","16,12",{timeout:10000});
    await p.screenshot({path:info.outputPath("published-map.png")});
    // Import an actual browser-generated PNG, publish it, and verify the second revision.
    await gm.getByRole("button",{name:"Preparar mapa"}).click();
    const png=await gm.evaluate(()=>{const c=document.createElement("canvas");c.width=320;c.height=240;const ctx=c.getContext("2d")!;ctx.fillStyle="#668844";ctx.fillRect(0,0,320,240);return c.toDataURL("image/png").split(",")[1]!;});
    await gm.getByTestId("map-image-input").setInputFiles({name:"Bosque.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await expect(gm.getByTestId("map-dimensions")).toContainText("10");
    await expect(p.getByText("30 × 22 · Grade quadrada")).toBeVisible();
    await gm.getByRole("button",{name:"Publicar mapa"}).click();
    await expect(p.getByText("10 × 7 · Grade quadrada")).toBeVisible({timeout:15000});
    await expect(p.getByTestId("avatar-Jogador")).toHaveAttribute("data-position","1,0");
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
