import {useState} from "react";
import {POI_INTERACT} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";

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
  const distance=point&&me?Math.abs(me.x-point.position.x)+Math.abs(me.y-point.position.y):Infinity;
  const near=!!point&&distance<=point.range;
  const title=found?.title??point!.label;
  return <div className="poi-veil" onClick={features.closeCard}>
    <article className="poi-popup" role="dialog" aria-label={title} onClick={e=>e.stopPropagation()}>
      <header><h2>{title}</h2><button className="subtle" onClick={features.closeCard}>Fechar</button></header>
      {image&&<img src={image} alt={title}/>}
      {(found?.text??point?.text)&&<p>{found?.text??point!.text}</p>}
      {messages.map((m,i)=><blockquote key={i}>{m}</blockquote>)}
      {!!(found&&(found.items.length||found.gold))&&<ul className="loot">
        {found.items.map((item,i)=><li key={i}>{item.qty>1?`${item.qty} × `:""}{item.name}</li>)}
        {!!found.gold&&<li>{found.gold} de ouro</li>}
        <li className="muted">Guardado no seu inventário.</li>
      </ul>}
      {point&&!found&&(point.used?<p className="muted">Não há mais nada a fazer aqui.</p>:near?<>
        {point.kind!=="sign"&&point.kind!=="chest"&&<label>Resposta (se pedir)<input value={answer} maxLength={128} autoComplete="off" onChange={e=>setAnswer(e.target.value)}/></label>}
        <button className="primary" disabled={!session.online} onClick={()=>{features.send(POI_INTERACT,{poiId:point.id,expectedRevision:pois.revision,...(answer?{answer}:{})});setAnswer("");}}>{VERB[point.kind]}</button>
      </>:<><p className="muted">Chegue mais perto para interagir.</p>
        <button className="primary" disabled={!session.online} onClick={()=>{features.closeCard();session.choose(point.position);}}>Caminhar até lá</button></>)}
      {notice&&!notice.ok&&<p role="status" className="feature-error">{notice.text}</p>}
    </article>
  </div>;
}
