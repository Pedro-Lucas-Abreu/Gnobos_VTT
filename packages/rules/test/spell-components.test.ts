import test from "node:test";
import assert from "node:assert/strict";
import { planSpellComponents, rangePt } from "../src/spell-components.ts";
const normal = { verbal: true, somatic: true, material: true, materials: [
  { itemId: "herb", name: "Erva", quantity: 1, costGp: 0, consumed: false },
] };
const context = { focusEligible: true, pouchAccessible: false, inventory: {} };

test("eligible focus substitutes ordinary reusable components", () => {
  const plan = planSpellComponents(normal, context);
  assert.deepEqual(plan.satisfied, [{ itemId: "herb", via: "focus" }]);
  assert.deepEqual(plan.proposedCharges, []);
  assert.equal(plan.requiresAcknowledgement, false);
});

test("priced component remains required, and is not consumed unless explicitly defined", () => {
  const spell = { ...normal, materials: [{ itemId: "gem", name: "Gema", quantity: 1, costGp: 100, consumed: false }] };
  assert.equal(planSpellComponents(spell, context).warnings[0]?.code, "missing-material");
  assert.deepEqual(planSpellComponents(spell, { ...context, inventory: { gem: 1 } }).proposedCharges, []);
});

test("consumable components even without stated price cannot be substituted", () => {
  const spell = { ...normal, materials: [{ itemId: "dust", name: "Pó", quantity: 2, costGp: 0, consumed: true }] };
  const inventory = { dust: 3 };
  const present = planSpellComponents(spell, { ...context, inventory });
  assert.deepEqual(present.proposedCharges, [{ itemId: "dust", quantity: 2 }]);
  assert.deepEqual(inventory, { dust: 3 });
  const missing = planSpellComponents(spell, context);
  assert.deepEqual(missing.proposedCharges, []);
  assert.equal(missing.requiresAcknowledgement, true);
});

test("verbal, somatic, and unknown metadata warn instead of vetoing", () => {
  const plan = planSpellComponents({ ...normal, materials: [] }, { ...context, canSpeak: false, canGesture: false });
  assert.deepEqual(plan.warnings.map(x => x.code), ["verbal", "somatic", "unknown-material"]);
  assert.equal(plan.requiresAcknowledgement, true);
});

test("component pouch and tactical range are explicit", () => {
  const plan = planSpellComponents(normal, { ...context, focusEligible: false, pouchAccessible: true });
  assert.equal(plan.satisfied[0]?.via, "pouch");
  assert.equal(rangePt(30), "9 m / 30 pés");
  assert.equal(rangePt(5), "1,5 m / 5 pés");
});
