import {createRoot} from "react-dom/client";
import {useState,useRef} from "react";
import {useTableSession,type TableSession} from "./core/session.ts";
import {Lobby} from "./core/lobby.tsx";
import {TableShell} from "./core/table-shell.tsx";
import {CharacterEditor} from "./features/characters/CharacterEditor.tsx";
import {DEFAULT_APPEARANCE,type Appearance} from "@gnobos/world/characters/appearance";
import {SPELL_CAST} from "@gnobos/protocol";
import {SpellCatalog} from "./features/rules/SpellCatalog.tsx";
import type {Spell} from "../../../packages/rules/src/spells.ts";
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
  async function publish(){
    if(working)return;
    setWorking(true);setMessage("");
    try{
      const result=await session.publishMap(await preparePublication(draft.current));
      if(result.ok){setEditing(false);setMessage("");}
      else setMessage(result.error);
    }catch(error){setMessage(error instanceof Error?error.message:"Não foi possível publicar.");}
    finally{setWorking(false);}
  }
  const view=editing&&session.gm?<main className="preparation">
    <div className="publication-bar"><button className="subtle" disabled={working} onClick={()=>setEditing(false)}>Voltar à mesa</button>
      <span>Rascunho local · Publicar substitui o mapa e reposiciona o grupo.</span>
      <button className="primary" disabled={working||!session.online||!session.sceneReady} onClick={()=>void publish()}>{working?"Publicando…":"Publicar mapa"}</button>
      {message&&<span role="alert">{message}</span>}
    </div>
    <div className="preparation-editor" inert={working}><MapEditor initialDocument={draft.current} onDocumentChange={doc=>{draft.current=doc;}}/></div>
  </main>:<TableShell session={session} scene={session.published.scene} onCell={casting?castAt:undefined} banner={casting&&<div className="casting">Toque no mapa para mirar {casting.name}. <button className="subtle" onClick={()=>setCasting(null)}>Cancelar</button></div>}
    slots={{master:<><button className="subtle prepare-button" disabled={!session.online||!session.sceneReady} onClick={()=>{setEditing(true);}}>Preparar mapa</button><button className="subtle prepare-button" onClick={()=>setScreen("points")}>Editar pontos de interesse</button>{tools}</>,player:tools}}/>;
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
