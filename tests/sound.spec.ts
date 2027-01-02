import {test,expect} from "@playwright/test";

test("the master drives music and soundpad, including an uploaded file",async({browser})=>{
  test.setTimeout(60000);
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

    // Every built-in sound must render to something audible that does not blow up the speakers.
    const peaks=await gm.evaluate(async()=>{
      const {render}=await import(/* @vite-ignore */ "/src/core/tracks.ts" as string);
      const all=[...["taverna","estrada","masmorra","combate","misterio"].map(i=>["music",i]),...["chuva","fogueira","floresta"].map(i=>["ambience",i]),
        ...["espada","flecha","explosao","trovao","porta","sino","moedas","passos","rugido","magia"].map(i=>["effect",i])];
      return Promise.all(all.map(async([c,i])=>{const data=(await render(c,i)).getChannelData(0) as Float32Array;let max=0;for(const v of data)max=Math.max(max,Math.abs(v));return [`${i}`,max] as const;}));
    });
    for(const [id,peak] of peaks){expect(peak,id).toBeGreaterThan(.02);expect(peak,id).toBeLessThan(1.05);}
    console.log(peaks.map(([i,v])=>`${i}=${v.toFixed(2)}`).join(" "));

    await gm.getByRole("tab",{name:"Som"}).click();
    await p.getByRole("tab",{name:"Som"}).click();
    await expect(p.getByRole("button",{name:"Tocar fila"})).toHaveCount(0);
    await gm.getByRole("button",{name:"Taverna",exact:true}).click();
    await expect(p.getByTestId("now-playing")).toContainText("Tocando: Taverna");
    await gm.getByRole("button",{name:"Chuva"}).click();
    await expect(p.getByTestId("now-playing")).toContainText("Ambiente: Chuva");
    await gm.getByRole("button",{name:"Espada"}).click();
    // A short silent WAV made here stands for the master's own file.
    const wav=Buffer.alloc(44+800);wav.write("RIFF",0);wav.writeUInt32LE(36+800,4);wav.write("WAVEfmt ",8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(8000,28);wav.writeUInt16LE(1,32);wav.writeUInt16LE(8,34);wav.write("data",36);wav.writeUInt32LE(800,40);wav.fill(128,44);
    await gm.getByLabel("Arquivo (até 5 MB)").setInputFiles({name:"Minha canção.wav",mimeType:"audio/wav",buffer:wav});
    await expect(gm.getByRole("region",{name:"Som da mesa"}).getByText("Áudio adicionado.")).toBeVisible();
    await gm.getByRole("button",{name:"Minha canção",exact:true}).click();
    await expect(p.getByTestId("now-playing")).toContainText("Tocando: Minha canção");
    await expect.poll(()=>wire.includes("data:audio/wav")).toBe(true);
    await gm.getByRole("button",{name:"Parar",exact:true}).click();
    await expect(p.getByTestId("now-playing")).toContainText("Sem música.");
    await gm.screenshot({path:"/tmp/night/sound.png"});
    expect(errors).toEqual([]);
  }finally{await gm.context().close();await p.context().close();}
});

test("every table and spell sound renders audible and without clipping", async ({ page }) => {
  await page.goto("/");
  const sounds = await page.evaluate(async () => {
    const path = "/src/core/sfx.ts";
    const { renderSound, SOUND_NAMES } = await import(/* @vite-ignore */ path);
    const out: { name: string; peak: number; loudness: number }[] = [];
    for (const name of SOUND_NAMES as string[]) {
      const data: Float32Array = (await renderSound(name)).getChannelData(0);
      let peak = 0, sum = 0;
      for (const v of data) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      out.push({ name, peak, loudness: Math.sqrt(sum / data.length) });
    }
    return out;
  });
  for (const { name, peak, loudness } of sounds) {
    expect(peak, name).toBeGreaterThan(.7);
    expect(peak, name).toBeLessThanOrEqual(.81);
    expect(loudness, name).toBeGreaterThan(.02);
  }
});
