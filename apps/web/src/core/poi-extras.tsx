import {useEffect,useState} from "react";
import {POI_EXTRA,POI_SHOW,MAX_IMAGE_CHARS,MAX_LOOT,MAX_WARES,type Loot,type Ware} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";
import {shrink} from "./shrink.ts";
import {PhotoPicker} from "./item-photo.tsx";

/** Photo and treasure of one point. */
export function PoiExtras({session,poiId}:{session:TableSession;poiId:string}){
  const {features}=session,info=features.gmPoi?.extras[poiId];
  const [items,setItems]=useState<Loot[]>([...info?.items??[]]),[gold,setGold]=useState(info?.gold??0),[error,setError]=useState("");
  const [shop,setShop]=useState<Ware[]>([...info?.shop??[]]);
  const ware=(i:number,patch:Partial<Ware>)=>setShop(shop.map((x,j)=>i===j?{...x,...patch}:x));
  // Faces and places are usually meant to be seen at once; treasure is not.
  const npc=features.gmPoi?.scene.points.find(p=>p.id===poiId)?.kind==="npc";
  const [chosen,setChosen]=useState<boolean|undefined>(info?.open),open=chosen??npc;
  // "" keeps the stored photo, null removes it.
  const [image,setImage]=useState<string|null>("");
  const stored=info?.hasImage?features.images[poiId]:undefined;
  useEffect(()=>{if(info?.hasImage)features.fetchImage(poiId);},[]);
  const preview=image===null?undefined:image||stored;
  return <section className="poi-editor poi-extras" aria-label="Foto e tesouro">
    <h2>Foto, tesouro e loja</h2>
    <label>Foto<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)shrink(file,[[1000,.8],[800,.7],[600,.6]],MAX_IMAGE_CHARS).then(url=>{setImage(url);setError("");},()=>setError("Não consegui usar essa foto."));}}/></label>
    {preview&&<><img src={preview} alt="Foto do ponto"/><button onClick={()=>setImage(null)}>Tirar foto</button></>}
    <label className="poi-checkbox"><input type="checkbox" checked={open} onChange={e=>setChosen(e.target.checked)}/> Foto aparece antes de interagir</label>
    {items.map((item,i)=><div className="poi-action" key={i}>
      <input aria-label={`Item ${i+1}`} placeholder="Nome do item" maxLength={60} value={item.name} onChange={e=>setItems(items.map((x,j)=>i===j?{...x,name:e.target.value}:x))}/>
      <input aria-label={`Quantidade ${i+1}`} type="number" min={1} max={999} value={item.qty} onChange={e=>setItems(items.map((x,j)=>i===j?{...x,qty:Math.min(999,Math.max(1,Math.trunc(Number(e.target.value))||1))}:x))}/>
      <PhotoPicker session={session} name={item.name||`item ${i+1}`} value={item.photo} onError={setError} onChange={photo=>setItems(items.map((x,j)=>i===j?{...x,photo}:x))}/>
      <button aria-label={`Remover item ${i+1}`} onClick={()=>setItems(items.filter((_,j)=>i!==j))}>×</button>
    </div>)}
    <button disabled={items.length>=MAX_LOOT} onClick={()=>setItems([...items,{name:"",qty:1}])}>Adicionar item</button>
    <label>Ouro<input type="number" min={0} max={999999} value={gold} onChange={e=>setGold(Math.min(999999,Math.max(0,Math.trunc(Number(e.target.value))||0)))}/></label>
    {info?.taken&&<p className="poi-muted">O tesouro já foi pego. Mude os itens ou o ouro para reabastecer.</p>}
    <h3>À venda (vendedor)</h3>
    {shop.map((w,i)=><div className="poi-action" key={i}>
      <input aria-label={`Mercadoria ${i+1}`} placeholder="Nome" maxLength={60} value={w.name} onChange={e=>ware(i,{name:e.target.value})}/>
      <label>Estoque<input type="number" min={0} max={999} value={w.qty} onChange={e=>ware(i,{qty:Math.min(999,Math.max(0,Math.trunc(Number(e.target.value))||0))})}/></label>
      <label>Preço (ouro)<input type="number" min={0} step={0.01} value={w.price/100} onChange={e=>ware(i,{price:Math.min(99_999_900,Math.max(0,Math.round(Number(e.target.value)*100)||0))})}/></label>
      <PhotoPicker session={session} name={w.name||`mercadoria ${i+1}`} value={w.photo} onError={setError} onChange={photo=>ware(i,{photo})}/>
      <button aria-label={`Remover mercadoria ${i+1}`} onClick={()=>setShop(shop.filter((_,j)=>i!==j))}>×</button>
    </div>)}
    <button disabled={shop.length>=MAX_WARES} onClick={()=>setShop([...shop,{name:"",qty:1,price:100}])}>Adicionar mercadoria</button>
    <button className="poi-primary" disabled={!session.online} onClick={()=>features.send(POI_EXTRA,{poiId,items:items.filter(i=>i.name.trim()),gold,image,shop:shop.filter(w=>w.name.trim()),open})}>Salvar foto, tesouro e loja</button>
    <button disabled={!session.online} onClick={()=>features.send(POI_SHOW,{poiId})}>Mostrar aos jogadores agora</button>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
