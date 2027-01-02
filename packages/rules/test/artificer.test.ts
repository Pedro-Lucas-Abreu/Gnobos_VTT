import test from "node:test";
import assert from "node:assert/strict";
import rawData from "../src/data/srd-5.2-progression.ts";
const data=rawData as {classes:{ranger:{slots:readonly (readonly number[])[]}};spells:readonly {id:string}[]};
import {
  ARTIFICER_FEATURES_PT, ARTIFICER_FIXED_CANTRIP, ARTIFICER_MISSING_SPELL_IDS,
  ARTIFICER_SPELL_IDS, ARTIFICER_SUBCLASSES, ARTIFICER_SUBCLASS_MISSING_SPELL_IDS, ARTIFICER_TABLE,
  ARTIFICER_SUBCLASS_TOOLS, ARTIFICER_SUBCLASS_TRAINING, ARTIFICER_EXTRA_ATTACK_SUBCLASSES,
  artificerSubclassId,
} from "../src/progression/artificer.ts";

test("Artificer 2025 uses 20 half-caster levels, preparing independently",()=>{
  assert.equal(ARTIFICER_TABLE.hitDie,8);
  assert.equal(ARTIFICER_TABLE.slots.length,20);
  assert.deepEqual(ARTIFICER_TABLE.slots,data.classes.ranger.slots);
  assert.deepEqual(ARTIFICER_TABLE.prepared,[2,3,4,5,6,6,7,7,9,9,10,10,11,11,12,12,14,14,15,15]);
  assert.deepEqual(ARTIFICER_TABLE.cantrips.filter((n,i)=>!i||n!==ARTIFICER_TABLE.cantrips[i-1]),[2,3,4]);
  assert.deepEqual(ARTIFICER_TABLE.featLevels,[4,8,12,16]);
  for(const values of Object.values(ARTIFICER_TABLE.resources)) assert.equal(values.length,20);
  assert.equal(ARTIFICER_TABLE.resources.artificer_attunements![17],6);
  assert.equal(ARTIFICER_TABLE.resources.artificer_items![17],6);
  assert.equal(ARTIFICER_TABLE.resources.artificer_plans![17],8);
});
test("Artificer lists have only implemented spell records, excluding the separately fixed cantrip",()=>{
  const srd=new Set(data.spells.map(s=>s.id));
  assert.equal(ARTIFICER_SPELL_IDS.size,73);
  assert.ok(ARTIFICER_SPELL_IDS.has("cure-wounds"));
  assert.ok(!ARTIFICER_SPELL_IDS.has(ARTIFICER_FIXED_CANTRIP));
  assert.ok(srd.has(ARTIFICER_FIXED_CANTRIP));
  assert.ok([...ARTIFICER_SPELL_IDS].every(id=>srd.has(id)));
  assert.equal(ARTIFICER_MISSING_SPELL_IDS.length,7);
  assert.ok(ARTIFICER_MISSING_SPELL_IDS.every(id=>!srd.has(id)));
  assert.equal(ARTIFICER_SUBCLASS_MISSING_SPELL_IDS.length,5);
  assert.ok(ARTIFICER_SUBCLASS_MISSING_SPELL_IDS.every(id=>!srd.has(id)));
  for(const row of ARTIFICER_SUBCLASSES) for(const ids of Object.values(row.always))assert.ok(ids.every(id=>srd.has(id)));
});
test("Six distinct modern subclasses, not duplicate playtest versions",()=>{
  assert.equal(ARTIFICER_SUBCLASSES.length,6);
  assert.equal(new Set(ARTIFICER_SUBCLASSES.map(row=>row.id)).size,6);
  assert.equal(ARTIFICER_SUBCLASSES.filter(row=>row.edition===2025).length,5);
  assert.equal(ARTIFICER_SUBCLASSES.find(row=>row.id===artificerSubclassId("reanimator"))?.edition,2026);
  for(const row of ARTIFICER_SUBCLASSES){
    assert.deepEqual(row.features.map(([,level])=>level),[3,5,9,15]);
    for(const [id] of row.features)assert.ok(ARTIFICER_FEATURES_PT[id]);
    assert.ok(ARTIFICER_SUBCLASS_TOOLS[row.id]?.length);
  }
  assert.ok(ARTIFICER_SUBCLASS_TRAINING[artificerSubclassId("armorer")]?.includes("heavy-armor"));
  assert.ok(ARTIFICER_EXTRA_ATTACK_SUBCLASSES.has(artificerSubclassId("battle-smith")));
  assert.ok(!ARTIFICER_EXTRA_ATTACK_SUBCLASSES.has(artificerSubclassId("reanimator")));
});
