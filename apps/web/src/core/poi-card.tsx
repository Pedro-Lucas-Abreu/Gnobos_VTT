import {steps} from "../../../../packages/world/src/hex.ts";
import {useState} from "react";
import {SELL_ASK,POI_BUY,POI_INTERACT,type Ware} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";
import {ItemPhoto} from "./item-photo.tsx";

const money=(cp:number)=>cp?`${(cp/100).toLocaleString("pt-BR")} po`:"grátis";
const VERB={chest:"Abrir",door:"Abrir",npc:"Conversar",sign:"Examinar",puzzle:"Responder"} as const;
/** One point, large and readable: its text, what was found there and the photo. */
export function PoiCard({session}:{session:TableSession}){
  const {features,me}=session,{card,pois,images,notice}=features;
  const [answer,setAnswer]=useState("");
  if(!card)return null;
  const point=pois.points.find(p=>p.id===card.id),found=card.found;
  // The point may have been deleted while the card was open.
  if(!point&&!found)return null;
  const known=pois.cards[card.id];
  const image=found?.image??(known?.hasImage?images[card.id]:undefined);
  const messages=found?.messages??known?.messages??[];
  const distance=point&&me?steps(session.published.scene.grid.hex,me,point.position):Infinity;
  const near=!!point&&distance<=point.range;
  const title=found?.title??point!.label;
  return <div className="poi-veil" onClick={features.closeCard}>
    <article className="poi-popup" role="dialog" aria-label={title} onClick={e=>e.stopPropagation()}>
      <header><h2>{title}</h2><button className="subtle" onClick={features.closeCard}>Fechar</button></header>
      {image&&<img src={image} alt={title}/>}
      {(found?.text??point?.text)&&<p>{found?.text??point!.text}</p>}
      {messages.map((m,i)=><blockquote key={i}>{m}</blockquote>)}
      {!!(found&&(found.items.length||found.gold))&&<ul className="loot">
        {found.items.map((item,i)=><li key={i}><ItemPhoto session={session} id={item.photo} name={item.name}/>{item.qty>1?`${item.qty} × `:""}{item.name}</li>)}
        {!!found.gold&&<li>{found.gold} de ouro</li>}
        <li className="muted">Guardado no seu inventário.</li>
      </ul>}
      {!!known?.shop.length&&<section className="shop" aria-label="À venda"><h3>À venda</h3>
        {known.shop.map((ware:Ware,index)=><div className="ware" key={index}>
          <ItemPhoto session={session} id={ware.photo} name={ware.name}/>
          <span>{ware.name}<small>{money(ware.price)} · {ware.qty?`${ware.qty} no estoque`:"esgotado"}</small></span>
          <button className="subtle" aria-label={`Comprar ${ware.name}`} disabled={!session.online||!near||!ware.qty} onClick={()=>features.send(POI_BUY,{poiId:card.id,index,name:ware.name,price:ware.price})}>Comprar</button>
        </div>)}
        {!near&&<p className="muted">Chegue mais perto para comprar.</p>}
      </section>}
      {point?.kind==="npc"&&!!known&&near&&!session.gm&&!!features.bag?.items.length&&<details className="sell"><summary>Vender algo meu</summary>
        {features.bag.items.map((item,index)=><div className="ware" key={index}>
          <ItemPhoto session={session} id={item.photo} name={item.name}/>
          <span>{item.name}{item.qty>1?` ×${item.qty}`:""}</span>
          <button className="subtle" aria-label={`Oferecer ${item.name}`} disabled={!session.online} onClick={()=>features.send(SELL_ASK,{poiId:card.id,index,name:item.name})}>Oferecer</button>
        </div>)}
      </details>}
      {point&&!found&&(point.used?<p className="muted">Não há mais nada a fazer aqui.</p>:near?<>
        {point.kind!=="sign"&&point.kind!=="chest"&&<label>Resposta (se pedir)<input value={answer} maxLength={128} autoComplete="off" onChange={e=>setAnswer(e.target.value)}/></label>}
        <button className="primary" disabled={!session.online} onClick={()=>{features.send(POI_INTERACT,{poiId:point.id,expectedRevision:pois.revision,...(answer?{answer}:{})});setAnswer("");}}>{VERB[point.kind]}</button>
      </>:<><p className="muted">Chegue mais perto para interagir.</p>
        <button className="primary" disabled={!session.online} onClick={()=>{features.closeCard();session.choose(point.position);}}>Caminhar até lá</button></>)}
      {notice&&<p role="status" className={notice.ok?"muted":"feature-error"}>{notice.text}</p>}
    </article>
  </div>;
}
