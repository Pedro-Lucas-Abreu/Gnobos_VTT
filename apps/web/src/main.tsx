import {useJukebox} from "./core/jukebox.ts";
import {PlacesScreen} from "./core/places-screen.tsx";
import {AlbumScreen} from "./core/album-screen.tsx";
import {createRoot} from "react-dom/client";
import {useState,useRef} from "react";
import {useTableSession,type TableSession} from "./core/session.ts";
import {Lobby} from "./core/lobby.tsx";
import {TableShell} from "./core/table-shell.tsx";
import {CharacterEditor} from "./features/characters/CharacterEditor.tsx";
import {DEFAULT_APPEARANCE,type Appearance} from "@gnobos/world/characters/appearance";
import {CONDITION_INFO,DAMAGE_TYPE_NAMES,POI_SAVE,SPELL_CAST,DOOR_TOGGLE,FOG_PAINT,emptyInventory,type SlotChoice,type SpellCastChoice} from "@gnobos/protocol";
import {Compendium} from "./features/rules/Compendium.tsx";
import {CLASSES,spellRecordKey,type SpellClass} from "../../../packages/rules/src/spells.ts";
import {castingSourcesFor,ritualCastingSources} from "../../../packages/rules/src/progression/casting-sources.ts";
import {inventoryComponentPlan} from "../../../packages/rules/src/cast-inventory.ts";
import {spellPt} from "../../../packages/rules/src/spell-pt.ts";
import {materialInventoryLabel,componentSummary} from "../../../packages/rules/src/spell-components.ts";
import {SpellCatalog} from "./features/rules/SpellCatalog.tsx";
import type {Spell} from "../../../packages/rules/src/spells.ts";
import {MasterMapTools,TOOL_HINTS,type MasterTool} from "./core/map-controls.tsx";
import type {FoeTool} from "./core/combat-panel.tsx";
import {PoiManager} from "./core/poi-manager.tsx";
import {DiceScreen} from "./core/dice-screen.tsx";
import {InventoryScreen} from "./core/inventory-screen.tsx";
import {JournalScreen} from "./core/journal-screen.tsx";
import {SheetScreen} from "./core/sheet-screen.tsx";
import {loadSavedAppearance} from "./core/appearance-store.ts";
import "./features/interactions/poi.css";
import {AdventureLibrary} from "./features/maps/AdventureLibrary.tsx";
import {editPublishedMap,preparePublication} from "./core/map-publication.ts";
import type {MapDocumentV1} from "@gnobos/world/maps/document";
import "./style.css";
import "./theme.css";
import {CUSTOM_OP} from "@gnobos/protocol";
import {Icon} from "./core/icons.tsx";
import {clearSpellAim,directional,mapSpellCells,mapSpellRule,spellAction,spellArea,spellReach,spellDamageDice,type SpellArea} from "../../../packages/rules/src/combat/map-spells.ts";
import type {Cell} from "@gnobos/world/terrain";
import type {DragonBreath} from "../../../packages/rules/src/monsters2024.ts";

function LiveTable({session}:{session:TableSession}){
  const [screen,setScreen]=useState<"table"|"character"|"grimoire"|"compendium"|"points"|"dice"|"sheet"|"inventory"|"journal"|"album"|"places">("table");
  const [appearanceError,setAppearanceError]=useState(""),[casting,setCasting]=useState<Spell|null>(null);
  const [castChoice,setCastChoice]=useState<({mode:"inventory"|"manual";revision:number;ritual?:true}&SpellCastChoice)|null>(null);
  const [pendingCast,setPendingCast]=useState<Spell|null>(null),[chosenSlot,setChosenSlot]=useState("auto"),[chosenSource,setChosenSource]=useState("");
  const [castNpc,setCastNpc]=useState("");
  const [mapAim,setMapAim]=useState<{id:string; spell:string; name:string; area?:SpellArea; range?:number; automatic:boolean; player?:SpellCastChoice; deafened?:boolean}|null>(null);
  const [aimError,setAimError]=useState("");
  const [deafened,setDeafened]=useState(false);
  const monsters=session.gm ? (session.combat?.fighters??[]).filter(f=>f.kind==="npc" && f.health!=="down") : [];
  const monster=monsters.find(f=>f.id===castNpc);
  const bag=session.features.bag??emptyInventory(),ownFighter=session.combat?.fighters.find(f=>f.id===session.combat?.you);
  const aimOrigin=mapAim?.player ? ownFighter : monsters.find(f=>f.id===mapAim?.id);
  const spellKey=pendingCast && spellRecordKey(pendingCast);
  const rule=spellKey ? mapSpellRule(spellKey) : undefined;
  const action=pendingCast && spellAction(pendingCast.castingTime);
  const cost=action==="reaction"?"Reação":action==="bonus"?"Ação bônus":action==="action"?"Ação":"Conjuração prolongada";
  const available=!session.combat?.active || !!(action && monster && (action==="reaction"
    ? monster.reaction?.ready : session.combat.turn===monster.id && session.combat.resources?.[action]));
  const resolution=rule&&pendingCast&&<div className="poi-card">
    <strong>Resistência de {({str:"Força",dex:"Destreza",con:"Constituição",wis:"Sabedoria",int:"Inteligência",cha:"Carisma"})[rule.save]}</strong>
    {rule.damage&&<p>{spellDamageDice(rule,pendingCast.level,monster?1:session.features.sheet?.level??1)} · {DAMAGE_TYPE_NAMES[rule.damage.type]} · {rule.damage.half?"metade no sucesso":"sem dano no sucesso"}</p>}
    {rule.condition&&<p>Na falha · {spellKey==="blindness-deafness"&&deafened?"Surdo":rule.condition.kinds.map(k=>CONDITION_INFO[k][0]).join(", ")}</p>}
    {rule.area&&<p>Atinge as criaturas da área destacada, inclusive aliados.</p>}
    {rule.manual&&<p className="muted">{rule.manual}</p>}
  </div>;
  const ritualSources=spellKey&&session.features.sheet&&pendingCast?.ritual&&!session.combat?.active?ritualCastingSources(session.features.sheet,spellKey):[];
  const standardSources=spellKey&&session.features.sheet?castingSourcesFor(session.features.sheet,spellKey):[];
  const sources=chosenSlot==="ritual"?ritualSources:standardSources.length?standardSources:ritualSources;
  const source=sources.find(s=>s.id===chosenSource)??sources[0];
  const componentPlan=pendingCast?inventoryComponentPlan(pendingCast,session.features.sheet,bag,ownFighter?.conditions,source?.id,chosenSlot==="ritual"||!standardSources.length&&!!ritualSources.length):null;
  const availableSlots=ownFighter?.slots;
  const slotChoices:SlotChoice[]=pendingCast&&pendingCast.level>0&&source&&source.slotAllowed!==false&&availableSlots?
    (["normal","pact"] as const).flatMap(pool=>availableSlots[pool].flatMap((qty,i)=>qty>0&&(session.combat?.active?i+1===pendingCast.level:i+1>=pendingCast.level)?[{pool,level:i+1}]:[])).sort((a,b)=>a.level-b.level):[];
  const free=source?.freeUseKey?ownFighter?.freeSpells?.find(g=>g.key===source.freeUseKey&&g.spellId===spellKey&&g.available):undefined;
  const ritualAvailable=ritualSources.some(s=>s.id===source?.id);
  const effectiveChoice=chosenSlot==="auto"?(free?`free:${free.key}`:slotChoices.length?`${slotChoices[0]!.pool}:${slotChoices[0]!.level}`:ritualAvailable?"ritual":""):chosenSlot;
  const selectedSlot=slotChoices.find(s=>`${s.pool}:${s.level}`===effectiveChoice);
  const selectedFree=free&&effectiveChoice===`free:${free.key}`?free:undefined;
  function chooseCast(mode:"inventory"|"manual"){
    if(!pendingCast)return;
    setCastChoice({mode,revision:bag.revision,...(source&&(effectiveChoice==="ritual"||standardSources.some(s=>s.id===source.id))?{sourceId:source.id}:{}),...(effectiveChoice==="ritual"&&ritualAvailable?{ritual:true as const}:{}),...(!session.combat?.active&&selectedSlot?{slot:selectedSlot}:{}),...(!session.combat?.active&&selectedFree?{freeUse:selectedFree.key}:{})});setCasting(pendingCast);setPendingCast(null);setScreen("table");
  }
  function openGrimoire(id?:string) {
    setMapAim(null);
    setCasting(null);
    setCastNpc(id ?? monsters.find(f=>f.id===session.combat?.turn)?.id ?? "");
    setScreen("grimoire");
  }
  function prepareNpcSpell(automatic:boolean) {
    if (!pendingCast || !monster || !available) return;
    setPlacing(null);setPlacingPoint(false);setTool(null);
    setAimError("");
    setMapAim({id:monster.id,spell:pendingCast.id,name:spellPt(pendingCast).name,
      area:spellArea(pendingCast,spellRecordKey(pendingCast)),range:spellReach(pendingCast.range),automatic,...(deafened ? {deafened:true} : {})});
    setPendingCast(null);
    setScreen("table");
  }
  const canResolvePlayer = !!(pendingCast && spellKey && (rule || pendingCast.concentration) &&
    action && source && ownFighter && session.combat?.active && pendingCast.source.kind !== "homebrew" && pendingCast.source.kind !== "fixture");
  const ownResource = action === "reaction" ? ownFighter?.reaction?.ready
    : action && session.combat?.turn === ownFighter?.id && session.combat?.resources?.[action];
  function preparePlayerSpell() {
    if (!canResolvePlayer || !pendingCast || !ownFighter || !source) return;
    setPlacing(null);setPlacingPoint(false);setTool(null);
    setAimError("");
    setMapAim({id:ownFighter.id, spell:pendingCast.id, name:spellPt(pendingCast).name,
      area:spellArea(pendingCast,spellRecordKey(pendingCast)),range:spellReach(pendingCast.range), automatic:!!rule, deafened,
      player:{sourceId:source.id,...(selectedSlot?{slot:selectedSlot}:{}),...(selectedFree?{freeUse:selectedFree.key}:{})}});
    setPendingCast(null);
    setScreen("table");
  }
  function aimBreath(id:string, breath:DragonBreath) {
    setCasting(null);
    setPlacing(null);setPlacingPoint(false);setTool(null);
    setMapAim({id,spell:"dragon-breath",name:breath.name,area:breath.rule.area,automatic:true});
  }
  function resolveMapCast(cell:Cell) {
    if (!mapAim || !aimOrigin) return;
    const grid=session.published.scene.grid;
    if(cell.x<0||cell.y<0||cell.x>=grid.width||cell.y>=grid.height)return;
    if (!preview?.(cell).length) {
      setAimError(directional(mapAim.area)?"Aponte para uma direção livre.":"Casa bloqueada ou fora de alcance.");
      return;
    }
    const target = {id:mapAim.id,spell:mapAim.spell,x:cell.x,y:cell.y,...(mapAim.deafened ? {deafened:true} : {})};
    session.fight(mapAim.player ? {op:"spell:resolve",...target,...mapAim.player,automatic:mapAim.automatic}
      : {op:"npc:cast",...target,automatic:mapAim.automatic});
    setMapAim(null);
  }
  const preview = mapAim && aimOrigin ? (cell:Cell) => {
    const grid=session.published.scene.grid;
    if (!clearSpellAim(grid,aimOrigin,cell,mapAim.area,mapAim.range)) return [];
    return mapAim.area ? mapSpellCells(grid,aimOrigin,cell,mapAim.area) : [cell];
  } : undefined;
  const look=useRef<Appearance>(loadSavedAppearance()??DEFAULT_APPEARANCE);
  async function applyAppearance(){
    const error=await session.sendAppearance(look.current);
    setAppearanceError(error??"");
    if(!error)setScreen("table");
  }
  const tools=<><h4>Personagem e mesa</h4><button className="subtle prepare-button" onClick={()=>setScreen("places")}><Icon name="web"/>Lugares</button><button className="subtle prepare-button" onClick={()=>setScreen("album")}><Icon name="album"/>Álbum</button><button className="subtle prepare-button" onClick={()=>setScreen("sheet")}><Icon name="sheet"/>Ficha</button>
    <button className="subtle prepare-button" onClick={()=>setScreen("inventory")}><Icon name="bag"/>Inventário</button>
    <button className="subtle prepare-button" onClick={()=>setScreen("journal")}><Icon name="book"/>Diário</button>
    <button className="subtle prepare-button" onClick={()=>{setScreen("character");setAppearanceError("");}}><Icon name="person"/>Meu personagem</button>
    <button className="subtle prepare-button" onClick={()=>openGrimoire()}><Icon name="wand"/>Grimório</button>
    <button className="subtle prepare-button" onClick={()=>setScreen("compendium")}><Icon name="compendium"/>Compêndio</button>
    <button className="subtle prepare-button" onClick={()=>setScreen("dice")}><Icon name="die"/>Dados</button></>;
  function castAt(cell:{x:number;y:number}){
    const {width,height}=session.published.scene.grid;
    if(!casting||cell.x<0||cell.y<0||cell.x>=width||cell.y>=height)return;
    session.features.send(SPELL_CAST,{name:spellPt(casting).name,level:casting.level,visual:casting.visual.kind,color:casting.visual.color,x:cell.x,y:cell.y,...(castChoice?{spellId:casting.id,componentMode:castChoice.mode,inventoryRevision:castChoice.revision,...(castChoice.slot?{slot:castChoice.slot}:{}),...(castChoice.sourceId?{sourceId:castChoice.sourceId}:{}),...(castChoice.freeUse?{freeUse:castChoice.freeUse}:{}),...(castChoice.ritual?{ritual:true}:{})}:{})});
    setCasting(null);setCastChoice(null);
  }
  const [editing,setEditing]=useState(false),[working,setWorking]=useState(false),[message,setMessage]=useState("");
  // The scene open in the library; null until it has loaded.
  const draft=useRef<MapDocumentV1|null>(null);
  const [ready,setReady]=useState(false);
  const [vision,setVision]=useState(true);
  const [placeName,setPlaceName]=useState(""),[newPlace,setNewPlace]=useState(false);
  // What the server held at the last sync; only changes made since then overwrite the draft.
  const synced=useRef<{fog:readonly number[];doors:Map<string,boolean>}>({fog:[],doors:new Map()});
  function baseline(doc:MapDocumentV1){
    synced.current={fog:doc.fog?.cells??[],doors:new Map((doc.doors??[]).map(d=>[d.id,d.open]))};
  }
  /** Keeps doors opened and areas hidden during play when the map is published again. */
  function keepPlayChanges(doc:MapDocumentV1):MapDocumentV1{
    if(doc.id!==session.published.scene.id)return doc;
    const live=new Map(session.doors.map(d=>[d.id,d.open])),fog=session.manualFog;
    const doors=doc.doors?.map(d=>{const open=live.get(d.id);return open===undefined||open===synced.current.doors.get(d.id)?d:{...d,open};});
    const cells=fog&&fog.length===doc.grid.cells.length
      ?fog.map((mode,i)=>mode===(synced.current.fog[i]??0)?doc.fog?.cells[i]??0:mode):undefined;
    synced.current={fog:fog??synced.current.fog,doors:live};
    return {...doc,...(doors?{doors}:{}),...(cells?{fog:{schemaVersion:1 as const,cells}}:{})};
  }
  const jukebox=useJukebox(session);
  const [tool,setTool]=useState<MasterTool|null>(null);
  const [placing,setPlacing]=useState<FoeTool|null>(null);
  const [placingPoint,setPlacingPoint]=useState(false),[pointId,setPointId]=useState("");
  /** Creates a hidden point where the master tapped, or opens the one already there. */
  function placePointAt(cell:{x:number;y:number}){
    const data=session.features.gmPoi,grid=session.published.scene.grid;
    if(!data||cell.x<0||cell.y<0||cell.x>=grid.width||cell.y>=grid.height)return;
    const points=data.scene.points;
    let point=points.find(p=>p.position.x===cell.x&&p.position.y===cell.y);
    if(!point){
      if(points.length>=128)return;
      let n=points.length+1;while(points.some(p=>p.id===`ponto-${n}`))n++;
      point={id:`ponto-${n}`,kind:"sign",position:cell,range:1,visibility:"hidden",label:"Novo ponto",publicText:"",gmNotes:"",actions:[],once:false};
      session.features.send(POI_SAVE,{...data.scene,points:[...points,point]});
    }
    setPointId(point.id);setPlacingPoint(false);setScreen("points");
  }
  function placeAt(cell:{x:number;y:number}){
    if(!placing||cell.x<0||cell.y<0)return;
    session.fight(placing.kind==="add"?{op:"npc:add",name:placing.name,stats:placing.stats,...(placing.art?{art:placing.art}:{}),...cell}:{op:"npc:move",id:placing.id,...cell});
    setPlacing(null);
  }
  function useTool(cell:{x:number;y:number}){
    if(tool==="door"){
      const door=session.doors.find(d=>d.x===cell.x&&d.y===cell.y);
      if(door)session.send(DOOR_TOGGLE,{id:door.id});
    }else if(tool&&cell.x>=0&&cell.y>=0)session.send(FOG_PAINT,{...cell,mode:{reveal:2,hide:1,auto:0}[tool]});
  }
  function prepare(){
    draft.current=null;setReady(false);setNewPlace(false);setPlaceName("");
    setVision(session.published.prep?.vision??true);
    setTool(null);setEditing(true);
  }
  async function publish(){
    if(working||!draft.current)return;
    const doc=draft.current;
    setWorking(true);setMessage("");
    try{
      const result=await session.publishMap({...await preparePublication(doc),vision} as MapDocumentV1);
      if(result.ok){baseline(doc);setEditing(false);setMessage("");}
      else setMessage(result.error);
    }catch(error){setMessage(error instanceof Error?error.message:"Não foi possível publicar.");}
    finally{setWorking(false);}
  }
  async function keepAsPlace(){
    if(working||!draft.current||!placeName.trim())return;
    setWorking(true);setMessage("");
    try{
      const result=await session.addPlace(placeName.trim(),{...await preparePublication(draft.current),vision} as MapDocumentV1);
      if(result.ok){setEditing(false);setScreen("places");}
      else setMessage(result.error);
    }catch(error){setMessage(error instanceof Error?error.message:"Não foi possível guardar.");}
    finally{setWorking(false);}
  }
  const view=editing&&session.gm?<main className="preparation">
    <div className="publication-bar"><button className="subtle" disabled={working} onClick={()=>setEditing(false)}>Voltar à mesa</button>
      <span>Rascunho local · Publicar substitui o mapa e reposiciona o grupo.</span>
      <label><input type="checkbox" checked={vision} onChange={e=>setVision(e.target.checked)}/> Neblina de guerra</label>
      <button className="primary" disabled={working||!ready||!session.online||!session.sceneReady} onClick={()=>void publish()}>{working?"Publicando…":"Publicar mapa"}</button>
      <form className="new-place" onSubmit={e=>{e.preventDefault();void keepAsPlace();}}><input aria-label="Nome do novo lugar" placeholder="Nome do novo lugar" maxLength={40} value={placeName} autoFocus={newPlace} onChange={e=>setPlaceName(e.target.value)}/>
        <button className={newPlace?"primary":"subtle"} disabled={working||!ready||!session.online||!placeName.trim()}>Guardar como novo lugar</button></form>
      {message&&<span role="alert">{message}</span>}
    </div>
    <div className="preparation-editor" inert={working}><AdventureLibrary initial={editPublishedMap(session.published)} adjust={keepPlayChanges} onDocument={doc=>{draft.current=doc;setReady(true);}}/></div>
  </main>:<TableShell jukebox={jukebox} onPlace={tool=>{setTool(null);setCasting(null);setMapAim(null);setPlacing(tool);}} onMonsterGrimoire={openGrimoire} onBreath={aimBreath} aimPreview={preview} session={session} scene={session.published.scene} onCell={placingPoint?placePointAt:placing?placeAt:mapAim?resolveMapCast:casting?castAt:tool?useTool:undefined} banner={placingPoint?<div className="casting">Toque no mapa onde fica o ponto. <button className="subtle" onClick={()=>setPlacingPoint(false)}>Cancelar</button></div>:placing?<div className="casting">Toque no mapa para {placing.kind==="add"?"colocar":"mover"} {placing.name}. <button className="subtle" onClick={()=>setPlacing(null)}>Cancelar</button></div>:mapAim?<div className="casting">{aimError&&<span role="status">{aimError}</span>}{aimOrigin ? <>{aimOrigin.name} · {mapAim.name}. {directional(mapAim.area)?"Toque para apontar a direção.":"Toque na casa do alvo."}</>:"A origem da magia ficou indisponível."} <button className="subtle" onClick={()=>setMapAim(null)}>Cancelar</button></div>:casting?<div className="casting">Toque no mapa para mirar {spellPt(casting).name}. <button className="subtle" onClick={()=>setCasting(null)}>Cancelar</button></div>:tool&&<div className="casting">{TOOL_HINTS[tool]} <button className="subtle" onClick={()=>setTool(null)}>Concluir</button></div>}
    slots={{master:<><h4>Mapa</h4><button className="subtle prepare-button" disabled={!session.online||!session.sceneReady} onClick={prepare}><Icon name="map"/>Preparar mapa</button><MasterMapTools session={session} tool={tool} onTool={setTool}/><button className="subtle prepare-button" onClick={()=>{setPointId("");setScreen("points");}}><Icon name="pin"/>Editar pontos de interesse</button><button className="subtle prepare-button" disabled={!session.online||!session.features.gmPoi} onClick={()=>{setTool(null);setCasting(null);setPlacing(null);setPlacingPoint(true);}}><Icon name="pinAdd"/>Colocar ponto no mapa</button>{tools}<h4>Backup</h4><button className="subtle prepare-button" disabled={!session.online} onClick={session.downloadBackup}><Icon name="download"/>Baixar backup</button><label className="subtle prepare-button file-button"><Icon name="upload"/>Restaurar backup<input type="file" accept=".json,application/json" disabled={!session.online} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file&&confirm("Restaurar este backup? A mesa salva nele é substituída pelo arquivo."))void session.restoreBackup(file);}}/></label></>,player:tools}}/>;
  if(screen==="character")return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={()=>setScreen("table")}>Voltar à mesa</button>
      <span>Fica visível para todos da mesa e salvo neste navegador.</span>
      <button className="primary" disabled={!session.online} onClick={()=>void applyAppearance()}>Usar na mesa</button>
      {appearanceError&&<span role="alert">{appearanceError}</span>}
    </div>
    <CharacterEditor initial={look.current} statusText="Nada é enviado até você tocar em Usar na mesa." onChange={value=>{look.current=value;}}/>
  </main>;
  if(screen==="compendium")return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={()=>setScreen("table")}>Voltar à mesa</button></div>
    <Compendium table={{feats:session.features.custom.feats,subclasses:session.features.custom.subclasses,gm:session.gm,error:session.features.customError,
      save:feat=>session.send(CUSTOM_OP,{op:"feat:save",feat}),remove:id=>session.send(CUSTOM_OP,{op:"feat:remove",id}),
      saveSubclass:subclass=>session.send(CUSTOM_OP,{op:"subclass:save",subclass}),removeSubclass:id=>session.send(CUSTOM_OP,{op:"subclass:remove",id}),
      importCatalog:pack=>session.send(CUSTOM_OP,{op:"catalog:save",feats:pack.feats,subclasses:pack.subclasses})}}/>
  </main>;
  const build=session.combat?.fighters.find(f=>f.id===session.combat?.you)?.build;
  const classId=build?.classId??session.features.sheet?.classId;
  const myClass=classId&&classId in CLASSES?classId as SpellClass:undefined;
  if(pendingCast&&componentPlan)return <main className="customization guided"><div className="publication-bar"><button className="subtle" onClick={()=>setPendingCast(null)}>Voltar ao grimório</button></div><div className="guided-body">
    <h1>{spellPt(pendingCast).name}</h1>
    {session.gm&&(monsters.length>0||!!castNpc)&&<label>Conjurar a partir de<select value={monster?.id??(castNpc?"missing":"")} onChange={e=>setCastNpc(e.target.value)}>
      {castNpc&&!monster&&<option disabled value="missing">Indisponível</option>}<option value="">Meu token</option>{monsters.map(npc=><option key={npc.id} value={npc.id}>{npc.name}</option>)}
    </select></label>}
    {castNpc&&!monster ? <p role="status">O monstro saiu da mesa ou caiu. Escolha outra origem.</p> : monster ? <>
      <p>Origem no mapa · {monster.name} · CD {monster.stats?.spellDc??Math.max(1,8+(monster.stats?.attack??0))}</p>
      <p>{session.combat?.active?cost:"Fora de combate"} · O mestre controla repertório, espaços e materiais.</p>
      {!available&&<p role="status">{action?"Confira o turno e os recursos do monstro.":"Conjuração prolongada exige resolução fora do combate."}</p>}
      {session.combat?.active&&rule&&resolution}
      {session.combat?.active&&pendingCast.concentration&&<p>{monster.concentration&&`Substitui a concentração em ${monster.concentration}. `}Na resolução manual, vincule condições pela aba Combate ao selecionar o alvo.</p>}
      {spellKey==="blindness-deafness"&&<label>Condição ao falhar<select value={deafened?"deafened":"blinded"} onChange={e=>setDeafened(e.target.value==="deafened")}>
        <option value="blinded">Cego</option><option value="deafened">Surdo</option>
      </select></label>}
      {session.combat?.active&&mapSpellRule(spellRecordKey(pendingCast))&&
        <button className="primary" disabled={!session.online||!available} onClick={()=>prepareNpcSpell(true)}>Mirar e resolver automaticamente</button>}
      <button className="subtle" disabled={!session.online||!available||pendingCast.source.kind==="homebrew"||pendingCast.source.kind==="fixture"} onClick={()=>prepareNpcSpell(false)}>Mirar com resolução manual</button>
      {(pendingCast.source.kind==="homebrew"||pendingCast.source.kind==="fixture")&&<p>Escolha uma magia do catálogo para conjurar a partir do monstro.</p>}
    </> : <><h2>Componentes da magia</h2><p>{componentSummary(componentPlan.spec)}</p>
    <p className="muted">A resolução manual exibe a magia no mapa. Use a resolução automática quando disponível ou registre os efeitos com o mestre.</p>
    {componentPlan.satisfied.map((s,i)=><p key={i}>✓ {s.via==="focus"?"Foco mágico":s.via==="pouch"?"Bolsa de componentes":materialInventoryLabel(s.itemId)}</p>)}
    {componentPlan.proposedCharges.map(c=><p key={c.itemId}>Consumir {c.quantity} × {materialInventoryLabel(c.itemId)}</p>)}
    {componentPlan.warnings.map((w,i)=><p key={i} role="status">{w.message}</p>)}
    {!componentPlan.warnings.length&&!componentPlan.proposedCharges.length&&<p>Nenhum material será gasto.</p>}
    {sources.length>0&&<label>Origem e atributo de conjuração<select value={source?.id??""} onChange={e=>{setChosenSource(e.target.value);if(chosenSlot!=="ritual")setChosenSlot("auto");}}>{sources.map(s=><option key={s.id} value={s.id}>{s.label} ({s.modifier>=0?"+":""}{s.modifier})</option>)}</select></label>}
    {pendingCast.level>0&&<label>Espaço de magia<select value={effectiveChoice} onChange={e=>setChosenSlot(e.target.value)}>
      <option value="">Sem gasto automático (resolver manualmente)</option>
      {ritualSources.length>0&&<option value="ritual">Ritual · +10 min, sem espaço</option>}
      {free&&<option value={`free:${free.key}`}>Uso gratuito · {free.label??"recurso"}{free.remaining!==undefined?` (${free.remaining}/${free.maxUses})`:" · à vontade"}</option>}
      {slotChoices.map(s=><option key={`${s.pool}:${s.level}`} value={`${s.pool}:${s.level}`}>{s.level}º círculo · {s.pool==="pact"?"Pacto":"normal"} ({availableSlots?.[s.pool][s.level-1]} disponíveis)</option>)}
      </select>{!slotChoices.length&&!free&&!ritualSources.length&&<small>Não há espaço compatível disponível para registro fora do combate, ou a magia não está preparada na ficha.</small>}</label>}
    {canResolvePlayer&&resolution}
    {canResolvePlayer&&pendingCast.concentration&&<p>{ownFighter?.concentration&&`Substitui a concentração em ${ownFighter.concentration}. `}{!rule&&"O mestre pode vincular as condições na aba Combate."}</p>}
    {canResolvePlayer&&spellKey==="blindness-deafness"&&<label>Condição ao falhar<select value={deafened?"deafened":"blinded"} onChange={e=>setDeafened(e.target.value==="deafened")}>
      <option value="blinded">Cego</option><option value="deafened">Surdo</option>
    </select></label>}
    {canResolvePlayer&&<button className="primary" disabled={!session.online||!ownResource||!!(pendingCast.level&&!selectedSlot&&!selectedFree)||!!(selectedSlot&&ownFighter?.slotUsedThisTurn)}
      onClick={preparePlayerSpell}>{rule?"Mirar e resolver automaticamente":"Mirar e manter concentração"} · materiais manuais</button>}
    {session.combat?.active&&<p className="muted">As opções abaixo exibem o efeito sem gastar ação, espaço ou alterar a concentração.</p>}
    <button className="primary" disabled={!session.online||!session.features.bag||(pendingCast.source.document!=="srd-2024" && pendingCast.source.kind!=="supplement")} onClick={()=>chooseCast("inventory")}>Mirar usando materiais disponíveis</button>
    <button className="subtle" disabled={!session.online} onClick={()=>chooseCast("manual")}>Mirar e resolver materiais manualmente</button>
    <p className="muted">Componentes ausentes não impedem a conjuração livre; confirme exceções com o mestre.</p></>}
    </div></main>;
  if(screen==="grimoire")return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={()=>setScreen("table")}>Voltar à mesa</button>
      <span>Escolha a magia e a origem. Em combate, magias com regras disponíveis oferecem resolução automática.</span></div>
    <SpellCatalog table={{spells:session.features.custom.spells,gm:session.gm,error:session.features.customError,
      save:spells=>session.send(CUSTOM_OP,{op:"spells:save",spells}),remove:id=>session.send(CUSTOM_OP,{op:"spell:remove",id})}} initialClass={castNpc?undefined:myClass} sheet={castNpc?undefined:session.features.sheet} onCast={spell=>{setDeafened(false);setChosenSlot("auto");setChosenSource("");setPendingCast(spell);}}/>
  </main>;
  if(screen==="places")return <PlacesScreen session={session} onClose={()=>setScreen("table")} onNew={()=>{setScreen("table");prepare();setPlaceName("");setNewPlace(true);}}/>;
  if(screen==="sheet")return <SheetScreen session={session} onClose={()=>setScreen("table")}/>;
  if(screen==="inventory")return <InventoryScreen session={session} onClose={()=>setScreen("table")}/>;
  if(screen==="album")return <AlbumScreen session={session} onClose={()=>setScreen("table")}/>;
  if(screen==="journal")return <JournalScreen session={session} onClose={()=>setScreen("table")}/>;
  if(screen==="dice")return <DiceScreen session={session} onClose={()=>setScreen("table")}/>;
  if(screen==="points"&&session.gm)return <PoiManager initial={pointId} session={session} onClose={()=>setScreen("table")}/>;
  return view;
}
function App(){
  const session=useTableSession();
  return session.roomId?<LiveTable key={session.roomId} session={session}/>:<Lobby session={session}/>;
}
createRoot(document.getElementById("root")!).render(<App/>);
