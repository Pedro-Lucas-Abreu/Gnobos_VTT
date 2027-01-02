import {useEffect,useRef,useState} from "react";
import {Client, type Room} from "@colyseus/sdk";
import {ROOM, DIRECTIONS, stepFrom, APPEARANCE_SET, SPRITE_SET, SPRITE_RESULT, SCENE_GET, SCENE_PUBLISH, SCENE_UPDATE, SCENE_RESULT, PLACE_OP, PLACE_RESULT, MAP_VIEW, COMBAT, COMBAT_VIEW, COMBAT_CAST_RESULT, type CombatCastResult, type MapCast, type CombatViewV1, type CombatOp, DOOR_TOGGLE, BACKUP_GET, BACKUP_PUT, BACKUP_PART, BACKUP_DONE, BACKUP_CHUNK, MAX_BACKUP_PARTS, type BackupPart, isSceneView, type MapViewV1, type PublishedSceneV1, type SceneResult, type TableView, type Direction} from "@gnobos/protocol";
import {steps} from "../../../../packages/world/src/hex.ts";
import {findPath} from "@gnobos/world/navigation";
import {toAppearanceRef} from "@gnobos/world/characters/ref";
import {validateAppearance,type Appearance} from "@gnobos/world/characters/appearance";
import {loadSavedAppearance,normalizeSprite,saveAppearance} from "./appearance-store.ts";
import {MapMemory} from "./map-memory.ts";
import {useTableFeatures} from "./use-features.ts";
import {listTables,newToken,rememberTable} from "./table-store.ts";
import {DEMO_SCENE} from "./scene.ts";
import type {MapDocumentV1} from "@gnobos/world/maps/document";
import type {Cell} from "@gnobos/world/terrain";

// A production build is served by the game server itself; in development the two ports differ.
const endpoint=import.meta.env.VITE_SERVER_URL ?? `${location.protocol==="https:"?"wss":"ws"}://${import.meta.env.PROD?location.host:`${location.hostname}:2567`}`;
const client=new Client(endpoint);
type WireState={toJSON:()=>TableView};
type GameRoom=Room<WireState>;
const blank:TableView={players:{},paused:false,sceneRevision:0};

const initial:PublishedSceneV1={revision:0,scene:DEMO_SCENE,spawn:{x:3,y:14}};
export function useTableSession(){
  const [published,setPublished]=useState(initial);
  const sceneRef=useRef(initial);
  const publishWait=useRef<{resolve:(result:SceneResult)=>void;timer:number}|null>(null);
  const finishPublish=(result:SceneResult)=>{const p=publishWait.current;if(p){clearTimeout(p.timer);publishWait.current=null;p.resolve(result);}};
  const resetScene=()=>{sceneRef.current=initial;setPublished(initial);};
  const [room,setRoom]=useState<GameRoom|null>(null);
  const [view,setView]=useState<TableView>(blank);
  const [name,setName]=useState("");
  const [code,setCode]=useState(new URLSearchParams(location.search).get("sala")??"");
  const [busy,setBusy]=useState(false);
  const [password,setPassword]=useState("");
  const [status,setStatus]=useState("");
  const [online,setOnline]=useState(true);
  const [target,setTarget]=useState<Cell|null>(null);
  const castWait=useRef<{requestId:string;resolve:(result:CombatCastResult)=>void;timer:number}|null>(null);
  function finishCast(result:CombatCastResult){
    const request=castWait.current;
    if(!request||request.requestId!==result.requestId)return;
    clearTimeout(request.timer);castWait.current=null;request.resolve(result);
  }
  function interruptCast(){
    if(castWait.current)finishCast({requestId:castWait.current.requestId,ok:false,error:"Conjuração não confirmada. Confira o registro e os recursos antes de tentar novamente."});
  }
  const [combat,setCombat]=useState<CombatViewV1|null>(null);
  const combatRef=useRef<CombatViewV1|null>(null);
  const latest=useRef(blank), destination=useRef<Cell|null>(null);
  const pending=useRef<{moves:number;time:number;retries:number}|null>(null);
  const active=useRef<GameRoom|null>(null);
  const stop=()=>{destination.current=null;setTarget(null);};
  const [,setMapVersion]=useState(0);
  const memory=useRef<MapMemory|null>(null);
  memory.current??=new MapMemory(()=>sceneRef.current,()=>setMapVersion(v=>v+1));
  function attach(r:GameRoom){
    active.current=r;setRoom(r);setOnline(true);resetScene();
    r.onMessage(SCENE_UPDATE,(next:PublishedSceneV1)=>{
      if(active.current!==r||!next||!Number.isSafeInteger(next.revision)||next.revision<=sceneRef.current.revision||!isSceneView(next.scene))return;
      if(next.revision!==sceneRef.current.revision){stop();pending.current=null;}
      sceneRef.current=next;setPublished(next);
    });
    memory.current=new MapMemory(()=>sceneRef.current,()=>setMapVersion(v=>v+1));
    r.onMessage(MAP_VIEW,(next:MapViewV1)=>{if(active.current===r)memory.current!.receive(next);});
    combatRef.current=null;setCombat(null);
    r.onMessage(COMBAT_CAST_RESULT,(result:CombatCastResult)=>{if(active.current===r)finishCast(result);});
    r.onMessage(COMBAT_VIEW,(next:CombatViewV1)=>{if(active.current!==r)return;combatRef.current=next;setCombat(next);if(next.active&&next.turn!==next.you&&!latest.current.players[r.sessionId]?.role?.startsWith("gm"))stop();});
    const pieces:string[]=[];
    r.onMessage(BACKUP_PART,({index,total,part}:BackupPart)=>{
      if(active.current!==r)return;
      if(index===0)pieces.length=0;
      pieces.push(part);
      if(pieces.length<total)return;
      const url=URL.createObjectURL(new Blob(pieces,{type:"application/json"}));
      const link=Object.assign(document.createElement("a"),{href:url,download:`gnobos-mesa-${r.roomId}-${new Date().toISOString().slice(0,10)}.json`});
      link.click();pieces.length=0;setTimeout(()=>URL.revokeObjectURL(url),60000);
    });
    r.onMessage(BACKUP_DONE,({code,error}:{code?:string;error?:string})=>{
      if(active.current!==r)return;
      // A dialog, because the master may be on any tab of the panel.
      if(error||!code){alert(error??"Não foi possível restaurar esse backup.");return;}
      const known=listTables();
      const mine=known.find(t=>t.code===code)??known.find(t=>t.code===r.roomId);
      if(!mine)return;
      // The restored table is reopened from disk, so this one is left behind.
      rememberTable({...mine,code,gm:true,used:Date.now()});
      active.current=null;setRoom(null);setView(blank);latest.current=blank;resetScene();stop();pending.current=null;
      void r.leave().catch(()=>{});
      setCode(code);setStatus("Backup restaurado. Entre na mesa de novo.");
    });
    r.onMessage(SCENE_RESULT,(result:SceneResult)=>{if(active.current===r)finishPublish(result);});
    r.onMessage(PLACE_RESULT,(result:{ok:boolean;error?:string})=>{if(active.current!==r)return;
      if(publishWait.current)finishPublish(result.ok?{ok:true,revision:sceneRef.current.revision}:{ok:false,error:result.error??""});
      else if(!result.ok)setStatus(result.error??"");});
    const update=()=>{if(active.current!==r||!r.state?.toJSON)return;const raw=r.state.toJSON();const next:TableView={players:raw.players??{},paused:raw.paused??false,sceneRevision:raw.sceneRevision??0};if(next.sceneRevision!==latest.current.sceneRevision){stop();pending.current=null;if(next.sceneRevision!==sceneRef.current.revision)r.send(SCENE_GET,null);}latest.current=next;setView(next);if(next.paused)stop();};
    r.onStateChange(update);update();r.send(SCENE_GET,null);
    r.onDrop(()=>{if(active.current===r){setOnline(false);interruptCast();stop();pending.current=null;finishPublish({ok:false,error:"Conexão interrompida. Confira o mapa ativo antes de tentar novamente."});setStatus("Reconectando à mesa…");}});
    r.onReconnect(()=>{if(active.current===r){setOnline(true);setStatus("");update();r.send(SCENE_GET,null);}});
    r.onLeave(()=>{if(active.current===r){active.current=null;setRoom(null);setView(blank);latest.current=blank;resetScene();interruptCast();finishPublish({ok:false,error:"Você saiu da mesa."});stop();pending.current=null;setStatus("Você saiu da mesa.");}});
  }
  async function connect(create:boolean,wanted=code.trim()){
    if(busy)return;setBusy(true);setStatus("");
    const saved=create?undefined:listTables().find(t=>t.code===wanted);
    const token=saved?.token??newToken();
    const who=name.trim()||saved?.name||"";
    const options={...(who?{name:who}:{}),token};
    try{
      let r:GameRoom;
      if(create)r=await client.create<WireState>(ROOM,{...options,...(password?{password}:{})});
      else{
        try{r=await client.joinById<WireState>(wanted,options);}
        catch(error){
          if(!saved)throw error;
          // The table is asleep: reopen it, or join if someone else just did.
          try{r=await client.create<WireState>(ROOM,{...options,campaign:wanted});}
          catch{r=await client.joinById<WireState>(wanted,options);}
        }
      }
      rememberTable({code:r.roomId,token,name:who,gm:create||!!saved?.gm,used:Date.now()});
      attach(r);
    }
    catch{setStatus(create?"Não foi possível criar a mesa. Se o servidor pede senha, confira-a.":"Não foi possível entrar. Confira o código. Se a mesa estiver fechada, peça a quem já participa para abri-la.");}
    finally{setBusy(false);}
  }
  function downloadBackup(){room?.send(BACKUP_GET);}
  async function restoreBackup(file:File){
    const r=room;
    if(!r)return;
    const text=await file.text(),total=Math.ceil(text.length/BACKUP_CHUNK);
    if(!total||total>MAX_BACKUP_PARTS){setStatus("Esse arquivo é grande demais para um backup.");return;}
    // Reopening a table this browser already ran takes the token it had there.
    let key="";
    try{const code=JSON.parse(text)?.campaign?.code;key=listTables().find(t=>t.code===code)?.token??"";}catch{/* the server explains what is wrong with the file */}
    for(let index=0;index<total&&active.current===r;index++){
      r.send(BACKUP_PUT,{index,total,part:text.slice(index*BACKUP_CHUNK,(index+1)*BACKUP_CHUNK),key});
      // The server drops anyone who floods it.
      await new Promise(done=>setTimeout(done,40));
    }
  }
  /** Routes go around the standing foes this session can see. */
  function routeGrid(){
    const grid=memory.current!.grid(sceneRef.current);
    const foes=(combatRef.current?.fighters??[]).filter(f=>f.kind==="npc"&&f.health!=="down");
    if(!foes.length)return grid;
    const cells=[...grid.cells];
    for(const f of foes)cells[f.y*grid.width+f.x]=3;
    return {...grid,cells};
  }
  function choose(cell:Cell){
    if(!room||!online||latest.current.paused||latest.current.sceneRevision!==sceneRef.current.revision)return;
    const me=latest.current.players[room.sessionId];
    if(!me)return;
    const door=memory.current!.doors(sceneRef.current).find(d=>d.x===cell.x&&d.y===cell.y&&!d.open);
    if(door&&steps(sceneRef.current.scene.grid.hex,me,cell)===1){stop();room.send(DOOR_TOGGLE,{id:door.id});return;}
    const fight=combatRef.current;
    if(fight?.active&&me.role!=="gm"){
      if(fight.turn!==fight.you){setStatus("Aguarde o seu turno para andar.");stop();return;}
      const steps=findPath(routeGrid(),me,cell)?.length??0;
      if(steps>(fight.resources?.movement??0)){setStatus(`Movimento insuficiente: restam ${fight.resources?.movement??0} casas.`);stop();return;}
    }
    const path=findPath(routeGrid(),me,cell);
    if(!path){setStatus("Esse destino não é acessível.");stop();return;}
    setStatus("");destination.current=cell;setTarget(cell);
  }
  useEffect(()=>{
    if(!room||!online)return;
    const timer=window.setInterval(()=>{
      const me=latest.current.players[room.sessionId];
      if(!me||latest.current.paused||latest.current.sceneRevision!==sceneRef.current.revision)return;
      let retries=0;
      if(pending.current){
        if(me.moves!==pending.current.moves)pending.current=null;
        else if(Date.now()-pending.current.time>650){
          retries=pending.current.retries+1;pending.current=null;
          if(retries>2){stop();setStatus("Movimento não confirmado. Clique novamente.");return;}
        }
        else return;
      }
      if(!destination.current)return;
      const next=findPath(routeGrid(),me,destination.current)?.[0];
      if(!next){stop();return;}
      const direction:Direction|undefined=DIRECTIONS.find(d=>{const to=stepFrom(sceneRef.current.scene.grid.hex,me,d);return to?.x===next.x&&to.y===next.y;});
      if(direction){pending.current={moves:me.moves,time:Date.now(),retries};room.send("move",{direction,sceneRevision:sceneRef.current.revision,expectedMoves:me.moves});}
    },160);
    return()=>clearInterval(timer);
  },[room,online]);
  useEffect(()=>{
    if(!room||!online||published.revision===view.sceneRevision)return;
    const timer=window.setInterval(()=>room.send(SCENE_GET,null),1000);
    return()=>clearInterval(timer);
  },[room,online,published.revision,view.sceneRevision]);
  const me=room?view.players[room.sessionId]:undefined;
  const gm=me?.role==="gm";
  function publishMap(doc:MapDocumentV1):Promise<SceneResult>{
    if(!room||!online||!gm||publishWait.current)return Promise.resolve({ok:false,error:"Publicação indisponível."});
    return new Promise(resolve=>{
      const timer=window.setTimeout(()=>finishPublish({ok:false,error:"Publicação não confirmada. Confira o mapa ativo."}),15000);
      publishWait.current={resolve,timer};
      try{room.send(SCENE_PUBLISH,doc);}catch{finishPublish({ok:false,error:"Não foi possível enviar o mapa."});}
    });
  }
  /** Keeps a prepared map as another place, without moving anyone. */
  function addPlace(name:string,doc:MapDocumentV1):Promise<SceneResult>{
    if(!room||!online||!gm||publishWait.current)return Promise.resolve({ok:false,error:"Publicação indisponível."});
    return new Promise(resolve=>{
      const timer=window.setTimeout(()=>finishPublish({ok:false,error:"O lugar não foi confirmado. Confira a rede."}),15000);
      publishWait.current={resolve,timer};
      try{room.send(PLACE_OP,{op:"add",name,document:doc});}catch{finishPublish({ok:false,error:"Não foi possível enviar o mapa."});}
    });
  }
  /** Returns an error message, or nothing when the request was sent. */
  async function sendAppearance(appearance:Appearance):Promise<string|undefined>{
    if(!room||!online)return "Sem conexão com a mesa.";
    try{
      if(appearance.kind==="sprite"){
        // Re-encoding can grow the file past the limit, so check what will actually be sent.
        const sprite=validateAppearance(await normalizeSprite(appearance));
        const error=await new Promise<string|undefined>(resolve=>{
          const timer=window.setTimeout(()=>done("O servidor não confirmou o sprite."),10000);
          const off=room.onMessage(SPRITE_RESULT,(result:{ok:boolean;error?:string})=>done(result.ok?undefined:result.error??"Sprite recusado."));
          function done(value:string|undefined){clearTimeout(timer);off();resolve(value);}
          room.send(SPRITE_SET,sprite);
        });
        if(error)return error;
      }else room.send(APPEARANCE_SET,toAppearanceRef(appearance));
      // Saved only once accepted, so a rejected sprite is not resent on every table.
      saveAppearance(appearance);
    }catch(error){return error instanceof Error?error.message:"Aparência inválida.";}
  }
  const features=useTableFeatures(room,online,view);
  // Bring back the saved look once per table, without overriding one already set.
  const restored=useRef<Room|null>(null);
  useEffect(()=>{
    if(!room||!online||!me||restored.current===room)return;
    restored.current=room;
    const saved=loadSavedAppearance();
    if(saved&&!me.appearanceId)void sendAppearance(saved);
  },[room,online,me]);
  function togglePause(){if(room&&online&&gm)room.send("pause",!latest.current.paused);}
  function send(type:string,payload:unknown){if(room&&online)room.send(type,payload);}
  const doors=memory.current.doors(published),fogImage=memory.current.fogImage(published);
  function fight(command:CombatOp){send(COMBAT,command);}
  function castTargets(command:MapCast):Promise<CombatCastResult>{
    const requestId=crypto.randomUUID();
    if(!room||!online||castWait.current)return Promise.resolve({requestId,ok:false,error:"Não foi possível enviar a conjuração agora."});
    return new Promise(resolve=>{
      const timer=window.setTimeout(()=>finishCast({requestId,ok:false,error:"Conjuração não confirmada. Confira o registro e os recursos antes de tentar novamente."}),10000);
      castWait.current={requestId,resolve,timer};
      try{room.send(COMBAT,{...command,requestId});}catch{finishCast({requestId,ok:false,error:"Não foi possível enviar a conjuração."});}
    });
  }
  function aimGrid(){return memory.current!.grid(published);}
  function leave(){if(room)void room.leave();}
  const share=async()=>{if(!room)return;try{await navigator.clipboard.writeText(room.roomId);setStatus("Código copiado.");}catch{setStatus("Selecione e copie o código da mesa.");}};
  const manualFog=memory.current.manualFog;
  return {combat,fight,castTargets,aimGrid,stopMovement:stop,send,manualFog,doors,fogImage,published,sceneReady:published.revision===view.sceneRevision,publishMap,addPlace,roomId:room?.roomId??null,ownId:room?.sessionId??"",view,me,gm,online,status,name,setName,code,setCode,busy,password,setPassword,target,choose,connect,share,togglePause,downloadBackup,restoreBackup,leave,sendAppearance,features};
}
export type TableSession = ReturnType<typeof useTableSession>;
