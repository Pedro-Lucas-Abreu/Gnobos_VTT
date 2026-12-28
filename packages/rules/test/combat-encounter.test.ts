import test from 'node:test';
import assert from 'node:assert/strict';
import { active, addCondition, applyDamage, atZero, bloodied, createCombatant, dash, getCombatant, grantTempHp, heal, nextTurn, removeCondition, replaceCombatant, spend, spendMovement, startEncounter, useConsumable } from '../src/combat/encounter.ts';
import type { CombatantInput } from '../src/combat/encounter.ts';
const hero:CombatantInput={id:'hero',name:'Aventureiro',initiative:12,maxHp:20,hp:20,speed:30};
const foe:CombatantInput={id:'foe',name:'Sentinela',initiative:8,maxHp:18,hp:18,speed:25};
test('typed damage groups simultaneous components, mitigates, spends temporary HP, preserves original',()=>{
  const c=createCombatant({...hero,tempHp:3,resistance:['fire'],vulnerability:['cold'],immunity:['poison']});
  const r=applyDamage(c,[{type:'fire',amount:3},{type:'fire',amount:3},{type:'cold',amount:4},{type:'poison',amount:99}]);
  assert.deepEqual(r.applied,[{type:'fire',amount:3},{type:'cold',amount:8},{type:'poison',amount:0}]);
  assert.equal(r.total,11);assert.equal(r.absorbed,3);assert.equal(r.hpLost,8);assert.equal(r.combatant.hp,12);
  assert.equal(c.hp,20);assert.equal(c.tempHp,3);assert.equal(r.combatant.tempHp,0);
});
test('resistance then vulnerability rounds down; HP bounded, bloodied and zero derived; temporary HP does not stack',()=>{
  const c=createCombatant({...hero,resistance:['fire'],vulnerability:['fire'],hp:11});
  const d=applyDamage(c,[{type:'fire',amount:3}]).combatant;
  assert.equal(d.hp,9);assert.equal(bloodied(d),true);assert.equal(bloodied(c),false);
  const r=applyDamage(d,[{type:'slashing',amount:27}]);assert.equal(r.combatant.hp,0);assert.equal(r.overflow,18);assert.ok(atZero(r.combatant));
  assert.equal(heal(r.combatant,80).hp,20);assert.equal(grantTempHp(grantTempHp(c,7),4).tempHp,7);assert.equal(heal(c,2).tempHp,0);
  assert.throws(()=>applyDamage(c,[{type:'fire',amount:-1}]));assert.throws(()=>heal(c,1.5));
});
test('turns, movement, action, bonus, reaction budget and resets on own turn',()=>{
  let e=startEncounter([foe,hero]);assert.equal(active(e).id,'hero');assert.equal(e.round,1);
  e=spendMovement(e,'hero',15);assert.equal(active(e).resources.movement,15);
  assert.throws(()=>spendMovement(e,'hero',16));assert.throws(()=>spendMovement(e,'foe',5));
  e=dash(e,'hero');assert.equal(active(e).resources.movement,45);assert.equal(active(e).resources.action,0);
  e=spend(e,'hero','bonus');assert.throws(()=>spend(e,'hero','bonus'));
  e=spend(e,'foe','reaction');assert.throws(()=>spend(e,'foe','reaction'));assert.throws(()=>spend(e,'foe','action'));
  e=nextTurn(e);assert.equal(active(e).id,'foe');assert.equal(active(e).resources.reaction,1);
  assert.equal(getCombatant(e,'hero').resources.action,0);
  e=spend(e,'hero','reaction');e=nextTurn(e);assert.equal(e.round,2);assert.deepEqual(active(e).resources,{movement:30,action:1,bonus:1,reaction:1});
});
test('conditions stack by source, respect immunity and expire on the correct turn boundary',()=>{
  let e=startEncounter([{...hero,conditionImmunity:['poisoned']},foe]);
  let c=active(e);assert.equal(addCondition(c,{id:'poison',kind:'poisoned',source:'Armadilha'}),c);
  c=addCondition(c,{id:'stun',kind:'stunned',source:'Efeito',expiry:{boundary:'end',remaining:1}});
  c=addCondition(c,{id:'custom',kind:'marked',source:'Efeito',expiry:{boundary:'start',remaining:1}});
  c=addCondition(c,{id:'marked2',kind:'marked',source:'Outro'});
  assert.throws(()=>addCondition(c,{id:'blood',kind:'bloodied',source:'Teste'}));
  // SRD 5.2: Stunned takes away actions, not movement (it did in the 2014 rules).
  e=replaceCombatant(e,c);assert.throws(()=>spend(e,'hero','action'));assert.doesNotThrow(()=>spendMovement(e,'hero',5));
  e=nextTurn(e);assert.deepEqual(getCombatant(e,'hero').conditions.map(x=>x.id),['custom','marked2']);
  e=nextTurn(e);assert.deepEqual(active(e).conditions.map(x=>x.id),['marked2']);
  assert.equal(removeCondition(active(e),'marked2').conditions.length,0);
});
test('consumable cost and quantity committed together, target same or different, rejects exhausted use',()=>{
  const potion={id:'potion',name:'Poção',quantity:2,cost:'bonus' as const,effect:{kind:'heal' as const,amount:7}};
  let e=startEncounter([{...hero,hp:4,consumables:[potion]},{...foe,hp:3}]);
  const original=e;
  e=useConsumable(e,'hero','potion','foe');assert.equal(getCombatant(e,'foe').hp,10);assert.equal(active(e).consumables[0]!.quantity,1);
  assert.throws(()=>useConsumable(e,'hero','potion'));assert.equal(active(e).hp,4);assert.equal(active(e).consumables[0]!.quantity,1);
  assert.equal(active(original).consumables[0]!.quantity,2);
  e=nextTurn(nextTurn(e));e=useConsumable(e,'hero','potion');assert.equal(active(e).hp,11);assert.equal(active(e).consumables[0]!.quantity,0);
  e=nextTurn(nextTurn(e));assert.throws(()=>useConsumable(e,'hero','potion'));assert.equal(active(e).resources.bonus,1);
});
test('constructor rejects invalid data and duplicate identity; condition incapacitated alone does not prevent moving',()=>{
  assert.throws(()=>startEncounter([hero,hero]));assert.throws(()=>createCombatant({...hero,hp:21}));assert.throws(()=>createCombatant({...hero,speed:-1}));
  let e=startEncounter([hero,foe]);e=replaceCombatant(e,addCondition(active(e),{id:'incap',kind:'incapacitated',source:'Teste'}));
  assert.throws(()=>spend(e,'hero','action'));assert.equal(active(spendMovement(e,'hero',5)).resources.movement,25);
});
