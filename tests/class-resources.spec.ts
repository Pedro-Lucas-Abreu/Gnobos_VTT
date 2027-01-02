import {test,expect} from "@playwright/test";
test("Paladin healing pool is updated by the server and restored only on long rest",async({browser})=>{
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:390,height:844}});
  try {
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Paladino");await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Paladino")).toBeVisible();await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("paladin");await p.getByLabel("Nível").selectOption("2");
    await p.getByRole("button",{name:"Salvar ficha"}).click();await expect(p.getByRole("button",{name:"Subir de nível"})).toBeVisible();
    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    await p.getByRole("tab",{name:"Combate"}).click();
    await expect(p.getByText("Cura pelas Mãos: 10/10 PV")).toBeVisible();
    await gm.getByRole("tab",{name:"Combate"}).click();
    await gm.getByRole("region",{name:"Combate"}).getByRole("button",{name:/^Paladino.*PV/}).click();
    await gm.getByLabel("Pontos de vida",{exact:true}).fill("5");
    await gm.getByRole("button",{name:"Causar dano"}).click();await expect(p.getByRole("region",{name:"Combate"}).getByRole("button",{name:/^Paladino.*7\/12 PV/})).toBeVisible();
    await p.getByRole("button",{name:"Curar com as mãos"}).click();
    await expect(p.getByText("Cura pelas Mãos: 5/10 PV")).toBeVisible();
    await gm.getByRole("button",{name:"Descanso curto",exact:true}).click();
    await expect(p.getByText("Cura pelas Mãos: 5/10 PV")).toBeVisible();
    await gm.waitForTimeout(250);
    await gm.getByRole("button",{name:"Descanso longo",exact:true}).click();
    await expect(p.getByText("Cura pelas Mãos: 10/10 PV")).toBeVisible();
  } finally {await gm.close();await p.close();}
});

test("Sorcerer sees Innate Sorcery at level one and activates it in combat",async({browser})=>{
  const gm=await browser.newPage(),p=await browser.newPage({viewport:{width:390,height:844}});
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Feiticeiro");await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Feiticeiro")).toBeVisible();await p.waitForTimeout(1500);
    await p.getByRole("button",{name:"Ficha",exact:true}).click();
    await p.getByLabel("Classe").selectOption("sorcerer");await p.getByLabel("Nível").selectOption("1");
    await p.getByRole("button",{name:"Salvar ficha"}).click();await expect(p.getByRole("button",{name:"Subir de nível"})).toBeVisible();
    await p.getByRole("button",{name:"Voltar à mesa"}).click();
    await p.getByRole("tab",{name:"Combate"}).click();
    await expect(p.getByText("Feitiçaria Inata · 2/2 usos")).toBeVisible();
    await expect(p.getByRole("button",{name:"Ativar Feitiçaria Inata"})).toBeDisabled();
    await gm.getByRole("tab",{name:"Combate"}).click();await gm.getByRole("button",{name:"Iniciar combate",exact:true}).click();
    await expect(gm.getByTestId("turn")).toBeVisible();
    if(!(await gm.getByTestId("turn").innerText()).includes("Feiticeiro"))await gm.getByRole("button",{name:"Encerrar turno",exact:true}).click();
    await expect(p.getByTestId("turn")).toContainText("Feiticeiro");
    await p.getByRole("button",{name:"Ativar Feitiçaria Inata"}).click();
    await expect(p.getByText("Feitiçaria Inata · 1/2 usos")).toBeVisible();
    await expect(p.getByRole("button",{name:"Feitiçaria Inata ativa"})).toBeDisabled();
    await gm.getByRole("button",{name:"Encerrar combate",exact:true}).click();
    await gm.waitForTimeout(350);
    await gm.getByRole("button",{name:"Descanso longo",exact:true}).click();
    await expect(p.getByText("Feitiçaria Inata · 2/2 usos")).toBeVisible();
  }finally{await gm.close();await p.close();}
});
