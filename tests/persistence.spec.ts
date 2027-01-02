import {test,expect} from "@playwright/test";

test("the master leaves and resumes the same table from the lobby",async({browser})=>{
  const context=await browser.newContext(),gm=await context.newPage();
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    const code=await gm.getByTestId("room-code").innerText();
    await gm.waitForTimeout(1800);
    // Reload without leaving: the seat is still reserved for this browser.
    await gm.reload();
    await gm.getByRole("button",{name:`Retomar como mestre · ${code}`}).click();
    await expect(gm.getByTestId("room-code")).toHaveText(code);
    await expect(gm.getByRole("button",{name:"Pausar exploração"})).toBeVisible();
  }finally{await context.close();}
});
