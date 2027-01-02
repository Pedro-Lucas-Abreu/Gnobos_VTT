import test from "node:test";
import assert from "node:assert/strict";
import {loadSrd2024} from "../src/srd2024.ts";
import {filterSpells} from "../src/spells.ts";

test("the local SRD 5.2 catalog loads, validates and is searchable in both languages",async()=>{
  const spells=await loadSrd2024();
  assert.equal(spells.length,339);
  assert.equal(new Set(spells.map(s=>s.id)).size,339);
  assert.equal(filterSpells(spells,{query:"bola de fogo"})[0]?.name,"Fireball");
  const cure=spells.find(s=>s.id==="srd-2024:cure-wounds")!;
  assert.match(cure.description,/2d8/);
  assert.equal(cure.edition,"5e-2024");
});
