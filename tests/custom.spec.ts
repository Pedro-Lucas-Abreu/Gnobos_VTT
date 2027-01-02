import {test,expect} from "@playwright/test";

test("spells and feats written by the master reach the players, who cannot change them",async({browser})=>{
  test.setTimeout(60000);
  const gm=await (await browser.newContext()).newPage(),p=await (await browser.newContext()).newPage();
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
  await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
  const code=await gm.getByTestId("room-code").innerText();
  await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
  await p.getByPlaceholder("Código do convite").fill(code);
  await p.getByRole("button",{name:"Entrar como jogador"}).click();
  await expect(p.getByTestId("avatar-Jogador")).toBeVisible();

  await gm.getByRole("button",{name:"Grimório"}).click();
  await gm.getByRole("button",{name:"+ Nova magia"}).click();
  await gm.getByLabel("Nome",{exact:true}).fill("Chama do Gnobo");
  await gm.getByLabel("Alcance").fill("9 m");
  await gm.getByLabel("Tempo de conjuração").fill("1 ação");
  await gm.getByLabel("Duração").fill("Instantânea");
  await gm.getByLabel("Descrição").fill("Texto de teste.");
  await gm.getByRole("button",{name:"Salvar magia"}).click();
  await expect(gm.getByRole("button",{name:"Apagar da mesa"})).toBeVisible();

  await p.getByRole("button",{name:"Grimório"}).click();
  await p.getByLabel("Buscar magia").fill("Chama do Gnobo");
  await expect(p.getByRole("heading",{name:"Chama do Gnobo"})).toBeVisible();
  await expect(p.getByRole("button",{name:"Editar"})).toHaveCount(0);
  await p.getByRole("button",{name:"Voltar à mesa"}).click();

  await gm.getByRole("button",{name:"Voltar à mesa"}).click();
  await gm.getByRole("button",{name:"Compêndio"}).click();
  await gm.getByRole("button",{name:"Talentos"}).click();
  await gm.getByRole("button",{name:"+ Novo talento"}).click();
  await gm.getByLabel("Nome",{exact:true}).fill("Faro de Gnobo");
  await gm.getByLabel("Descrição").fill("Você fareja ouro.");
  await gm.getByRole("button",{name:"Salvar talento"}).click();
  await gm.getByRole("searchbox",{name:"Buscar"}).fill("Faro de Gnobo");
  await expect(gm.getByRole("heading",{name:"Faro de Gnobo"})).toBeVisible();

  await p.getByRole("button",{name:"Compêndio"}).click();
  await p.getByRole("button",{name:"Talentos"}).click();
  await p.getByRole("searchbox",{name:"Buscar"}).fill("Faro de Gnobo");
  await expect(p.getByRole("heading",{name:"Faro de Gnobo"})).toBeVisible();
  await expect(p.getByRole("button",{name:"+ Novo talento"})).toHaveCount(0);
  expect(errors).toEqual([]);
});
