import {useState} from "react";
import {MARK,type MarkKind} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";

const TOOLS:Record<MarkKind,string>={ping:"Ping",ruler:"Régua",sphere:"Esfera",cone:"Cone",cube:"Cubo",line:"Linha"};
type Cell={x:number;y:number};

export function useMapTools(session:TableSession){
  const [tool,setTool]=useState<MarkKind|null>(null),[start,setStart]=useState<Cell|null>(null),[show,setShow]=useState(false),[open,setOpen]=useState(false);
  const pick=(next:MarkKind|null)=>{setTool(next);setStart(null);};
  function send(kind:MarkKind,from:Cell,to:Cell){
    session.features.send(MARK,{kind,x:from.x,y:from.y,toX:to.x,toY:to.y,show:show||!session.gm||kind==="ping"});
  }
  // While a tool is chosen, a tap on the map points instead of walking.
  const onCell=tool?(cell:Cell)=>{
    const {width,height}=session.published.scene.grid;
    if(cell.x<0||cell.y<0||cell.x>=width||cell.y>=height)return;
    if(tool==="ping")send(tool,cell,cell);
    else if(!start)setStart(cell);
    else{send(tool,start,cell);setStart(null);}
  }:undefined;
  return {tool,pick,start,show,setShow,open,setOpen,onCell,gm:session.gm};
}

export function MapTools({tools}:{tools:ReturnType<typeof useMapTools>}){
  const {tool,pick,start,show,setShow,open,setOpen,gm}=tools;
  return <div className="map-tools" role="toolbar" aria-label="Ferramentas do mapa">
    <button aria-expanded={open} onClick={()=>{setOpen(!open);pick(null);}}>{open?"Fechar":"Ferramentas"}</button>
    {open&&<>
      {(Object.keys(TOOLS) as MarkKind[]).map(k=><button key={k} aria-pressed={tool===k} onClick={()=>pick(tool===k?null:k)}>{TOOLS[k]}</button>)}
      {gm&&<label><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Jogadores veem medidas</label>}
      {tool&&<small role="status">{tool==="ping"?"Toque no lugar.":start?"Agora toque onde termina.":"Toque onde começa."}</small>}
    </>}
  </div>;
}
