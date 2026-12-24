import {useEffect,useRef,useState,type PointerEvent} from "react";
import {canWalk,type Cell} from "@gnobos/world/terrain";
import {createDemoMap,createRasterMap,firstWalkable,MAX_DOCUMENT_CHARS,pixelToCell,realign,restoreMap,serializeMap,type MapDocumentV1,type GridAlignment} from "../../../../../packages/world/src/maps/document.ts";
import {commit,editCells,history,redo,testPath,undo,type History,type Layer,type Tool} from "../../../../../packages/world/src/maps/editor.ts";
import {importUvtt} from "../../../../../packages/world/src/maps/uvtt.ts";
import {alignmentFromAnchors} from "../../../../../packages/world/src/maps/alignment.ts";
import {decodeMapImage,importRaster} from "./image.ts";
import {drawMap} from "./draw.ts";
import {GeneratorDialog} from "./GeneratorDialog.tsx";
import "./maps.css";

const TOOLS:{id:Tool;symbol:string;label:string;hint:string}[]=[
 {id:"brush",symbol:"▧",label:"Pincel",hint:"Arraste para bloquear células."},
 {id:"rectangle",symbol:"▭",label:"Retângulo",hint:"Arraste do primeiro ao último quadrado."},
 {id:"fill",symbol:"◩",label:"Preencher",hint:"Clique para preencher uma região conectada."},
 {id:"erase",symbol:"◇",label:"Borracha",hint:"Arraste para liberar a camada selecionada."},
 {id:"spawn",symbol:"◎",label:"Entrada",hint:"Clique numa célula livre para colocar a entrada."},
 {id:"test",symbol:"▶",label:"Testar",hint:"Clique em um destino livre para caminhar."}
];
type Stroke={base:MapDocumentV1;draft:MapDocumentV1;first:Cell;last:Cell;pointer:number;tool:"brush"|"rectangle"|"erase";layer:Layer;clear:boolean};
export type MapEditorProps={initialDocument?:MapDocumentV1;onDocumentChange?:(doc:MapDocumentV1)=>void};
export function MapEditor({initialDocument,onDocumentChange}:MapEditorProps){
 const [state,setState]=useState<History>(()=>history(initialDocument??createDemoMap()));
 const [draft,setDraft]=useState<MapDocumentV1|null>(null),doc=draft??state.present;
 const [tool,setTool]=useState<Tool>("brush"),[layer,setLayer]=useState<Layer>(3),[clear,setClear]=useState(false);
 const [showGrid,setShowGrid]=useState(true),[showMovement,setShowMovement]=useState(true),[showSight,setShowSight]=useState(true);
 const [zoom,setZoom]=useState(1),[hover,setHover]=useState<Cell|null>(null),[status,setStatus]=useState("Selecione uma ferramenta e edite a grade.");
 const [calibrating,setCalibrating]=useState(false),[anchor,setAnchor]=useState<{x:number;y:number}|null>(null);
 const [alignment,setAlignment]=useState<GridAlignment>(doc.alignment),[avatar,setAvatar]=useState<Cell|null>(doc.spawn),[path,setPath]=useState<Cell[]>([]);
 const [bitmap,setBitmap]=useState<HTMLImageElement|null>(null),[busy,setBusy]=useState(false),[showGenerator,setShowGenerator]=useState(false);
 const canvas=useRef<HTMLCanvasElement>(null),viewport=useRef<HTMLDivElement>(null),imageInput=useRef<HTMLInputElement>(null),jsonInput=useRef<HTMLInputElement>(null),uvttInput=useRef<HTMLInputElement>(null);
 const stroke=useRef<Stroke|null>(null),actual=useRef(state),position=useRef(avatar),route=useRef<Cell[]>([]),saved=useRef(state.present);
 actual.current=state;position.current=avatar;
 const stopRoute=()=>{route.current=[];setPath([]);};
 function apply(next:MapDocumentV1){setState(old=>commit(old,next));}
 function replace(next:MapDocumentV1){if(actual.current.present!==saved.current&&!window.confirm("Substituir o mapa atual? As alterações não exportadas serão perdidas."))return false;stroke.current=null;setDraft(null);setCalibrating(false);setAnchor(null);stopRoute();saved.current=next;setState(history(next));setStatus("Mapa carregado.");return true;}
 function chooseTool(next:Tool){if(stroke.current)return;setCalibrating(false);setAnchor(null);setTool(next);stopRoute();setStatus(TOOLS.find(t=>t.id===next)!.hint);if(next==="test"){setAvatar(doc.spawn??firstWalkable(doc.grid));position.current=doc.spawn??firstWalkable(doc.grid);}}
 function fit(){if(viewport.current)setZoom(Math.max(.1,Math.min(1,(viewport.current.clientWidth-40)/doc.image.width,(viewport.current.clientHeight-40)/doc.image.height)));}
 useEffect(()=>{setAlignment(state.present.alignment);stopRoute();setAvatar(state.present.spawn??firstWalkable(state.present.grid));onDocumentChange?.(state.present);},[state.present]);
 useEffect(()=>{let cancelled=false;setBitmap(null);if(doc.image.kind==="raster")decodeMapImage(doc.image.dataUrl).then(img=>{if(!cancelled){if(img.naturalWidth!==doc.image.width||img.naturalHeight!==doc.image.height)setStatus("Dimensões da imagem incompatíveis.");else setBitmap(img);}}).catch(()=>{if(!cancelled)setStatus("Imagem inválida.");});return()=>{cancelled=true;};},[doc.image]);
 useEffect(()=>{fit();},[doc.image.width,doc.image.height]);
 useEffect(()=>{if(canvas.current){
   drawMap(canvas.current,doc,bitmap,showGrid&&!calibrating,showMovement&&!calibrating,showSight&&!calibrating,calibrating?null:avatar,path,calibrating?null:hover,tool==="test"||calibrating);
   if(calibrating&&anchor){const ctx=canvas.current.getContext("2d")!;ctx.strokeStyle="#ffce76";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(anchor.x-10,anchor.y);ctx.lineTo(anchor.x+10,anchor.y);ctx.moveTo(anchor.x,anchor.y-10);ctx.lineTo(anchor.x,anchor.y+10);ctx.stroke();}
 }},[doc,bitmap,showGrid,showMovement,showSight,avatar,path,hover,tool,calibrating,anchor]);
 useEffect(()=>{if(tool!=="test")return;const timer=window.setInterval(()=>{
   const next=route.current.shift();if(!next)return;position.current=next;setAvatar(next);setPath([...route.current]);if(!route.current.length)setStatus("Destino alcançado.");
 },105);return()=>clearInterval(timer);},[tool]);
 function pixel(e:PointerEvent<HTMLCanvasElement>){const rect=e.currentTarget.getBoundingClientRect();return {x:(e.clientX-rect.left)*doc.image.width/rect.width,y:(e.clientY-rect.top)*doc.image.height/rect.height};}
 function point(e:PointerEvent<HTMLCanvasElement>){const p=pixel(e);return pixelToCell(doc,p.x,p.y);}
 function calibrate(e:PointerEvent<HTMLCanvasElement>){
  const p=pixel(e);
  if(!anchor){setAnchor(p);setStatus("Agora clique no cruzamento imediatamente vizinho, na mesma linha ou coluna.");return;}
  try{
    const next=realign(state.present,alignmentFromAnchors(doc.image,anchor,p));
    if(next!==state.present&&state.present.grid.cells.some(c=>c!==0)&&!window.confirm("Realinhar a grade reinicia as colisões. Continuar?")){setCalibrating(false);setAnchor(null);setStatus("Alinhamento cancelado.");return;}
    apply(next);setCalibrating(false);setAnchor(null);setStatus("Grade alinhada visualmente. Use Desfazer para recuperar as colisões anteriores.");
  }catch(e){setStatus((e as Error).message);}
 }
 function down(e:PointerEvent<HTMLCanvasElement>){
  if(e.button!==0||busy)return;if(calibrating){calibrate(e);return;}const cell=point(e);if(!cell)return;
  if(tool==="test"){
   const from=position.current;if(!from){setStatus("Defina uma entrada em uma célula livre.");return;}
   const next=testPath(doc,from,cell);if(!next){stopRoute();setStatus("Destino bloqueado ou inacessível.");return;}
   route.current=[...next];setPath([...next]);setStatus(next.length?`Rota: ${next.length} passos.`:"Você já está nesse ponto.");return;
  }
  if(tool==="spawn"){if(!canWalk(doc.grid,cell)){setStatus("A entrada precisa estar numa célula livre.");return;}apply({...doc,spawn:cell});setStatus("Entrada definida.");return;}
  if(tool==="fill"){apply(editCells(doc,tool,layer,cell,cell,clear));setStatus(clear?"Região liberada.":"Região preenchida.");return;}
  const base=actual.current.present;
  const next=editCells(base,tool,layer,cell,cell,clear);
  stroke.current={base,draft:next,first:cell,last:cell,pointer:e.pointerId,tool,layer,clear};setDraft(next);e.currentTarget.setPointerCapture(e.pointerId);
 }
 function move(e:PointerEvent<HTMLCanvasElement>){
  const cell=point(e);setHover(cell??null);const active=stroke.current;if(!active||!cell||active.pointer!==e.pointerId)return;
  if(cell.x===active.last.x&&cell.y===active.last.y)return;
  active.draft=active.tool==="rectangle"?editCells(active.base,active.tool,active.layer,active.first,cell,active.clear):editCells(active.draft,active.tool,active.layer,active.last,cell,active.clear);
  active.last=cell;setDraft(active.draft);
 }
 function finish(e:PointerEvent<HTMLCanvasElement>,cancel=false){
  const active=stroke.current;if(!active||active.pointer!==e.pointerId)return;
  stroke.current=null;setDraft(null);if(!cancel){apply(active.draft);setStatus("Colisão atualizada.");}
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 }
 function applyAlignment(){
  try{const next=realign(state.present,alignment);if(next!==state.present){apply(next);setStatus("Grade realinhada. As colisões foram reiniciadas; use Desfazer para recuperar.");}else setStatus("A grade já está alinhada.");}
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
 const moveCount=doc.grid.cells.filter(n=>n&1).length,sightCount=doc.grid.cells.filter(n=>n&2).length;
 return <div className="map-editor" onDragOver={e=>{if(e.dataTransfer.types.includes("Files"))e.preventDefault();}} onDrop={e=>{if(e.dataTransfer.files.length){e.preventDefault();loadDropped(e.dataTransfer.files[0]);}}} onPaste={e=>{const file=Array.from(e.clipboardData.files).find(f=>f.type.startsWith("image/"));if(file){e.preventDefault();void loadImage(file);}}}>
  <header className="map-top"><div className="map-brand"><span>✦</span> GNOBOS <small>VTT</small></div><div className="map-heading"><small>Preparação de cena</small><strong>Editor de mapas</strong></div><div className="map-top-actions"><button className="map-generate-button" onClick={()=>setShowGenerator(true)} disabled={busy||!!draft}>Gerar mapa</button><button onClick={()=>replace(createDemoMap())} disabled={busy||!!draft}>Mapa de exemplo</button><button onClick={()=>imageInput.current?.click()} disabled={busy||!!draft}>Importar imagem</button><button onClick={()=>uvttInput.current?.click()} disabled={busy||!!draft}>Importar UVTT</button><button onClick={()=>jsonInput.current?.click()} disabled={busy||!!draft}>Abrir projeto</button><button className="map-primary" onClick={save} disabled={busy||!!draft}>Salvar projeto</button></div>
   <input ref={imageInput} data-testid="map-image-input" type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{void loadImage(e.target.files?.[0]);e.target.value="";}}/>
   <input ref={uvttInput} data-testid="map-uvtt-input" type="file" accept=".uvtt,.dd2vtt,.df2vtt" hidden onChange={e=>{void loadUvtt(e.target.files?.[0]);e.target.value="";}}/>
   <input ref={jsonInput} data-testid="map-json-input" type="file" accept=".json,application/json" hidden onChange={e=>{void loadJson(e.target.files?.[0]);e.target.value="";}}/>
  </header>
  <div className="map-layout">
   <aside className="map-left">
    <h2>Ferramentas</h2>
    <div className="map-tools">{TOOLS.map(t=><button key={t.id} data-testid={`tool-${t.id}`} aria-pressed={tool===t.id} onClick={()=>chooseTool(t.id)} title={t.hint}><span>{t.symbol}</span>{t.label}</button>)}</div>
    <div className="map-rule"/><h3>Camada de edição</h3>
    <div className="map-layers">{([{id:3,name:"Parede completa",cls:"both"},{id:1,name:"Movimento",cls:"movement"},{id:2,name:"Visão",cls:"sight"}] as const).map(l=><button key={l.id} data-testid={`layer-${l.id}`} aria-pressed={layer===l.id} onClick={()=>setLayer(l.id)}><i className={l.cls}/>{l.name}</button>)}</div>
    <label className="map-check"><input type="checkbox" checked={clear} onChange={e=>setClear(e.target.checked)}/> Remover bloqueio</label>
    <div className="map-rule"/><div className="map-history"><button disabled={!state.past.length||!!draft} onClick={()=>setState(undo)} title="Desfazer">↶ Desfazer</button><button disabled={!state.future.length||!!draft} onClick={()=>setState(redo)} title="Refazer">↷ Refazer</button></div>
    <p className="map-help">{TOOLS.find(t=>t.id===tool)?.hint}</p>
   </aside>
   <section className="map-stage">
    <div className="map-stage-bar"><div><strong>{doc.title}</strong><small data-testid="map-dimensions">{doc.grid.width} × {doc.grid.height} células · {doc.alignment.cellSize}px</small></div><div className="map-zoom"><button onClick={()=>setZoom(v=>Math.max(.1,v-.1))} aria-label="Diminuir zoom">−</button><span>{Math.round(zoom*100)}%</span><button onClick={()=>setZoom(v=>Math.min(2,v+.1))} aria-label="Aumentar zoom">+</button><button onClick={fit}>Enquadrar</button></div></div>
    <div className="map-viewport" ref={viewport}><div className="map-canvas-frame" style={{width:doc.image.width*zoom,height:doc.image.height*zoom}}><canvas ref={canvas} data-testid="map-canvas" aria-label="Mapa editável por clique" style={{width:"100%",height:"100%"}} onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)} onPointerLeave={()=>setHover(null)}/></div></div>
    <div className="map-stage-footer"><span>{tool==="test"?"Modo teste de movimento":"Modo edição"} · {hover?`Célula ${hover.x+1}, ${hover.y+1}`:"Clique no mapa"}</span><span data-testid="map-avatar" data-position={avatar?`${avatar.x},${avatar.y}`:""}>{tool==="test"&&avatar?`Aventureiro: ${avatar.x+1}, ${avatar.y+1}`:"Crie e teste suas colisões"}</span></div>
   </section>
   <aside className="map-right">
    <h2>Configuração</h2><label>Nome do mapa<input value={doc.title} maxLength={120} onChange={e=>{const title=e.target.value;if(title.trim())apply({...state.present,title});}}/></label>
    <div className="map-rule"/><h3>Alinhamento da grade</h3>
    <label>Tamanho da célula (px)<input type="number" min={4} max={512} value={alignment.cellSize} onChange={e=>setAlignment({...alignment,cellSize:Number(e.target.value)})}/></label>
    <div className="map-origin"><label>Origem X<input type="number" min={0} value={alignment.originX} onChange={e=>setAlignment({...alignment,originX:Number(e.target.value)})}/></label><label>Origem Y<input type="number" min={0} value={alignment.originY} onChange={e=>setAlignment({...alignment,originY:Number(e.target.value)})}/></label></div>
    <button onClick={applyAlignment} disabled={!!draft||calibrating}>Aplicar grade</button>
    <button aria-pressed={calibrating} disabled={!!draft||busy} onClick={()=>{setCalibrating(!calibrating);setAnchor(null);stopRoute();setStatus(calibrating?"Alinhamento cancelado.":"Clique em um cruzamento da grade desenhada na imagem.");}}>{calibrating?"Cancelar alinhamento":"Alinhar com o mouse"}</button><p className="map-help">O realinhamento reinicia as colisões. É possível desfazer.</p>
    <div className="map-rule"/><h3>Visualização</h3>
    <label className="map-check"><input type="checkbox" checked={showGrid} onChange={e=>setShowGrid(e.target.checked)}/> Mostrar grade</label>
    <label className="map-check"><input type="checkbox" checked={showMovement} onChange={e=>setShowMovement(e.target.checked)}/> Bloqueio de movimento</label>
    <label className="map-check"><input type="checkbox" checked={showSight} onChange={e=>setShowSight(e.target.checked)}/> Bloqueio de visão</label>
    <div className="map-rule"/><h3>Colisões</h3><div className="map-stat"><i className="movement"/> Movimento <strong data-testid="map-move-count">{moveCount}</strong></div><div className="map-stat"><i className="sight"/> Visão <strong data-testid="map-sight-count">{sightCount}</strong></div>
    <div className="map-rule"/><p className="map-status" role="status">{status}</p>{doc.generation&&<small className="map-generation-info" title={doc.generation.seed}>Semente: {doc.generation.seed}</small>}<small className="map-local">Editor local · sem publicação na mesa</small>
   </aside>
  </div>
  {showGenerator&&<GeneratorDialog initial={doc.generation} onClose={()=>setShowGenerator(false)} onGenerate={replace}/>}
 </div>;
}
