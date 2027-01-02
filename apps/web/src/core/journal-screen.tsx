import {useEffect,useState} from "react";
import {MAX_TEXT,MAX_TITLE,NOTE_DELETE,NOTE_GET,NOTE_SAVE,type NoteDraft} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";

export function JournalScreen({session,onClose}:{session:TableSession;onClose:()=>void}){
  const {notes,notice,send}=session.features,{gm,online}=session;
  const [draft,setDraft]=useState<NoteDraft|null>(null),[saving,setSaving]=useState<NoteDraft|null>(null);
  useEffect(()=>{send(NOTE_GET,null);},[]);
  // The form closes only once the server has the text, so a refusal loses nothing.
  useEffect(()=>{
    if(!saving||!notes.some(n=>n.title===saving.title.trim()&&n.text===saving.text&&n.shared===saving.shared))return;
    setSaving(null);setDraft(null);
  },[notes,saving]);
  return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={onClose}>Voltar à mesa</button>
      <span>{gm?"Suas anotações são secretas até você mostrar aos jogadores.":"O que você escrever aqui o grupo todo vê."}</span>
      {notice&&!notice.ok&&<span role="alert">{notice.text}</span>}
    </div>
    <div className="sheet">
      {draft?<form className="note-form" onSubmit={e=>{e.preventDefault();if(!draft.title.trim()||!online)return;send(NOTE_SAVE,draft);setSaving(draft);}}>
        <label>Título<input value={draft.title} maxLength={MAX_TITLE} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
        <label>Texto<textarea rows={10} value={draft.text} maxLength={MAX_TEXT} onChange={e=>setDraft({...draft,text:e.target.value})}/></label>
        {gm&&<label className="inline"><input type="checkbox" checked={draft.shared} onChange={e=>setDraft({...draft,shared:e.target.checked})}/> Mostrar aos jogadores</label>}
        <button className="primary" disabled={!online||!draft.title.trim()}>Salvar</button>
        <button type="button" className="subtle" onClick={()=>{setDraft(null);setSaving(null);}}>Cancelar</button>
      </form>:<button className="primary" onClick={()=>setDraft({id:"",title:"",text:"",shared:!gm})}>Nova anotação</button>}
      {!notes.length&&<p className="muted">O diário está vazio.</p>}
      {notes.map(n=><details key={n.id}><summary><strong>{n.title}</strong><small>{n.author}{gm?n.shared?" · jogadores veem":" · secreta":""}</small></summary>
        <p className="note-text">{n.text}</p>
        {n.editable&&<>
          <button className="subtle" onClick={()=>setDraft({id:n.id,title:n.title,text:n.text,shared:n.shared})}>Editar</button>
          {gm&&<button className="subtle" disabled={!online} onClick={()=>send(NOTE_SAVE,{id:n.id,title:n.title,text:n.text,shared:!n.shared})}>{n.shared?"Esconder":"Mostrar aos jogadores"}</button>}
          <button className="subtle" disabled={!online} onClick={()=>{if(confirm(`Apagar "${n.title}"?`))send(NOTE_DELETE,{id:n.id});}}>Apagar</button>
        </>}
      </details>)}
    </div>
  </main>;
}
