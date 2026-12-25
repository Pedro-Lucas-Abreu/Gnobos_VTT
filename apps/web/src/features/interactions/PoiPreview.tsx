import {useState} from "react";
import type {Action,Condition,Poi,Point,PublicView} from "../../../../../packages/world/src/interactions/model.ts";
import {initialPoiState,interact,overridePoi,projectPoi} from "../../../../../packages/world/src/interactions/engine.ts";
import {validatePoiScene} from "../../../../../packages/world/src/interactions/validate.ts";
import {puzzleScene} from "../../../../../packages/world/src/interactions/fixture.ts";
import "./poi.css";

const TYPES={chest:"Baú",door:"Porta",npc:"NPC",sign:"Placa",puzzle:"Puzzle"} as const;
const ICONS={chest:"▣",door:"▥",npc:"♟",sign:"☷",puzzle:"◇"} as const;
const conditionTypes=[["none","Sem condição"],["answer","Senha"],["hasItem","Item"],["flag","Marcador"],["complex","AND / OR (preservar)"]] as const;
function conditionValue(c:Condition|undefined) {
  return c?.type==="answer"?c.value:c?.type==="hasItem"?c.itemId:c?.type==="flag"?c.flagId:"";
}
function makeAction(type:Action["type"],value:string):Action {
  switch(type) {
    case "grantItem":case "consumeItem":return {type,itemId:value};
    case "setFlag":return {type,flagId:value};
    case "reveal":case "open":return {type,poiId:value};
    case "message":return {type,text:value};
  }
}
function actionValue(a:Action):string {
  return "itemId" in a?a.itemId:"flagId" in a?a.flagId:"poiId" in a?a.poiId:a.text;
}
const ACTION_LABELS={grantItem:"Conceder item",consumeItem:"Consumir item",setFlag:"Ativar marcador",reveal:"Revelar ponto",open:"Abrir porta",message:"Mostrar mensagem"} as const;

// Receives only the projected data. This local fixture deliberately does not simulate network security.
export function PoiPlayerPanel({view,position,onMove,onInteract}:{view:PublicView;position:Point;onMove:(p:Point)=>void;onInteract:(id:string,answer?:string)=>void}) {
  const [selected,setSelected]=useState(""),[answer,setAnswer]=useState("");
  const current=view.points.find(p=>p.id===selected);
  const near=current&&Math.abs(position.x-current.position.x)+Math.abs(position.y-current.position.y)<=current.range;
  return <>
    <div className="poi-section-title"><h2>Explorar</h2><span>Posição: {position.x}, {position.y}</span></div>
    <div className="poi-map" aria-label="Mapa de teste">
      {Array.from({length:48},(_,i)=>{
        const x=i%8,y=Math.floor(i/8),p=view.points.find(p=>p.position.x===x&&p.position.y===y),here=x===position.x&&y===position.y;
        return <button key={i} className={'poi-cell '+(here?'poi-here':'')+(p?.id===selected?' poi-cell-selected':'')} aria-label={p?`${p.label}, célula ${x},${y}`:`Mover para ${x},${y}`}
          title={p?.label??`Célula ${x},${y}`} onClick={()=>{if(p){setSelected(p.id);setAnswer("");}else onMove({x,y});}}>
          {p&&<span className={p.open?"poi-open":""}>{ICONS[p.kind]}</span>}{here&&<span className="poi-actor">●</span>}
        </button>;
      })}
    </div>
    <p className="poi-muted">Clique em uma célula vazia para mover a ficha de teste e em um ponto visível para interagir.</p>
    {current?<div className="poi-detail"><h3>{current.label}</h3><p>{current.text}</p>
      <span className="poi-muted">{current.open?"Aberta":current.used?"Interação concluída":near?"Ao alcance":"Fora de alcance"}</span>
      <label>Resposta (se necessária)<input value={answer} onChange={e=>setAnswer(e.target.value)} autoComplete="off" maxLength={128}/></label>
      <button className="poi-primary" disabled={!near||current.used} onClick={()=>{onInteract(current.id,answer||undefined);setAnswer("");}}>Interagir</button>
    </div>:<p className="poi-muted">Selecione um ponto de interesse.</p>}
    <div className="poi-inventory"><h3>Inventário de teste</h3>{view.items.length?view.items.map(i=><span key={i}>{i}</span>):<p>Nenhum item.</p>}</div>
  </>;
}

export function PoiEditor({point,points,onSave,onOverride,maxX=7,maxY=5,saveLabel="Salvar alteração e reiniciar teste"}:{point:Poi;points:readonly Poi[];onSave:(p:Poi)=>void;onOverride:(id:string,operation:"reveal"|"open"|"close")=>void;maxX?:number;maxY?:number;saveLabel?:string}) {
  const [draft,setDraft]=useState(point);
  const c=draft.condition,ct=c?.type==="all"||c?.type==="any"?"complex":c?.type??"none";
  function update(p:Partial<Poi>){setDraft(old=>({...old,...p}));}
  function setCondition(type:string,value=""){
    if(type==="answer")update({condition:{type:"answer",value}});
    else if(type==="hasItem")update({condition:{type:"hasItem",itemId:value}});
    else if(type==="flag")update({condition:{type:"flag",flagId:value}});
    else if(type==="none")update({condition:undefined});
  }
  return <div className="poi-editor">
    <div className="poi-section-title"><h2>Editar ponto</h2><span>{draft.id}</span></div>
    <label>Nome<input value={draft.label} onChange={e=>update({label:e.target.value})} maxLength={80}/></label>
    <div className="poi-columns"><label>Tipo<select value={draft.kind} onChange={e=>update({kind:e.target.value as Poi["kind"]})}>
      {Object.entries(TYPES).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
      <label>Visibilidade<select value={draft.visibility} onChange={e=>update({visibility:e.target.value as Poi["visibility"]})}><option value="public">Visível</option><option value="hidden">Oculto</option></select></label></div>
    <div className="poi-columns"><label>X<input type="number" min={0} max={maxX} value={draft.position.x} onChange={e=>update({position:{...draft.position,x:Number(e.target.value)}})}/></label>
      <label>Y<input type="number" min={0} max={maxY} value={draft.position.y} onChange={e=>update({position:{...draft.position,y:Number(e.target.value)}})}/></label>
      <label>Alcance<input type="number" min={0} max={20} value={draft.range} onChange={e=>update({range:Number(e.target.value)})}/></label></div>
    <label>Texto público<textarea value={draft.publicText} maxLength={512} onChange={e=>update({publicText:e.target.value})}/></label>
    <label className="poi-private">Notas privadas do mestre<textarea value={draft.gmNotes} maxLength={4096} onChange={e=>update({gmNotes:e.target.value})}/></label>
    <label className="poi-private">Condição privada<select value={ct} onChange={e=>setCondition(e.target.value)}>
      {conditionTypes.map(([k,v])=><option key={k} value={k} disabled={k==="complex"&&ct!=="complex"}>{v}</option>)}</select></label>
    {ct!=="none"&&ct!=="complex"&&<label className="poi-private">Valor da condição<input value={conditionValue(c)} onChange={e=>setCondition(ct,e.target.value)}/></label>}
    {ct==="complex"&&<p className="poi-muted">O editor simples mantém a expressão composta como está; escolha outra condição para substituir.</p>}
    <div className="poi-section-title"><h3>Ao interagir</h3><button disabled={draft.actions.length>=16} onClick={()=>update({actions:[...draft.actions,{type:"message",text:"Uma surpresa."}]})}>Adicionar ação</button></div>
    {draft.actions.map((a,i)=><div className="poi-action" key={i}>
      <select aria-label={`Tipo da ação ${i+1}`} value={a.type} onChange={e=>update({actions:draft.actions.map((x,j)=>i===j?makeAction(e.target.value as Action["type"],""):x)})}>
        {Object.entries(ACTION_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
      {(a.type==="open"||a.type==="reveal")?<select aria-label={`Destino da ação ${i+1}`} value={a.poiId} onChange={e=>update({actions:draft.actions.map((x,j)=>i===j?makeAction(a.type,e.target.value):x)})}>
        <option value="">Escolher ponto</option>{points.filter(p=>a.type==="reveal"||p.kind==="door").map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select>:
        <input aria-label={`Valor da ação ${i+1}`} value={actionValue(a)} onChange={e=>update({actions:draft.actions.map((x,j)=>i===j?makeAction(a.type,e.target.value):x)})}/>}
      <button aria-label={`Remover ação ${i+1}`} onClick={()=>update({actions:draft.actions.filter((_,j)=>i!==j)})}>×</button>
    </div>)}
    <label className="poi-checkbox"><input type="checkbox" checked={draft.once} onChange={e=>update({once:e.target.checked})}/> Usar uma única vez</label>
    <button className="poi-primary" onClick={()=>onSave(draft)}>{saveLabel}</button>
    <div className="poi-overrides"><button onClick={()=>onOverride(point.id,"reveal")}>Revelar agora</button>
      {point.kind==="door"&&<><button onClick={()=>onOverride(point.id,"open")}>Abrir agora</button><button onClick={()=>onOverride(point.id,"close")}>Fechar agora</button></>}</div>
  </div>;
}

export function PoiPreview(){
  const [scene,setScene]=useState(puzzleScene),[state,setState]=useState(()=>initialPoiState(puzzleScene));
  const [mode,setMode]=useState<"gm"|"player">("player"),[position,setPosition]=useState<Point>({x:1,y:2}),[actorId,setActorId]=useState("jogador-a");
  const [selected,setSelected]=useState("puzzle"),[notice,setNotice]=useState(""),[error,setError]=useState(false);
  const p=scene.points.find(p=>p.id===selected);
  function save(point:Poi){
    try{
      const next=validatePoiScene({...scene,points:scene.points.map(p=>p.id===point.id?point:p)});
      if(point.position.x>7||point.position.y>5)throw new Error("A fixture usa 8 × 6 células.");
      if(next.points.some(p=>p.id!==point.id&&p.position.x===point.position.x&&p.position.y===point.position.y))throw new Error("A célula de teste já está ocupada.");
      setScene(next);setState(initialPoiState(next));setError(false);setNotice("Alteração salva; estado de teste reiniciado.");return true;
    }catch(e){setError(true);setNotice(e instanceof Error?e.message:"Não foi possível salvar.");return false;}
  }
  function act(id:string,answer?:string){
    const result=interact(scene,state,{id:actorId,role:"player",position},{poiId:id,expectedRevision:state.revision,answer});
    setState(result.state);setError(!result.ok);setNotice(result.ok?result.messages.join(" ")||"Interação concluída.":result.reason==="condition"?"A condição não foi satisfeita.":"Interação indisponível.");
  }
  function override(id:string,operation:"reveal"|"open"|"close"){
    const result=overridePoi(scene,state,{id:"mestre",role:"gm",position},id,operation,state.revision);
    setState(result.state);setError(!result.ok);setNotice(result.ok?"Estado atualizado pelo mestre.":"Operação indisponível.");
  }
  function addPoint(){
    let i=scene.points.length+1;while(scene.points.some(p=>p.id===`ponto-${i}`))i++;
    const free=Array.from({length:48},(_,i)=>({x:i%8,y:Math.floor(i/8)})).find(c=>!scene.points.some(p=>p.position.x===c.x&&p.position.y===c.y));
    if(!free){setError(true);setNotice("A grade de teste está cheia.");return;}
    const point:Poi={id:`ponto-${i}`,kind:"sign",position:free,range:1,visibility:"hidden",label:"Novo ponto",publicText:"",gmNotes:"",actions:[],once:false};
    try{const next=validatePoiScene({...scene,points:[...scene.points,point]});setScene(next);setState(initialPoiState(next));setSelected(point.id);setNotice("Novo ponto de teste; estado reiniciado.");setError(false);}
    catch(e){setNotice(e instanceof Error?e.message:"Erro");setError(true);}
  }
  return <main className="poi-preview">
    <header><div><span className="poi-kicker">Gnobos VTT · demonstração local</span><h1>Pontos de interesse</h1></div><button onClick={()=>{setScene(puzzleScene);setState(initialPoiState(puzzleScene));setSelected("puzzle");setNotice("Fixture original restaurada.");setError(false);setPosition({x:1,y:2});}}>Restaurar exemplo</button></header>
    <div className="poi-tabs" role="group" aria-label="Modo de pré-visualização">
      <button aria-pressed={mode==="player"} onClick={()=>{setMode("player");setNotice("");}}>Jogador</button>
      <button aria-pressed={mode==="gm"} onClick={()=>{setMode("gm");setNotice("");}}>Mestre</button>
    </div>
    <div className="poi-layout">
      {mode==="gm"?<><aside><div className="poi-section-title"><h2>Pontos da cena</h2><button onClick={addPoint}>Novo ponto</button></div>
        {scene.points.map(p=><button className="poi-list-item" key={p.id} aria-pressed={selected===p.id} onClick={()=>setSelected(p.id)}><span>{ICONS[p.kind]} {p.label}</span><small>{state.points.find(r=>r.id===p.id)?.revealed?"Visível":"Oculto"} · {p.position.x},{p.position.y}</small></button>)}
        <p className="poi-muted">A edição e os overrides mudam apenas esta fixture. Sem conexão de rede.</p></aside>
        {p&&<PoiEditor key={p.id+JSON.stringify(p)} point={p} points={scene.points} onSave={save} onOverride={override}/>}</>:
        <><section><PoiPlayerPanel key={actorId} view={projectPoi(scene,state,actorId)} position={position} onMove={setPosition} onInteract={act}/></section>
          <aside><h2>Simular outro jogador</h2><label>Ficha de teste<select value={actorId} onChange={e=>{setActorId(e.target.value);setNotice("");}}><option value="jogador-a">Jogador A</option><option value="jogador-b">Jogador B</option></select></label>
            <p className="poi-muted">Ambos compartilham pontos revelados, mas não os inventários.</p></aside></>}
    </div>
    <p className={`poi-status ${error?"poi-error":""}`} role="status">{notice||"Cena de teste pronta."}</p>
  </main>;
}
