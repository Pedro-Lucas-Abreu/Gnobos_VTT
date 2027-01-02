import {useEffect,useState} from "react";
import {ART_ADD,ART_KINDS,ART_REMOVE,ART_SHOW,MAX_ART,MAX_ART_CHARS,type ArtEntry,type ArtKind} from "@gnobos/protocol";
import {shrink} from "./shrink.ts";
import type {TableSession} from "./session.ts";

function Card({session,entry}:{session:TableSession;entry:ArtEntry}){
  const {features,gm,online}=session,image=features.artImages[entry.id];
  useEffect(()=>{if(!image)features.fetchArt(entry.id);},[entry.id,online]);
  return <figure>
    <button type="button" className="art-thumb" disabled={!image} aria-label={`Ver ${entry.name}`} onClick={()=>image&&features.showArt({id:entry.id,name:entry.name,image})}>{image?<img src={image} alt={entry.name}/>:"…"}</button>
    <figcaption>{entry.name}{gm&&entry.shown&&<small> · já mostrado</small>}</figcaption>
    {gm&&<><button className="primary" disabled={!online} onClick={()=>features.send(ART_SHOW,{id:entry.id})}>Mostrar a todos</button>
      <button className="subtle" disabled={!online} onClick={()=>features.send(ART_REMOVE,{id:entry.id})}>Apagar</button></>}
  </figure>;
}

export function AlbumScreen({session,onClose}:{session:TableSession;onClose:()=>void}){
  const {features,gm,online}=session,{art,notice}=features;
  const [name,setName]=useState(""),[kind,setKind]=useState<ArtKind>("npc"),[image,setImage]=useState(""),[error,setError]=useState("");
  return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={onClose}>Voltar à mesa</button>
      <span>{gm?"Os jogadores só veem o que você mostrar.":"O que o mestre já mostrou."}</span>
      {error?<span role="alert">{error}</span>:notice&&<span role={notice.ok?"status":"alert"}>{notice.text}</span>}
    </div>
    <div className="sheet">
      {gm&&<form className="check-grid" onSubmit={e=>{e.preventDefault();if(!name.trim()||!image)return;features.send(ART_ADD,{name:name.trim(),kind,image});setName("");setImage("");}}>
        <label>Nome<input value={name} maxLength={60} onChange={e=>setName(e.target.value)}/></label>
        <label>Tipo<select value={kind} onChange={e=>setKind(e.target.value as ArtKind)}>{Object.entries(ART_KINDS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>Imagem<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value="";
          if(file)shrink(file,[[1200,.75],[1000,.65],[700,.6]],MAX_ART_CHARS).then(url=>{setImage(url);setError("");},()=>setError("Não consegui usar essa foto."));}}/></label>
        {image&&<img className="art-preview" src={image} alt="Prévia"/>}
        <button className="primary" disabled={!online||!name.trim()||!image||art.length>=MAX_ART}>Guardar no álbum</button>
      </form>}
      {!art.length&&<p className="muted">{gm?"Álbum vazio.":"Nada foi mostrado ainda."}</p>}
      {Object.entries(ART_KINDS).map(([id,label])=>{const list=art.filter(a=>a.kind===id);return !!list.length&&<section key={id}><h2>{label}</h2><div className="art-grid">{list.map(entry=><Card key={entry.id} session={session} entry={entry}/>)}</div></section>;})}
    </div>
    <ArtStage session={session}/>
  </main>;
}

/** Full screen picture. */
export function ArtStage({session}:{session:TableSession}){
  const {shown,showArt}=session.features;
  if(!shown)return null;
  return <div className="art-stage" role="dialog" aria-label={shown.name} onClick={()=>showArt(undefined)}>
    <img src={shown.image} alt={shown.name}/>
    <div><strong>{shown.name}</strong><button className="subtle" onClick={()=>showArt(undefined)}>Fechar</button></div>
  </div>;
}
