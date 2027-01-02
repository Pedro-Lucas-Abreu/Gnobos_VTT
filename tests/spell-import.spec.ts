import {test,expect} from "@playwright/test";
import {blankDraft,createHomebrew} from "../packages/rules/src/spells.ts";

test("authorized spell import previews, cancels, keeps latest version and shares with players",async({browser})=>{
  test.setTimeout(60000);
  const gm=await (await browser.newContext()).newPage(), player=await (await browser.newContext()).newPage();
  await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre Importador");
  await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
  const code=await gm.getByTestId("room-code").innerText();
  await player.goto("/");await player.getByPlaceholder("Nome de aventureiro").fill("Aprendiz");
  await player.getByPlaceholder("Código do convite").fill(code);
  await player.getByRole("button",{name:"Entrar como jogador"}).click();
  await expect(player.getByTestId("avatar-Aprendiz")).toBeVisible();
  await gm.getByRole("button",{name:"Grimório"}).click();
  const old=createHomebrew({...blankDraft(),name:"Névoa antiga",description:"Uma magia de teste original."},"nevoa");
  const newer={...old,name:"Névoa atual",edition:"5e-2024"};
  async function upload(entries:unknown[]){
    await gm.locator('input[type=file]').setInputFiles({name:"magias.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(entries))});
  }
  await upload([newer,old]);
  await expect(gm.getByRole("region",{name:"Revisar importação"})).toContainText("Importar 1 magia(s)");
  await expect(gm.getByRole("region",{name:"Revisar importação"})).toContainText("Névoa atual");
  await gm.getByRole("button",{name:"Cancelar",exact:true}).click();
  await expect(gm.getByRole("region",{name:"Revisar importação"})).toHaveCount(0);
  await upload([newer,{...old,level:10}]);
  await expect(gm.getByRole("status")).toContainText("Magia 2");
  await upload([newer,old]);
  await gm.getByRole("button",{name:"Confirmar importação"}).click();
  await expect(gm.getByRole("heading",{name:"Névoa atual"})).toBeVisible();
  await player.getByRole("button",{name:"Grimório"}).click();
  await player.getByLabel("Buscar magia").fill("Névoa atual");
  await expect(player.getByRole("heading",{name:"Névoa atual"})).toBeVisible();
  await expect(player.getByRole("button",{name:"Editar",exact:true})).toHaveCount(0);
  await gm.getByRole("button",{name:"Importar JSON"}).click({trial:true});
  await upload([old]);
  await gm.getByRole("button",{name:"Confirmar importação"}).click();
  await expect(gm.getByRole("heading",{name:"Névoa atual"})).toBeVisible();
});
