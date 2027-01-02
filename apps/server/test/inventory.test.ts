import assert from "node:assert/strict";
import test from "node:test";
import { emptyInventory, parseGift, parseInventory, parseTableCommand, receive } from "../../../packages/protocol/src/index.ts";

const item = { name: "Amuleto", qty: 1, note: "", slot: "necklace" as const, attuned: true };
const bag = { ...emptyInventory(), items: [item] };

test("one item per slot and at most three attuned", () => {
  assert.deepEqual(parseInventory(bag), bag);
  assert.equal(parseInventory({ ...bag, items: [item, { ...item, attuned: false }] }), undefined);
  assert.equal(parseInventory({ ...bag, items: Array(4).fill({ ...item, slot: "" }) }), undefined);
  assert.equal(parseInventory({ ...bag, coins: { ...bag.coins, gp: -1 } }), undefined);
});
test("a gift adds to the bag and moves its revision", () => {
  const next = receive(bag, parseGift({ to: "x", name: "Poção", qty: 2, coin: "gp", amount: 50 })!)!;
  assert.equal(next.revision, 1); assert.equal(next.items.length, 2); assert.equal(next.coins.gp, 50);
  assert.equal(parseGift({ to: "x", name: "", qty: 1, coin: "gp", amount: 0 }), undefined);
  assert.equal(parseTableCommand("inv:give", {})?.type, "inv:give");
});
