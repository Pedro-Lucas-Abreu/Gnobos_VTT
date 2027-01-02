import {useEffect,useState,type ReactNode} from "react";
import {LIGHTS,type LightKind,type SceneViewV1} from "@gnobos/protocol";
import {Board, type BoardRenderers, type MapPoint} from "../board.tsx";
import {DoorPanel} from "./map-controls.tsx";
import type {DragonBreath} from "../../../../packages/rules/src/monsters2024.ts";
import type {Cell} from "@gnobos/world/terrain";
import {CombatPanel,type FoeTool} from "./combat-panel.tsx";
import {useTableSounds} from "./sound.ts";
import {MapTools,useMapTools} from "./map-tools.tsx";
import {ChatPanel} from "./chat-panel.tsx";
import {RollToast} from "./roll-toast.tsx";
import {PoiPanel} from "./poi-panel.tsx";
import {PoiCard} from "./poi-card.tsx";
import {Trades} from "./trades.tsx";
import {SoundPanel} from "./sound-panel.tsx";
import type {Jukebox} from "./jukebox.ts";
import {ArtStage} from "./album-screen.tsx";
import type {TableSession} from "./session.ts";

const TABS=[["table","Mesa"],["combat","Combate"],["map","Pontos"],["sound","Som"]] as const;
type Tab=typeof TABS[number][0];
// Kept while other screens (inventory, sheet) replace the table.
let lastTab:Tab="table",wasFighting=false;
// Only render the role-specific slot selected by the server-projected avatar.
// This is presentation, never an authorization or confidentiality boundary.
export type TableSlots = {master?:ReactNode;player?:ReactNode;roster?:ReactNode};
export function TableShell({jukebox,onPlace,onMonsterGrimoire,onBreath,aimPreview,aimSelections,multiAim,session,scene,renderers,slots,onCell,banner}:{jukebox:Jukebox;onPlace:(tool:FoeTool)=>void;onMonsterGrimoire:(id:string)=>void;onBreath:(id:string,breath:DragonBreath)=>void;aimPreview?:(cell:Cell)=>readonly Cell[];aimSelections?:readonly {cell:Cell;ordinal:number}[];multiAim?:boolean;onCell?:(cell:{x:number;y:number})=>void;banner?:ReactNode;session:TableSession;scene:SceneViewV1;renderers?:BoardRenderers;slots?:TableSlots}){
  const {view,ownId,roomId,me,gm,online,status,target,choose,share,togglePause,leave}=session;
  const {features}=session;
  const sound=useTableSounds(session);
  const tools=useMapTools(session);
  const [tab,show]=useState<Tab>(lastTab);
  const setTab=(next:Tab)=>{lastTab=next;show(next);};
  // A fight that begins brings its panel forward.
  const fighting=!!session.combat?.active;
  useEffect(()=>{if(fighting&&!wasFighting)setTab("combat");wasFighting=fighting;},[fighting]);
  // An area spell brings the master to the panel where its damage is settled.
  const area=gm?features.effects.filter(e=>e.manual).at(-1)?.key:undefined;
  useEffect(()=>{if(area)setTab("combat");},[area]);
  // Foes are drawn like any other token, from what this session was allowed to receive.
  const foes=(session.combat?.fighters??[]).filter(f=>f.kind==="npc").map(f=>[f.id,{name:f.name,role:"npc",x:f.x,y:f.y,direction:"down" as const,color:f.health==="down"?"#6b6f6c":"#c4554a",connected:f.health!=="down",moves:0}]);
  const shown=foes.length?{...view,players:{...view.players,...Object.fromEntries(foes)}}:view;
  const points:MapPoint[]=gm&&features.gmPoi?features.gmPoi.scene.points.map(p=>{const r=features.gmPoi!.state.points.find(r=>r.id===p.id);return {id:p.id,kind:p.kind,position:p.position,open:!!r?.open,used:!!r?.used,hidden:!r?.revealed};}):[...features.pois.points];
  for(const d of session.doors)points.push({id:d.id,kind:"door",position:{x:d.x,y:d.y},open:d.open,used:false});
  // Tapping a marker reads it; tapping anywhere else walks there as before.
  const tap=(cell:{x:number;y:number})=>{
    const point=features.pois.points.find(p=>p.position.x===cell.x&&p.position.y===cell.y);
    if(point)features.openCard(point.id);else choose(cell);
  };
  const art=new Map((session.combat?.fighters??[]).flatMap(f=>f.art?[[f.id,f.art] as const]:[]));
  const sizes=new Map((session.combat?.fighters??[]).flatMap(f=>f.size?[[f.id,f.size] as const]:[]));
  const portraits=new Map(features.tokens.flatMap(t=>{const image=features.tokenImages.get(t.hash);return image?[[t.id,{hash:t.hash,image}] as const]:[];}));
  return <main className="game"><header className="top"><div className="brand"><span className="mark">✦</span> GNOBOS <small>VTT</small></div><div className="scene-title"><strong>{scene.title}</strong></div><div className="invite-bar"><span>Código da mesa</span><div className="invite" data-testid="room-code">{roomId}</div><button className="subtle" onClick={share}>Copiar convite</button></div><div className="connection"><i className={online?"dot":"dot offline"}/>{online?"Conectado":"Reconectando"}</div><button className="subtle" onClick={leave}>Sair</button></header>
    <div className="game-body"><aside className="left panel">{!me?<p className="muted">Entrando na mesa…</p>:gm?<><h2>Mestre</h2><button className="primary" onClick={togglePause}>{view.paused?"Retomar exploração":"Pausar exploração"}</button></>:<h2>Jogador</h2>}{me&&<nav className="menu" aria-label="Menu da mesa">{gm?slots?.master:slots?.player}</nav>}{me&&!gm&&session.published.fog&&<label className="light-pick">Sua luz<select value={features.light} disabled={!online||view.paused} onChange={e=>features.setLight(e.target.value as LightKind)}>{Object.entries(LIGHTS).map(([id,l])=><option key={id} value={id}>{l.label}{l.radius?` (${l.radius} casas)`:""}</option>)}</select></label>}<DoorPanel session={session}/></aside>
    <section className={multiAim?"stage multi-aim-stage":"stage"}><div className="stage-meta"><span>{multiAim?"Toque nos alvos. Nenhum movimento será enviado.":"Toque no mapa para andar. Use a roda do mouse para aproximar."}</span><span>{scene.grid.width} × {scene.grid.height} · Grade {scene.grid.hex?"hexagonal":"quadrada"}</span></div>{session.sceneReady?<Board scene={scene} raster={session.published.raster} fog={session.fogImage} renderers={renderers} view={shown} ownId={ownId} target={target} onDestination={aimPreview&&onCell?onCell:tools.onCell??onCell??tap} aimPreview={aimPreview} aimSelections={aimSelections} points={points} effects={features.effects} impacts={features.impacts} marks={features.marks} sprites={features.sprites.current} portraits={portraits} art={art} sizes={sizes}/>:<div className="board" role="status">Sincronizando mapa…</div>}{banner}{tab!=="combat"&&features.notice&&!features.notice.ok&&<p className="feature-error" role="status">{features.notice.text}</p>}{!multiAim&&<MapTools tools={tools}/>}<RollToast rolls={features.rolls} chat={features.chat}/>{view.paused&&<div className="paused">Exploração pausada pelo mestre</div>}<div className="stage-footer"><span>{fighting?"Em combate":"Exploração"}</span><span>{me?`Posição: ${me.x+1}, ${me.y+1}`:"Sincronizando…"}</span></div></section>
    <aside className="right panel"><h2>Aventureiros <span className="count">{Object.keys(view.players).length}/8</span></h2><div className="roster">{Object.entries(view.players).map(([id,p])=><div key={id} className="person" data-testid={`avatar-${p.name}`} data-position={`${p.x},${p.y}`} data-appearance={p.appearanceId??""}><span className="portrait" style={{background:p.color}}>♟</span><div><strong>{p.name}{id===ownId?" (você)":""}</strong><small>{p.role==="gm"?"Mestre":"Jogador"} · {p.connected?"Online":"Ausente"}</small></div></div>)}</div><div className="tabs" role="tablist">{TABS.map(([id,label])=><button key={id} role="tab" aria-selected={tab===id} className="subtle" onClick={()=>setTab(id)}>{label}</button>)}</div>
      <div role="tabpanel" hidden={tab!=="table"}><ChatPanel session={session}/><div className="rule"/><h3>Registro da mesa</h3><p role="status" className="muted">{status||"Explore o mapa com seu grupo."}</p>{!!features.effects.length&&<><h3>Magias</h3>{features.effects.slice(-4).map(e=><p className="muted" key={e.key}>{e.caster} conjurou {e.name}.</p>)}</>}</div>
      <div role="tabpanel" hidden={tab!=="combat"}><CombatPanel session={session} onPlace={onPlace} onMonsterGrimoire={onMonsterGrimoire} onBreath={onBreath}/></div>
      <div role="tabpanel" hidden={tab!=="map"}><PoiPanel session={session}/></div>
      <div role="tabpanel" hidden={tab!=="sound"}><h3>Som</h3><button className="subtle prepare-button" aria-pressed={sound.on} onClick={sound.toggle}>Efeitos da mesa: {sound.on?"ligados":"desligados"}</button><SoundPanel session={session} jukebox={jukebox}/></div>
      {slots?.roster}</aside></div>
    <PoiCard key={features.card?.id} session={session}/>
    <ArtStage session={session}/>
    <Trades session={session}/>
  </main>;
}
