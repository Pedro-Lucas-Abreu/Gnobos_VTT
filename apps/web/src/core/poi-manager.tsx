import {steps} from "../../../../packages/world/src/hex.ts";
import {useState} from "react";
import {POI_OVERRIDE,POI_SAVE} from "@gnobos/protocol";
import type {Poi,PoiScene} from "@gnobos/world/interactions/model";
import {validatePoiScene} from "@gnobos/world/interactions/validate";
import {PoiExtras} from "./poi-extras.tsx";
import {PoiEditor} from "../features/interactions/PoiPreview.tsx";
import type {TableSession} from "./session.ts";

/** Host-only screen. The server rejects these commands from anyone else. */
export function PoiManager({session,onClose,initial=""}:{session:TableSession;onClose:()=>void;initial?:string}){
  const {features,me}=session,data=features.gmPoi;
  const [selected,setSelected]=useState(initial),[error,setError]=useState("");
  const grid=session.published.scene.grid;
  const points=data?.scene.points??[];
  // A map click can select a point before the server returns its new revision.
  // Never edit or reveal a different point while waiting for that selection.
  const point=selected ? points.find(p=>p.id===selected) : points[0];
  function save(next:readonly Poi[]){
    try{
      const scene:PoiScene=validatePoiScene({schemaVersion:1,id:data?.scene.id??"mesa",points:next});
      setError("");features.send(POI_SAVE,scene);
    }catch(e){setError(e instanceof Error?e.message:"Dados inválidos.");}
  }
  function add(){
    if(!me)return;
    let n=points.length+1;while(points.some(p=>p.id===`ponto-${n}`))n++;
    // Nearest cell to the master without a point or an avatar, so the marker is visible.
    const free=Array.from({length:grid.width*grid.height},(_,i)=>({x:i%grid.width,y:Math.floor(i/grid.width)}))
      .filter(c=>![...points.map(p=>p.position),...Object.values(session.view.players)].some(p=>p.x===c.x&&p.y===c.y))
      .sort((a,b)=>steps(session.published.scene.grid.hex,me,a)-steps(session.published.scene.grid.hex,me,b))[0];
    if(!free)return;
    setSelected(`ponto-${n}`);
    save([...points,{id:`ponto-${n}`,kind:"sign",position:free,range:1,visibility:"hidden",label:"Novo ponto",publicText:"",gmNotes:"",actions:[],once:false}]);
  }
  return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={onClose}>Voltar à mesa</button>
      <span>Coordenadas começam em 0. Publicar um novo mapa apaga os pontos.</span>
      <button className="primary" disabled={!session.online||!data||points.length>=128} onClick={add}>Novo ponto</button>
      {error?<span role="alert">{error}</span>:features.notice&&<span role={features.notice.ok?"status":"alert"}>{features.notice.text}</span>}
    </div>
    <div className="poi-preview"><div className="poi-layout">
      <aside>{points.map(p=><button className="poi-list-item" key={p.id} aria-pressed={p.id===point?.id} onClick={()=>setSelected(p.id)}><span>{p.label}</span>
        <small>{data?.state.points.find(r=>r.id===p.id)?.revealed?"Visível":"Oculto"} · {p.position.x},{p.position.y}</small></button>)}
        {selected&&!point ? <p role="status">Aguardando o ponto selecionado.</p> : !points.length&&<p>Nenhum ponto nesta cena.</p>}
        {point&&<button onClick={()=>{setSelected("");save(points.filter(p=>p.id!==point.id).map(p=>({...p,actions:p.actions.filter(a=>!("poiId" in a)||a.poiId!==point.id)})));}}>Apagar ponto</button>}
      </aside>
      {point&&data&&<div className="poi-column"><PoiExtras key={point.id+JSON.stringify(data.extras[point.id])} session={session} poiId={point.id}/><PoiEditor key={JSON.stringify(point)} point={point} points={points} maxX={grid.width-1} maxY={grid.height-1} saveLabel="Salvar ponto"
        onSave={next=>save(points.map(p=>p.id===next.id?next:p))}
        onOverride={(poiId,operation)=>features.send(POI_OVERRIDE,{poiId,operation,expectedRevision:data.state.revision})}/></div>}
    </div></div>
  </main>;
}
