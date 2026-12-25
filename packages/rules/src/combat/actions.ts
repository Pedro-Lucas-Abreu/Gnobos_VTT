// Action plans are derived from trusted sheet snapshots, not client-supplied totals.
// The caller authorizes source/target, turn, cost, and binds records from its ledger.
import {deriveSheet,signed,type Sheet} from '../sheets/sheet.ts';
import {parseExpression,type Advantage,type RollRecord,type Purpose,type Sides} from '../dice/roller.ts';
import {castProfile,type BookEntry} from '../spellbook.ts';
import type {DamageType} from './encounter.ts';
export const ACTIONS=['strike','spellAttack','saveHalf','saveNone'] as const;
export type ActionKind=typeof ACTIONS[number];
export type ActionPlan=Readonly<{
 kind:ActionKind|'catalogSpell';spellId?:string;spellName?:string;sourceId:string;targetId:string;checkPurpose:'attack'|'save';
 checkExpression:string;threshold:number;damage:Readonly<{count:number;sides:Sides;flat:number;type:DamageType}>;
 successEffect:'half'|'none';
}>;
export type Outcome=Readonly<{kind:'hit'|'critical'|'miss'|'saved'|'failed';natural:number;total:number;factor:0|0.5|1}>;
const formula=(count:number,sides:Sides,flat:number)=>count+'d'+sides+(flat===0?'':signed(flat));
export function planAction(kind:ActionKind,source:Sheet,target:Sheet):ActionPlan {
 if(!ACTIONS.includes(kind)||source.actorId===target.actorId)throw new Error('Ação ou alvo inválido.');
 const s=deriveSheet(source),t=deriveSheet(target);
 let result:ActionPlan;
 if(kind==='strike'){
  result={kind,sourceId:source.actorId,targetId:target.actorId,checkPurpose:'attack',checkExpression:formula(1,20,s.modifiers.str+s.proficiency),threshold:target.armorClass,damage:{count:1,sides:8,flat:s.modifiers.str,type:'slashing'},successEffect:'none'};
 }else{
  if(!s.spell)throw new Error('Configure um atributo de conjuração.');
  if(kind==='spellAttack')result={kind,sourceId:source.actorId,targetId:target.actorId,checkPurpose:'attack',checkExpression:formula(1,20,s.spell.attack),threshold:target.armorClass,damage:{count:2,sides:6,flat:0,type:'fire'},successEffect:'none'};
  else result={kind,sourceId:source.actorId,targetId:target.actorId,checkPurpose:'save',checkExpression:formula(1,20,t.saves.dex),threshold:s.spell.dc,damage:{count:2,sides:6,flat:0,type:'cold'},successEffect:kind==='saveHalf'?'half':'none'};
 }
 return Object.freeze({...result,damage:Object.freeze(result.damage)});
}
export function planSpellAction(entry:BookEntry,source:Sheet,target:Sheet):ActionPlan {
 const s=deriveSheet(source),t=deriveSheet(target),profile=castProfile(entry,source.level);
 if(source.actorId===target.actorId||!s.spell||!profile)throw new Error('Magia exige resolução manual ou atributo de conjuração.');
 const attack=profile.kind==='attack';
 return Object.freeze({kind:'catalogSpell',spellId:entry.spell.id,spellName:entry.spell.name,sourceId:source.actorId,targetId:target.actorId,
  checkPurpose:attack?'attack':'save',checkExpression:formula(1,20,attack?s.spell.attack:t.saves[profile.ability!]),
  threshold:attack?target.armorClass:s.spell.dc,damage:Object.freeze({count:profile.count,sides:profile.sides,flat:profile.flat,type:profile.type}),successEffect:profile.success});
}
export function assertRoll(record:RollRecord,purpose:Purpose,expression:string,advantage:Advantage):void{
 if(record.purpose!==purpose||record.result.canonical!==parseExpression(expression,advantage).canonical)throw new Error('Rolagem incompatível com esta etapa.');
}
export function evaluateCheck(plan:ActionPlan,record:RollRecord,advantage:Advantage):Outcome {
 assertRoll(record,plan.checkPurpose,plan.checkExpression,advantage);
 const die=record.result.dice[0];
 if(record.result.dice.length!==1||die?.term.sides!==20||die.kept.length!==1)throw new Error('Teste d20 inválido.');
 const natural=die.values[die.kept[0]!]!,total=record.result.total;
 if(plan.checkPurpose==='attack'){
  if(natural===20)return {kind:'critical',natural,total,factor:1};
  if(natural===1||total<plan.threshold)return {kind:'miss',natural,total,factor:0};
  return {kind:'hit',natural,total,factor:1};
 }
 // On normal saving throws, the natural 1/20 do not override the total.
 return total>=plan.threshold?{kind:'saved',natural,total,factor:plan.successEffect==='half'?0.5:0}:{kind:'failed',natural,total,factor:1};
}
export function actionDamageExpression(plan:ActionPlan,outcome:Outcome):string{
 if(outcome.factor===0)throw new Error('Esta ação não causa dano.');
 return formula(plan.damage.count*(outcome.kind==='critical'?2:1),plan.damage.sides,plan.damage.flat);
}
export function resolveActionDamage(plan:ActionPlan,outcome:Outcome,record:RollRecord):number {
 assertRoll(record,'damage',actionDamageExpression(plan,outcome),'normal');
 return Math.floor(Math.max(0,record.result.total)*outcome.factor);
}
