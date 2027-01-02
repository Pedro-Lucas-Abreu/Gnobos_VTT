import {useEffect,useMemo,useRef,useState} from "react";
import {addScene,createAdventure,deleteScene,duplicateScene,MAX_ADVENTURE_CHARS,MAX_SCENES,restoreAdventure,selectScene,serializeAdventure,updateSceneDocument,type AdventureV1} from "../../../../../packages/world/src/maps/adventure.ts";
import {generateDungeon} from "../../../../../packages/world/src/maps/generator.ts";
import type {MapDocumentV1} from "../../../../../packages/world/src/maps/document.ts";
import {generatedDocument} from "./generated-art.ts";
import {decodeMapImage} from "./image.ts";
import {loadAdventure,storeAdventure} from "./adventure-storage.ts";
import {MapEditor} from "./MapEditor.tsx";
import "./library.css";

type SaveStatus="loading"|"saved"|"saving"|"error";
const newId=()=>crypto.randomUUID();
const labels:Record<SaveStatus,string>={loading:"Carregando",saved:"Salvo neste navegador",saving:"Salvando…",error:"Não salvo · exporte"};
type LibraryProps={
  /** First scene of a brand new library. */
  initial?:MapDocumentV1;
  /** Applied when a scene is opened, before editing starts. */
  adjust?:(doc:MapDocumentV1)=>MapDocumentV1;
  /** The scene being edited, whenever it changes. */
  onDocument?:(doc:MapDocumentV1)=>void;
};
export function AdventureLibrary({initial,adjust,onDocument}:LibraryProps={}){
 const [adventure,setAdventure]=useState<AdventureV1|null>(null),[status,setStatus]=useState<SaveStatus>("loading"),[error,setError]=useState(""),[opened,setOpened]=useState(false),[importing,setImporting]=useState(false),[epoch,setEpoch]=useState(0);
 const current=useRef<AdventureV1|null>(null),pending=useRef<AdventureV1|null>(null),revision=useRef(0),inFlight=useRef(false),storageOK=useRef(true),unsaved=useRef(false);
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null);

 async function flush(){
   if(inFlight.current||!pending.current||!storageOK.current)return;
   inFlight.current=true;
   try{
     while(pending.current){
       const snapshot=pending.current;pending.current=null;
       try{revision.current=await storeAdventure(snapshot,revision.current);}
       catch(e){pending.current??=snapshot;throw e;}
     }
     unsaved.current=false;setStatus("saved");setError("");
   }catch(e){
     unsaved.current=true;setStatus("error");setError((e as Error).message||"Não foi possível salvar neste navegador.");
   }finally{inFlight.current=false;}
 }
 function commit(next:AdventureV1){
   if(next===current.current)return;
   current.current=next;setAdventure(next);pending.current=next;unsaved.current=true;
   if(storageOK.current){setStatus("saving");void flush();}
   else setStatus("error");
 }
 useEffect(()=>{
   let cancelled=false;
   loadAdventure().then(result=>{
     if(cancelled)return;
     revision.current=result.revision;
     if(result.adventure){
       current.current=result.adventure;setAdventure(result.adventure);setStatus("saved");
       // The map on the table may come from another device: keep it editable here.
       if(initial?.image.kind==="raster"&&result.adventure.scenes.length<MAX_SCENES&&!result.adventure.scenes.some(s=>s.document.id===initial.id))
         commit(addScene(result.adventure,newId(),initial));
     }
     else commit(createAdventure(newId(),initial));
   }).catch(e=>{
     if(cancelled)return;
     storageOK.current=false;setError((e as Error).message||"Biblioteca não pôde ser aberta. Exporte suas alterações.");
     commit(createAdventure(newId(),initial));setStatus("error");
   });
   const warning=(event:BeforeUnloadEvent)=>{if(unsaved.current){event.preventDefault();event.returnValue="";}};
   window.addEventListener("beforeunload",warning);
   return()=>{cancelled=true;window.removeEventListener("beforeunload",warning);};
 },[]);
 useEffect(()=>{
   const el=dialog.current;
   if(opened&&el&&!el.open)el.showModal();
   if(!opened&&el?.open)el.close();
 },[opened,adventure!==null]);
 function changeDocument(sceneId:string,doc:MapDocumentV1){
   if(current.current)commit(updateSceneDocument(current.current,sceneId,doc));
   onDocument?.(doc);
 }
 function operation(fn:(a:AdventureV1)=>AdventureV1){
   if(!current.current)return false;
   try{const next=fn(current.current);serializeAdventure(next);commit(next);return true;}
   catch(e){setError((e as Error).message);return false;}
 }
 function newScene(){
   const created=operation(a=>{
     const id=newId(),map=generatedDocument(generateDungeon({algorithmVersion:1,mode:"blank",seed:id,width:30,height:22,roomCount:0,corridorWidth:2,palette:"stone"}));
     return addScene(a,id,{...map,id,title:"Nova cena"});
   });
   if(created)setOpened(false);
 }
 function exportAdventure(){
   if(!current.current)return;
   try{
     const blob=new Blob([serializeAdventure(current.current)],{type:"application/json"}),url=URL.createObjectURL(blob);
     const link=document.createElement("a");link.href=url;link.download=(current.current.title.replace(/[^a-zA-Z0-9_-]/g,"-")||"aventura")+".gnobos-adventure.json";link.click();
     setTimeout(()=>URL.revokeObjectURL(url),1000);
   }catch(e){setError((e as Error).message);}
 }
 async function importAdventure(file:File|undefined){
   if(!file||importing)return;
   setImporting(true);
   try{
     // UTF-8 can be larger than JSON character count, but cap byte allocation defensively.
     if(file.size>MAX_ADVENTURE_CHARS*2)throw new Error("Arquivo de aventura muito grande.");
     const next=restoreAdventure(await file.text());
     for(const scene of next.scenes){
       const image=scene.document.image;
       if(image.kind==="raster"){
         const bitmap=await decodeMapImage(image.dataUrl);
         if(bitmap.naturalWidth!==image.width||bitmap.naturalHeight!==image.height)throw new Error("Dimensões de uma imagem não correspondem ao projeto.");
       }
     }
     if(!window.confirm("Substituir a aventura local por este arquivo? Exporte a anterior se quiser guardá-la."))return;
     commit(next);setEpoch(n=>n+1);setOpened(false);
   }catch(e){setError((e as Error).message||"Não foi possível importar a aventura.");}
   finally{setImporting(false);}
 }
 const scene=adventure?.scenes.find(s=>s.id===adventure.activeSceneId);
 // Worked out once per opening, not on every keystroke in the editor.
 const opening=useMemo(()=>scene&&(adjust?adjust(scene.document):scene.document),[scene?.id,epoch]);
 if(!adventure)return <div className="library-loading">Carregando biblioteca de cenas…</div>;
 const active=adventure.scenes.find(s=>s.id===adventure.activeSceneId)!;
 return <>
  <MapEditor key={active.id+":"+epoch} initialDocument={opening} onDocumentChange={doc=>changeDocument(active.id,doc)} libraryControl={{open:()=>setOpened(true),count:adventure.scenes.length,status:labels[status]}}/>
  <dialog ref={dialog} className="adventure-library" onCancel={e=>{e.preventDefault();if(!importing)setOpened(false);}} aria-labelledby="library-title">
    <header><div><small>Preparação da campanha</small><h2 id="library-title">Biblioteca de cenas</h2></div><button onClick={()=>setOpened(false)} disabled={importing} aria-label="Fechar biblioteca">✕</button></header>
    <section className="library-summary">
      <label>Nome da aventura<input value={adventure.title} maxLength={120} disabled={importing} onChange={e=>{if(e.target.value.trim())commit({...adventure,title:e.target.value});}}/></label>
      <div className="library-save"><span data-save-state={status}>{labels[status]}</span>{status==="error"&&storageOK.current&&<button onClick={()=>{setStatus("saving");void flush();}}>Tentar salvar</button>}</div>
      <p>Edite cada mapa separadamente. O documento de cada cena é guardado automaticamente neste navegador; exporte a aventura para fazer backup ou trocar de dispositivo.</p>
      {error&&<p className="library-error" role="alert">{error}</p>}
    </section>
    <div className="library-toolbar"><button className="library-primary" onClick={newScene} disabled={importing||adventure.scenes.length>=MAX_SCENES}>+ Nova cena</button><span>{adventure.scenes.length} de {MAX_SCENES} cenas</span></div>
    <div className="library-scenes">
      {adventure.scenes.map(scene=><article key={scene.id} className={scene.id===active.id?"library-scene active":"library-scene"}>
        <div className="library-thumb">{scene.document.image.kind==="raster"?<img src={scene.document.image.dataUrl} alt=""/>:<span>▦</span>}</div>
        <div className="library-scene-text"><strong>{scene.document.title}</strong><small>{scene.document.grid.width} × {scene.document.grid.height} células {scene.id===active.id?"· Em edição":""}</small></div>
        <div className="library-scene-actions">
          <button disabled={importing} onClick={()=>{commit(selectScene(current.current!,scene.id));setOpened(false);}} aria-label={"Abrir cena "+scene.document.title}>{scene.id===active.id?"Voltar":"Abrir"}</button>
          <button disabled={importing||adventure.scenes.length>=MAX_SCENES} onClick={()=>operation(a=>duplicateScene(a,scene.id,newId()))} aria-label={"Duplicar cena "+scene.document.title}>Duplicar</button>
          <button disabled={importing||adventure.scenes.length===1} onClick={()=>{if(window.confirm("Excluir esta cena da aventura?"))operation(a=>deleteScene(a,scene.id));}} aria-label={"Excluir cena "+scene.document.title}>Excluir</button>
        </div>
      </article>)}
    </div>
    <footer><button onClick={exportAdventure} disabled={importing}>Exportar aventura</button><button onClick={()=>input.current?.click()} disabled={importing}>{importing?"Importando…":"Importar aventura"}</button><input ref={input} data-testid="library-import" type="file" accept=".json,application/json" hidden onChange={e=>{void importAdventure(e.target.files?.[0]);e.target.value="";}}/></footer>
  </dialog>
 </>;
}
