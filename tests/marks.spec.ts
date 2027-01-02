import {test,expect} from "@playwright/test";
test("a player's area reaches the table; the master's ruler stays private until asked",async({browser})=>{
  const gm=await browser.newPage(),p=await browser.newPage();
  const atGm:string[]=[],atPlayer:string[]=[];
  for(const [page,log] of [[gm,atGm],[p,atPlayer]] as const)page.on("websocket",ws=>ws.on("framereceived",f=>{const s=String(f.payload);if(s.includes("map:shown"))log.push(s);}));
  const errors:string[]=[];for(const page of [gm,p])page.on("pageerror",e=>errors.push(e.message));
  try{
    await gm.goto("/");await gm.getByPlaceholder("Nome de aventureiro").fill("Mestre");
    await gm.getByRole("button",{name:"Criar mesa como mestre"}).click();
    await p.goto("/");await p.getByPlaceholder("Nome de aventureiro").fill("Jogador");
    await p.getByPlaceholder("Código do convite").fill(await gm.getByTestId("room-code").innerText());
    await p.getByRole("button",{name:"Entrar como jogador"}).click();
    await expect(p.getByTestId("avatar-Jogador")).toBeVisible();
    await p.waitForTimeout(1500);
    const tap=async(page:typeof p,x:number,y:number)=>{
      const board=page.getByTestId("board"),box=(await board.boundingBox())!,zoom=Math.min(box.width/(832+36),box.height/(544+36));
      await board.click({position:{x:box.width/2+((x+.5)*32-416)*zoom,y:box.height/2+((y+.5)*32-272)*zoom}});
    };
    const position=await p.getByTestId("avatar-Jogador").getAttribute("data-position");
    await p.getByRole("button",{name:"Ferramentas",exact:true}).click();
    await p.getByRole("button",{name:"Cone"}).click();
    await tap(p,4,14);await tap(p,10,11);
    await expect.poll(()=>atGm.length).toBe(1);
    await p.waitForTimeout(400);
    await gm.screenshot({path:"/tmp/night/cone.png"});
    // Pointing is not walking.
    await expect(p.getByTestId("avatar-Jogador")).toHaveAttribute("data-position",position!);
    const before=atPlayer.length;
    await gm.getByRole("button",{name:"Ferramentas",exact:true}).click();
    await gm.getByRole("button",{name:"Régua"}).click();
    await tap(gm,2,2);await tap(gm,8,2);
    await expect.poll(()=>atGm.length).toBe(2);
    await gm.waitForTimeout(400);
    expect(atPlayer.length).toBe(before);
    await gm.getByLabel("Jogadores veem medidas").check();
    await tap(gm,2,3);await tap(gm,8,3);
    await expect.poll(()=>atPlayer.length).toBe(before+1);
    expect(errors).toEqual([]);
  }finally{await gm.close();await p.close();}
});
