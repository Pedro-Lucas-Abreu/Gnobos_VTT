import {steps} from "../../../../packages/world/src/hex.ts";
import {DOOR_TOGGLE} from "@gnobos/protocol";
import {Icon,type IconName} from "./icons.tsx";
import type {TableSession} from "./session.ts";

export type MasterTool="door"|"reveal"|"hide"|"auto";
export const TOOL_HINTS:Record<MasterTool,string>={
  door:"Toque numa porta para abrir ou fechar.",reveal:"Toque no mapa para revelar a área ao grupo.",
  hide:"Toque no mapa para esconder a área.",auto:"Toque no mapa para a área voltar à visão normal.",
};

/** Doors within reach of this session's character. */
export function DoorPanel({session}:{session:TableSession}){
  const {me,doors,online,view,gm}=session;
  const near=me?doors.filter(d=>steps(session.published.scene.grid.hex,me,d)===1):[];
  if(!near.length)return null;
  return <section aria-label="Portas ao alcance">{near.map(d=><button className="subtle prepare-button" key={d.id} disabled={!online||(view.paused&&!gm)} onClick={()=>session.send(DOOR_TOGGLE,{id:d.id})}>{d.open?"Fechar porta":"Abrir porta"} ({d.x+1}, {d.y+1})</button>)}</section>;
}

export function MasterMapTools({session,tool,onTool}:{session:TableSession;tool:MasterTool|null;onTool:(tool:MasterTool|null)=>void}){
  const fog=!!session.published.prep?.vision&&!!session.published.raster;
  const options:[MasterTool,string][]=[...(session.doors.length?[["door","Abrir ou fechar portas"] as [MasterTool,string]]:[]),...(fog?[["reveal","Revelar área"],["hide","Esconder área"],["auto","Visão normal"]] as [MasterTool,string][]:[])];
  return <>{options.map(([id,label])=><button className="subtle prepare-button" key={id} aria-pressed={tool===id} onClick={()=>onTool(tool===id?null:id)}><Icon name={({door:"door",reveal:"eye",hide:"hide",auto:"auto"} satisfies Record<MasterTool,IconName>)[id]}/>{label}</button>)}</>;
}
