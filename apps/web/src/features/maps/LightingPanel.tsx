import {MAX_LIGHT_RANGE,type LightSource,type LightingConfig} from "../../../../../packages/world/src/maps/lighting.ts";

type Props={config:LightingConfig;selected?:LightSource;preview:boolean;showLights:boolean;sight:number;darkvision:number;torch:number;onSight:(v:number)=>void;onDarkvision:(v:number)=>void;onTorch:(v:number)=>void;onConfig:(config:LightingConfig)=>void;onSelect:(id:string)=>void;onShow:(v:boolean)=>void;onForget:()=>void;visible:number;explored:number;total:number};
export function LightingPanel({config,selected,preview,showLights,sight,darkvision,torch,onSight,onDarkvision,onTorch,onConfig,onSelect,onShow,onForget,visible,explored,total}:Props){
 const update=(changes:Partial<LightSource>)=>{
   if(selected)onConfig({...config,lights:config.lights.map(l=>l.id===selected.id?{...l,...changes}:l)});
 };
 return <section className="map-light-panel" aria-label={preview?"Visão de teste":"Iluminação da cena"}>
   <h3>{preview?"Visão de teste":"Iluminação da cena"}</h3>
   <label>Luz ambiente<select aria-label="Luz ambiente" value={config.ambient} disabled={preview} onChange={e=>onConfig({...config,ambient:e.target.value as LightingConfig["ambient"]})}><option value="day">Dia</option><option value="dusk">Penumbra</option><option value="dark">Escuridão</option></select></label>
   <label className="map-check"><input type="checkbox" checked={config.remember} disabled={preview} onChange={e=>onConfig({...config,remember:e.target.checked})}/> Lembrar áreas exploradas</label>
   {preview?<><label>Alcance visual<select aria-label="Alcance visual" value={sight} onChange={e=>onSight(Number(e.target.value))}>{[4,8,12,16,24,32].map(n=><option key={n} value={n}>{n} células</option>)}</select></label>
     <label>Visão no escuro<select aria-label="Visão no escuro" value={darkvision} onChange={e=>onDarkvision(Number(e.target.value))}>{[0,4,8,12,16,24,32].map(n=><option key={n} value={n}>{n?`${n} células`:"Sem visão no escuro"}</option>)}</select></label>
     <label>Tocha do personagem<select aria-label="Tocha do personagem" value={torch} onChange={e=>onTorch(Number(e.target.value))}>{[0,3,6,9,12,18,24].map(n=><option key={n} value={n}>{n?`${n} células`:"Apagada"}</option>)}</select></label>
     <div className="map-fog-legend"><span><i className="map-visible"/>Visível <strong data-testid="vision-visible">{visible}</strong></span><span><i className="map-remembered"/>Conhecida (total) <strong data-testid="vision-explored">{explored}</strong></span><span><i className="map-unseen"/>Desconhecida <strong>{Math.max(0,total-explored)}</strong></span></div>
     <button onClick={onForget}>Esquecer exploração</button><p className="map-help">Prévia local; selecione o aventureiro para configurar sua visão. Clique em uma área visível para caminhar; clique em uma porta adjacente para abrir ou fechar. A memória é local, não sincronizada.</p></>
   :<><label className="map-check"><input type="checkbox" checked={showLights} onChange={e=>onShow(e.target.checked)}/> Prévia da iluminação</label>
     <p className="map-help">Clique no piso para adicionar uma luz. Clique em uma luz existente para selecioná-la.</p>
     <div className="map-light-list" aria-label="Fontes de luz">{config.lights.length?config.lights.map((l,i)=><button type="button" key={l.id} aria-pressed={selected?.id===l.id} onClick={()=>onSelect(l.id)}><i style={{background:l.enabled?l.color:"#526057"}}/>Luz {i+1} · {l.cell.x+1},{l.cell.y+1}</button>):<small>Nenhuma fonte de luz.</small>}</div>
     {selected&&<div className="map-light-details"><label>Alcance da luz<select aria-label="Alcance da luz" value={selected.radius} onChange={e=>update({radius:Number(e.target.value)})}>{Array.from({length:MAX_LIGHT_RANGE},(_,i)=>i+1).map(n=><option key={n} value={n}>{n} células</option>)}</select></label>
       <label>Cor da luz<input aria-label="Cor da luz" type="color" value={selected.color} onChange={e=>update({color:e.target.value})}/></label>
       <label className="map-check"><input type="checkbox" checked={selected.enabled} onChange={e=>update({enabled:e.target.checked})}/> Fonte acesa</label>
       <label className="map-check"><input type="checkbox" checked={!!selected.flicker} onChange={e=>update({flicker:e.target.checked})}/> Tremulação de chama</label>
       <button className="map-light-remove" onClick={()=>onConfig({...config,lights:config.lights.filter(l=>l.id!==selected.id)})}>Remover luz selecionada</button></div>}
   </>}
 </section>;
}
