import {test} from "node:test";
import assert from "node:assert/strict";
import {
  REVIEWED_SUBCLASSES, REVIEWED_SUBCLASS_FEATURES, isReviewedSupplementalSubclass, reviewedSubclassPassives,
} from "../src/progression/reviewed-subclasses.ts";
import { DEFAULT_SUBCLASSES } from "../src/data/supplemental-subclasses.ts";
import data from "../src/data/srd-5.2-progression.ts";

const rows=Object.entries(REVIEWED_SUBCLASSES).flatMap(([classId,subclasses])=>subclasses.map(row=>({classId,...row})));
test("reviewed subclass lineage IDs match the existing table catalog, without collisions",()=>{
  assert.equal(rows.length,119);
  assert.equal(new Set(rows.map(s=>s.id)).size,rows.length);
  for(const row of rows){
    const old=DEFAULT_SUBCLASSES.find(s=>row.id===`hb-s-${s.classId}-${s.lineage}`);
    assert.ok(old,row.id);
    assert.equal(old.edition,row.edition);
    assert.ok(isReviewedSupplementalSubclass(row.id));
    assert.match(row.sourceUrl,/^https:\/\//);
    for(const [feature,level] of row.features) {
      assert.ok(level>=3&&level<=20,feature);
      assert.ok(REVIEWED_SUBCLASS_FEATURES[feature],feature);
    }
  }
  assert.equal(isReviewedSupplementalSubclass("hb-s-druid-primeval"),false);
});

test("automatic spell access contains only actual SRD spells of valid circles for the owner's level",()=>{
  const rules=data as {spells:readonly {id:string;level:number}[];classes:Record<string,{slots:readonly (readonly number[])[]}>};
  const bySpell=new Map(rules.spells.map(s=>[s.id,s]));
  for(const row of rows) {
    const seen=new Set<string>();
    for(const [level,ids] of Object.entries(row.always)){
      const slots=rules.classes[row.classId]!.slots[Number(level)-1]!;
      for(const id of ids){
        const record=bySpell.get(id);
        assert.ok(record,`${row.id}: ${id}`);
        assert.ok(!record.level||slots.some((count,index)=>count>0&&index+1>=record.level),`${row.id}: ${id}, level ${level}`);
        assert.ok(!seen.has(id),`${row.id}: duplicated ${id}`);
        seen.add(id);
      }
    }
    for(const [level,names] of Object.entries(row.missingSpells)){
      assert.ok(names.length>0);
      assert.ok(row.features.some(([id,at])=>id.endsWith(`missing-spells-${level}`)&&at===Number(level)));
    }
  }
});
test("2024 entry for legacy Wildfire, plus conditional Stars cannot invent unconditional preparation",()=>{
  const wildfire=REVIEWED_SUBCLASSES.druid!.find(s=>s.id.endsWith("-wildfire"))!;
  assert.deepEqual(wildfire.always[3],["burning-hands","cure-wounds","flaming-sphere","scorching-ray"]);
  assert.deepEqual(wildfire.always[5],["plant-growth","revivify"]);
  const stars=REVIEWED_SUBCLASSES.druid!.find(s=>s.id.endsWith("-stars"))!;
  assert.deepEqual(stars.always,{});
  assert.match(REVIEWED_SUBCLASS_FEATURES["hb-s-druid-stars-star-map"]![1],/segurar o mapa/);
});
test("subclass unconditional passives are level- and subclass-specific",()=>{
  assert.deepEqual(reviewedSubclassPassives("hb-s-cleric-war",16,3).resistance,[]);
  assert.deepEqual(reviewedSubclassPassives("hb-s-cleric-war",17,3).resistance,["bludgeoning","piercing","slashing"]);
  assert.deepEqual(reviewedSubclassPassives("hb-s-sorcerer-aberrant",5,3).resistance,[]);
  assert.deepEqual(reviewedSubclassPassives("hb-s-sorcerer-aberrant",6,3).resistance,["psychic"]);
  assert.equal(reviewedSubclassPassives("hb-s-paladin-glory",6,0).speedFeet,0);
  assert.equal(reviewedSubclassPassives("hb-s-paladin-glory",7,0).speedFeet,10);
  assert.equal(reviewedSubclassPassives("hb-s-ranger-gloom-stalker",3,-1).initiative,-1);
  assert.equal(reviewedSubclassPassives("hb-s-ranger-gloom-stalker",2,5).initiative,0);
  assert.equal(reviewedSubclassPassives("hb-s-ranger-fey-wanderer",3,-1).charismaChecks,1);
  assert.equal(reviewedSubclassPassives("hb-s-ranger-fey-wanderer",3,4).charismaChecks,4);
  assert.equal(reviewedSubclassPassives("hb-s-ranger-fey-wanderer",2,4).charismaChecks,0);
});
