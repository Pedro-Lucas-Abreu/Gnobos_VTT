import {useEffect,useRef,useState} from "react";
import type {ChangeEvent} from "react";
import {DEFAULT_APPEARANCE, SPECIES, HAIR, OUTFITS, WEAPONS, ACCESSORIES, DIRECTIONS, MAX_PNG_BYTES, MAX_JSON_CHARS, makeSprite, pngFromDataUrl, readAppearance, writeAppearance, spriteFrame} from "../../../../../packages/world/src/characters/appearance.ts";
import type {Appearance, ModularAppearance, Direction, Motion, SpritePreset} from "../../../../../packages/world/src/characters/appearance.ts";
import {composeCharacter,TOKEN_SIZE} from "../../../../../packages/world/src/characters/pixels.ts";
import "./characters.css";

const names:Record<string,string>={human:"Humano",elf:"Elfo",dwarf:"Anão",orc:"Orc",tiefling:"Tiefling",halfling:"Pequenino",none:"Nenhum",short:"Curto",long:"Longo",braid:"Trança",tunic:"Túnica",armor:"Armadura",robe:"Manto",leather:"Couro",sword:"Espada",axe:"Machado",staff:"Cajado",bow:"Arco",shield:"Escudo",cape:"Capa",hat:"Chapéu",south:"Sul",north:"Norte",west:"Oeste",east:"Leste"};
function Select<T extends string>({label,values,value,onChange}:{label:string;values:readonly T[];value:T;onChange:(value:T)=>void}){
  return <label>{label}<select aria-label={label} value={value} onChange={e=>onChange(e.target.value as T)}>{values.map(v=><option key={v} value={v}>{names[v]??v}</option>)}</select></label>;
}
function saveFile(text:string,name:string,type:string){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement("a");a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function loadBitmap(url:string){
  const dims=pngFromDataUrl(url);
  const img=new Image();img.src=url;
  await img.decode();
  if(img.naturalWidth!==dims.width||img.naturalHeight!==dims.height)throw new Error("Dimensões PNG inconsistentes.");
  return img;
}
/** A whole sheet from the LPC generator is bigger than the table accepts; only its walk rows are used. */
const LPC_FILE_BYTES=8*1024*1024;
async function cutLpc(file:File):Promise<string|null>{
  if(file.size>LPC_FILE_BYTES)return null;
  // The size is read from the header, so an enormous picture is never decoded.
  const head=new DataView(await file.slice(0,24).arrayBuffer());
  if(head.byteLength<24||head.getUint32(0)!==0x89504e47)return null;
  const width=head.getUint32(16),height=head.getUint32(20);
  if(width<832||height<1344||width>4096||height>8192||width%64||height%64)return null;
  const image=await createImageBitmap(file);
  const canvas=document.createElement("canvas");canvas.width=9*64;canvas.height=12*64;
  canvas.getContext("2d")!.drawImage(image,0,0);image.close();
  return canvas.toDataURL("image/png");
}
function readPng(file:File):Promise<string>{
  if(file.size>MAX_PNG_BYTES) return Promise.reject(new Error("PNG deve ter até 1 MiB."));
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error("Não foi possível ler o PNG."));
    reader.onload=()=>{
      const raw=String(reader.result);
      // Data URL MIME can depend on the operating system; signature is validated independently.
      resolve("data:image/png;base64,"+raw.slice(raw.indexOf(",")+1));
    };
    reader.readAsDataURL(file);
  });
}
const errorMessage=(e:unknown)=>e instanceof Error?e.message:"Arquivo inválido.";
export function CharacterEditor({onChange,statusText="Configuração local; nenhum dado é publicado na mesa.",initial=DEFAULT_APPEARANCE}:{onChange?:(value:Appearance)=>void;statusText?:string;initial?:Appearance}){
  // Read once on mount: later prop changes must not discard the user's edits.
  const [start]=useState(()=>({appearance:initial,modular:initial.kind==="modular"?initial:DEFAULT_APPEARANCE}));
  const [appearance,setAppearance]=useState<Appearance>(start.appearance);
  const [modular,setModular]=useState<ModularAppearance>(start.modular);
  const [direction,setDirection]=useState<Direction>("south");
  const [motion,setMotion]=useState<Motion>("walk");
  const [preset,setPreset]=useState<SpritePreset>("static");
  const [fw,setFw]=useState(32),[fh,setFh]=useState(32),[fps,setFps]=useState(8);
  const [credits,setCredits]=useState("");
  const [pending,setPending]=useState<{url:string;image:HTMLImageElement}|null>(null);
  const [bitmap,setBitmap]=useState<HTMLImageElement|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const canvas=useRef<HTMLCanvasElement>(null),operation=useRef(0);
  const change=(value:Appearance,img:HTMLImageElement|null=null)=>{
    setAppearance(value);setBitmap(img);if(value.kind==="modular")setModular(value);
    onChange?.(value);
  };
  function update<K extends keyof ModularAppearance>(key:K,value:ModularAppearance[K]){
    ++operation.current;setBusy(false);setError("");change({...modular,[key]:value});
  }
  function reset(){
    ++operation.current;setBusy(false);setError("");change(modular);
  }
  async function load(file:File,isJson=false){
    const request=++operation.current;setBusy(true);setError("");
    // A new selection replaces any unapplied import, even if the new file turns out to be invalid.
    setPending(null);
    try{
      if(isJson){
        if(file.size>MAX_JSON_CHARS)throw new Error("Arquivo de aparência muito grande.");
        const restored=readAppearance(await file.text());
        const img=restored.kind==="sprite"?await loadBitmap(restored.image.dataUrl):null;
        if(request!==operation.current)return;
        change(restored,img);if(restored.kind==="sprite")setCredits(restored.credits);
      }else{
        const sheet=await cutLpc(file),url=sheet??await readPng(file);const img=await loadBitmap(url);
        if(request!==operation.current)return;
        setPending({url,image:img});setPreset(sheet?"lpc":"static");setCredits("");
      }
    }catch(e){if(request===operation.current)setError(errorMessage(e));}
    finally{if(request===operation.current)setBusy(false);}
  }
  function selectFile(e:ChangeEvent<HTMLInputElement>,isJson=false){
    const file=e.target.files?.[0];e.target.value="";
    if(file)void load(file,isJson);
  }
  function applyImport(){
    if(!pending)return;
    try{const imported=makeSprite(pending.url,preset,fw,fh,fps,credits);change(imported,pending.image);setPending(null);setError("");}
    catch(e){setError(errorMessage(e));}
  }
  useEffect(()=>{
    if(start.appearance.kind!=="sprite")return;
    const request=operation.current;
    void loadBitmap(start.appearance.image.dataUrl).then(img=>{if(request===operation.current)setBitmap(img);}).catch(e=>setError(errorMessage(e)));
  },[start]);
  useEffect(()=>{
    const el=canvas.current;if(!el)return;
    const ctx=el.getContext("2d");if(!ctx)return;
    let handle=0,last=-1;
    const draw=(time:number)=>{
      if(time-last>=30){
        last=time;ctx.clearRect(0,0,el.width,el.height);ctx.imageSmoothingEnabled=false;
        if(appearance.kind==="modular"){
          const scale=Math.floor(el.width/TOKEN_SIZE);
          for(const rect of composeCharacter(appearance,direction,motion,time)){
            ctx.fillStyle=rect.color;ctx.fillRect(rect.x*scale,rect.y*scale,rect.width*scale,rect.height*scale);
          }
        }else if(bitmap){
          const frame=spriteFrame(appearance,direction,motion,time);
          const ratio=Math.min(el.width/frame.width,el.height/frame.height);
          const width=Math.max(1,Math.round(frame.width*ratio)),height=Math.max(1,Math.round(frame.height*ratio));
          ctx.drawImage(bitmap,frame.x,frame.y,frame.width,frame.height,Math.floor((el.width-width)/2),Math.floor((el.height-height)/2),width,height);
        }
      }
      handle=requestAnimationFrame(draw);
    };
    handle=requestAnimationFrame(draw);
    return()=>cancelAnimationFrame(handle);
  },[appearance,motion,direction,bitmap]);
  const colorFields=[["skinColor","Pele"],["hairColor","Cabelo"],["outfitColor","Roupa"],["accentColor","Detalhes"]] as const;
  return <section className="char-editor" aria-label="Criador de personagens">
    <header className="char-heading"><div><p className="char-kicker">GNOBOS / PERSONAGENS</p><h1>Forje seu aventureiro</h1><p>Monte a aparência ou importe sua própria pixel art.</p></div><span className="char-pill">Visual cosmético</span></header>
    <div className="char-grid">
      <div className="char-preview char-panel">
        <h2>Prévia</h2><div className="char-stage"><canvas ref={canvas} width={256} height={256} aria-label="Prévia animada do personagem" data-testid="char-canvas"/></div>
        <div className="char-motion"><Select label="Direção" values={DIRECTIONS} value={direction} onChange={setDirection}/><label>Movimento<select aria-label="Movimento" value={motion} onChange={e=>setMotion(e.target.value as Motion)}><option value="idle">Em repouso</option><option value="walk">Andando</option></select></label></div>
        {appearance.kind==="sprite"?<p className="char-muted">Sprite importado · {appearance.frameWidth} × {appearance.frameHeight} px / quadro.</p>:<p className="char-muted">Catálogo original · 32 × 32 px.</p>}
      </div>
      <div className="char-panel">
        <div className="char-tabs"><button type="button" aria-pressed={appearance.kind==="modular"} onClick={reset}>Criador modular</button><label className="char-file">Carregar PNG<input type="file" accept="image/png,.png" aria-label="Carregar PNG" onChange={e=>selectFile(e)}/></label></div>
        <div className="char-controls">
          <Select label="Espécie" values={SPECIES} value={modular.species} onChange={v=>update("species",v)}/>
          <Select label="Cabelo" values={HAIR} value={modular.hair} onChange={v=>update("hair",v)}/>
          <Select label="Vestimenta" values={OUTFITS} value={modular.outfit} onChange={v=>update("outfit",v)}/>
          <Select label="Arma" values={WEAPONS} value={modular.weapon} onChange={v=>update("weapon",v)}/>
          <Select label="Acessório" values={ACCESSORIES} value={modular.accessory} onChange={v=>update("accessory",v)}/>
        </div>
        <div className="char-colors">{colorFields.map(([key,label])=><label key={key}>{label}<input type="color" value={modular[key]} onChange={e=>update(key,e.target.value)} aria-label={"Cor: "+label}/></label>)}</div>
        <hr/>
        <h2>Importar sprites</h2><p className="char-muted">PNG estático, grade de animação ou sprite exportado do gerador LPC. A folha completa do gerador LPC é reconhecida e recortada sozinha; outras imagens vão até 1 MiB e 2048 px por lado.</p>
        <p><a href="https://liberatedpixelcup.github.io/Universal-LPC-Spritesheet-Character-Generator/" target="_blank" rel="noreferrer">Abrir gerador LPC externo</a></p>
        {pending&&<div className="char-import"><p>Imagem selecionada: {pending.image.naturalWidth} × {pending.image.naturalHeight} px.</p><label>Formato<select aria-label="Formato" value={preset} onChange={e=>setPreset(e.target.value as SpritePreset)}><option value="static">Estático</option><option value="rows">Grade (1 ou 4 linhas)</option><option value="lpc">LPC clássico (64 px)</option></select></label>
          {preset==="rows"&&<div className="char-controls"><label>Quadro, largura<input type="number" min="1" max="2048" value={fw} onChange={e=>setFw(e.target.valueAsNumber)}/></label><label>Quadro, altura<input type="number" min="1" max="2048" value={fh} onChange={e=>setFh(e.target.valueAsNumber)}/></label></div>}
          {preset!=="static"&&<label>FPS<input type="number" min="1" max="30" value={fps} onChange={e=>setFps(e.target.valueAsNumber)}/></label>}
          <label>Créditos e licença<textarea maxLength={4000} value={credits} onChange={e=>setCredits(e.target.value)} placeholder="Autor, fonte e licença"/></label>
          <div className="char-actions"><button className="char-primary" type="button" onClick={applyImport}>Usar sprite</button><button type="button" onClick={()=>setPending(null)}>Cancelar</button></div>
        </div>}
      </div>
    </div>
    <div className="char-footer"><div role="status">{busy?"Carregando…":error?<span className="char-error">{error}</span>:statusText}</div><div className="char-actions"><label className="char-file">Restaurar JSON<input type="file" accept=".json,application/json" aria-label="Restaurar JSON" onChange={e=>selectFile(e,true)}/></label><button className="char-primary" type="button" disabled={busy} onClick={()=>{try{saveFile(writeAppearance(appearance),"gnobos-personagem.json","application/json");setError("");}catch(e){setError(errorMessage(e));}}}>Salvar aparência</button></div></div>
  </section>;
}
