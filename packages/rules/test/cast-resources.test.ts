import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyInventory, emptySheet, parseTableCommand, SPELL_CAST } from "../../protocol/src/index.ts";
import { inventoryComponentPlan, consumeSpellMaterials } from "../src/cast-inventory.ts";
import { availableSlotPools, emptySlotPools, firstAvailableSlot, spendSlot } from "../src/spell-slots.ts";
import { loadSrd2024 } from "../src/srd2024.ts";

const item = (name: string, qty = 1, slot: ""|"mainHand" = "") => ({name,qty,slot,note:"",attuned:false});
test("a priced consumed portion is only deducted after agreement, and never converted to coins", async () => {
  const spell = (await loadSrd2024()).find(s => s.id === "srd-2024:greater-restoration")!;
  const bag = {...emptyInventory(), revision:3, coins:{...emptyInventory().coins,gp:999}, items:[item("Pó de diamante (100 PO)",2),item("Pó de diamante",8)]};
  const plan = inventoryComponentPlan(spell, undefined, bag);
  assert.deepEqual(plan.proposedCharges,[{itemId:"diamond-dust-100gp",quantity:1}]);
  assert.equal(bag.items[0]!.qty,2);
  const next = consumeSpellMaterials(bag,3,plan.proposedCharges)!;
  assert.equal(next.revision,4); assert.equal(next.items[0]!.qty,1); assert.equal(next.items[1]!.qty,8);
  assert.deepEqual(next.coins,bag.coins);
  assert.equal(consumeSpellMaterials(next,3,plan.proposedCharges),undefined);
  const missing = inventoryComponentPlan(spell,undefined,{...bag,items:[item("Pó de diamante",8)]});
  assert.equal(missing.proposedCharges.length,0); assert.ok(missing.warnings.length);
});
test("eligible equipped focus or pouch covers a normal material but cannot replace priced components", async () => {
  const catalog=await loadSrd2024(), spell=catalog.find(s=>s.id==="srd-2024:fireball")!, pricey=catalog.find(s=>s.id==="srd-2024:chromatic-orb")!;
  const sheet={...emptySheet(),classId:"wizard" as const};
  const focus={...emptyInventory(),items:[item("Foco arcano",1,"mainHand")]};
  assert.ok(inventoryComponentPlan(spell,sheet,focus).satisfied.some(s=>s.via==="focus"));
  assert.ok(inventoryComponentPlan(spell,{...sheet,classId:"fighter"},focus).warnings.length);
  assert.ok(inventoryComponentPlan(spell,sheet,{...emptyInventory(),items:[item("Bolsa de componentes")]}).satisfied.some(s=>s.via==="pouch"));
  assert.ok(inventoryComponentPlan(pricey,sheet,focus).warnings.length);
});
test("normal and Pact spend separately, rank is validated, legacy aggregate is conserved",()=>{
  const max={normal:[4,3,3,2],pact:[2]},spent=emptySlotPools();
  const old=availableSlotPools(max,spent,5); assert.deepEqual(old,{normal:[0,2,3,2],pact:[2]});
  const next=spendSlot(max,spent,{pool:"pact",level:1},1)!;
  assert.deepEqual(availableSlotPools(max,next),{normal:[4,3,3,2],pact:[1]});
  assert.equal(spendSlot(max,next,{pool:"pact",level:1},2),undefined);
  assert.deepEqual(firstAvailableSlot(max,3),{pool:"normal",level:3});
  assert.equal(firstAvailableSlot(max,5),undefined);
});
test("casting payload accepts only valid resource selection",()=>{
  const cmd={name:"Restauração maior",level:5,visual:"circle",color:"#bbccdd",x:0,y:0,spellId:"srd-2024:greater-restoration",componentMode:"inventory",inventoryRevision:3};
  assert.ok(parseTableCommand(SPELL_CAST,{...cmd,slot:{pool:"normal",level:5}}));
  for(const bad of [{...cmd,inventoryRevision:-1},{...cmd,slot:{pool:"normal",level:0}},{...cmd,slot:{pool:"gold",level:1}},{...cmd,slot:{pool:"pact",level:1,qty:99}}])
    assert.equal(parseTableCommand(SPELL_CAST,bad),undefined);
});

test("Pact expenditure survives an increase in spell circle, and a new slot is still available",()=>{
  const spent={normal:[1],pact:[1,1]};
  assert.deepEqual(availableSlotPools({normal:[4,2],pact:[0,0,2]},spent),{normal:[3,2],pact:[0,0,0]});
  assert.deepEqual(availableSlotPools({normal:[4,2],pact:[0,0,3]},spent),{normal:[3,2],pact:[0,0,1]});
  const pools=availableSlotPools({normal:[4,2],pact:[0,0,3]},spent);
  const next=spendSlot(pools,spent,{pool:"pact",level:3},1)!;
  assert.deepEqual(availableSlotPools({normal:[4,2],pact:[0,0,3]},next),{normal:[3,2],pact:[0,0,0]});
});
