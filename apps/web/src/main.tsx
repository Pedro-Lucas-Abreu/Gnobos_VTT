import {createRoot} from "react-dom/client";
import {useState,useRef} from "react";
import {useTableSession,type TableSession} from "./core/session.ts";
import {Lobby} from "./core/lobby.tsx";
import {TableShell} from "./core/table-shell.tsx";
import {MapEditor} from "./features/maps/MapEditor.tsx";
import {editPublishedMap,preparePublication} from "./core/map-publication.ts";
import type {MapDocumentV1} from "@gnobos/world/maps/document";
import "./style.css";

function LiveTable({session}:{session:TableSession}){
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
  if(editing&&session.gm)return <main className="preparation">
    <div className="publication-bar"><button className="subtle" disabled={working} onClick={()=>setEditing(false)}>Voltar à mesa</button>
      <span>Rascunho local · Publicar substitui o mapa e reposiciona o grupo.</span>
      <button className="primary" disabled={working||!session.online||!session.sceneReady} onClick={()=>void publish()}>{working?"Publicando…":"Publicar mapa"}</button>
      {message&&<span role="alert">{message}</span>}
    </div>
    <div className="preparation-editor" inert={working}><MapEditor initialDocument={draft.current} onDocumentChange={doc=>{draft.current=doc;}}/></div>
  </main>;
  return <TableShell session={session} scene={session.published.scene} slots={{master:<button className="subtle prepare-button" disabled={!session.online||!session.sceneReady} onClick={()=>{setEditing(true);}}>Preparar mapa</button>}}/>;
}
function App(){
  const session=useTableSession();
  return session.roomId?<LiveTable key={session.roomId} session={session}/>:<Lobby session={session}/>;
}
createRoot(document.getElementById("root")!).render(<App/>);
