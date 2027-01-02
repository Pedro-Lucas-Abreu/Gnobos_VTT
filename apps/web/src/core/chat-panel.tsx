import {useEffect,useRef,useState} from "react";
import {CHAT_SEND,MAX_CHAT} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";

/** Conversation and rolls in one feed, each as far as the server let this session see it. */
export function ChatPanel({session}:{session:TableSession}){
  const {chat,rolls}=session.features,{gm,online,view,ownId}=session;
  const [text,setText]=useState(""),[to,setTo]=useState("all"),[error,setError]=useState(""),[waiting,setWaiting]=useState(false);
  const feed=[
    ...chat.map(m=>({key:m.id,at:m.at,who:m.mine?"Você":m.fromName,secret:m.toName&&`em segredo para ${m.toName}`,text:m.text,total:undefined as number|undefined})),
    ...rolls.map(r=>({key:r.id,at:r.createdAt,who:r.actorName,secret:r.visibility==="public"?undefined:"reservada",text:r.label??r.result.canonical,total:r.result.total})),
  ].sort((a,b)=>a.at-b.at).slice(-40);
  const list=useRef<HTMLDivElement>(null),newest=feed.at(-1)?.key;
  useEffect(()=>{if(list.current)list.current.scrollTop=list.current.scrollHeight;},[newest]);
  const others=Object.entries(view.players).filter(([id,p])=>id!==ownId&&p.connected);
  // Someone who left can no longer be chosen; never fall back to the whole table in silence.
  const gone=gm&&to!=="all"&&!others.some(([id])=>id===to);
  async function submit(){
    const message=text.trim();
    if(!message||!online||waiting||gone)return;
    setError("");
    const command=/^\/(?:r|roll)\s+(.+)$/i.exec(message);
    if(command){
      try{
        await session.features.roll({id:crypto.randomUUID(),actorId:ownId,expression:command[1]!,advantage:"normal",purpose:"free",visibility:to==="all"?"public":"whisper"});
        setText("");
      }catch{setError("Não deu para rolar. Exemplo: /r 2d6+3");}
      return;
    }
    session.features.send(CHAT_SEND,{text:message,to});
    setText("");setWaiting(true);window.setTimeout(()=>setWaiting(false),600);
  }
  return <section className="chat" aria-label="Chat da mesa">
    <div className="rule"/><h3>Chat da mesa</h3>
    <div className="chat-feed" ref={list} role="log">
      {!feed.length&&<p className="muted">Nada por aqui ainda.</p>}
      {feed.map(e=><p key={e.key} className={e.secret?"secret":undefined}><strong>{e.who}</strong>{e.secret&&<em> · {e.secret}</em>}: {e.text}{e.total!==undefined&&<b> = {e.total}</b>}</p>)}
    </div>
    <form onSubmit={e=>{e.preventDefault();void submit();}}>
      <select aria-label="Para quem" value={to} onChange={e=>setTo(e.target.value)}>
        <option value="all">Para todos</option>
        {gm?others.map(([id,p])=><option key={id} value={id}>Só para {p.name}</option>):<option value="gm">Só para o mestre</option>}
        {gone&&<option value={to}>Saiu da mesa</option>}
      </select>
      <input aria-label="Mensagem" placeholder="Mensagem ou /r 1d20+3" value={text} maxLength={MAX_CHAT} onChange={e=>setText(e.target.value)}/>
      <button className="subtle" disabled={!online||waiting||gone||!text.trim()}>Enviar</button>
    </form>
    {error&&<p role="alert" className="feature-error">{error}</p>}
  </section>;
}
