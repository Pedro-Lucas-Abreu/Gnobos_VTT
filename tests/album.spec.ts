import {test,expect} from "@playwright/test";

test("pictures in the album reach players only when the master shows them",async({browser})=>{
  const gm=await (await browser.newContext()).newPage(),p=await (await browser.newContext()).newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  let wire="";p.on("websocket",ws=>ws.on("framereceived",f=>{wire+=f.payload.toString();}));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    const code=await gm.getByTestId("room-code").innerText();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(code);
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    const png=await gm.evaluate(()=>{const c=document.createElement("canvas");c.width=200;c.height=120;const x=c.getContext("2d")!;x.fillStyle="#206040";x.fillRect(0,0,200,120);return c.toDataURL("image/png").split(",")[1]!;});
    await gm.getByRole("button",{name:"Álbum"}).click();
    await gm.getByLabel("Nome",{exact:true}).fill("Floresta sombria");
    await gm.getByLabel("Tipo").selectOption("place");
    await gm.getByLabel("Imagem").setInputFiles({name:"f.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await gm.getByRole("button",{name:"Guardar no álbum"}).click();
    await expect(gm.getByText("Foto guardada no álbum.")).toBeVisible();
    await p.waitForTimeout(400);
    expect(wire).not.toContain("Floresta sombria");
    expect(wire).not.toContain("data:image/jpeg");
    await gm.getByRole("button",{name:"Mostrar a todos"}).click();
    const stage=p.getByRole("dialog",{name:"Floresta sombria"});
    await expect(stage.locator("img")).toBeVisible();
    await stage.getByRole("button",{name:"Fechar"}).click();
    await p.getByRole("button",{name:"Álbum"}).click();
    await expect(p.getByRole("button",{name:"Ver Floresta sombria"}).locator("img")).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.context().close();await p.context().close();}
});
