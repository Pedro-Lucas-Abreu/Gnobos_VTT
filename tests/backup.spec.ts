import {readFile} from "node:fs/promises";
import {test,expect} from "@playwright/test";

test("the master downloads the table and restores it; players never receive the file",async({browser})=>{
  test.setTimeout(90000);
  const gm=await (await browser.newContext({acceptDownloads:true})).newPage(),p=await (await browser.newContext()).newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  let wire="";p.on("websocket",ws=>ws.on("framereceived",f=>{wire+=f.payload.toString();}));
  const dialogs:string[]=[];gm.on("dialog",d=>{dialogs.push(d.message());void d.accept();});
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    const code=await gm.getByTestId("room-code").innerText();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(code);
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    await expect(p.getByRole("button",{name:"Baixar backup"})).toHaveCount(0);

    await gm.getByRole("button",{name:"Pausar exploração"}).click();
    const download=gm.waitForEvent("download");
    await gm.getByRole("button",{name:"Baixar backup"}).click();
    const text=await readFile(await (await download).path(),"utf8");
    const saved=JSON.parse(text);
    expect(saved.kind).toBe("gnobos-backup");
    expect(saved.campaign.code).toBe(code);
    expect(saved.campaign.paused).toBe(true);
    expect(wire).not.toContain("gnobos-backup");

    // Something changes after the backup, and restoring takes it back.
    await gm.getByRole("button",{name:"Retomar exploração"}).click();
    await expect(gm.getByRole("button",{name:"Pausar exploração"})).toBeVisible();
    await gm.getByLabel("Restaurar backup").setInputFiles({name:"mesa.json",mimeType:"application/json",buffer:Buffer.from("{}")});
    await expect.poll(()=>dialogs.some(m=>m.includes("não é um backup válido"))).toBe(true);
    await gm.getByLabel("Restaurar backup").setInputFiles({name:"mesa.json",mimeType:"application/json",buffer:Buffer.from(text)});
    await expect(gm.getByRole("button",{name:"Entrar como jogador"})).toBeVisible();
    await gm.waitForTimeout(800);
    await gm.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(gm.getByTestId("room-code")).toHaveText(code);
    await expect(gm.getByRole("button",{name:"Retomar exploração"})).toBeVisible();
    expect(wire).not.toContain("gnobos-backup");

    // From another, new table the same file brings the old code back.
    // The restore already sent the player back to the start screen.
    await gm.getByRole("button",{name:"Sair",exact:true}).click();
    await gm.waitForTimeout(1000);
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await expect(gm.getByTestId("room-code")).not.toHaveText(code);
    await gm.getByLabel("Restaurar backup").setInputFiles({name:"mesa.json",mimeType:"application/json",buffer:Buffer.from(text)});
    await expect(gm.getByPlaceholder("Código do convite")).toHaveValue(code);
    await gm.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(gm.getByTestId("room-code")).toHaveText(code);
    await expect(gm.getByRole("button",{name:"Retomar exploração"})).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await gm.context().close();await p.context().close();}
});
