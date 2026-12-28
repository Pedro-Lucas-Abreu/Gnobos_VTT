import {useEffect,useState} from "react";
import {POI_EXTRA,POI_SHOW,MAX_IMAGE_CHARS,MAX_LOOT,type Loot} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";

/** Any picture the browser can read, redrawn as a small JPEG (which also drops camera metadata). */
async function shrink(file:File){
  const bitmap=await createImageBitmap(file);
  for(const [side,quality] of [[1000,.8],[800,.7],[600,.6]] as const){
    const scale=Math.min(1,side/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const g=canvas.getContext("2d")!;g.fillStyle="#fff";g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const url=canvas.toDataURL("image/jpeg",quality);
    if(url.length<=MAX_IMAGE_CHARS)return url;
  }
  throw new Error("A foto é grande demais.");
}

/** Photo and treasure of one point. */
export function PoiExtras({session,poiId}:{session:TableSession;poiId:string}){
  const {features}=session,info=features.gmPoi?.extras[poiId];
  const [items,setItems]=useState<Loot[]>([...info?.items??[]]),[gold,setGold]=useState(info?.gold??0),[error,setError]=useState("");
  // "" keeps the stored photo, null removes it.
  const [image,setImage]=useState<string|null>("");
  const stored=info?.hasImage?features.images[poiId]:undefined;
  useEffect(()=>{if(info?.hasImage)features.fetchImage(poiId);},[]);
  const preview=image===null?undefined:image||stored;
  return <section className="poi-editor poi-extras" aria-label="Foto e tesouro">
    <h2>Foto e tesouro</h2>
    <label>Foto<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)shrink(file).then(url=>{setImage(url);setError("");},()=>setError("Não consegui usar essa foto."));}}/></label>
    {preview&&<><img src={preview} alt="Foto do ponto"/><button onClick={()=>setImage(null)}>Tirar foto</button></>}
    {items.map((item,i)=><div className="poi-action" key={i}>
      <input aria-label={`Item ${i+1}`} placeholder="Nome do item" maxLength={60} value={item.name} onChange={e=>setItems(items.map((x,j)=>i===j?{...x,name:e.target.value}:x))}/>
      <input aria-label={`Quantidade ${i+1}`} type="number" min={1} max={999} value={item.qty} onChange={e=>setItems(items.map((x,j)=>i===j?{...x,qty:Math.min(999,Math.max(1,Math.trunc(Number(e.target.value))||1))}:x))}/>
      <button aria-label={`Remover item ${i+1}`} onClick={()=>setItems(items.filter((_,j)=>i!==j))}>×</button>
    </div>)}
    <button disabled={items.length>=MAX_LOOT} onClick={()=>setItems([...items,{name:"",qty:1}])}>Adicionar item</button>
    <label>Ouro<input type="number" min={0} max={999999} value={gold} onChange={e=>setGold(Math.min(999999,Math.max(0,Math.trunc(Number(e.target.value))||0)))}/></label>
    {info?.taken&&<p className="poi-muted">O tesouro já foi pego. Mude os itens ou o ouro para reabastecer.</p>}
    <button className="poi-primary" disabled={!session.online} onClick={()=>features.send(POI_EXTRA,{poiId,items:items.filter(i=>i.name.trim()),gold,image})}>Salvar foto e tesouro</button>
    <button disabled={!session.online} onClick={()=>features.send(POI_SHOW,{poiId})}>Mostrar aos jogadores agora</button>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
