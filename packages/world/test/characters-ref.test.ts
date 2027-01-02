import {test} from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_APPEARANCE,SPECIES,HAIR,OUTFITS,WEAPONS,ACCESSORIES,DIRECTIONS} from "../src/characters/appearance.ts";
import type {ModularAppearance} from "../src/characters/appearance.ts";
import {encodeAppearanceId,decodeAppearanceId,toAppearanceRef,fromAppearanceRef,MAX_APPEARANCE_ID} from "../src/characters/ref.ts";
import {createCompositionCache} from "../src/characters/cache.ts";
import {composeCharacter,animationFrame} from "../src/characters/pixels.ts";

test("every catalog combination round-trips through a short canonical id",()=>{
  for(const species of SPECIES)for(const hair of HAIR)for(const outfit of OUTFITS)for(const weapon of WEAPONS)for(const accessory of ACCESSORIES){
    const a:ModularAppearance={...DEFAULT_APPEARANCE,species,hair,outfit,weapon,accessory};
    const id=encodeAppearanceId(a);
    assert.ok(id.length<=MAX_APPEARANCE_ID);
    assert.deepEqual(decodeAppearanceId(id),a);
  }
});
test("references reject forged, non-canonical or unversioned input and drop extra fields",()=>{
  const ref=toAppearanceRef(DEFAULT_APPEARANCE),id=ref.appearanceId;
  for(const bad of [null,7,"",id.toUpperCase(),id.replace("d49a77","D49A77"),id+".x",id.replace("human","dragon"),
    id.replace("gnobos-original-v1","other"),id.replace("d49a77","zzzzzz"),"x".repeat(5000)]){
    assert.throws(()=>decodeAppearanceId(bad));
  }
  for(const bad of [null,undefined,"x",{appearanceId:id},{schemaVersion:2,appearanceId:id}])assert.throws(()=>fromAppearanceRef(bad));
  assert.deepEqual(fromAppearanceRef({...ref,role:"gm"}),DEFAULT_APPEARANCE);
});
test("imported sprites are not shareable",()=>{
  const sprite={...DEFAULT_APPEARANCE,kind:"sprite"} as never;
  assert.throws(()=>toAppearanceRef(sprite));
});
test("cache reuses frames, matches direct composition and stays bounded",()=>{
  const cache=createCompositionCache(3);
  const first=cache.frame(DEFAULT_APPEARANCE,"south","walk",130);
  assert.equal(cache.frame({...DEFAULT_APPEARANCE},"south","walk",249),first);
  assert.deepEqual(first,composeCharacter(DEFAULT_APPEARANCE,"south","walk",130));
  assert.ok(Object.isFrozen(first)&&Object.isFrozen(first[0]));
  for(const direction of DIRECTIONS)cache.frame(DEFAULT_APPEARANCE,direction,"idle",0);
  assert.equal(cache.size,3);
  assert.notEqual(cache.frame(DEFAULT_APPEARANCE,"south","walk",130),first);
  assert.throws(()=>createCompositionCache(0),RangeError);
});
test("non-finite animation times fall back to the first frame",()=>{
  for(const t of [NaN,Infinity,-Infinity,-50]){
    assert.equal(animationFrame("walk",t),0);
    assert.deepEqual(composeCharacter(DEFAULT_APPEARANCE,"south","walk",t),composeCharacter(DEFAULT_APPEARANCE,"south","walk",0));
  }
});
