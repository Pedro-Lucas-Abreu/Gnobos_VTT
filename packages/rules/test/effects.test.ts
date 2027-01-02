import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySheet,type Sheet} from "../../protocol/src/index.ts";
import {attackEffects,togglesOf} from "../src/effects.ts";
import {WEAPON_NAMES} from "../src/progression/gear-pt.ts";

const hero=(classId:"fighter"|"barbarian",weapon:string,styles:string[]=[],gear:string[]=[],level=1):Sheet=>({
  ...emptySheet(),classId,level,attacks:[{name:WEAPON_NAMES[weapon]!,ability:"str",proficient:true,bonus:0,damage:"1d8"}],
  hero:{lists:{styles,gear}} as unknown as Sheet["hero"],
});

test("each style applies only with the weapon it asks for",()=>{
  assert.equal(attackEffects(hero("fighter","greatsword",["great-weapon-fighting"])).minDie,3);
  assert.equal(attackEffects(hero("fighter","longsword",["great-weapon-fighting"])).minDie,3);
  assert.equal(attackEffects(hero("fighter","longsword",["great-weapon-fighting"],["shield"])).minDie,1);
  assert.equal(attackEffects(hero("fighter","longbow",["great-weapon-fighting"])).minDie,1);
  assert.equal(attackEffects(hero("fighter","longbow",["archery"])).attack,2);
  assert.equal(attackEffects(hero("fighter","longsword",["archery"])).attack,0);
  assert.equal(attackEffects(hero("fighter","longsword",["dueling"])).damage,2);
  assert.equal(attackEffects(hero("fighter","greatsword",["dueling"])).damage,0);
  assert.equal(attackEffects(hero("fighter","greatsword")).minDie,1);
});

test("rage needs to be switched on, and heavy armor forbids it",()=>{
  const raging=hero("barbarian","greatsword",[],[],9);
  assert.deepEqual(togglesOf(raging).map(t=>[t.id,t.uses>0]),[["rage",true]]);
  assert.equal(attackEffects(raging).damage,0);
  const on=attackEffects(raging,new Set(["rage"]));
  assert.equal(on.damage,3);assert.equal(on.resist.length,3);
  assert.equal(togglesOf(hero("barbarian","greatsword",[],["chain-mail"])).length,0);
  assert.equal(togglesOf(hero("fighter","greatsword")).length,0);
});

test("Archery and Thrown Weapon Fighting use weapon category and delivery", () => {
  const styles = ["archery", "hb-f-thrown-weapon-fighting"];
  const dagger = hero("fighter", "dagger", styles);
  assert.equal(attackEffects(dagger).damage, 0);
  assert.equal(attackEffects(dagger, new Set(), 3).damage, 2);
  assert.equal(attackEffects(dagger, new Set(), 3).attack, 0);
  const dart = attackEffects(hero("fighter", "dart", styles));
  assert.deepEqual([dart.attack, dart.damage], [2, 2]);
  assert.equal(attackEffects(hero("fighter", "longbow", styles), new Set(), 3).damage, 0);
  assert.equal(attackEffects(hero("fighter", "longsword", ["dueling", "hb-f-dueling"])).damage, 2);
});
