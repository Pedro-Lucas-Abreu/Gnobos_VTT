import {useEffect,useRef,useState} from "react";
import {Client, type Room} from "@colyseus/sdk";
import {ROOM, DELTA, type TableView, type Direction, type SceneViewV1} from "@gnobos/protocol";
import {findPath} from "@gnobos/world/navigation";
import type {Cell} from "@gnobos/world/terrain";

const endpoint=import.meta.env.VITE_SERVER_URL ?? `${location.protocol==="https:"?"wss":"ws"}://${location.hostname}:2567`;
const client=new Client(endpoint);
type WireState={toJSON:()=>TableView};
type GameRoom=Room<WireState>;
const blank:TableView={players:{},paused:false};

export function useTableSession(scene: SceneViewV1){
  const grid=scene.grid;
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
  },[room,online,grid]);
  const me=room?view.players[room.sessionId]:undefined;
  const gm=me?.role==="gm";
  function togglePause(){if(room&&online&&gm)room.send("pause",!latest.current.paused);}
  function leave(){if(room)void room.leave();}
  const share=async()=>{if(!room)return;try{await navigator.clipboard.writeText(room.roomId);setStatus("Código copiado.");}catch{setStatus("Selecione e copie o código da mesa.");}};
  return {roomId:room?.roomId??null,ownId:room?.sessionId??"",view,me,gm,online,status,name,setName,code,setCode,busy,target,choose,connect,share,togglePause,leave};
}
export type TableSession = ReturnType<typeof useTableSession>;
