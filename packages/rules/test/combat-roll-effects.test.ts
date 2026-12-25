import test from 'node:test';
import assert from 'node:assert/strict';
import {RollLedger,type Purpose,type Visibility} from '../src/dice/roller.ts';
import {getCombatant} from '../src/combat/encounter.ts';
import {initialDemo,dispatchDemo} from '../../../apps/web/src/features/rules/combat/demo.ts';
import {applyRolledEffect,isApplicableRoll} from '../../../apps/web/src/features/rules/combat/rollEffects.ts';

function setup(purpose:Purpose='damage',visibility:Visibility='public',expression='2d6',actorId='aren'){
  const ledger=new RollLedger(()=>3,()=>123); // each d6 = 4
  const record=ledger.resolve({id:'r1',actorId,purpose,visibility,expression,advantage:'normal'});
  return {ledger,record};
}
test('one global roll, explicitly confirmed by GM; resistances and temp HP use existing domain',()=>{
  const {ledger,record}=setup();
  let d=initialDemo();
  assert.equal(getCombatant(d.present.encounter,'foe').hp,24);
  assert.equal(record.result.total,8);
  assert.ok(isApplicableRoll(record,d.consumedRollIds));
  d=applyRolledEffect(d,'gm',ledger,record.id,'foe','fire');
  assert.equal(d.error,null);assert.equal(getCombatant(d.present.encounter,'foe').hp,20);
  assert.equal(d.consumedRollIds[0],record.id);
  assert.match(d.present.log.at(-1)!.gm,/8 → 4.*r1/);
  assert.equal(d.present.log.at(-1)!.public,'Sentinela recebeu dano.');
  assert.equal(isApplicableRoll(record,d.consumedRollIds),false);
  const replay=applyRolledEffect(d,'gm',ledger,record.id,'hero','fire');
  assert.ok(replay.error);assert.equal(replay.present,d.present);
});
test('rolled healing capped at max HP; private roll not exposed in public log',()=>{
  const {ledger,record}=setup('healing','gm-only','2d6+3','gm');
  const before=initialDemo();
  assert.equal(ledger.get(record.id,{actorId:'aren',isGM:false}),undefined);
  const d=applyRolledEffect(before,'gm',ledger,record.id,'hero','fire');
  assert.equal(getCombatant(d.present.encounter,'hero').hp,28);
  assert.equal(getCombatant(d.present.encounter,'hero').tempHp,3);
  assert.doesNotMatch(d.present.log.at(-1)!.public,/r1|2d6|6 PV|11/);
});
test('player, incorrect purpose, unknown roll or target and negative totals cannot mutate encounter',()=>{
  const {ledger}=setup();
  const d=initialDemo();
  for(const result of [
    applyRolledEffect(d,'player',ledger,'r1','foe','fire'),
    applyRolledEffect(d,'gm',ledger,'absent','foe','fire'),
    applyRolledEffect(d,'gm',ledger,'r1','absent','fire'),
    applyRolledEffect(d,'gm',setup('attack').ledger,'r1','foe','fire'),
    applyRolledEffect(d,'gm',setup('damage','public','1d4-10').ledger,'r1','foe','fire'),
  ]){assert.ok(result.error);assert.equal(result.present,d.present);assert.deepEqual(result.consumedRollIds,[]);}
  assert.equal(applyRolledEffect(d,'gm',ledger,'r1','foe','fire').error,null);
});
test('undo restores PV but does not unconsume a roll; reset also keeps replay protection',()=>{
  const {ledger,record}=setup();
  const before=initialDemo();
  let d=applyRolledEffect(before,'gm',ledger,record.id,'hero','fire');
  assert.equal(getCombatant(d.present.encounter,'hero').tempHp,0);
  assert.equal(getCombatant(d.present.encounter,'hero').hp,17);
  d=dispatchDemo(d,'gm',{kind:'undo'});
  assert.equal(getCombatant(d.present.encounter,'hero').hp,22);
  assert.equal(getCombatant(d.present.encounter,'hero').tempHp,3);
  assert.ok(applyRolledEffect(d,'gm',ledger,record.id,'hero','fire').error);
  d=dispatchDemo(d,'gm',{kind:'reset'});
  assert.ok(applyRolledEffect(d,'gm',ledger,record.id,'hero','fire').error);
});
