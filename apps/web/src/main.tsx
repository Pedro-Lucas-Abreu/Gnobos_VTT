import {createRoot} from "react-dom/client";
import {useState,useRef} from "react";
import {useTableSession,type TableSession} from "./core/session.ts";
import {Lobby} from "./core/lobby.tsx";
import {TableShell} from "./core/table-shell.tsx";
import {CharacterEditor} from "./features/characters/CharacterEditor.tsx";
import {DEFAULT_APPEARANCE,type Appearance} from "@gnobos/world/characters/appearance";
import {SPELL_CAST,DOOR_TOGGLE,FOG_PAINT} from "@gnobos/protocol";
import {SpellCatalog} from "./features/rules/SpellCatalog.tsx";
import type {Spell} from "../../../packages/rules/src/spells.ts";
import {MasterMapTools,TOOL_HINTS,type MasterTool} from "./core/map-controls.tsx";
import type {FoeTool} from "./core/combat-panel.tsx";
import {PoiManager} from "./core/poi-manager.tsx";
import {DiceScreen} from "./core/dice-screen.tsx";
import {loadSavedAppearance} from "./core/appearance-store.ts";
import "./features/interactions/poi.css";
import {MapEditor} from "./features/maps/MapEditor.tsx";
import {editPublishedMap,preparePublication} from "./core/map-publication.ts";
import type {MapDocumentV1} from "@gnobos/world/maps/document";
import "./style.css";

function LiveTable({session}:{session:TableSession}){
  const [screen,setScreen]=useState<"table"|"character"|"grimoire"|"points"|"dice">("table");
  const [appearanceError,setAppearanceError]=useState(""),[casting,setCasting]=useState<Spell|null>(null);
  const look=useRef<Appearance>(loadSavedAppearance()??DEFAULT_APPEARANCE);
  async function applyAppearance(){
    const error=await session.sendAppearance(look.current);
    setAppearanceError(error??"");
    if(!error)setScreen("table");
  }
  const tools=<><button className="subtle prepare-button" onClick={()=>{setScreen("character");setAppearanceError("");}}>Meu personagem</button>
    <button className="subtle prepare-button" onClick={()=>setScreen("grimoire")}>Grimório</button>
    <button className="subtle prepare-button" onClick={()=>setScreen("dice")}>Dados</button></>;
  function castAt(cell:{x:number;y:number}){
    const {width,height}=session.published.scene.grid;
    if(!casting||cell.x<0||cell.y<0||cell.x>=width||cell.y>=height)return;
    session.features.send(SPELL_CAST,{name:casting.name,level:casting.level,visual:casting.visual.kind,color:casting.visual.color,x:cell.x,y:cell.y});
    setCasting(null);
  }
  const [editing,setEditing]=useState(false),[working,setWorking]=useState(false),[message,setMessage]=useState("");
  const draft=useRef<MapDocumentV1>(editPublishedMap(session.published));
  const draftRevision=useRef(session.published.revision);
  const [vision,setVision]=useState(true);
  // What the server held at the last sync; only changes made since then overwrite the draft.
  const synced=useRef<{fog:readonly number[];doors:Map<string,boolean>}>({fog:[],doors:new Map()});
  function baseline(doc:MapDocumentV1){
    synced.current={fog:doc.fog?.cells??[],doors:new Map((doc.doors??[]).map(d=>[d.id,d.open]))};
  }
  /** Keeps doors opened and areas hidden during play when the map is published again. */
  function keepPlayChanges(){
    const doc=draft.current,live=new Map(session.doors.map(d=>[d.id,d.open])),fog=session.manualFog;
    const doors=doc.doors?.map(d=>{const open=live.get(d.id);return open===undefined||open===synced.current.doors.get(d.id)?d:{...d,open};});
    const cells=fog&&fog.length===doc.grid.cells.length
      ?fog.map((mode,i)=>mode===(synced.current.fog[i]??0)?doc.fog?.cells[i]??0:mode):undefined;
    draft.current={...doc,...(doors?{doors}:{}),...(cells?{fog:{schemaVersion:1 as const,cells}}:{})};
    synced.current={fog:fog??synced.current.fog,doors:live};
  }
  const [tool,setTool]=useState<MasterTool|null>(null);
  const [placing,setPlacing]=useState<FoeTool|null>(null);
  function placeAt(cell:{x:number;y:number}){
    if(!placing||cell.x<0||cell.y<0)return;
    session.fight(placing.kind==="add"?{op:"npc:add",name:placing.name,stats:placing.stats,...cell}:{op:"npc:move",id:placing.id,...cell});
    setPlacing(null);
  }
  function useTool(cell:{x:number;y:number}){
    if(tool==="door"){
      const door=session.doors.find(d=>d.x===cell.x&&d.y===cell.y);
      if(door)session.send(DOOR_TOGGLE,{id:door.id});
    }else if(tool&&cell.x>=0&&cell.y>=0)session.send(FOG_PAINT,{...cell,mode:{reveal:2,hide:1,auto:0}[tool]});
  }
  /** A map published before this page was opened replaces the untouched draft. */
  function prepare(){
    if(draftRevision.current!==session.published.revision){
      draft.current=editPublishedMap(session.published);draftRevision.current=session.published.revision;
      setVision(session.published.prep?.vision??true);
      baseline(draft.current);
    }
    keepPlayChanges();
    setTool(null);setEditing(true);
  }
  async function publish(){
    if(working)return;
    setWorking(true);setMessage("");
    try{
      const result=await session.publishMap({...await preparePublication(draft.current),vision} as MapDocumentV1);
      if(result.ok){draftRevision.current=result.revision;baseline(draft.current);setEditing(false);setMessage("");}
      else setMessage(result.error);
    }catch(error){setMessage(error instanceof Error?error.message:"Não foi possível publicar.");}
    finally{setWorking(false);}
  }
  const view=editing&&session.gm?<main className="preparation">
    <div className="publication-bar"><button className="subtle" disabled={working} onClick={()=>setEditing(false)}>Voltar à mesa</button>
      <span>Rascunho local · Publicar substitui o mapa e reposiciona o grupo.</span>
      <label><input type="checkbox" checked={vision} onChange={e=>setVision(e.target.checked)}/> Neblina de guerra</label>
      <button className="primary" disabled={working||!session.online||!session.sceneReady} onClick={()=>void publish()}>{working?"Publicando…":"Publicar mapa"}</button>
      {message&&<span role="alert">{message}</span>}
    </div>
    <div className="preparation-editor" inert={working}><MapEditor initialDocument={draft.current} onDocumentChange={doc=>{draft.current=doc;}}/></div>
  </main>:<TableShell onPlace={tool=>{setTool(null);setCasting(null);setPlacing(tool);}} session={session} scene={session.published.scene} onCell={placing?placeAt:casting?castAt:tool?useTool:undefined} banner={placing?<div className="casting">Toque no mapa para {placing.kind==="add"?"colocar":"mover"} {placing.name}. <button className="subtle" onClick={()=>setPlacing(null)}>Cancelar</button></div>:casting?<div className="casting">Toque no mapa para mirar {casting.name}. <button className="subtle" onClick={()=>setCasting(null)}>Cancelar</button></div>:tool&&<div className="casting">{TOOL_HINTS[tool]} <button className="subtle" onClick={()=>setTool(null)}>Concluir</button></div>}
    slots={{master:<><button className="subtle prepare-button" disabled={!session.online||!session.sceneReady} onClick={prepare}>Preparar mapa</button><MasterMapTools session={session} tool={tool} onTool={setTool}/><button className="subtle prepare-button" onClick={()=>setScreen("points")}>Editar pontos de interesse</button>{tools}</>,player:tools}}/>;
  if(screen==="character")return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={()=>setScreen("table")}>Voltar à mesa</button>
      <span>Fica visível para todos da mesa e salvo neste navegador.</span>
      <button className="primary" disabled={!session.online} onClick={()=>void applyAppearance()}>Usar na mesa</button>
      {appearanceError&&<span role="alert">{appearanceError}</span>}
    </div>
    <CharacterEditor initial={look.current} statusText="Nada é enviado até você tocar em Usar na mesa." onChange={value=>{look.current=value;}}/>
  </main>;
  if(screen==="grimoire")return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={()=>setScreen("table")}>Voltar à mesa</button>
      <span>Conjurar mostra o efeito na mesa. Dano e recursos ficam com o mestre.</span></div>
    <SpellCatalog onCast={spell=>{setCasting(spell);setScreen("table");}}/>
  </main>;
  if(screen==="dice")return <DiceScreen session={session} onClose={()=>setScreen("table")}/>;
  if(screen==="points"&&session.gm)return <PoiManager session={session} onClose={()=>setScreen("table")}/>;
  return view;
}
function App(){
  const session=useTableSession();
  return session.roomId?<LiveTable key={session.roomId} session={session}/>:<Lobby session={session}/>;
}
createRoot(document.getElementById("root")!).render(<App/>);
