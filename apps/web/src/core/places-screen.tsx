import {useEffect,useRef,useState,type PointerEvent} from "react";
import {MAX_PLACE_NAME,MAX_PLACES,PLACE_HEIGHT,PLACE_WIDTH,PLACE_OP,PLACES_GET,type PlaceOp} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";

/** The web of places. The master arranges it and takes the group around; players only look. */
export function PlacesScreen({session,onClose,onNew}:{session:TableSession;onClose:()=>void;onNew:()=>void}){
  const {features,gm,online}=session,web=features.places;
  const [selected,setSelected]=useState(""),[linking,setLinking]=useState(false),[name,setName]=useState("");
  const [drag,setDrag]=useState<{id:string;x:number;y:number;moved:boolean;dx:number;dy:number}>();
  const svg=useRef<SVGSVGElement>(null);
  useEffect(()=>{if(online)session.send(PLACES_GET,null);},[online]);
  const places=web?.places??[],here=web?.current;
  const chosen=places.find(p=>p.id===selected);
  useEffect(()=>{setName(chosen?.name??"");},[chosen?.id,chosen?.name]);
  const linked=(a:string,b:string)=>!!web?.links.some(([x,y])=>x===a&&y===b||x===b&&y===a);
  const send=(command:PlaceOp)=>session.send(PLACE_OP,command);
  const at=(e:PointerEvent)=>{
    const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return {x:Math.round(Math.min(PLACE_WIDTH,Math.max(0,point.x))),y:Math.round(Math.min(PLACE_HEIGHT,Math.max(0,point.y)))};
  };
  const spot=(p:{id:string;x:number;y:number})=>drag?.id===p.id&&drag.moved?drag:p;
  function press(id:string){
    if(linking&&chosen&&id!==chosen.id){send({op:"link",a:chosen.id,b:id,on:!linked(chosen.id,id)});setLinking(false);return;}
    setSelected(id);setLinking(false);
  }
  return <main className="places">
    <div className="publication-bar"><button className="subtle" onClick={onClose}>Voltar à mesa</button>
      <span>{gm?"Arraste os lugares para arrumar. Só você leva o grupo de um para outro.":"Os lugares que o grupo já visitou."}</span>
      {gm&&<button className="primary" disabled={!online||places.length>=MAX_PLACES} onClick={onNew}>Novo lugar</button>}</div>
    <div className="places-body">
      <svg ref={svg} viewBox={`0 0 ${PLACE_WIDTH} ${PLACE_HEIGHT}`} role="group" aria-label="Rede de lugares">
        {web?.links.map(([a,b])=>{const p=places.find(n=>n.id===a),q=places.find(n=>n.id===b);if(!p||!q)return null;const s=spot(p),t=spot(q);
          return <line key={`${a}-${b}`} x1={s.x} y1={s.y} x2={t.x} y2={t.y} className={a===selected||b===selected?"near":""}/>;})}
        {places.map(p=>{const s=spot(p);return <g key={p.id} role="button" tabIndex={0} aria-label={`${p.name}${p.id===here?", o grupo está aqui":""}`} aria-pressed={p.id===selected}
          className={`node${p.id===here?" here":""}${p.visited?"":" unvisited"}${p.id===selected?" selected":""}`} transform={`translate(${s.x} ${s.y})`}
          onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();press(p.id);}}}
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const o=at(e);setDrag({id:p.id,x:p.x,y:p.y,dx:p.x-o.x,dy:p.y-o.y,moved:false});}}
          onPointerMove={e=>{if(!gm||drag?.id!==p.id)return;const o=at(e),x=Math.min(PLACE_WIDTH,Math.max(0,o.x+drag.dx)),y=Math.min(PLACE_HEIGHT,Math.max(0,o.y+drag.dy));
            if(drag.moved||Math.hypot(x-p.x,y-p.y)>8)setDrag({...drag,x,y,moved:true});}}
          onPointerUp={()=>{if(drag?.id===p.id){if(drag.moved)send({op:"move",id:p.id,x:drag.x,y:drag.y});else press(p.id);}setDrag(undefined);}}>
          <circle r={p.id===here?26:20}/><text y={48}>{p.name}</text></g>;})}
      </svg>
      <aside className="panel">
        {!chosen?<p className="muted">{places.length>1||!gm?"Toque num lugar da rede.":"Só existe um lugar. Toque em Novo lugar para criar o segundo."}</p>:<>
          <h2>{chosen.name}</h2>
          <p className="muted">{chosen.id===here?"O grupo está aqui.":chosen.visited?"Já visitado.":"Os jogadores ainda não conhecem este lugar."}</p>
          {gm&&<>
            {chosen.id!==here&&<button className="primary" disabled={!online} onClick={()=>{
              if(session.combat?.active&&!confirm("O combate atual será encerrado. Levar o grupo?"))return;
              send({op:"go",id:chosen.id});onClose();}}>Levar o grupo para cá</button>}
            <button className="subtle" aria-pressed={linking} disabled={!online||places.length<2} onClick={()=>setLinking(!linking)}>Ligar ou desligar</button>
            {linking&&<p className="muted">Agora toque no outro lugar.</p>}
            <form onSubmit={e=>{e.preventDefault();if(name.trim())send({op:"rename",id:chosen.id,name});}}>
              <label>Nome<input value={name} maxLength={MAX_PLACE_NAME} onChange={e=>setName(e.target.value)}/></label>
              <button className="subtle" disabled={!online||!name.trim()||name===chosen.name}>Renomear</button></form>
            {chosen.id!==here&&<button className="subtle" disabled={!online} onClick={()=>{
              if(confirm(`Apagar "${chosen.name}" e tudo que está nele?`)){send({op:"remove",id:chosen.id});setSelected("");}}}>Apagar lugar</button>}
          </>}
        </>}
        {features.notice&&!features.notice.ok&&<p role="status" className="feature-error">{features.notice.text}</p>}
      </aside>
    </div>
  </main>;
}
