import {test,expect} from "@playwright/test";

test("the master adds a place, takes the group there and back; players never hear of places not visited",async({browser})=>{
  test.setTimeout(90000);
  const size={viewport:{width:1366,height:768}};
  const gm=await (await browser.newContext(size)).newPage(),p=await (await browser.newContext(size)).newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  gm.on("dialog",d=>void d.accept());
  let wire="";p.on("websocket",ws=>ws.on("framereceived",f=>{wire+=f.payload.toString();}));
  await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
  await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
  const code=await gm.getByTestId("room-code").innerText();
  await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
  await p.getByPlaceholder("Código do convite").fill(code);
  await p.getByRole("button",{name:"Entrar como jogador"}).click();
  await expect(p.getByTestId("avatar-Jogador")).toBeVisible();

  await gm.getByRole("button",{name:"Lugares"}).click();
  await gm.getByRole("button",{name:"Novo lugar"}).click();
  await gm.getByLabel("Nome do novo lugar").fill("Covil secreto");
  await gm.getByRole("button",{name:"Guardar como novo lugar"}).click();
  await expect(gm.getByRole("button",{name:"Covil secreto"})).toBeVisible();

  await p.getByRole("button",{name:"Lugares"}).click();
  await expect(p.getByRole("button",{name:/o grupo está aqui/})).toBeVisible();
  await expect(p.getByRole("button",{name:"Covil secreto"})).toHaveCount(0);
  await expect(p.getByRole("button",{name:"Novo lugar"})).toHaveCount(0);
  expect(wire).not.toContain("Covil secreto");
  await p.getByRole("button",{name:"Voltar à mesa"}).click();

  await gm.getByRole("button",{name:"Covil secreto"}).click();
  await gm.getByRole("button",{name:"Levar o grupo para cá"}).click();
  await expect(p.locator(".scene-title")).toHaveText("Covil secreto");
  await p.getByRole("button",{name:"Lugares"}).click();
  await expect(p.getByRole("button",{name:"Covil secreto, o grupo está aqui"})).toBeVisible();
  await expect(p.getByRole("button",{name:"Levar o grupo para cá"})).toHaveCount(0);

  await gm.getByRole("button",{name:"Lugares"}).click();
  await gm.getByRole("button",{name:"Cripta dos viajantes"}).click();
  await gm.getByRole("button",{name:"Levar o grupo para cá"}).click();
  await expect(gm.locator(".scene-title")).toHaveText("Cripta dos viajantes");
  await expect(p.getByRole("button",{name:"Cripta dos viajantes, o grupo está aqui"})).toBeVisible();
  expect(errors).toEqual([]);
});
