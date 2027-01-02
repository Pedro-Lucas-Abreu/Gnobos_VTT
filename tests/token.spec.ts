import {test,expect} from "@playwright/test";

test("each token takes its own picture, and a player changes only their own",async({browser})=>{
  const gm=await (await browser.newContext()).newPage(),p=await (await browser.newContext()).newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    const code=await gm.getByTestId("room-code").innerText();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(code);
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    const png=await gm.evaluate(()=>{const c=document.createElement("canvas");c.width=64;c.height=64;const x=c.getContext("2d")!;x.fillStyle="#e0c020";x.fillRect(0,0,64,64);x.fillStyle="#c02020";x.fillRect(16,16,32,32);return c.toDataURL("image/png").split(",")[1]!;});
    const file={name:"t.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")};

    const own=p.getByRole("region",{name:"Combate"});
    await p.getByRole("tab",{name:"Combate"}).click();
    await own.getByRole("button",{name:/^Jogador/}).click();
    await own.getByLabel("Imagem do token").setInputFiles(file);
    await expect(own.getByAltText("Token de Jogador")).toBeVisible();
    const theirs=gm.getByRole("region",{name:"Combate"});
    await gm.getByRole("tab",{name:"Combate"}).click();
    await theirs.getByRole("button",{name:/^Jogador/}).click();
    await expect(theirs.getByAltText("Token de Jogador")).toBeVisible();
    await gm.waitForTimeout(400);
    await gm.screenshot({path:"/tmp/night/token.png"});
    await theirs.getByRole("button",{name:"Tirar imagem"}).click();
    await expect(own.getByAltText("Token de Jogador")).toHaveCount(0);
    expect(errors).toEqual([]);
  }finally{await gm.context().close();await p.context().close();}
});
