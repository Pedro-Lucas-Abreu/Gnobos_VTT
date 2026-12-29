import {neighbors} from "../../../../../packages/world/src/hex.ts";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent} from "react";
import {effectiveGrid,paintFog,canToggleDoor,MAX_DOORS,sameCell,type Door,type FogMode} from "../../../../../packages/world/src/maps/scene-controls.ts";
import {blocksSight,canWalk,type Cell,type Grid} from "@gnobos/world/terrain";
import {createDemoMap,createRasterMap,firstWalkable,MAX_DOCUMENT_CHARS,pixelToCell,realign,restoreMap,serializeMap,type MapDocumentV1,type GridAlignment} from "../../../../../packages/world/src/maps/document.ts";
import {BRUSH_SIZES,MAX_POLYGON_POINTS,commit,strokeCells,editCells,editPolygon,editWholeLayer,history,redo,testPath,undo,type BrushSize,type History,type Layer,type Tool} from "../../../../../packages/world/src/maps/editor.ts";
import {computeIllumination,DEFAULT_LIGHTING,MAX_LIGHTS,validateLighting,type LightingConfig} from "../../../../../packages/world/src/maps/lighting.ts";
import {computePartyVision,partyPerspective,updatePartyMemory,type PartyObserver} from "../../../../../packages/world/src/maps/party-vision.ts";
import {LightingPanel} from "./LightingPanel.tsx";
import {importUvtt} from "../../../../../packages/world/src/maps/uvtt.ts";
import {alignmentFromAnchors} from "../../../../../packages/world/src/maps/alignment.ts";
import {decodeMapImage,importRaster} from "./image.ts";
import {drawMap} from "./draw.ts";
import {GeneratorDialog} from "./GeneratorDialog.tsx";
import "./maps.css";

const TOOLS:{id:Tool;symbol:string;label:string;hint:string}[]=[
 {id:"brush",symbol:"▧",label:"Pincel",hint:"Arraste para pintar a área escolhida."},
 {id:"rectangle",symbol:"▭",label:"Retângulo",hint:"Arraste do primeiro ao último quadrado."},
 {id:"polygon",symbol:"⬠",label:"Polígono",hint:"Clique nos vértices do contorno. Clique em Aplicar polígono ou no primeiro ponto para fechar."},
 {id:"fill",symbol:"◩",label:"Preencher",hint:"Clique para preencher uma região conectada."},
 {id:"erase",symbol:"◇",label:"Borracha",hint:"Arraste para liberar a camada selecionada."},
 {id:"spawn",symbol:"◎",label:"Entrada",hint:"Clique numa célula livre para colocar a entrada."},
 {id:"test",symbol:"▶",label:"Testar",hint:"Clique em um destino livre para caminhar."},
 {id:"light",symbol:"☀",label:"Luzes",hint:"Clique no piso para criar ou selecionar uma fonte de luz."},
 {id:"fog",symbol:"▨",label:"Neblina",hint:"Arraste para ocultar, revelar ou devolver ao modo automático."},
 {id:"door",symbol:"▥",label:"Portas",hint:"Clique em uma célula para criar ou selecionar uma porta."},
 {id:"pan",symbol:"✥",label:"Mover mapa",hint:"Arraste o mapa para navegar sem alterar colisões."}
];
const NO_DOORS:readonly Door[]=[];
type Stroke={base:MapDocumentV1;draft:MapDocumentV1;first:Cell;last:Cell;pointer:number;tool:"brush"|"rectangle"|"erase"|"fog";layer:Layer;clear:boolean;size:BrushSize;fogMode?:FogMode};
export type MapEditorProps={initialDocument?:MapDocumentV1;onDocumentChange?:(doc:MapDocumentV1)=>void;libraryControl?:{open:()=>void;count:number;status:string}};
export function MapEditor({initialDocument,onDocumentChange,libraryControl}:MapEditorProps){
 const [state,setState]=useState<History>(()=>history(initialDocument??createDemoMap()));
 const [draft,setDraft]=useState<MapDocumentV1|null>(null),doc=draft??state.present;
 const [tool,setTool]=useState<Tool>("brush"),[layer,setLayer]=useState<Layer>(3),[clear,setClear]=useState(false);
 const [brushSize,setBrushSize]=useState<BrushSize>(1),[vertices,setVertices]=useState<Cell[]>([]);
 const [visionPreview,setVisionPreview]=useState(false),[showLights,setShowLights]=useState(true),[selectedLight,setSelectedLight]=useState<string>("");
 const [fogMode,setFogMode]=useState<FogMode>(1),[selectedDoor,setSelectedDoor]=useState("");
 const [previewDoors,setPreviewDoors]=useState<readonly Door[]|null>(null);
 const doors=visionPreview?(previewDoors??doc.doors??NO_DOORS):doc.doors??NO_DOORS;
 const grid=useMemo(()=>effectiveGrid(doc.grid,doors),[doc.grid,doors]);
 const [sight,setSight]=useState(12),[darkvision,setDarkvision]=useState(0),[torch,setTorch]=useState(6);
 const exploredRef=useRef<{grid:Grid;memory:Map<string,Uint8Array>}|null>(null),[memoryRevision,setMemoryRevision]=useState(0);
 const [activeObserver,setActiveObserver]=useState("a"),[companion,setCompanion]=useState<PartyObserver|null>(null),[sharedVision,setSharedVision]=useState(false);
 const [phase,setPhase]=useState(0);
 const [visionCounts,setVisionCounts]=useState({visible:0,explored:0});
 const lighting=doc.lighting??DEFAULT_LIGHTING;
 const staticLight=useMemo(()=>tool==="light"||visionPreview?computeIllumination(grid,lighting):null,[grid,lighting,tool,visionPreview]);
 useEffect(()=>{
   if(!((visionPreview&&(torch>0||(companion?.torch??0)>0))||((visionPreview||tool==="light")&&showLights&&lighting.lights.some(l=>l.enabled&&l.flicker))))return;
   if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
   const timer=window.setInterval(()=>setPhase(n=>(n+1)%10000),180);
   return()=>clearInterval(timer);
 },[visionPreview,torch,companion?.torch,tool,showLights,lighting]);
 const [maskOpacity,setMaskOpacity]=useState(.35);
 const [showGrid,setShowGrid]=useState(true),[showMovement,setShowMovement]=useState(true),[showSight,setShowSight]=useState(true);
 const [zoom,setZoom]=useState(1),[hover,setHover]=useState<Cell|null>(null),[status,setStatus]=useState("Selecione uma ferramenta e edite a grade.");
 const [calibrating,setCalibrating]=useState(false),[anchor,setAnchor]=useState<{x:number;y:number}|null>(null);
 const [alignment,setAlignment]=useState<GridAlignment>(doc.alignment),[avatar,setAvatar]=useState<Cell|null>(doc.spawn),[path,setPath]=useState<Cell[]>([]);
 const frames=useMemo(()=>visionPreview&&staticLight&&avatar?computePartyVision(grid,staticLight,[{id:activeObserver,cell:avatar,sight,darkvision,torch},...(companion?[companion]:[])],doc.fog):null,[visionPreview,staticLight,grid,avatar,sight,darkvision,torch,activeObserver,companion,doc.fog]);
 const observerVision=frames?.get(activeObserver);
 const vision=useMemo(()=>frames?partyPerspective(frames,new Map(),sharedVision&&companion?[activeObserver,companion.id]:[activeObserver]).field:null,[frames,sharedVision,companion,activeObserver]);
 const [bitmap,setBitmap]=useState<HTMLImageElement|null>(null),[busy,setBusy]=useState(false),[showGenerator,setShowGenerator]=useState(false);
 const canvas=useRef<HTMLCanvasElement>(null),viewport=useRef<HTMLDivElement>(null),imageInput=useRef<HTMLInputElement>(null),jsonInput=useRef<HTMLInputElement>(null),uvttInput=useRef<HTMLInputElement>(null);
 const pan=useRef<{pointer:number;x:number;y:number;left:number;top:number}|null>(null);
 const zoomAnchor=useRef<{x:number;y:number;u:number;v:number}|null>(null),zoomValue=useRef(zoom);
 zoomValue.current=zoom;
 const stroke=useRef<Stroke|null>(null),actual=useRef(state),position=useRef(avatar),route=useRef<Cell[]>([]),saved=useRef(state.present);
 actual.current=state;position.current=avatar;
 const stopRoute=()=>{route.current=[];setPath([]);};
 function apply(next:MapDocumentV1){setState(old=>commit(old,next));}
 function replace(next:MapDocumentV1){if(actual.current.present!==saved.current&&!window.confirm("Substituir o mapa atual? As alterações não exportadas serão perdidas."))return false;stroke.current=null;setDraft(null);setVertices([]);setVisionPreview(false);setSelectedLight("");setSelectedDoor("");setPreviewDoors(null);setCompanion(null);setActiveObserver("a");setSharedVision(false);exploredRef.current=null;setCalibrating(false);setAnchor(null);stopRoute();saved.current=next;setState(history(next));setStatus("Mapa carregado.");return true;}
 function chooseTool(next:Tool){if(stroke.current||pan.current)return;setVisionPreview(false);setVertices([]);setCalibrating(false);setAnchor(null);setTool(next);stopRoute();setStatus(TOOLS.find(t=>t.id===next)!.hint);if(next==="test"){setAvatar(doc.spawn??firstWalkable(grid));position.current=doc.spawn??firstWalkable(grid);}}
 function toggleVision(){
   if(visionPreview){if(activeObserver==="b"&&companion){setSight(companion.sight);setDarkvision(companion.darkvision);setTorch(companion.torch);}setVisionPreview(false);setTool("test");stopRoute();setStatus("Prévia do jogador encerrada.");return;}
   chooseTool("test");setPreviewDoors(doc.doors??NO_DOORS);setCompanion(null);setActiveObserver("a");setSharedVision(false);setVisionPreview(true);setStatus("Visão local do jogador: clique em uma célula visível para explorar.");
 }
 function forgetExploration(){
   if(exploredRef.current){
     if(sharedVision)exploredRef.current.memory.clear();
     else exploredRef.current.memory.delete(activeObserver);
   }
   setMemoryRevision(n=>n+1);
 }
 function addCompanion(){
   const from=position.current;if(!from)return;
   const neighbor=neighbors(grid.hex,from).find(c=>canWalk(grid,c));
   if(!neighbor){setStatus("Não há uma célula livre adjacente.");return;}
   setCompanion({id:"b",cell:neighbor,sight:12,darkvision:0,torch:0});
   setStatus("Segundo personagem adicionado à prévia.");
 }
 function switchObserver(){
   const from=position.current;if(!from||!companion)return;
   stopRoute();
   setCompanion({id:activeObserver,cell:from,sight,darkvision,torch});
   setActiveObserver(companion.id);position.current=companion.cell;setAvatar(companion.cell);
   setSight(companion.sight);setDarkvision(companion.darkvision);setTorch(companion.torch);
   setStatus("Controlando aventureiro "+(companion.id==="a"?"1":"2")+".");
 }
 function editLighting(config:LightingConfig){
   try{const current=actual.current.present;const safe=validateLighting(config,current.grid);apply({...current,lighting:safe});}
   catch(e){setStatus((e as Error).message);}
 }
 function lightAt(cell:Cell){
   const existing=lighting.lights.find(l=>l.cell.x===cell.x&&l.cell.y===cell.y);
   if(existing){setSelectedLight(existing.id);setStatus("Fonte selecionada.");return;}
   if(blocksSight(grid,cell)){setStatus("Coloque a fonte em uma célula que permita visão.");return;}
   if(lighting.lights.length>=MAX_LIGHTS){setStatus("Limite de 32 fontes por mapa.");return;}
   const id=crypto.randomUUID();
   editLighting({...lighting,lights:[...lighting.lights,{id,cell,radius:6,color:"#ffc47c",enabled:true}]});setSelectedLight(id);setStatus("Fonte de luz adicionada.");
 }
 function editDoors(next:readonly Door[]){
   const current=actual.current.present,effective=effectiveGrid(current.grid,next);
   apply({...current,doors:next,spawn:current.spawn&&canWalk(effective,current.spawn)?current.spawn:firstWalkable(effective)});
 }
 function doorAt(cell:Cell){
   const existing=doors.find(d=>sameCell(d.cell,cell));
   if(existing){setSelectedDoor(existing.id);return;}
   if(doors.length>=MAX_DOORS){setStatus("Limite de 256 portas.");return;}
   if(doc.spawn&&sameCell(doc.spawn,cell)){setStatus("Mova a entrada antes de criar uma porta aqui.");return;}
   const id=crypto.randomUUID();editDoors([...doors,{id,cell,axis:"horizontal",open:false}]);setSelectedDoor(id);setStatus("Porta adicionada.");
 }
 function fogStroke(base:MapDocumentV1,a:Cell,b:Cell,mode:FogMode,size:BrushSize){
   return {...base,fog:paintFog(base.grid,base.fog,strokeCells(a,b,size,base.grid.hex),mode)};
 }
 function setAllFog(mode:FogMode){
   if(!window.confirm("Aplicar neblina a todo o mapa? Você pode desfazer."))return;
   apply({...state.present,fog:{schemaVersion:1,cells:Array<FogMode>(doc.grid.cells.length).fill(mode)}});
 }
 function fit(){if(viewport.current){zoomAnchor.current=null;setZoom(Math.max(.1,Math.min(1,(viewport.current.clientWidth-40)/doc.image.width,(viewport.current.clientHeight-40)/doc.image.height)));viewport.current.scrollLeft=0;viewport.current.scrollTop=0;}}
 function zoomAt(factor:number,x?:number,y?:number){
   if(stroke.current||pan.current)return;
   const el=canvas.current,view=viewport.current;if(!el||!view)return;
   const r=el.getBoundingClientRect(),vr=view.getBoundingClientRect(),px=x??(vr.left+vr.width/2),py=y??(vr.top+vr.height/2);
   const next=Math.max(.1,Math.min(4,zoomValue.current*factor));
   if(next===zoomValue.current)return;
   zoomAnchor.current={x:px,y:py,u:(px-r.left)/r.width,v:(py-r.top)/r.height};zoomValue.current=next;setZoom(next);
 }
 useLayoutEffect(()=>{
   const anchor=zoomAnchor.current,el=canvas.current,view=viewport.current;
   if(!anchor||!el||!view)return;
   const r=el.getBoundingClientRect();view.scrollLeft+=r.left+r.width*anchor.u-anchor.x;view.scrollTop+=r.top+r.height*anchor.v-anchor.y;zoomAnchor.current=null;
 },[zoom]);
 useEffect(()=>{
   const view=viewport.current;if(!view)return;
   function wheel(e:WheelEvent){if(e.deltaY===0)return;e.preventDefault();zoomAt(e.deltaY<0?1.18:1/1.18,e.clientX,e.clientY);}
   view.addEventListener("wheel",wheel,{passive:false});return()=>view.removeEventListener("wheel",wheel);
 },[]);
 function applyPolygon(){
   try{apply(editPolygon(actual.current.present,layer,vertices,clear));setVertices([]);setStatus(clear?"Área jogável liberada.":"Área bloqueada.");}
   catch(e){setStatus((e as Error).message);}
 }
 function editAll(mode:"block"|"clear"|"invert"){
   if(stroke.current||busy||calibrating)return;
   const label=mode==="block"?"Bloquear":mode==="clear"?"Liberar":"Inverter";
   if(!window.confirm(label+" toda a camada selecionada? Você pode desfazer."))return;
   setVisionPreview(false);setVertices([]);stopRoute();apply(editWholeLayer(actual.current.present,layer,mode));
   if(mode==="block"){setClear(true);setTool("rectangle");setStatus("Camada bloqueada. Arraste para liberar salas e corredores.");}
   else setStatus(mode==="invert"?"Camada invertida.":"Camada liberada.");
 }
 useEffect(()=>{setAlignment(state.present.alignment);stopRoute();setAvatar(state.present.spawn??firstWalkable(effectiveGrid(state.present.grid,state.present.doors??NO_DOORS)));onDocumentChange?.(state.present);},[state.present]);
 useEffect(()=>{if(exploredRef.current?.grid!==doc.grid)exploredRef.current=null;},[doc.grid]);
 useEffect(()=>{let cancelled=false;setBitmap(null);if(doc.image.kind==="raster")decodeMapImage(doc.image.dataUrl).then(img=>{if(!cancelled){if(img.naturalWidth!==doc.image.width||img.naturalHeight!==doc.image.height)setStatus("Dimensões da imagem incompatíveis.");else setBitmap(img);}}).catch(()=>{if(!cancelled)setStatus("Imagem inválida.");});return()=>{cancelled=true;};},[doc.image]);
 useEffect(()=>{fit();},[doc.image.width,doc.image.height]);
 useEffect(()=>{if(canvas.current){
   let overlay:Parameters<typeof drawMap>[14]=undefined;
   if(visionPreview&&staticLight){
     // If no valid spawn exists, the player preview is entirely hidden.
     const frame=vision??{visible:new Uint8Array(doc.grid.cells.length),illumination:staticLight,brightness:new Uint8Array(doc.grid.cells.length)};
     const previous=exploredRef.current?.grid===doc.grid?exploredRef.current.memory:new Map<string,Uint8Array>();
     const memory=frames?updatePartyMemory(frames,previous,lighting.remember,doc.fog):new Map<string,Uint8Array>();
     exploredRef.current={grid:doc.grid,memory};
     const explored=frames?partyPerspective(frames,memory,sharedVision&&companion?[activeObserver,companion.id]:[activeObserver]).memory:new Uint8Array(doc.grid.cells.length);
     const visibleCount=frame.visible.reduce((a,b)=>a+b,0),exploredCount=explored.reduce((a,b)=>a+b,0);
     setVisionCounts(old=>old.visible===visibleCount&&old.explored===exploredCount?old:{visible:visibleCount,explored:exploredCount});
     overlay={field:frame.illumination,player:{vision:frame,explored},phase};
   }else if(tool==="light"&&staticLight){
     overlay={field:showLights?staticLight:{levels:new Uint8Array(doc.grid.cells.length).fill(255),colors:new Uint32Array(doc.grid.cells.length).fill(0xffffff)},selected:selectedLight,phase};
   }
   drawMap(canvas.current,{...doc,grid,doors},bitmap,showGrid&&!calibrating,showMovement&&!calibrating&&tool!=="light",showSight&&!calibrating&&tool!=="light",calibrating?null:avatar,path,calibrating?null:hover,tool==="test"||visionPreview||calibrating,tool==="brush"||tool==="erase"||tool==="fog"?brushSize:1,vertices,clear,maskOpacity,overlay,tool==="fog"&&!visionPreview,selectedDoor,visionPreview?companion:undefined);
   if(calibrating&&anchor){const ctx=canvas.current.getContext("2d")!;ctx.strokeStyle="#ffce76";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(anchor.x-10,anchor.y);ctx.lineTo(anchor.x+10,anchor.y);ctx.moveTo(anchor.x,anchor.y-10);ctx.lineTo(anchor.x,anchor.y+10);ctx.stroke();}
 }},[doc,bitmap,showGrid,showMovement,showSight,avatar,path,hover,tool,calibrating,anchor,brushSize,vertices,clear,maskOpacity,visionPreview,vision,staticLight,lighting,selectedLight,showLights,memoryRevision,grid,doors,selectedDoor,phase,frames,companion,sharedVision,activeObserver]);
 useEffect(()=>{if(tool!=="test")return;const timer=window.setInterval(()=>{
   const next=route.current.shift();if(!next)return;if(!canWalk(grid,next)){stopRoute();return;}position.current=next;setAvatar(next);setPath([...route.current]);if(!route.current.length)setStatus("Destino alcançado.");
 },105);return()=>clearInterval(timer);},[tool,grid]);
 function pixel(e:PointerEvent<HTMLCanvasElement>){const rect=e.currentTarget.getBoundingClientRect();return {x:(e.clientX-rect.left)*doc.image.width/rect.width,y:(e.clientY-rect.top)*doc.image.height/rect.height};}
 function point(e:PointerEvent<HTMLCanvasElement>){const p=pixel(e);return pixelToCell(doc,p.x,p.y);}
 function calibrate(e:PointerEvent<HTMLCanvasElement>){
  const p=pixel(e);
  if(!anchor){setAnchor(p);setStatus("Agora clique no cruzamento imediatamente vizinho, na mesma linha ou coluna.");return;}
  try{
    const next=realign(state.present,alignmentFromAnchors(doc.image,anchor,p));
    if(next!==state.present&&(state.present.grid.cells.some(c=>c!==0)||!!state.present.lighting?.lights.length||!!state.present.doors?.length||!!state.present.fog)&&!window.confirm("Realinhar a grade reinicia colisões, luzes, portas e neblina. Continuar?")){setCalibrating(false);setAnchor(null);setStatus("Alinhamento cancelado.");return;}
    apply(next);setCalibrating(false);setAnchor(null);setStatus("Grade alinhada visualmente. Use Desfazer para recuperar as colisões anteriores.");
  }catch(e){setStatus((e as Error).message);}
 }
 function down(e:PointerEvent<HTMLCanvasElement>){
  if(busy||stroke.current||pan.current)return;
  if((tool==="pan"&&e.button===0)||e.button===1){
   const v=viewport.current;if(!v)return;
   e.preventDefault();pan.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,left:v.scrollLeft,top:v.scrollTop};e.currentTarget.setPointerCapture(e.pointerId);return;
  }
  if(e.button!==0)return;if(calibrating){calibrate(e);return;}const cell=point(e);if(!cell)return;
  if(tool==="polygon"){
   if(vertices.length>=3&&cell.x===vertices[0]?.x&&cell.y===vertices[0]?.y){applyPolygon();return;}
   if(vertices.some(p=>p.x===cell.x&&p.y===cell.y)){setStatus("Escolha outro ponto ou feche no primeiro vértice.");return;}
   if(vertices.length>=MAX_POLYGON_POINTS){setStatus("Limite de 64 pontos. Aplique ou cancele o contorno.");return;}
   setVertices(old=>[...old,cell]);setStatus("Vértice "+(vertices.length+1)+". Continue ou aplique o polígono.");return;
  }
  if(tool==="pan")return;
  if(tool==="light"){lightAt(cell);return;}
  if(tool==="door"){doorAt(cell);return;}
  if(tool==="fog"){const base=actual.current.present,next=fogStroke(base,cell,cell,fogMode,brushSize);stroke.current={base,draft:next,first:cell,last:cell,pointer:e.pointerId,tool,layer,clear,size:brushSize,fogMode};setDraft(next);e.currentTarget.setPointerCapture(e.pointerId);return;}
  if(tool==="test"){
   const from=position.current;if(!from){setStatus("Defina uma entrada em uma célula livre.");return;}
   if(visionPreview&&!vision?.visible[cell.y*doc.grid.width+cell.x]){stopRoute();setStatus("Destino fora da visão. Explore uma célula visível.");return;}
   const door=doors.find(d=>sameCell(d.cell,cell));
   if(visionPreview&&door&&observerVision&&canToggleDoor(door,from,observerVision.visible,grid)){
     if(door.open&&companion&&sameCell(companion.cell,door.cell)){setStatus("Outro aventureiro ocupa a porta.");return;}
     stopRoute();setPreviewDoors(doors.map(d=>d.id===door.id?{...d,open:!d.open}:d));setStatus(door.open?"Porta fechada.":"Porta aberta.");return;
   }
   const next=testPath({...doc,doors},from,cell);if(!next){stopRoute();setStatus("Destino bloqueado ou inacessível.");return;}
   route.current=[...next];setPath([...next]);setStatus(next.length?`Rota: ${next.length} passos.`:"Você já está nesse ponto.");return;
  }
  if(tool==="spawn"){if(!canWalk(grid,cell)){setStatus("A entrada precisa estar numa célula livre.");return;}apply({...doc,spawn:cell});setStatus("Entrada definida.");return;}
  if(tool==="fill"){apply(editCells(doc,tool,layer,cell,cell,clear));setStatus(clear?"Região liberada.":"Região preenchida.");return;}
  const base=actual.current.present;
  const next=editCells(base,tool,layer,cell,cell,clear,brushSize);
  stroke.current={base,draft:next,first:cell,last:cell,pointer:e.pointerId,tool,layer,clear,size:brushSize};setDraft(next);e.currentTarget.setPointerCapture(e.pointerId);
 }
 function move(e:PointerEvent<HTMLCanvasElement>){
  const p=pan.current;
  if(p&&p.pointer===e.pointerId){const v=viewport.current;if(v){v.scrollLeft=p.left-(e.clientX-p.x);v.scrollTop=p.top-(e.clientY-p.y);}return;}
  const cell=point(e);setHover(cell??null);const active=stroke.current;if(!active||!cell||active.pointer!==e.pointerId)return;
  if(cell.x===active.last.x&&cell.y===active.last.y)return;
  active.draft=active.tool==="fog"?fogStroke(active.draft,active.last,cell,active.fogMode??1,active.size):active.tool==="rectangle"?editCells(active.base,active.tool,active.layer,active.first,cell,active.clear):editCells(active.draft,active.tool,active.layer,active.last,cell,active.clear,active.size);
  active.last=cell;setDraft(active.draft);
 }
 function finish(e:PointerEvent<HTMLCanvasElement>,cancel=false){
  if(pan.current?.pointer===e.pointerId){pan.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);return;}
  const active=stroke.current;if(!active||active.pointer!==e.pointerId)return;
  stroke.current=null;setDraft(null);if(!cancel){apply(active.draft);setStatus(active.tool==="fog"?"Neblina atualizada.":"Colisão atualizada.");}
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 }
 function setShape(hex:boolean){
  if(hex===!!doc.grid.hex||draft)return;
  try{
    const next=realign(state.present,state.present.alignment,hex);
    if((state.present.grid.cells.some(c=>c!==0)||state.present.lighting?.lights.length||state.present.doors?.length||state.present.fog)&&!window.confirm("Trocar o formato da grade reinicia paredes, luzes, portas e neblina. Continuar?"))return;
    setVertices([]);setVisionPreview(false);setSelectedLight("");setCalibrating(false);setAnchor(null);apply(next);setStatus(hex?"Grade hexagonal.":"Grade quadrada.");
  }catch(e){setStatus((e as Error).message);}
 }
 function applyAlignment(){
  try{setVertices([]);const next=realign(state.present,alignment);if(next!==state.present){if((state.present.lighting?.lights.length||state.present.doors?.length||state.present.fog)&&!window.confirm("Realinhar a grade remove luzes, portas e neblina. Continuar?"))return;setVisionPreview(false);setSelectedLight("");apply(next);setStatus("Grade realinhada. As colisões foram reiniciadas; use Desfazer para recuperar.");}else setStatus("A grade já está alinhada.");}
  catch(e){setStatus((e as Error).message);}
 }
 async function loadImage(file:File|undefined){
  if(!file||busy)return;setBusy(true);
  try{const {image}=await importRaster(file);replace(createRasterMap(crypto.randomUUID(),file.name.replace(/\.[^.]+$/,"").slice(0,120)||"Mapa",image));}
  catch(e){setStatus((e as Error).message||"Não foi possível importar.");}finally{setBusy(false);}
 }
 async function loadJson(file:File|undefined){
  if(!file||busy)return;setBusy(true);
  try{if(file.size>MAX_DOCUMENT_CHARS)throw new Error("Arquivo de mapa maior que 12 MiB.");const next=restoreMap(await file.text());if(next.image.kind==="raster"){const img=await decodeMapImage(next.image.dataUrl);if(img.naturalWidth!==next.image.width||img.naturalHeight!==next.image.height)throw new Error("Dimensões declaradas não correspondem à imagem.");}replace(next);}
  catch(e){setStatus((e as Error).message||"Não foi possível abrir o mapa.");}finally{setBusy(false);}
 }
 async function loadUvtt(file:File|undefined){
  if(!file||busy)return;setBusy(true);
  try{
   if(file.size>MAX_DOCUMENT_CHARS)throw new Error("Arquivo Universal VTT maior que 12 MiB.");
   const {document:next,report}=importUvtt(await file.text(),crypto.randomUUID(),file.name.replace(/\.[^.]+$/,"").slice(0,120)||"Mapa UVTT");
   if(next.image.kind!=="raster")throw new Error("Imagem Universal VTT inválida.");
   const bitmap=await decodeMapImage(next.image.dataUrl);
   if(bitmap.naturalWidth!==next.image.width||bitmap.naturalHeight!==next.image.height)throw new Error("Dimensões declaradas não correspondem à imagem Universal VTT.");
   if(replace(next)){setShowGrid(true);setShowMovement(true);setShowSight(true);setTool("brush");setStatus(`UVTT importado: ${report.segments} segmentos, ${report.closedPortals} portas fechadas. Revise as células (paredes aproximadas); portas abertas não pintadas.${report.ignoredLights?" Luzes não importadas.":""}`);}
  }catch(e){setStatus((e as Error).message||"Não foi possível importar Universal VTT.");}finally{setBusy(false);}
 }
 function loadDropped(file:File|undefined){if(!file)return;if(/\.(uvtt|dd2vtt|df2vtt)$/i.test(file.name))void loadUvtt(file);else if(file.name.toLowerCase().endsWith(".json")||file.type==="application/json")void loadJson(file);else void loadImage(file);}
 function save(){
  try{const blob=new Blob([serializeMap(state.present)],{type:"application/json"}),url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`${state.present.id.replace(/[^a-zA-Z0-9_-]/g,"-")}.gnobos-map.json`;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);saved.current=state.present;setStatus("Projeto exportado.");}
  catch(e){setStatus((e as Error).message);}
 }
 const moveCount=grid.cells.filter(n=>n&1).length,sightCount=grid.cells.filter(n=>n&2).length;
 const currentDoor=doors.find(d=>d.id===selectedDoor);
 return <div className="map-editor" onDragOver={e=>{if(e.dataTransfer.types.includes("Files"))e.preventDefault();}} onDrop={e=>{if(e.dataTransfer.files.length){e.preventDefault();if(visionPreview)return;loadDropped(e.dataTransfer.files[0]);}}} onPaste={e=>{const file=Array.from(e.clipboardData.files).find(f=>f.type.startsWith("image/"));if(file){e.preventDefault();if(!visionPreview)void loadImage(file);}}}>
  <header className="map-top"><div className="map-brand"><span>✦</span> GNOBOS <small>VTT</small></div><div className="map-heading"><small>Preparação de cena</small><strong>{visionPreview?"Visão de exploração":"Editor de mapas"}</strong></div>{!visionPreview&&<div className="map-top-actions">{libraryControl&&<button className="map-library-trigger" disabled={busy||!!draft} onClick={libraryControl.open}>Cenas ({libraryControl.count})<small data-testid="library-save-status">{libraryControl.status}</small></button>}<button className="map-generate-button" onClick={()=>setShowGenerator(true)} disabled={busy||!!draft}>Gerar mapa</button><button onClick={()=>replace(createDemoMap())} disabled={busy||!!draft}>Mapa de exemplo</button><button onClick={()=>imageInput.current?.click()} disabled={busy||!!draft}>Importar imagem</button><button onClick={()=>uvttInput.current?.click()} disabled={busy||!!draft}>Importar UVTT</button><button onClick={()=>jsonInput.current?.click()} disabled={busy||!!draft}>Abrir projeto</button><button className="map-primary" onClick={save} disabled={busy||!!draft}>Salvar projeto</button></div>}
   <input ref={imageInput} data-testid="map-image-input" type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{void loadImage(e.target.files?.[0]);e.target.value="";}}/>
   <input ref={uvttInput} data-testid="map-uvtt-input" type="file" accept=".uvtt,.dd2vtt,.df2vtt" hidden onChange={e=>{void loadUvtt(e.target.files?.[0]);e.target.value="";}}/>
   <input ref={jsonInput} data-testid="map-json-input" type="file" accept=".json,application/json" hidden onChange={e=>{void loadJson(e.target.files?.[0]);e.target.value="";}}/>
  </header>
  <div className={visionPreview?"map-layout map-layout-preview":"map-layout"}>
   <aside className="map-left">
    <h2>{visionPreview?"Exploração":"Ferramentas"}</h2>
    {visionPreview?<div className="map-preview-tools" role="group" aria-label="Ferramentas de exploração"><button aria-pressed={tool==="test"} onClick={()=>{setTool("test");stopRoute();setStatus("Clique em uma célula visível para caminhar; clique em uma porta adjacente para abrir ou fechar.");}}>Explorar</button><button aria-pressed={tool==="pan"} onClick={()=>{setTool("pan");stopRoute();setStatus("Arraste o mapa para navegar.");}}>Mover mapa</button></div>:<div className="map-tools">{TOOLS.map(t=><button key={t.id} data-testid={`tool-${t.id}`} aria-pressed={tool===t.id} onClick={()=>chooseTool(t.id)} title={t.hint}><span>{t.symbol}</span>{t.label}</button>)}</div>}
    {visionPreview&&<section className="map-light-panel" aria-label="Grupo de teste"><h3>Grupo de teste</h3><p className="map-help">Controlando <strong data-testid="active-observer">Aventureiro {activeObserver==="a"?1:2}</strong></p>{companion?<><button onClick={switchObserver}>Alternar personagem</button><label className="map-check"><input type="checkbox" checked={sharedVision} onChange={e=>{setSharedVision(e.target.checked);stopRoute();}}/> Compartilhar visão do grupo</label><small>{sharedVision?"Visão conjunta":"Visão individual"} · memórias independentes</small></>:<button onClick={addCompanion} disabled={!avatar}>Adicionar segundo personagem</button>}</section>}
    {(tool==="light"||visionPreview)?<LightingPanel config={lighting} selected={lighting.lights.find(l=>l.id===selectedLight)} preview={visionPreview} showLights={showLights} sight={sight} darkvision={darkvision} torch={torch} onSight={setSight} onDarkvision={setDarkvision} onTorch={setTorch} onConfig={editLighting} onSelect={setSelectedLight} onShow={setShowLights} onForget={forgetExploration} visible={visionCounts.visible} explored={visionCounts.explored} total={doc.grid.cells.length}/>:tool==="fog"?<section className="map-light-panel"><h3>Neblina manual</h3><div className="map-layers">{([[1,"Ocultar"],[2,"Revelar"],[0,"Automático"]] as const).map(([id,label])=><button key={id} aria-pressed={fogMode===id} disabled={!!draft} onClick={()=>setFogMode(id)}>{label}</button>)}</div><label>Espessura do pincel<select aria-label="Espessura da neblina" value={brushSize} disabled={!!draft} onChange={e=>setBrushSize(Number(e.target.value) as BrushSize)}>{BRUSH_SIZES.map(n=><option key={n} value={n}>{n} × {n}</option>)}</select></label><p className="map-help">Roxo: oculto, verde: revelado. Automático respeita paredes, luz e visão. As áreas ocultas não aparecem na memória.</p><button disabled={!!draft} onClick={()=>setAllFog(1)}>Ocultar mapa inteiro</button><button disabled={!!draft} onClick={()=>setAllFog(0)}>Restaurar visão automática</button><button disabled={!!draft} onClick={()=>setAllFog(2)}>Revelar mapa inteiro</button></section>:tool==="door"?<section className="map-light-panel"><h3>Portas interativas</h3><p className="map-help">Uma porta substitui os bloqueios da célula. Ao remover, a colisão pintada volta.</p><div className="map-light-list">{doors.map((d,i)=><button key={d.id} aria-pressed={selectedDoor===d.id} onClick={()=>setSelectedDoor(d.id)}>Porta {i+1} · {d.open?"Aberta":"Fechada"}</button>)}</div>{currentDoor&&<><button onClick={()=>editDoors(doors.map(d=>d.id===currentDoor.id?{...d,open:!d.open}:d))}>{currentDoor.open?"Fechar porta":"Abrir porta"}</button><label>Orientação<select aria-label="Orientação da porta" value={currentDoor.axis} onChange={e=>editDoors(doors.map(d=>d.id===currentDoor.id?{...d,axis:e.target.value as Door["axis"]}:d))}><option value="horizontal">Horizontal</option><option value="vertical">Vertical</option></select></label><button onClick={()=>{editDoors(doors.filter(d=>d.id!==currentDoor.id));setSelectedDoor("");}}>Remover porta</button></>}</section>:<>
    <div className="map-rule"/><h3>Camada de edição</h3>
    <div className="map-layers">{([{id:3,name:"Parede completa",cls:"both"},{id:1,name:"Movimento",cls:"movement"},{id:2,name:"Visão",cls:"sight"}] as const).map(l=><button key={l.id} data-testid={`layer-${l.id}`} aria-pressed={layer===l.id} disabled={!!draft||vertices.length>0} onClick={()=>setLayer(l.id)}><i className={l.cls}/>{l.name}</button>)}</div>
    <div className="map-edit-modes" role="group" aria-label="Operação da máscara"><button aria-pressed={!clear} disabled={!!draft||vertices.length>0} onClick={()=>setClear(false)}>Bloquear</button><button aria-pressed={clear} disabled={!!draft||vertices.length>0} onClick={()=>setClear(true)}>Liberar</button></div>
    {(tool==="brush"||tool==="erase")&&<label>Espessura do pincel<select aria-label="Espessura do pincel" value={brushSize} disabled={!!draft} onChange={e=>setBrushSize(Number(e.target.value) as BrushSize)}>{BRUSH_SIZES.map(size=><option key={size} value={size}>{size} × {size} células</option>)}</select></label>}
    {tool==="polygon"&&<div className="map-polygon"><small>{vertices.length} vértices</small><button className="map-primary" disabled={vertices.length<3} onClick={applyPolygon}>Aplicar polígono</button><button disabled={!vertices.length} onClick={()=>setVertices(p=>p.slice(0,-1))}>Remover último ponto</button><button disabled={!vertices.length} onClick={()=>{setVertices([]);setStatus("Contorno cancelado.");}}>Cancelar contorno</button></div>}
    <div className="map-rule"/><h3>Preparar região</h3><button className="map-primary" disabled={!!draft||busy||calibrating} onClick={()=>editAll("block")}>Bloquear tudo e escavar</button>
    <div className="map-edit-modes"><button disabled={!!draft||busy||calibrating} onClick={()=>editAll("clear")}>Liberar tudo</button><button disabled={!!draft||busy||calibrating} onClick={()=>editAll("invert")}>Inverter</button></div><p className="map-help">A operação afeta apenas a camada selecionada.</p></>}
    {visionPreview&&<p className="map-status" role="status">{status}</p>}
    {!visionPreview&&<><div className="map-rule"/><div className="map-history"><button disabled={!state.past.length||!!draft} onClick={()=>{setVertices([]);setState(undo);}} title="Desfazer">↶ Desfazer</button><button disabled={!state.future.length||!!draft} onClick={()=>{setVertices([]);setState(redo);}} title="Refazer">↷ Refazer</button></div>
    <p className="map-help">{TOOLS.find(t=>t.id===tool)?.hint}</p></>}
   </aside>
   <section className="map-stage">
    <div className="map-stage-bar"><div><strong>{doc.title}</strong><small data-testid="map-dimensions">{doc.grid.width} × {doc.grid.height} células · {doc.alignment.cellSize}px</small></div><div className="map-zoom"><button className={visionPreview?"map-primary":""} aria-pressed={visionPreview} disabled={!!draft||calibrating||busy} onClick={toggleVision}>{visionPreview?"Voltar à visão do mestre":"Visão do jogador"}</button><button onClick={()=>zoomAt(1/1.18)} aria-label="Diminuir zoom">−</button><span>{Math.round(zoom*100)}%</span><button onClick={()=>zoomAt(1.18)} aria-label="Aumentar zoom">+</button><button onClick={fit}>Enquadrar</button></div></div>
    <div className="map-viewport" ref={viewport} data-testid="map-viewport"><div className="map-canvas-frame" style={{width:doc.image.width*zoom,height:doc.image.height*zoom}}><canvas ref={canvas} data-testid="map-canvas" aria-label="Mapa editável por clique" style={{width:"100%",height:"100%",cursor:tool==="pan"?"grab":undefined}} onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)} onPointerLeave={()=>setHover(null)}/></div></div>
    <div className="map-stage-footer"><span>{visionPreview?"Prévia local · visão do jogador":tool==="test"?"Modo teste de movimento":"Modo edição"} · {hover?`Célula ${hover.x+1}, ${hover.y+1}`:"Clique no mapa"}</span><span data-testid="map-avatar" data-position={avatar?`${avatar.x},${avatar.y}`:""}>{(tool==="test"||visionPreview)&&avatar?`Aventureiro: ${avatar.x+1}, ${avatar.y+1}`:"Crie e teste suas colisões"}</span></div>
   </section>
   {!visionPreview&&<aside className="map-right">
    <h2>Configuração</h2><label>Nome do mapa<input value={doc.title} maxLength={120} onChange={e=>{const title=e.target.value;if(title.trim())apply({...state.present,title});}}/></label>
    <div className="map-rule"/><h3>Alinhamento da grade</h3>
    <label>Formato da grade<select value={doc.grid.hex?"hex":"square"} disabled={!!draft||busy} onChange={e=>setShape(e.target.value==="hex")}><option value="square">Quadrados</option><option value="hex">Hexágonos (ponta para cima)</option></select></label>
    <label>Tamanho da célula (px)<input type="number" min={4} max={512} value={alignment.cellSize} onChange={e=>setAlignment({...alignment,cellSize:Number(e.target.value)})}/></label>
    <div className="map-origin"><label>Origem X<input type="number" min={0} value={alignment.originX} onChange={e=>setAlignment({...alignment,originX:Number(e.target.value)})}/></label><label>Origem Y<input type="number" min={0} value={alignment.originY} onChange={e=>setAlignment({...alignment,originY:Number(e.target.value)})}/></label></div>
    <button onClick={applyAlignment} disabled={!!draft||calibrating}>Aplicar grade</button>
    <button aria-pressed={calibrating} disabled={!!draft||busy||!!doc.grid.hex} onClick={()=>{setVisionPreview(false);setVertices([]);setCalibrating(!calibrating);setAnchor(null);stopRoute();setStatus(calibrating?"Alinhamento cancelado.":"Clique em um cruzamento da grade desenhada na imagem.");}}>{calibrating?"Cancelar alinhamento":"Alinhar com o mouse"}</button><p className="map-help">O realinhamento reinicia colisões, luzes, portas e neblina. É possível desfazer.</p>
    <div className="map-rule"/><h3>Visualização</h3>
    <label className="map-check"><input type="checkbox" checked={showGrid} onChange={e=>setShowGrid(e.target.checked)}/> Mostrar grade</label>
    <label className="map-check"><input type="checkbox" checked={showMovement} onChange={e=>setShowMovement(e.target.checked)}/> Bloqueio de movimento</label>
    <label className="map-check"><input type="checkbox" checked={showSight} onChange={e=>setShowSight(e.target.checked)}/> Bloqueio de visão</label>
    <label>Opacidade das colisões <span className="map-opacity"><input type="range" min={10} max={80} value={Math.round(maskOpacity*100)} aria-label="Opacidade das colisões" onChange={e=>setMaskOpacity(Number(e.target.value)/100)}/><span aria-hidden="true">{Math.round(maskOpacity*100)}%</span></span></label>
    <div className="map-rule"/><h3>Colisões</h3><div className="map-stat"><i className="movement"/> Movimento <strong data-testid="map-move-count">{moveCount}</strong></div><div className="map-stat"><i className="sight"/> Visão <strong data-testid="map-sight-count">{sightCount}</strong></div>
    <div className="map-rule"/><p className="map-status" role="status">{status}</p>{doc.generation&&<small className="map-generation-info" title={doc.generation.seed}>Semente: {doc.generation.seed}</small>}<small className="map-local">Editor local · sem publicação na mesa</small>
   </aside>}
  </div>
  {showGenerator&&<GeneratorDialog initial={doc.generation} onClose={()=>setShowGenerator(false)} onGenerate={replace}/>}
 </div>;
}
