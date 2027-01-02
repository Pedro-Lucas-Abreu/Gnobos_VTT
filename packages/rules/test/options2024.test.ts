import test from "node:test";
import assert from "node:assert/strict";
import {loadOptions2024} from "../src/options2024.ts";

test("SRD 5.2 feats and classes are complete enough to read",async()=>{
  const {feats,classes}=await loadOptions2024();
  assert.equal(feats.length,17);
  assert.equal(classes.length,12);
  for(const c of classes){
    assert.deepEqual(c.levels.map(l=>l.level),Array.from({length:20},(_,i)=>i+1),c.name);
    assert.ok(c.features.length&&c.subclasses[0]!.features.length,c.name);
    assert.ok([...c.features,...c.subclasses[0]!.features].every(f=>f.name&&f.description&&f.level>=1&&f.level<=20),c.name);
  }
  assert.doesNotMatch(classes[0]!.features[0]!.description,/Blud- geoning/);
});
