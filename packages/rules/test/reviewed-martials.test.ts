import {test} from "node:test";
import assert from "node:assert/strict";
import {battleMasterManeuversKnown,BATTLE_MASTER_MANEUVERS,psionicDice,superiorityDice,zealotHealingDice} from "../src/progression/reviewed-martials.ts";

test("Battle Master progression uses individual Fighter levels for dice and maneuver capacities",()=>{
  assert.deepEqual(superiorityDice(2),{count:0,faces:0});
  assert.deepEqual(superiorityDice(3),{count:4,faces:8});
  assert.deepEqual(superiorityDice(7),{count:5,faces:8});
  assert.deepEqual(superiorityDice(10),{count:5,faces:10});
  assert.deepEqual(superiorityDice(15),{count:6,faces:10});
  assert.deepEqual(superiorityDice(18),{count:6,faces:12});
  assert.equal(BATTLE_MASTER_MANEUVERS.length,19);
  assert.equal(new Set(BATTLE_MASTER_MANEUVERS.map(m=>m.id)).size,19);
  assert.deepEqual([2,3,6,7,9,10,14,15,20].map(battleMasterManeuversKnown),[0,3,3,5,5,7,7,9,9]);
});
test("Psi Warrior and Soulknife each get class-local dice, Zealot gets class-local healing dice",()=>{
  assert.deepEqual([2,3,5,9,11,13,17].map(psionicDice),[
    {count:0,faces:0},{count:4,faces:6},{count:6,faces:8},{count:8,faces:8},
    {count:8,faces:10},{count:10,faces:10},{count:12,faces:12},
  ]);
  assert.deepEqual([2,3,6,12,17,20].map(zealotHealingDice),[0,4,5,6,7,7]);
});
