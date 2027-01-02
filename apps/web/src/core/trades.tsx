import {useState} from "react";
import {SELL_ACCEPT,SELL_DROP,SELL_PRICE,type Offer} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";

const gold=(cp:number)=>(cp/100).toLocaleString("pt-BR");
function Row({session,offer}:{session:TableSession;offer:Offer}){
  const {features,gm,online}=session,[price,setPrice]=useState("");
  const value=Math.round(Number(price.replace(",","."))*100);
  const drop=()=>features.send(SELL_DROP,{id:offer.id});
  if(gm)return <form className="trade" onSubmit={e=>{e.preventDefault();if(price.trim()&&value>=0)features.send(SELL_PRICE,{id:offer.id,price:value});}}>
    <span>{offer.seller} quer vender <strong>{offer.item}</strong> a {offer.vendor}{offer.price!==null&&<small> · você ofereceu {gold(offer.price)} po</small>}</span>
    <input aria-label={`Preço de ${offer.item}`} inputMode="decimal" placeholder="Preço em po" value={price} onChange={e=>setPrice(e.target.value)}/>
    <button className="primary" disabled={!online||!price.trim()||!(value>=0&&value<=99_999_900)}>Oferecer</button>
    <button type="button" className="subtle" onClick={drop}>Recusar</button>
  </form>;
  return <div className="trade">
    <span><strong>{offer.item}</strong>: {offer.price===null?"aguardando o preço…":`${offer.vendor} paga ${gold(offer.price)} po`}</span>
    {offer.price!==null&&<button className="primary" disabled={!online} onClick={()=>features.send(SELL_ACCEPT,{id:offer.id,price:offer.price})}>Vender</button>}
    <button className="subtle" onClick={drop}>{offer.price===null?"Desistir":"Não"}</button>
  </div>;
}
/** Haggling in progress, wherever the table is being looked at. */
export function Trades({session}:{session:TableSession}){
  const {offers}=session.features;
  if(!offers.length)return null;
  return <section className="trades" aria-label="Negociações">{offers.map(o=><Row key={o.id} session={session} offer={o}/>)}</section>;
}
