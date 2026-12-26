import {useState} from "react";
import {POI_INTERACT} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";

/** Shows only what the server projected for this session. */
export function PoiPanel({session}:{session:TableSession}){
  const {features,me}=session,{pois,notice}=features;
  const [selected,setSelected]=useState(""),[answer,setAnswer]=useState("");
  const current=pois.points.find(p=>p.id===selected);
  const distance=(p:{position:{x:number;y:number}})=>me?Math.abs(me.x-p.position.x)+Math.abs(me.y-p.position.y):Infinity;
  return <section className="poi-panel" aria-label="Pontos de interesse">
    <div className="rule"/><h3>Pontos de interesse</h3>
    {!pois.points.length&&<p className="muted">Nenhum ponto revelado.</p>}
    {pois.points.map(p=><button className="subtle poi-entry" key={p.id} aria-pressed={p.id===selected} onClick={()=>{setSelected(p.id);setAnswer("");}}>
      {p.label}<small>{p.position.x+1}, {p.position.y+1}{p.open?" · aberta":p.used?" · concluído":distance(p)<=p.range?" · ao alcance":""}</small></button>)}
    {current&&<div className="poi-card"><p>{current.text||"Nada a dizer."}</p>
      <label>Resposta (se pedir)<input value={answer} maxLength={128} autoComplete="off" onChange={e=>setAnswer(e.target.value)}/></label>
      <button className="primary" disabled={!session.online||current.used||distance(current)>current.range} onClick={()=>{features.send(POI_INTERACT,{poiId:current.id,expectedRevision:pois.revision,...(answer?{answer}:{})});setAnswer("");}}>Interagir</button>
    </div>}
    {!!pois.items.length&&<p className="muted">Seus itens: {pois.items.join(", ")}</p>}
    {notice&&<p role="status" className={notice.ok?"muted":"feature-error"}>{notice.text}</p>}
  </section>;
}
