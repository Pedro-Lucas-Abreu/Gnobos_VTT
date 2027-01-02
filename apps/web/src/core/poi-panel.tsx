import {steps} from "../../../../packages/world/src/hex.ts";
import type {TableSession} from "./session.ts";

/** Shows only what the server projected for this session. */
export function PoiPanel({session}:{session:TableSession}){
  const {features,me}=session,{pois,notice}=features;
  const distance=(p:{position:{x:number;y:number}})=>me?steps(session.published.scene.grid.hex,me,p.position):Infinity;
  return <section className="poi-panel" aria-label="Pontos de interesse">
    <div className="rule"/><h3>Pontos de interesse</h3>
    {!pois.points.length&&<p className="muted">Nenhum ponto revelado.</p>}
    {pois.points.map(p=><button className="subtle poi-entry" key={p.id} onClick={()=>features.openCard(p.id)}>
      {p.label}<small>{p.position.x+1}, {p.position.y+1}{p.open?" · aberta":p.used?" · concluído":distance(p)<=p.range?" · ao alcance":""}</small></button>)}
    {notice&&<p role="status" className={notice.ok?"muted":"feature-error"}>{notice.text}</p>}
  </section>;
}
