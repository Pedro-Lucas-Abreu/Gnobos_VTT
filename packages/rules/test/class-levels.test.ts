import test from "node:test";
import assert from "node:assert/strict";
import { advanceClass, availableClassAdvances, migrateSingleClass, levelsByClass } from "../src/progression/class-levels.ts";
const rules = {
  mage: { alternatives: [{ int: 13 }] },
  warrior: { alternatives: [{ str: 13 }, { dex: 13 }] },
  scout: { alternatives: [{ dex: 13, wis: 13 }] },
};
const scores = { int: 14, str: 8, dex: 14, wis: 14 };

test("preserves prior levels and original first class across multiclass", () => {
  const old = migrateSingleClass("mage", 3, rules);
  const next = advanceClass(old, "warrior", 3, scores, rules);
  assert(next.ok);
  assert.equal(next.totalLevel, 4);
  assert.equal(next.classLevel, 1);
  assert.equal(next.firstClass, "mage");
  assert.deepEqual(next.levels, { mage: 3, warrior: 1 });
  assert.deepEqual(levelsByClass(old), { mage: 3 });
});

test("no arbitrary two-class limit; twenty levels total", () => {
  let history: readonly string[] = [];
  for (let i = 0; i < 20; i++) {
    const next = advanceClass(history, ["mage", "warrior", "scout"][i % 3]!, i, scores, rules);
    assert(next.ok);
    history = next.history;
  }
  assert.equal(Object.keys(levelsByClass(history)).length, 3);
  assert.equal(advanceClass(history, "mage", 20, scores, rules).ok, false);
});
test("all twenty distinct classes are permitted if campaign catalog allows them", () => {
  const custom = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`class-${i}`, { alternatives: [] }]));
  let history: readonly string[] = [];
  for (const id of Object.keys(custom)) {
    const next = advanceClass(history, id, history.length, {}, custom);
    assert(next.ok); history = next.history;
  }
  assert.equal(Object.keys(levelsByClass(history)).length, 20);
});

test("entry checks old and new prerequisites, accepts OR, denies stale/unknown", () => {
  const options = availableClassAdvances(["mage"], { ...scores, wis: 10 }, rules);
  assert.equal(options.find(x => x.id === "warrior")?.blocked, undefined);
  assert(options.find(x => x.id === "scout")?.blocked);
  assert.equal(advanceClass(["mage"], "warrior", 1, { ...scores, int: 8 }, rules).ok, false);
  assert.equal(advanceClass(["mage"], "mage", 0, scores, rules).ok, false);
  assert.equal(advanceClass(["mage"], "missing", 1, scores, rules).ok, false);
});
