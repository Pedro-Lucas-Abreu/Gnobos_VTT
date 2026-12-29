import {useState} from "react";
import {AMBIENCE,AUDIO_ADD,AUDIO_PLAY,AUDIO_QUEUE,AUDIO_REMOVE,AUDIO_SFX,EFFECTS,MUSIC,type AudioKind} from "@gnobos/protocol";
import type {Jukebox} from "./jukebox.ts";
import type {TableSession} from "./session.ts";

export function SoundPanel({session,jukebox}:{session:TableSession;jukebox:Jukebox}){
  const {features,gm,online}=session,{audio,notice}=features;
  const [kind,setKind]=useState<AudioKind>("music"),[error,setError]=useState("");
  const tracks:[string,string][]=[...Object.entries(MUSIC),...audio.files.filter(f=>f.kind==="music").map(f=>[f.id,f.name] as [string,string])];
  const name=(id:string)=>tracks.find(t=>t[0]===id)?.[1];
  const play=(channel:"music"|"ambience",id:string|null)=>features.send(AUDIO_PLAY,{channel,id});
  const queue=(next:readonly string[],shuffle=audio.shuffle)=>features.send(AUDIO_QUEUE,{queue:next,shuffle});
  function add(file:File){
    if(file.size>5_000_000)return setError("O áudio passa de 5 MB.");
    const reader=new FileReader();
    reader.onload=()=>{setError("");features.send(AUDIO_ADD,{name:file.name.replace(/\.[^.]+$/,"").slice(0,60),kind,data:String(reader.result)});};
    reader.readAsDataURL(file);
  }
  return <section className="sound-panel" aria-label="Som da mesa">
    <p data-testid="now-playing">{audio.music?`Tocando: ${name(audio.music)??"…"}`:"Sem música."}{audio.ambience?` · Ambiente: ${AMBIENCE[audio.ambience as keyof typeof AMBIENCE]}`:""}</p>
    <label>Seu volume da música<input type="range" min={0} max={1} step={0.05} value={jukebox.volume} onChange={e=>jukebox.setVolume(Number(e.target.value))}/></label>
    {(audio.music||audio.ambience)&&<button className="subtle" onClick={jukebox.resume}>Não está ouvindo? Tocar aqui</button>}
    {gm&&<>
      <h3>Fila de músicas</h3>
      <div className="row">
        <button className="primary" disabled={!online||!audio.queue.length} onClick={()=>play("music",audio.shuffle?audio.queue[Math.floor(Math.random()*audio.queue.length)]!:audio.queue[0]!)}>Tocar fila</button>
        <button className="subtle" disabled={!online||!audio.music} onClick={()=>play("music",null)}>Parar</button>
      </div>
      <label className="inline"><input type="checkbox" checked={audio.shuffle} onChange={e=>queue(audio.queue,e.target.checked)}/> Ordem aleatória</label>
      {tracks.map(([id,label])=><div className="track" key={id}>
        <input type="checkbox" aria-label={`Na fila: ${label}`} checked={audio.queue.includes(id)} onChange={e=>queue(e.target.checked?[...audio.queue,id]:audio.queue.filter(q=>q!==id))}/>
        <button className="subtle" aria-pressed={audio.music===id} disabled={!online} onClick={()=>play("music",id)}>{label}</button>
        {!Object.hasOwn(MUSIC,id)&&<button className="subtle small" aria-label={`Apagar ${label}`} onClick={()=>features.send(AUDIO_REMOVE,{id})}>×</button>}
      </div>)}
      <h3>Ambiente</h3>
      <div className="pad">{Object.entries(AMBIENCE).map(([id,label])=><button className="subtle" key={id} aria-pressed={audio.ambience===id} disabled={!online} onClick={()=>play("ambience",audio.ambience===id?null:id)}>{label}</button>)}</div>
      <h3>Soundpad</h3>
      <div className="pad">
        {Object.entries(EFFECTS).map(([id,label])=><button className="subtle" key={id} disabled={!online} onClick={()=>features.send(AUDIO_SFX,{id})}>{label}</button>)}
        {audio.files.filter(f=>f.kind==="effect").map(f=><span className="own" key={f.id}><button className="subtle" disabled={!online} onClick={()=>features.send(AUDIO_SFX,{id:f.id})}>{f.name}</button><button className="subtle small" aria-label={`Apagar ${f.name}`} onClick={()=>features.send(AUDIO_REMOVE,{id:f.id})}>×</button></span>)}
      </div>
      <h3>Adicionar áudio</h3>
      <label>Vai para<select value={kind} onChange={e=>setKind(e.target.value as AudioKind)}><option value="music">Músicas</option><option value="effect">Soundpad</option></select></label>
      <label>Arquivo (até 5 MB)<input type="file" accept="audio/*" disabled={!online} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)add(file);}}/></label>
      {error?<p role="alert">{error}</p>:notice&&<p role="status" className={notice.ok?"muted":"feature-error"}>{notice.text}</p>}
    </>}
  </section>;
}
