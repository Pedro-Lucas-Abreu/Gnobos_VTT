import {useEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent} from 'react';
import {parseExpression,SIDES,PURPOSES,type Advantage,type DiceMode,type Purpose,type RollRecord,type RollRequest,type Sides,type Visibility} from '../../../../../../packages/rules/src/dice/roller.ts';
import './dice.css';

export const PURPOSE_LABELS:Record<Purpose,string>={free:'Livre',initiative:'Iniciativa',attack:'Ataque',damage:'Dano',healing:'Cura',skill:'Perícia',save:'Resistência',spell:'Magia',puzzle:'Puzzle'};
export const VISIBILITY_LABELS:Record<Visibility,string>={public:'Público',whisper:'Você + mestre','gm-only':'Somente mestre'};
export type RollReceipt={id:string;record?:RollRecord};
export type DiceTrayProps={
 actorId:string;actorName:string;mode:DiceMode;onMode:(mode:DiceMode)=>void;
 onRoll:(request:RollRequest)=>RollReceipt|Promise<RollReceipt>;history:readonly RollRecord[];
 actorNameFor:(id:string)=>string;
 // A calling feature can provide initial context without having its own roller.
 initialExpression?:string;initialPurpose?:Purpose;lockedContext?:{expression:string;purpose:Purpose;label:string};singleUse?:boolean;
};

function errorLabel(e:unknown):string{
 const messages:Record<string,string>={'Invalid expression':'Digite uma expressão de dados válida.','Invalid dice expression':'Formato inválido. Exemplo: 2d6+3.','Unsupported die':'Use d4, d6, d8, d10, d12, d20 ou d100.','Modifier limit exceeded':'Modificador muito alto.','Too many dice':'Limite de 64 dados por rolagem.','Too many terms':'Expressão muito longa.','Advantage requires one d20 and modifiers':'Vantagem e desvantagem exigem 1d20 com modificadores.','Subtracting dice is not supported':'Subtraia apenas modificadores, não dados.','Number outside allowed range':'Os números estão fora dos limites permitidos.','At least one die is required':'Inclua ao menos um dado.','Expected operator':'Separe os termos com + ou −.','Secure randomness unavailable':'O gerador seguro de números não está disponível.'};
 return e instanceof Error?(messages[e.message]??e.message):'Não foi possível rolar os dados.';
}
const sign=(n:number)=>(n>0?'+':'')+n;
const id=()=>globalThis.crypto.randomUUID();
type DisplayDie={sides:Sides;value?:number;kept?:boolean};
function Die({die,index,rolling=false,drag}:{die:DisplayDie;index:number;rolling?:boolean;drag?:{x:number;y:number}}){
 return <div aria-hidden="true" className={'gd-die-wrap '+(rolling?'tumbling':'')} style={{'--i':index,'--dx':(drag?.x??0)+'px','--dy':(drag?.y??0)+'px'} as CSSProperties}>
   <div className={'gd-die d'+die.sides+(die.kept===false?' discarded':'')}><div className="gd-die-inner"><span>{die.value??(rolling?'·':'D'+die.sides)}</span></div></div>
 </div>;
}
function DiceDetail({record}:{record:RollRecord}){
 return <div className="gd-detail-list">
   {record.result.dice.map((d,i)=><div className="gd-detail-term" key={i}><span>{d.term.count}d{d.term.sides}{d.term.keep?(d.term.keep.kind==='high'?'kh':'kl')+d.term.keep.count:''}</span><div className="gd-values">{d.values.map((v,j)=><span key={j} className={d.kept.includes(j)?'kept':'discarded'} aria-label={v+(d.kept.includes(j)?' mantido':' descartado')}>{v}</span>)}</div><strong>{d.subtotal}</strong></div>)}
   {!!record.result.floor&&<div className="gd-detail-term"><span>Mínimo do d20: {record.result.floor.minimum}</span><strong>{sign(record.result.floor.adjustment)}</strong></div>}
   {!!record.result.modifier&&<div className="gd-detail-term"><span>Modificador</span><strong>{sign(record.result.modifier)}</strong></div>}
 </div>;
}
export function DiceTray({actorId,actorName,mode,onMode,onRoll,history,actorNameFor,initialExpression='1d20+3',initialPurpose='free',lockedContext,singleUse=false}:DiceTrayProps){
 const [expression,setExpression]=useState(lockedContext?.expression??initialExpression),[purpose,setPurpose]=useState<Purpose>(lockedContext?.purpose??initialPurpose),[visibility,setVisibility]=useState<Visibility>('public'),[advantage,setAdvantage]=useState<Advantage>('normal'),[status,setStatus]=useState<'ready'|'sending'|'rolling'|'complete'>('ready');
 const [latest,setLatest]=useState<RollReceipt|null>(null),[error,setError]=useState(''),[drag,setDrag]=useState({x:0,y:0}),[selected,setSelected]=useState<RollRecord|null>(null);
 const [moving,setMoving]=useState(false),[used,setUsed]=useState(false);
 const start=useRef<{x:number;y:number}|null>(null),busy=useRef(false),timer=useRef<number|undefined>(undefined),mounted=useRef(true);
 const reduceMotion=useMemo(()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches,[]);
 const parsed=useMemo(()=>{try{return {plan:parseExpression(expression,advantage),error:''};}catch(e){return {plan:undefined,error:errorLabel(e)};}},[expression,advantage]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;clearTimeout(timer.current);};},[]);
 const isBusy=status==='sending'||status==='rolling';
 const complete=()=>{clearTimeout(timer.current);busy.current=false;setStatus('complete');};
 const launch=async()=>{
   if(busy.current||used||!parsed.plan)return;
   busy.current=true;setError('');setSelected(null);setStatus('sending');setLatest(null);setDrag({x:0,y:0});
   try{
     const receipt=await onRoll({id:id(),actorId,expression,advantage,purpose,visibility});
     if(!mounted.current)return;
     setLatest(receipt);if(singleUse)setUsed(true);
     if(mode==='virtual'&&!reduceMotion){
       setStatus('rolling');timer.current=window.setTimeout(complete,1000);
     }else complete();
   }catch(e){if(mounted.current){busy.current=false;setStatus('ready');setError(errorLabel(e));}}
 };
 const edit=()=>{setStatus('ready');setLatest(null);setSelected(null);setError('');};
 const pickDie=(s:Sides)=>{setExpression('1d'+s);setAdvantage('normal');edit();};
 const begin=(ev:PointerEvent<HTMLButtonElement>)=>{
   if(isBusy||used||mode!=='virtual'||ev.button!==0||!ev.isPrimary)return;
   start.current={x:ev.clientX,y:ev.clientY};setMoving(true);ev.currentTarget.setPointerCapture(ev.pointerId);
 };
 const move=(ev:PointerEvent<HTMLButtonElement>)=>{
   if(!start.current)return;
   setDrag({x:Math.max(-80,Math.min(80,ev.clientX-start.current.x)),y:Math.max(-60,Math.min(60,ev.clientY-start.current.y))});
 };
 const end=()=>{start.current=null;setMoving(false);setDrag({x:0,y:0});};
 const release=(ev:PointerEvent<HTMLButtonElement>)=>{const wasDragging=!!start.current;end();if(wasDragging&&ev.isPrimary)void launch();};
 const result=selected??(status==='complete'?latest?.record:undefined);
 const hidden=!!latest&&!latest.record&&status==='complete'&&!selected;
 // A roll is already committed when the animation starts. Only presentation is delayed.
 const displayed=result?.result.dice.flatMap(d=>d.values.map((v,i)=>({sides:d.term.sides,value:v,kept:d.kept.includes(i)})))
  ??parsed.plan?.terms.flatMap(t=>t.kind==='dice'?Array.from({length:t.count},()=>({sides:t.sides})):[])??[{sides:20 as Sides}];
 const visibleDice=displayed.slice(0,6);
 return <div className="gd-grid">
   <section className="gd-panel gd-config">
     <div className="gd-panel-head"><h2>Configurar rolagem</h2></div>
     <fieldset disabled={isBusy||used}><legend>{lockedContext?lockedContext.label:"Escolha o dado"}</legend><div className="gd-dice-pick">{SIDES.map(s=><button type="button" key={s} disabled={!!lockedContext} onClick={()=>pickDie(s)} className={expression.trim().toLowerCase()==='1d'+s?'active':''}>d{s}</button>)}</div>
     <label htmlFor="gd-expression">Expressão</label><input id="gd-expression" readOnly={!!lockedContext} className="gd-expression" aria-invalid={!parsed.plan} value={expression} maxLength={120} placeholder="2d6+3" onChange={ev=>{setExpression(ev.target.value);edit();}}/>
     <p className={parsed.error?'gd-validation invalid':'gd-validation'}>{parsed.error||parsed.plan?.canonical||'Ex.: 2d6+3'}</p>
     <label>Contexto<select aria-label="Contexto" disabled={!!lockedContext} value={purpose} onChange={ev=>{setPurpose(ev.target.value as Purpose);edit();}}>{PURPOSES.map(p=><option value={p} key={p}>{PURPOSE_LABELS[p]}</option>)}</select></label>
     <label>Vantagem / desvantagem</label><div className="gd-segments">{(['normal','advantage','disadvantage'] as const).map(a=><button type="button" key={a} aria-pressed={a===advantage} onClick={()=>{setAdvantage(a);edit();}}>{{normal:'Normal',advantage:'Vantagem',disadvantage:'Desvant.'}[a]}</button>)}</div>
     <label>Quem vê o resultado<select aria-label="Visibilidade" value={visibility} onChange={ev=>{setVisibility(ev.target.value as Visibility);edit();}}>{Object.entries(VISIBILITY_LABELS).map(([v,name])=><option key={v} value={v}>{name}</option>)}</select></label>
     <div className="gd-section-divider"/>
     <label>Preferência de {actorName}</label>
     <div className="gd-modes"><button type="button" aria-pressed={mode==='instant'} onClick={()=>{onMode('instant');edit();}}><strong>Instantânea</strong><span>Resultado direto</span></button><button type="button" aria-pressed={mode==='virtual'} onClick={()=>{onMode('virtual');edit();}}><strong>Dado virtual</strong><span>Lançamento animado</span></button></div>
     </fieldset>
     <button className="gd-primary" disabled={isBusy||used||!parsed.plan} onClick={()=>void launch()}>{used&&!isBusy?'Etapa concluída':isBusy?'Lançando…':mode==='instant'?'Rolar agora':'Lançar dados'}</button>
     {error&&<p role="alert" className="gd-validation invalid">{error}</p>}
   </section>
   <section className="gd-panel gd-stage">
     <div className="gd-stage-head"><div><h2>Mesa de dados</h2><p>{lockedContext?.label??PURPOSE_LABELS[purpose]} · {actorName}</p></div><span className="gd-mode-label">{mode==='virtual'?'Virtual':'Instantânea'}</span></div>
     <div className={'gd-felt '+(moving?'dragging':'')}>
       <div className="gd-felt-inset"/>
       <div className="gd-felt-label">{parsed.plan?.canonical??'Expressão inválida'}</div>
       <button className="gd-throw" aria-label="Lançar dados no tabuleiro" disabled={isBusy||used||!parsed.plan} onClick={ev=>{if(mode==='instant'||ev.detail===0)void launch();}} onPointerDown={begin} onPointerMove={move} onPointerUp={release} onPointerCancel={end}>
         <div className="gd-dice-area">{visibleDice.map((die,i)=><Die key={i} die={die} index={i} rolling={status==='rolling'} drag={drag}/>)}{displayed.length>6&&<span className="gd-more">+{displayed.length-6}</span>}</div>
       </button>
       <div className="gd-felt-caption">{status==='rolling'?'Dados em movimento…':mode==='virtual'?'Arraste e solte ou clique para lançar.':'Clique para rolar imediatamente.'}</div>
       {status==='rolling'&&<button className="gd-skip" onClick={complete}>Mostrar resultado agora</button>}
     </div>
     <div className="gd-result" aria-live="polite">
       {result?<><div className="gd-result-head"><div><span>Resultado · {PURPOSE_LABELS[result.purpose]}</span><strong>{result.result.canonical}</strong></div><div className="gd-total"><small>TOTAL</small><b>{result.result.total}</b></div></div><DiceDetail record={result}/>{selected&&<button className="gd-secondary" onClick={()=>setSelected(null)}>Voltar ao último lançamento</button>}</>:hidden?<><h3>Resultado reservado ao mestre</h3><p>Rolagem registrada. O valor não aparece na perspectiva atual.</p></>:<><h3>{status==='rolling'?'Aguardando os dados…':status==='sending'?'Resolvendo rolagem…':'Pronto para rolar'}</h3><p>{status==='rolling'?'O resultado já foi registrado; a animação é apenas visual.':'Escolha a expressão e como deseja lançar.'}</p></>}
     </div>
   </section>
   <aside className="gd-panel gd-history"><div className="gd-panel-head"><h2>Histórico</h2><span>{history.length}</span></div>
     {history.length===0?<p className="gd-empty">As rolagens autorizadas aparecerão aqui.</p>:<div className="gd-history-items">{history.map(record=>{
       const conceal=(status==='rolling'||status==='sending')&&latest?.id===record.id;
       return <button key={record.id} className={'gd-history-card '+(selected?.id===record.id?'selected':'')} disabled={conceal||isBusy} onClick={()=>setSelected(record)}><div><strong>{actorNameFor(record.actorId)}</strong><small>{(record as {label?:string}).label??PURPOSE_LABELS[record.purpose]} · {VISIBILITY_LABELS[record.visibility]}</small><span>{conceal?'Lançando…':record.result.canonical}</span></div><b>{conceal?'…':record.result.total}</b></button>;
     })}</div>}
     <p className="gd-hint">A preferência de lançamento é individual. A visibilidade é escolhida por rolagem.</p>
   </aside>
 </div>;
}
