import {useEffect,useMemo,useRef,useState} from "react";
import {generateDungeon,type GenerationSpec,type Palette} from "../../../../../packages/world/src/maps/generator.ts";
import type {MapDocumentV1} from "../../../../../packages/world/src/maps/document.ts";
import {drawGeneratedMap,generatedDocument} from "./generated-art.ts";

const PRESETS=[{label:"Pequena",width:30,height:22,roomCount:6},{label:"Média",width:44,height:32,roomCount:10},{label:"Grande",width:64,height:44,roomCount:16}] as const;
function randomSeed(){return Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>n.toString(16).padStart(2,"0")).join("");}
export function GeneratorDialog({initial,onClose,onGenerate}:{initial?:GenerationSpec;onClose:()=>void;onGenerate:(doc:MapDocumentV1)=>boolean}){
 const [mode,setMode]=useState<GenerationSpec["mode"]>(initial?.mode??"dungeon");
 const [seed,setSeed]=useState(initial?.seed??randomSeed());
 const [width,setWidth]=useState(initial?.width??44),[height,setHeight]=useState(initial?.height??32);
 const [roomCount,setRoomCount]=useState(initial?.roomCount||10),[corridorWidth,setCorridorWidth]=useState<GenerationSpec["corridorWidth"]>(initial?.corridorWidth??2),[palette,setPalette]=useState<Palette>(initial?.palette??"stone");
 const [error,setError]=useState("");
 const dialog=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const preview=useMemo(()=>{
  try{return {result:generateDungeon({algorithmVersion:1,mode,seed,width,height,roomCount:mode==="blank"?0:roomCount,corridorWidth,palette}),error:""};}
  catch(e){return {result:null,error:(e as Error).message};}
 },[mode,seed,width,height,roomCount,corridorWidth,palette]);
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>{if(el?.open)el.close();};},[]);
 useEffect(()=>{if(preview.result&&canvas.current)drawGeneratedMap(canvas.current,preview.result);setError("");},[preview]);
 function generate(){
   if(!preview.result)return;
   try{if(onGenerate(generatedDocument(preview.result)))onClose();}
   catch(e){setError((e as Error).message||"Não foi possível criar o mapa.");}
 }
 return <dialog ref={dialog} className="map-generator" onCancel={e=>{e.preventDefault();onClose();}}>
  <header className="map-generator-head"><div><small>MAPAS</small><h2>Gerar cenário</h2></div><button aria-label="Fechar gerador" onClick={onClose}>✕</button></header>
  <div className="map-generator-body">
   <div className="map-generator-options">
    <h3>Tipo de cenário</h3><div className="map-generator-modes"><button aria-pressed={mode==="dungeon"} onClick={()=>setMode("dungeon")}>Masmorra</button><button aria-pressed={mode==="blank"} onClick={()=>setMode("blank")}>Mapa vazio</button></div>
    <h3>Tamanho</h3><div className="map-generator-presets">{PRESETS.map(p=><button key={p.label} aria-pressed={width===p.width&&height===p.height} onClick={()=>{setWidth(p.width);setHeight(p.height);setRoomCount(p.roomCount);}}>{p.label}</button>)}</div>
    <div className="map-origin"><label>Largura (células)<input type="number" min={12} max={96} value={width} onChange={e=>setWidth(Number(e.target.value))}/></label><label>Altura (células)<input type="number" min={12} max={80} value={height} onChange={e=>setHeight(Number(e.target.value))}/></label></div>
    {mode==="dungeon"&&<><label>Meta de salas<input type="number" min={2} max={24} value={roomCount} onChange={e=>setRoomCount(Number(e.target.value))}/></label><label>Largura do corredor<select value={corridorWidth} onChange={e=>setCorridorWidth(Number(e.target.value) as 1|2|3)}><option value={1}>1 célula</option><option value={2}>2 células</option><option value={3}>3 células</option></select></label></>}
    <label>Ambiente<select value={palette} onChange={e=>setPalette(e.target.value as Palette)}><option value="stone">Cripta de pedra</option><option value="moss">Ruínas com musgo</option><option value="sand">Templo de arenito</option></select></label>
    <label>Semente (reproduzível)<div className="map-seed"><input maxLength={64} value={seed} onChange={e=>setSeed(e.target.value)} placeholder="Digite qualquer texto"/><button onClick={()=>setSeed(randomSeed())} title="Gerar nova semente" aria-label="Gerar nova semente">↻</button></div></label>
   </div>
   <section className="map-generator-preview"><div className="map-generator-preview-label"><h3>Pré-visualização</h3><span>Pixel art</span></div>
    {preview.result?<><div className="map-generator-canvas"><canvas ref={canvas} aria-label="Prévia da masmorra gerada"/></div><div className="map-generator-meta"><span data-testid="generated-dimensions">{preview.result.grid.width} × {preview.result.grid.height} células</span><span data-testid="generated-room-count">{preview.result.rooms.length} salas</span></div>{preview.result.spec.mode==="dungeon"&&preview.result.rooms.length<roomCount&&<p className="map-help">A área comporta {preview.result.rooms.length} das {roomCount} salas solicitadas. Aumente o mapa para criar mais salas.</p>}</>:<div className="map-generator-error" role="status">{preview.error}</div>}
    <p className="map-help">A mesma semente e configuração recriam o cenário. A imagem é gerada automaticamente; você pode editar as colisões.</p>
   </section>
  </div>
  {error&&<p className="map-generator-error" role="alert">{error}</p>}
  <footer className="map-generator-footer"><button onClick={onClose}>Cancelar</button><button className="map-primary" disabled={!preview.result} onClick={generate}>Usar este mapa</button></footer>
 </dialog>;
}
