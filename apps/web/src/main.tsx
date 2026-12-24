import React, {useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {Client, type Room} from "@colyseus/sdk";
import {ROOM, DELTA, type TableView, type Direction} from "@gnobos/protocol";
import {demoTerrain} from "@gnobos/world/demo";
import {findPath} from "@gnobos/world/navigation";
import {type Cell} from "@gnobos/world/terrain";
import {Board} from "./board.tsx";
import "./style.css";

const grid=demoTerrain();
const endpoint=import.meta.env.VITE_SERVER_URL ?? `${location.protocol==="https:"?"wss":"ws"}://${location.hostname}:2567`;
const client=new Client(endpoint);
type WireState={toJSON:()=>TableView};
type GameRoom=Room<WireState>;
const blank:TableView={players:{},paused:false};

function App(){
  const [room,setRoom]=useState<GameRoom|null>(null);
  const [view,setView]=useState<TableView>(blank);
  const [name,setName]=useState("");
  const [code,setCode]=useState(new URLSearchParams(location.search).get("sala")??"");
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [online,setOnline]=useState(true);
  const [target,setTarget]=useState<Cell|null>(null);
  const latest=useRef(blank), destination=useRef<Cell|null>(null);
  const pending=useRef<{moves:number;time:number}|null>(null);
  const active=useRef<GameRoom|null>(null);
  const stop=()=>{destination.current=null;setTarget(null);};
  function attach(r:GameRoom){
    active.current=r;setRoom(r);setOnline(true);
    const update=()=>{if(active.current!==r||!r.state?.toJSON)return;const raw=r.state.toJSON();const next:TableView={players:raw.players??{},paused:raw.paused??false};latest.current=next;setView(next);if(next.paused)stop();};
    r.onStateChange(update);update();
    r.onDrop(()=>{if(active.current===r){setOnline(false);stop();pending.current=null;setStatus("Reconectando à mesa…");}});
    r.onReconnect(()=>{if(active.current===r){setOnline(true);setStatus("");update();}});
    r.onLeave(()=>{if(active.current===r){active.current=null;setRoom(null);setView(blank);latest.current=blank;stop();pending.current=null;setStatus("Você saiu da mesa.");}});
  }
  async function connect(create:boolean){
    if(busy)return;setBusy(true);setStatus("");
    try{const r=create?await client.create<WireState>(ROOM,{name}):await client.joinById<WireState>(code.trim(),{name});attach(r);}
    catch{setStatus("Não foi possível entrar. Confira o código e se o servidor está online.");}
    finally{setBusy(false);}
  }
  function choose(cell:Cell){
    if(!room||!online||latest.current.paused)return;
    const me=latest.current.players[room.sessionId];
    if(!me)return;
    const path=findPath(grid,me,cell);
    if(!path){setStatus("Esse destino não é acessível.");stop();return;}
    setStatus("");destination.current=cell;setTarget(cell);
  }
  useEffect(()=>{
    if(!room||!online)return;
    const timer=window.setInterval(()=>{
      const me=latest.current.players[room.sessionId];
      if(!me||latest.current.paused)return;
      if(pending.current){
        if(me.moves!==pending.current.moves)pending.current=null;
        else if(Date.now()-pending.current.time>1800){pending.current=null;stop();setStatus("Movimento não confirmado. Clique novamente.");}
        else return;
      }
      if(!destination.current)return;
      const next=findPath(grid,me,destination.current)?.[0];
      if(!next){stop();return;}
      const direction=Object.entries(DELTA).find(([,d])=>me.x+d[0]===next.x&&me.y+d[1]===next.y)?.[0] as Direction|undefined;
      if(direction){pending.current={moves:me.moves,time:Date.now()};room.send("move",{direction});}
    },160);
    return()=>clearInterval(timer);
  },[room,online]);
  const me=room?view.players[room.sessionId]:undefined;
  const gm=me?.role==="gm";
  const share=async()=>{if(!room)return;try{await navigator.clipboard.writeText(room.roomId);setStatus("Código copiado.");}catch{setStatus("Selecione e copie o código da mesa.");}};
  if(!room)return <main className="lobby"><header className="lobby-brand"><span className="mark">✦</span> GNOBOS <small>VTT</small></header><div className="lobby-content"><div className="lobby-intro"><div className="eyebrow">MESA DE RPG ONLINE</div><h1>Uma nova<br/>aventura começa.</h1><p>Reúna seu grupo e explore a masmorra. Cada jogador controla seu personagem em tempo real.</p><div className="lobby-art" aria-hidden="true"><span>✦</span><span>♜</span><span>✦</span></div></div><section className="panel lobby-panel"><h2>Entrar na aventura</h2><label>Seu nome<input value={name} maxLength={24} onChange={e=>setName(e.target.value)} placeholder="Nome de aventureiro"/></label><button className="primary" disabled={busy} onClick={()=>connect(true)}>Criar mesa como mestre</button><div className="split">ou entre em uma mesa</div><label>Código da mesa<input value={code} onChange={e=>setCode(e.target.value)} placeholder="Código do convite"/></label><button disabled={busy||!code.trim()} onClick={()=>connect(false)}>Entrar como jogador</button>{status&&<p role="status">{status}</p>}</section></div><footer>GNOBOS VTT · Protótipo 0.1</footer></main>;
  return <main className="game"><header className="top"><div className="brand"><span className="mark">✦</span> GNOBOS <small>VTT</small></div><div className="scene-title"><span className="kicker">MESA ATUAL</span><strong>Cripta dos viajantes</strong></div><div className="connection"><i className={online?"dot":"dot offline"}/>{online?"Conectado":"Reconectando"}</div><button className="subtle" onClick={()=>room.leave()}>Sair</button></header>
    <div className="game-body"><aside className="left panel"><div className="eyebrow">EXPLORAÇÃO</div><h2>Mapa da cripta</h2><p className="muted">Clique no chão para caminhar. Use a roda do mouse para aproximar.</p><div className="legend"><span className="square floor"/> Caminho livre</div><div className="legend"><span className="square wall"/> Parede</div><div className="rule"/><div className="eyebrow">SUA MESA</div><div className="invite" data-testid="room-code">{room.roomId}</div><button className="subtle" onClick={share}>Copiar convite</button><div className="rule"/>{gm?<><div className="eyebrow">MESTRE</div><h3>Controle da sessão</h3><button className="primary" onClick={()=>room.send("pause",!view.paused)}>{view.paused?"Retomar exploração":"Pausar exploração"}</button></>:<><div className="eyebrow">JOGADOR</div><h3>Seu personagem</h3><p>Controle seu próprio aventureiro clicando no mapa.</p></>}</aside>
    <section className="stage"><div className="stage-meta"><span>CRIPTA DOS VIAJANTES</span><span>26 × 17 · Grade quadrada</span></div><Board view={view} ownId={room.sessionId} target={target} onDestination={choose}/>{view.paused&&<div className="paused">Exploração pausada pelo mestre</div>}<div className="stage-footer"><span>✥ Modo exploração</span><span>{me?`Posição: ${me.x+1}, ${me.y+1}`:"Sincronizando…"}</span></div></section>
    <aside className="right panel"><div className="eyebrow">GRUPO</div><h2>Aventureiros <span className="count">{Object.keys(view.players).length}/8</span></h2><div className="roster">{Object.entries(view.players).map(([id,p])=><div key={id} className="person" data-testid={`avatar-${p.name}`} data-position={`${p.x},${p.y}`}><span className="portrait" style={{background:p.color}}>♟</span><div><strong>{p.name}{id===room.sessionId?" (você)":""}</strong><small>{p.role==="gm"?"Mestre":"Jogador"} · {p.connected?"Online":"Ausente"}</small></div></div>)}</div><div className="rule"/><h3>Registro da mesa</h3><p role="status" className="muted">{status||"Explore o mapa com seu grupo."}</p></aside></div>
  </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
