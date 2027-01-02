import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySheet,type ClassId,type Sheet} from "../../protocol/src/index.ts";
import {NO_HERO} from "../src/progression/choices.ts";
import {alwaysPreparedForClass} from "../src/progression/derive.ts";
import {castingSourcesFor} from "../src/progression/casting-sources.ts";
import {REVIEWED_SUBCLASSES} from "../src/progression/reviewed-subclasses.ts";

function multiclass(id:ClassId,level:number,subclass:string):Sheet {
  const secondary:ClassId=id==="wizard"?"bard":"wizard";
  return {...emptySheet(),classId:secondary,level:level+2,hero:{...NO_HERO,classHistory:[secondary,secondary,...Array<ClassId>(level).fill(id)],classProgress:{
    [secondary]:{subclass:"",lists:{}},[id]:{subclass,lists:{}},
  }}};
}
test("arcane subclasses preserve catalog IDs and mark absent spells rather than inventing records",()=>{
  const warlock = REVIEWED_SUBCLASSES.warlock!;
  const archfey=warlock.find(r=>r.id==="hb-s-warlock-archfey")!;
  assert.deepEqual(archfey.always[3],["calm-emotions","faerie-fire","misty-step","phantasmal-force","sleep"]);
  assert.deepEqual(archfey.always[9],["dominate-person","seeming"]);
  const celestial=warlock.find(r=>r.id==="hb-s-warlock-celestial")!;
  assert.ok(celestial.always[3]!.includes("light"));
  assert.ok(celestial.always[3]!.includes("sacred-flame"));
  assert.deepEqual(celestial.missingSpells[9],["Summon Celestial"]);
  const elder=warlock.find(r=>r.id==="hb-s-warlock-great-old-one")!;
  assert.deepEqual(elder.always[10],["hex"]);
  assert.deepEqual(elder.missingSpells[5],["Hunger of Hadar"]);
  const vestige=warlock.find(r=>r.id==="hb-s-warlock-vestige-patron")!;
  assert.deepEqual(vestige.always,{}); // domain-dependent; no fictional unconditional access
  assert.match(vestige.summary??"",/domínio não é aplicada automaticamente/);
});
test("subclass spells use individual class levels and owning casting ability",()=>{
  const glamour=(lv:number)=>multiclass("bard",lv,"hb-s-bard-glamour");
  assert.deepEqual(alwaysPreparedForClass(glamour(3),"bard"),["charm-person","mirror-image"]);
  assert.ok(!alwaysPreparedForClass(glamour(5),"bard").includes("command"));
  assert.deepEqual(alwaysPreparedForClass(glamour(6),"bard"),["charm-person","mirror-image","command"]);
  assert.equal(castingSourcesFor(glamour(6),"command")[0]?.ability,"cha");
  const abjurer=(lv:number)=>multiclass("wizard",lv,"hb-s-wizard-abjurer");
  assert.ok(!alwaysPreparedForClass(abjurer(9),"wizard").includes("counterspell"));
  assert.deepEqual(alwaysPreparedForClass(abjurer(10),"wizard"),["counterspell","dispel-magic"]);
  assert.equal(castingSourcesFor(abjurer(10),"dispel-magic")[0]?.ability,"int");
  const undead=(lv:number)=>multiclass("warlock",lv,"hb-s-warlock-undead");
  assert.ok(!alwaysPreparedForClass(undead(4),"warlock").includes("speak-with-dead"));
  assert.ok(alwaysPreparedForClass(undead(5),"warlock").includes("speak-with-dead"));
  assert.equal(castingSourcesFor(undead(5),"speak-with-dead")[0]?.ability,"cha");
});
