import {test} from "node:test";
import assert from "node:assert/strict";
import {BLOOD_HUNTER_TABLE as table,BLOOD_HUNTER_SUBCLASSES as orders,BLOOD_HUNTER_PROFANE_PACT as pact,BLOOD_HUNTER_FEATURES_PT as labels,BLOOD_HUNTER_CURSES as curses,BLOOD_HUNTER_RITES as rites,BLOOD_HUNTER_PATRONS as patrons,BLOOD_HUNTER_MUTAGENS as mutagens,BLOOD_HUNTER_MUTAGEN_FORMULAS as formulas,BLOOD_HUNTER_MUTAGENS_CREATED as created} from "../src/progression/blood-hunter.ts";

test("blood hunter class and four orders retain 2022 revision metadata and legal levels",()=>{
  assert.equal(table.hitDie,10);
  assert.equal(table.skills.count,3);
  assert.deepEqual(table.featLevels,[4,8,12,16,19]);
  assert.equal(new Set(orders.map(o=>o.id)).size,4);
  assert.deepEqual([table.subclass,...table.subclasses!].map(o=>o.id),orders.map(o=>o.id));
  for (const order of orders) {
    assert.equal(order.edition,2022);
    assert.deepEqual([...new Set(order.features.map(([,at])=>at))],[3,7,11,15,18]);
    assert.ok(order.features.every(([id])=>labels[id]));
    assert.match(order.summary!,/manual/);
  }
  assert.ok(table.features.every(([id])=>labels[id]||id==="blood-hunter-subclass"||id==="blood-hunter-ability-score-improvement"));
});
test("hemocraft, malediction and rite capacities use the class level",()=>{
  assert.ok(Object.values(table.resources).every(column=>column.length===20));
  const read=(key:string,level:number)=>table.resources[key]![level-1];
  for(const [level,die,known,uses,rites] of [[1,4,1,1,0],[2,4,1,1,1],[5,6,1,1,1],[6,6,2,2,1],[7,6,2,2,2],[10,6,3,2,2],[11,8,3,2,2],[13,8,3,3,2],[14,8,4,3,3],[17,10,4,4,3],[18,10,5,4,3],[20,10,5,4,3]]) {
    assert.deepEqual([read("hemocraft_die",level!),read("blood_curses_known",level!),read("blood_maledict_uses",level!),read("crimson_rites_known",level!)],[die,known,uses,rites]);
  }
  assert.equal(table.cantrips.reduce((a,b)=>a+b,0),0);
  assert.equal(table.prepared.reduce((a,b)=>a+b,0),0);
  assert.equal(table.slots.length,0);
});
test("profane soul own pact table is not normal half- or third-caster slots",()=>{
  assert.deepEqual(pact.cantrips,[0,0,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,3,3,3]);
  assert.deepEqual(pact.known,[0,0,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,11]);
  assert.deepEqual(pact.slots,[0,0,1,1,1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2]);
  assert.deepEqual(pact.slotLevel,[0,0,1,1,1,1,2,2,2,2,2,2,3,3,3,3,3,3,4,4]);
});

test("class choice metadata has no duplicate IDs and honors level requirements",()=>{
  assert.equal(new Set(curses.map(([id])=>id)).size,8);
  assert.equal(new Set(patrons.map(([id])=>id)).size,9);
  assert.equal(rites.filter(r=>r.level<=2).length,3);
  assert.equal(rites.filter(r=>r.level<=14).length,6);
  assert.equal(new Set(mutagens.map(m=>m.id)).size,20);
  assert.equal(mutagens.filter(m=>m.level<=3).length,16);
  assert.equal(mutagens.filter(m=>m.level<=7).length,17);
  assert.deepEqual([3,7,11,15,18].map(l=>formulas[l-1]),[4,5,6,7,8]);
  assert.deepEqual([3,7,11,15,18].map(l=>created[l-1]),[1,2,2,3,3]);
});
