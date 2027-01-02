import { test, expect } from "@playwright/test";

test("the master casts Fear from a foe and the player loses only its condition on release", async ({ browser }) => {
  const gm = await browser.newPage(), player = await browser.newPage();
  const errors: string[] = [];
  for (const page of [gm,player]) page.on("pageerror",e => errors.push(e.message));
  try {
    await gm.goto("/");
    await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await player.goto("/");
    await player.getByPlaceholder("Nome de aventureiro").fill("Lia");
    await player.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await player.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(gm.getByTestId("avatar-Lia")).toHaveAttribute("data-position","4,14");
    const board = gm.getByTestId("board");
    async function pointAt(x:number,y:number) {
      await expect(board.locator("canvas")).toBeVisible();
      const box = (await board.boundingBox())!, zoom = Math.min(box.width/868,box.height/580);
      const position = {x:box.width/2+((x+.5)*32-416)*zoom,y:box.height/2+((y+.5)*32-272)*zoom};
      await board.hover({position});
      await board.click({position});
    }
    await gm.getByRole("tab",{name:"Combate"}).click();
    await gm.getByRole("button",{name:"Novo inimigo"}).click();
    await gm.getByLabel("Nome",{exact:true}).fill("Arcanista");
    await gm.getByLabel("Iniciativa",{exact:true}).fill("20");
    await gm.getByLabel("CD das magias").fill("40");
    await gm.getByRole("button",{name:"Escolher casa no mapa"}).click();
    await pointAt(7,14);
    const foe = gm.locator(".combat-panel button.poi-entry").filter({hasText:"Arcanista"});
    await expect(foe).toBeVisible();
    await gm.getByRole("button",{name:"Iniciar combate"}).click();
    await expect(gm.getByTestId("turn")).toBeVisible();
    // A natural 20 with +1 can tie the enemy's minimum initiative.
    if ((await gm.getByTestId("turn").innerText()).includes("Lia")) {
      await player.getByRole("button",{name:"Encerrar turno"}).click();
    }
    await expect(gm.getByTestId("turn")).toContainText("Arcanista");
    await player.getByRole("tab",{name:"Combate"}).click();
    await expect(player.getByRole("button",{name:/Conjurar como/})).toHaveCount(0);
    await foe.click();
    await gm.getByRole("button",{name:"Conjurar como Arcanista"}).click();
    await gm.getByLabel("Buscar magia").fill("Medo");
    await gm.locator(".rules-list-item").filter({hasText:/Medo\s*Fear/}).first().click();
    await gm.getByRole("button",{name:"Conjurar na mesa"}).click();
    await expect(gm.getByLabel("Conjurar a partir de").locator("option:checked")).toHaveText("Arcanista");
    await gm.getByRole("button",{name:"Mirar e resolver automaticamente"}).click();
    await expect(gm.locator(".casting")).toContainText("Arcanista · Medo");
    await pointAt(4,14);
    const hero = player.locator(".combat-panel button.poi-entry").filter({hasText:"Lia"});
    await expect(hero).toContainText("Amedrontado");
    await expect(gm.getByText(/Movimento: .*Ação: usada/)).toBeVisible();
    await expect(player.getByRole("button",{name:"Encerrar concentração"})).toHaveCount(0);
    await foe.click();
    await gm.getByRole("button",{name:"Encerrar concentração"}).click();
    await expect(hero).not.toContainText("Amedrontado");
    await expect(gm.getByRole("button",{name:"Encerrar concentração"})).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await gm.close();
    await player.close();
  }
});
