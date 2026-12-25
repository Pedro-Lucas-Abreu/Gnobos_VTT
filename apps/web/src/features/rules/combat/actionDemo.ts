// Local orchestration. CORE must transact these operations and store action IDs on server.
import {active,getCombatant,spend} from '../../../../../../packages/rules/src/combat/encounter.ts';
import {planAction,planSpellAction,evaluateCheck,actionDamageExpression,resolveActionDamage,type ActionKind,type ActionPlan,type Outcome} from '../../../../../../packages/rules/src/combat/actions.ts';
import type {Spellbook} from '../../../../../../packages/rules/src/spellbook.ts';
import type {Sheet} from '../../../../../../packages/rules/src/sheets/sheet.ts';
import {type RollLedger,type RollRequest,type Purpose,type Advantage} from '../../../../../../packages/rules/src/dice/roller.ts';
import {PLAYER_ID,dispatchDemo,type Demo,type Role} from './demo.ts';
import {ACTORS,resolveDemo} from '../dice/demo.ts';

export type PendingAction=Readonly<{
 id:string;plan:ActionPlan;round:number;turn:number;stage:'check'|'damage'|'ready'|'finished';
 outcome?:Outcome;checkAdvantage?:Advantage;checkId?:string;damageId?:string;amount?:number;
}>;
const authorize=(d:Demo,role:Role,p:PendingAction)=>{
 const e=d.present.encounter;
 if(d.present.paused)throw new Error('Retome o combate antes de resolver a ação.');
 if(e.round!==p.round||e.turn!==p.turn||active(e).id!==p.plan.sourceId)throw new Error('Esta ação pertence a outro turno.');
 if(role!=='gm'&&(p.plan.sourceId!==PLAYER_ID||p.plan.checkPurpose==='save'))throw new Error('Peça ao mestre para resolver esta ação.');
};
export function beginAction(d:Demo,role:Role,sheets:Record<string,Sheet>,targetId:string,kind:ActionKind,id:string):PendingAction {
 const e=d.present.encounter,source=active(e);
 getCombatant(e,targetId);
 if(!Object.hasOwn(sheets,source.id)||!Object.hasOwn(sheets,targetId))throw new Error('Ficha indisponível.');
 if(sheets[source.id]!.actorId!==source.id||sheets[targetId]!.actorId!==targetId)throw new Error('Ficha não corresponde ao combatente.');
 if(!/^[-_a-zA-Z0-9]{1,96}$/.test(id))throw new Error('Identidade inválida da ação.');
 const p:PendingAction={id,plan:planAction(kind,sheets[source.id]!,sheets[targetId]!),round:e.round,turn:e.turn,stage:'check'};
 authorize(d,role,p);
 spend(e,source.id,'action'); // Verify resource without mutation until first roll.
 return p;
}
export function beginSpellAction(d:Demo,role:Role,sheets:Record<string,Sheet>,books:Record<string,Spellbook>,targetId:string,spellId:string,id:string):PendingAction {
 const e=d.present.encounter,source=active(e);
 getCombatant(e,targetId);
 const book=books[source.id],sheet=sheets[source.id],target=sheets[targetId];
 if(!book||book.actorId!==source.id||sheet?.actorId!==source.id||target?.actorId!==targetId)throw new Error('Ficha ou grimório indisponível.');
 const entry=book.entries.find(x=>x.spell.id===spellId);
 if(!entry)throw new Error('Adicione a magia ao grimório antes de conjurar.');
 if(!/^[-_a-zA-Z0-9]{1,96}$/.test(id))throw new Error('Identidade inválida da ação.');
 const p:PendingAction={id,plan:planSpellAction(entry,sheet,target),round:e.round,turn:e.turn,stage:'check'};
 authorize(d,role,p);spend(e,source.id,'action');
 return p;
}
export function actionContext(p:PendingAction):{expression:string;purpose:Purpose}|undefined {
 if(p.stage==='check')return {expression:p.plan.checkExpression,purpose:p.plan.checkPurpose};
 if(p.stage==='damage'&&p.outcome)return {expression:actionDamageExpression(p.plan,p.outcome),purpose:'damage'};
}
export function rollAction(d:Demo,p:PendingAction,role:Role,ledger:RollLedger,request:RollRequest) {
 authorize(d,role,p);
 const expected=actionContext(p);
 const step='step:'+p.id+':'+p.stage;
 if(d.consumedRollIds.includes(step))throw new Error('Etapa já resolvida.');
 if(!expected||request.expression!==expected.expression||request.purpose!==expected.purpose)throw new Error('Etapa já resolvida ou fórmula incorreta.');
 if(p.stage==='damage'&&request.advantage!=='normal')throw new Error('Dano não usa vantagem/desvantagem.');
 if(d.consumedRollIds.includes(request.id)||ledger.get(request.id,{actorId:'gm',isGM:true}))throw new Error('Identidade da rolagem já utilizada.');
 const actor=role==='gm'?ACTORS[2]:ACTORS[0];
 if(request.actorId!==actor.id)throw new Error('Identidade da rolagem inválida.');
 let next=d;
 if(p.stage==='check'){
  next=dispatchDemo(d,role,{kind:'spend',id:p.plan.sourceId,cost:'action'});
  if(next.error)throw new Error(next.error);
 }
 const receipt=resolveDemo(ledger,actor,request);
 const record=ledger.get(receipt.id,{actorId:'gm',isGM:true})!;
 let pending:PendingAction;
 if(p.stage==='check'){
  const outcome=evaluateCheck(p.plan,record,request.advantage);
  pending={...p,outcome,checkAdvantage:request.advantage,checkId:record.id,stage:outcome.factor?'damage':'finished'};
  const text=outcome.kind==='critical'?'acerto crítico':outcome.kind==='hit'?'acerto':outcome.kind==='miss'?'erro':outcome.kind==='saved'?'salvamento bem-sucedido':'salvamento falhou';
  const names=(p.plan.spellName?p.plan.spellName+' · ':'')+getCombatant(next.present.encounter,p.plan.sourceId).name+' → '+getCombatant(next.present.encounter,p.plan.targetId).name;
  next={...next,present:{...next.present,log:[...next.present.log,{gm:names+' · '+text+' ('+outcome.total+' vs '+p.plan.threshold+', natural '+outcome.natural+')',public:names+' · '+text+'.'}].slice(-100)}};
 }else{
  const amount=resolveActionDamage(p.plan,p.outcome!,record);
  pending={...p,damageId:record.id,amount,stage:'ready'};
 }
 return {demo:{...next,consumedRollIds:[...next.consumedRollIds,record.id,step,step+':'+record.id]},pending,receipt};
}
export function confirmAction(d:Demo,p:PendingAction,role:Role,ledger:RollLedger):Demo {
 if(role!=='gm')throw new Error('Somente o mestre pode confirmar dano.');
 authorize(d,role,p);
 if(p.stage!=='ready'||!p.damageId||!p.outcome||!p.checkId||!d.consumedRollIds.includes(p.damageId)||!d.consumedRollIds.includes(p.checkId))throw new Error('Ação sem dano resolvido.');
 // Use a separate application marker: reserved roll IDs cannot be applied via the generic selector.
 const marker='action:'+p.id;
 if(d.consumedRollIds.includes(marker))throw new Error('Ação já aplicada.');
 if(!d.consumedRollIds.includes('step:'+p.id+':check:'+p.checkId)||!d.consumedRollIds.includes('step:'+p.id+':damage:'+p.damageId))throw new Error('Rolagens não vinculadas à ação.');
 const check=ledger.get(p.checkId,{actorId:'gm',isGM:true});
 const damage=ledger.get(p.damageId,{actorId:'gm',isGM:true});
 if(!damage||!check||!p.checkAdvantage)throw new Error('Rolagem de dano não encontrada.');
 const outcome=evaluateCheck(p.plan,check,p.checkAdvantage);
 const amount=resolveActionDamage(p.plan,outcome,damage);
 const next=dispatchDemo(d,role,{kind:'damage',id:p.plan.targetId,amount,type:p.plan.damage.type});
 if(next.error)throw new Error(next.error);
 const log=next.present.log.slice(),last=log.at(-1)!;
 log[log.length-1]={gm:last.gm+' · Ação '+p.id+' ['+p.checkId+' / '+p.damageId+']',public:getCombatant(next.present.encounter,p.plan.targetId).name+' recebeu dano.'};
 return {...next,consumedRollIds:[...next.consumedRollIds,marker],present:{...next.present,log}};
}
