import {test} from "node:test";
import assert from "node:assert/strict";
import {CLASS_IDS,emptySheet,initiativeMod,skillMod,saveMod,type ClassId,type Sheet} from "../../protocol/src/index.ts";
import {NO_HERO} from "../src/progression/choices.ts";
import {alwaysPreparedForClass,attacksPerAction,pactSlotsOf,slotsOf,speedFeet,trainingOf} from "../src/progression/derive.ts";
import {attackEffects} from "../src/effects.ts";
import {multiclassBlock} from "../src/progression/class-levels.ts";
import {entryName} from "../src/progression/display.ts";

function hero(classes:readonly [ClassId,number,string][]):Sheet{
  const history=classes.flatMap(([id,n])=>Array<ClassId>(n).fill(id));
  return {...emptySheet(),classId:history[0]!,level:history.length,abilities:{str:16,dex:14,con:14,int:16,wis:16,cha:14},hero:{...NO_HERO,classHistory:history,classProgress:Object.fromEntries(classes.map(([id,,subclass])=>[id,{subclass,lists:{}}]))}};
}
test("fourteen supported classes; Artificer uses rounded-up half casting plus separate Warlock pact",()=>{
  assert.equal(CLASS_IDS.length,14);
  const sheet=hero([["artificer",5,"hb-s-artificer-armorer"],["warlock",2,""],["wizard",3,""]]);
  assert.deepEqual(slotsOf(sheet),[4,3,3,0,0,0,0,0,0]);
  assert.deepEqual(pactSlotsOf(sheet).filter(Boolean),[2]);
  assert.ok(alwaysPreparedForClass(sheet,"artificer").includes("mending"));
  assert.ok(trainingOf(sheet).includes("heavy-armor"));
  assert.equal(attacksPerAction(sheet),2);
  assert.equal(multiclassBlock(sheet,"blood-hunter"),undefined);
  assert.match(multiclassBlock({...sheet,abilities:{...sheet.abilities,int:12}},"blood-hunter")!,/Inteligência/);
});
test("Blood Hunter is not a regular spellcaster and physical save effects use class level",()=>{
  const sheet=hero([["blood-hunter",10,"hb-s-blood-hunter-mutant"],["fighter",5,"champion"]]);
  assert.deepEqual(slotsOf(sheet),[]);
  assert.equal(attacksPerAction(sheet),2);
  assert.equal(speedFeet(sheet),35);
  assert.equal(saveMod(sheet,"dex"),5);
  assert.equal(saveMod(sheet,"wis"),3);
  assert.equal(entryName("options","bh-rite:flame"),"Rito da Chama");
  assert.match(entryName("options","bh-mutagen:celerity"),/Celeridade/);
});
test("reviewed subclass passives are calculated from each individual class level",()=>{
  const fey=hero([["fighter",5,"champion"],["ranger",3,"hb-s-ranger-fey-wanderer"]]);
  assert.equal(skillMod(fey,"persuasion"),5);
  const gloom=hero([["fighter",5,"champion"],["ranger",3,"hb-s-ranger-gloom-stalker"]]);
  assert.equal(initiativeMod(gloom),5);
  const war=hero([["fighter",3,"champion"],["cleric",17,"hb-s-cleric-war"]]);
  assert.deepEqual(attackEffects(war).resist,["bludgeoning","piercing","slashing"]);
  assert.deepEqual(attackEffects(hero([["fighter",4,"champion"],["cleric",16,"hb-s-cleric-war"]])).resist,[]);
});
