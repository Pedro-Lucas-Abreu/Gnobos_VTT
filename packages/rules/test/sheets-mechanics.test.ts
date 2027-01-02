import test from 'node:test';
import assert from 'node:assert/strict';
import {abilityModifier,proficiencyBonus,deriveSheet,deriveCheck,newSheet,validateSheet} from '../src/sheets/sheet.ts';
import {parseExpression,RollLedger} from '../src/dice/roller.ts';
import {initialSheets,updateSheet} from '../../../apps/web/src/features/rules/sheets/demo.ts';
test('5e ability modifiers including negative odd scores, proficiency level boundaries',()=>{
 assert.deepEqual([1,3,8,9,10,11,12,19,20,30].map(abilityModifier),[-5,-4,-1,-1,0,0,1,4,5,10]);
 assert.deepEqual([1,4,5,8,9,12,13,16,17,20].map(proficiencyBonus),[2,2,3,3,4,4,5,5,6,6]);
 assert.throws(()=>abilityModifier(0));assert.throws(()=>proficiencyBonus(21));
});
test('skills, expertise, saves, initiative, passive and spells derive from current scores',()=>{
 const base=newSheet('mage');
 const s=validateSheet({...base,level:5,abilities:{...base.abilities,wis:15,int:18,dex:7},skills:{...base.skills,perception:2,arcana:1},saves:{...base.saves,wis:true},spellAbility:'int',initiativeBonus:2});
 const d=deriveSheet(s);
 assert.equal(d.skills.perception,8);assert.equal(d.passivePerception,18);
 assert.equal(d.skills.arcana,7);assert.equal(d.saves.wis,5);assert.equal(d.saves.int,4);
 assert.equal(d.initiative,0);assert.deepEqual(d.spell,{modifier:4,attack:7,dc:15});
 assert.equal(deriveCheck(s,{kind:'initiative'}).expression,'1d20');
 assert.equal(deriveCheck(s,{kind:'ability',ability:'dex'}).expression,'1d20-2');
 assert.equal(deriveCheck(s,{kind:'save',ability:'wis'}).purpose,'save');
 assert.equal(deriveCheck(s,{kind:'spellAttack'}).purpose,'attack');
 assert.throws(()=>deriveCheck(base,{kind:'spellAttack'}));
});
test('strict JSON round trip validates schema, identity and each bound',()=>{
 const s=newSheet('hero');
 assert.deepEqual(validateSheet(JSON.parse(JSON.stringify(s))),s);
 for(const invalid of [
  {...s,actorId:'bad actor'},{...s,schemaVersion:2},{...s,level:1.5},
  {...s,abilities:{...s.abilities,str:31}},{...s,skills:{...s.skills,athletics:3}},
  {...s,saves:{...s.saves,wis:1}},{...s,armorClass:41},{...s,initiativeBonus:21},
  {...s,spellAbility:'magic'},{...s,extra:true},{...s,skills:{}},
 ])assert.throws(()=>validateSheet(invalid));
});
test('contextual roll uses same ledger, signed formula and advantage',()=>{
 const s=initialSheets().hero;
 const c=deriveCheck(s,{kind:'skill',skill:'athletics'});
 assert.equal(c.expression,'1d20+5');assert.equal(parseExpression(c.expression,'advantage').canonical,'2d20kh1+5');
 const values=[2,17];
 const ledger=new RollLedger(()=>values.shift()!,()=>0);
 const r=ledger.resolve({id:'test',actorId:'aren',expression:c.expression,purpose:c.purpose,visibility:'public',advantage:'advantage'});
 assert.equal(r.result.total,23);
});
test('player only edits own fixture; GM edits NPC, identity cannot be replaced',()=>{
 const sheets=initialSheets();
 assert.throws(()=>updateSheet(sheets,'player','mage',sheets.mage));
 assert.throws(()=>updateSheet(sheets,'gm','hero',sheets.mage));
 assert.throws(()=>updateSheet(sheets,'gm','missing',newSheet('missing')));
 const next=updateSheet(sheets,'player','hero',{...sheets.hero,level:5});
 assert.equal(next.hero.level,5);assert.equal(sheets.hero.level,4);
 assert.equal(deriveCheck(next.hero,{kind:'skill',skill:'athletics'}).expression,'1d20+6');
 assert.equal(updateSheet(next,'gm','mage',{...sheets.mage,level:6}).mage.level,6);
});
