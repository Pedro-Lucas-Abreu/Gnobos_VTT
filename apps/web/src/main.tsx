import {damageColor} from "./core/spell-sound.ts";
import {ABILITY_IDS,ABILITY_NAMES,type AbilityId,spellArea,spellHit} from "@gnobos/protocol";
import {areaOn,caughtIn} from "./core/area.ts";
import {topSlot} from "../../../packages/rules/src/progression/derive.ts";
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
import {POI_SAVE,SPELL_CAST,DOOR_TOGGLE,FOG_PAINT} from "@gnobos/protocol";
import {Compendium} from "./features/rules/Compendium.tsx";
import {CLASSES,type SpellClass} from "../../../packages/rules/src/spells.ts";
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

function LiveTable({session}:{session:TableSession}){
  const [screen,setScreen]=useState<"table"|"character"|"grimoire"|"compendium"|"points"|"dice"|"sheet"|"inventory"|"journal"|"album"|"places">("table");
  const [appearanceError,setAppearanceError]=useState(""),[casting,setCasting]=useState<Spell|null>(null),[aim,setAim]=useState<{x:number;y:number}|null>(null),[slot,setSlot]=useState(0),[hexed,setHexed]=useState<AbilityId>("str");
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
    <button className="subtle prepare-button" onClick={()=>setScreen("grimoire")}><Icon name="wand"/>Grimório</button>
    <button className="subtle prepare-button" onClick={()=>setScreen("compendium")}><Icon name="compendium"/>Compêndio</button>
    <button className="subtle prepare-button" onClick={()=>setScreen("dice")}><Icon name="die"/>Dados</button></>;
  const area=casting?spellArea(casting.area||(casting.resolution.damage||casting.resolution.ability||casting.source.kind!=="srd"?casting.description:""),/^(self|pessoal|você)/i.test(casting.range)):undefined;
  const caster=session.view?.players[session.ownId];
  // Slots the caster may choose: up to the highest their sheet has, or any level without one.
  const sheet=session.features.sheet,top=sheet?.classId?topSlot(sheet):9;
  const slots=casting?.level?Array.from({length:Math.max(0,top-casting.level+1)},(_,i)=>casting.level+i):[];
  const preview=area&&aim&&caster?areaOn(session.published.scene.grid,area,caster,aim):undefined;
  const caught=preview?caughtIn(session.published.scene.grid,preview,session.combat?.fighters??[]).map(f=>f.name):[];
  function castAt(cell:{x:number;y:number}){
    const {width,height}=session.published.scene.grid;
    if(!casting||cell.x<0||cell.y<0||cell.x>=width||cell.y>=height)return;
    // An area is shown first; a second tap on the same square casts it.
    if(area&&(aim?.x!==cell.x||aim.y!==cell.y)){setAim(cell);return;}
    const hit=area&&spellHit(casting.resolution,casting.description);
    session.features.send(SPELL_CAST,{name:casting.aliases[0]??casting.name,level:casting.level,visual:casting.visual.kind,color:damageColor(casting.visual.color,casting.resolution.damage),x:cell.x,y:cell.y,...(area?{area}:{}),...(hit?{hit}:{}),...(slot>casting.level?{slot}:{}),...(casting.id==="srd-2024:hex"?{ability:hexed}:{})});
    setCasting(null);setAim(null);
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
  </main>:<TableShell jukebox={jukebox} onPlace={tool=>{setTool(null);setCasting(null);setPlacing(tool);}} session={session} scene={session.published.scene} onCell={placingPoint?placePointAt:placing?placeAt:casting?castAt:tool?useTool:undefined} preview={preview} banner={placingPoint?<div className="casting">Toque no mapa onde fica o ponto. <button className="subtle" onClick={()=>setPlacingPoint(false)}>Cancelar</button></div>:placing?<div className="casting">Toque no mapa para {placing.kind==="add"?"colocar":"mover"} {placing.name}. <button className="subtle" onClick={()=>setPlacing(null)}>Cancelar</button></div>:casting?<div className="casting">{preview?"Toque de novo na mesma casa para conjurar":"Toque no mapa para mirar"} {casting.aliases[0]??casting.name}. {slots.length>1&&<label>Espaço <select aria-label="Nível do espaço" value={slot||casting.level} onChange={e=>setSlot(Number(e.target.value))}>{slots.map(n=><option key={n} value={n}>nível {n}</option>)}</select></label>} {casting.id==="srd-2024:hex"&&<label>Desvantagem em <select aria-label="Atributo prejudicado" value={hexed} onChange={e=>setHexed(e.target.value as AbilityId)}>{ABILITY_IDS.map(a=><option key={a} value={a}>{ABILITY_NAMES[a]}</option>)}</select></label>} {preview&&<span data-testid="caught">Na área: {caught.join(", ")||"ninguém à vista"}.</span>} <button className="subtle" onClick={()=>{setCasting(null);setAim(null);}}>Cancelar</button></div>:tool&&<div className="casting">{TOOL_HINTS[tool]} <button className="subtle" onClick={()=>setTool(null)}>Concluir</button></div>}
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
    <Compendium table={{feats:session.features.custom.feats,gm:session.gm,error:session.features.customError,
      save:feat=>session.send(CUSTOM_OP,{op:"feat:save",feat}),remove:id=>session.send(CUSTOM_OP,{op:"feat:remove",id})}}/>
  </main>;
  const build=session.combat?.fighters.find(f=>f.id===session.combat?.you)?.build;
  const classId=build?.classId??session.features.sheet?.classId;
  const myClass=classId&&classId in CLASSES?classId as SpellClass:undefined;
  if(screen==="grimoire")return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={()=>setScreen("table")}>Voltar à mesa</button>
      <span>Conjurar mostra o efeito na mesa. Dano e recursos ficam com o mestre.</span></div>
    <SpellCatalog table={{spells:session.features.custom.spells,gm:session.gm,error:session.features.customError,
      save:spells=>session.send(CUSTOM_OP,{op:"spells:save",spells}),remove:id=>session.send(CUSTOM_OP,{op:"spell:remove",id})}} initialClass={myClass} onCast={spell=>{setAim(null);setSlot(0);setCasting(spell);setScreen("table");}}/>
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
