import {createRoot} from "react-dom/client";
import {useState,useRef} from "react";
import {useTableSession,type TableSession} from "./core/session.ts";
import {Lobby} from "./core/lobby.tsx";
import {TableShell} from "./core/table-shell.tsx";
import {CharacterEditor} from "./features/characters/CharacterEditor.tsx";
import {DEFAULT_APPEARANCE,type Appearance} from "@gnobos/world/characters/appearance";
import {MapEditor} from "./features/maps/MapEditor.tsx";
import {editPublishedMap,preparePublication} from "./core/map-publication.ts";
import type {MapDocumentV1} from "@gnobos/world/maps/document";
import "./style.css";

function LiveTable({session}:{session:TableSession}){
  // The editor stays mounted (hidden) after first use, so reopening keeps the player's choices.
  const [customizing,setCustomizing]=useState(false),[opened,setOpened]=useState(false),[appearanceError,setAppearanceError]=useState("");
  const look=useRef<Appearance>(DEFAULT_APPEARANCE);
  function applyAppearance(){
    const error=session.sendAppearance(look.current);
    setAppearanceError(error??"");
    if(!error)setCustomizing(false);
  }
  const customizeButton=<button className="subtle prepare-button" onClick={()=>{setOpened(true);setCustomizing(true);setAppearanceError("");}}>Meu personagem</button>;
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
  </main>:<TableShell session={session} scene={session.published.scene} slots={{master:<><button className="subtle prepare-button" disabled={!session.online||!session.sceneReady} onClick={()=>{setEditing(true);}}>Preparar mapa</button>{customizeButton}</>,player:customizeButton}}/>;
  return <>
    {opened&&<div hidden={!customizing}><main className="customization">
      <div className="publication-bar"><button className="subtle" onClick={()=>setCustomizing(false)}>Voltar à mesa</button>
        <span>A aparência modular fica visível para todos da mesa.</span>
        <button className="primary" disabled={!session.online} onClick={applyAppearance}>Usar na mesa</button>
        {appearanceError&&<span role="alert">{appearanceError}</span>}
      </div>
      <CharacterEditor statusText="Nada é enviado até você tocar em Usar na mesa." onChange={value=>{look.current=value;}}/>
    </main></div>}
    {!customizing&&view}
  </>;
}
function App(){
  const session=useTableSession();
  return session.roomId?<LiveTable key={session.roomId} session={session}/>:<Lobby session={session}/>;
}
createRoot(document.getElementById("root")!).render(<App/>);
