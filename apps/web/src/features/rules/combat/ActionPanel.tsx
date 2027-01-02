import {useState} from 'react';
import {type ActionKind} from '../../../../../../packages/rules/src/combat/actions.ts';
import {type PendingAction} from './actionDemo.ts';
import './actions.css';
const labels:Record<ActionKind,string>={strike:'Golpe com arma · cortante',spellAttack:'Ataque mágico · fogo',saveHalf:'Salvamento de Destreza · metade',saveNone:'Salvamento de Destreza · zero'};
const outcomeNames={hit:'Acertou',critical:'Acerto crítico',miss:'Errou',saved:'Salvamento bem-sucedido',failed:'Salvamento falhou'};
export function ActionPanel({sourceName,targetId,targets,spell,gm,canStart,canResolve,pending,onTarget,onStart,onRoll,onConfirm,onCancel,onBook}:{
 sourceName:string;targetId:string;targets:{id:string;name:string}[];spell:boolean;gm:boolean;canStart:boolean;canResolve:boolean;
 pending:PendingAction|null;onTarget:(id:string)=>void;onStart:(kind:ActionKind)=>void;onRoll:()=>void;onConfirm:()=>void;onCancel:()=>void;onBook:()=>void;
}){
 const [kind,setKind]=useState<ActionKind>('strike');
 const choices:ActionKind[]=['strike'];
 const chosen=choices.includes(kind)?kind:choices[0]!;
 const target=targets.find(t=>t.id===pending?.plan.targetId)?.name??targets.find(t=>t.id===targetId)?.name??'Alvo';
 return <section className="ca-panel" aria-label="Ações de combate">
   <div className="cb-section-title"><h2>Ação de combate</h2><span>{sourceName}</span></div>
   {!pending?<><div className="ca-options"><label>Efeito<select aria-label="Efeito de combate" value={chosen} onChange={e=>setKind(e.target.value as ActionKind)}>{choices.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></label><label>Alvo<select aria-label="Alvo da ação" value={targetId} onChange={e=>onTarget(e.target.value)}>{targets.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label></div>
   <button className="cb-primary" disabled={!canStart||!targetId} onClick={()=>onStart(chosen)}>Preparar ação <span>→</span></button>
   <button className="cb-secondary cb-full" disabled={!canStart||!spell} onClick={onBook}>Conjurar do grimório</button><p>Uma ação por teste. Mestre arbitra alcance e linha de visão antes de confirmar o dano.</p></>:<>
    <div className="ca-result"><div><strong>{pending.plan.kind==="catalogSpell"?pending.plan.spellName:labels[pending.plan.kind]}</strong><p>Alvo: {target}</p></div><span className="ca-outcome" role="status">{pending.outcome?outcomeNames[pending.outcome.kind]:'Aguardando teste'}</span></div>
    {gm&&pending.outcome&&<p>Natural {pending.outcome.natural} · total {pending.outcome.total} vs {pending.plan.checkPurpose==='save'?'CD':'CA'} {pending.plan.threshold}</p>}
    {pending.stage==='check'||pending.stage==='damage'?<button className="cb-primary" disabled={!canResolve} onClick={onRoll}>{pending.stage==='check'?(pending.plan.checkPurpose==='save'?'Rolar salvamento':'Rolar ataque'):'Rolar dano'} <span>→</span></button>:null}
    {pending.stage==='ready'&&(gm?<button className="cb-primary" disabled={!canResolve} onClick={onConfirm}>Confirmar dano da ação ({pending.amount})</button>:<p>Aguardando confirmação do mestre.</p>)}
    {pending.stage==='finished'&&<p>Sem dano a aplicar. O custo da ação foi gasto.</p>}
    <button className="cb-secondary cb-full" disabled={!canResolve} onClick={onCancel}>{pending.stage==='finished'?'Concluir ação':'Descartar ação'}</button>
    {pending.stage!=='check'&&pending.stage!=='finished'&&<p>Descartar não recupera a ação gasta.</p>}
   </>}
 </section>;
}
