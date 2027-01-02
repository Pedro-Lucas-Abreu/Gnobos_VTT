import assert from "node:assert/strict";
import test from "node:test";
import { emptySheet, parseSheet, resolveCheck, skillMod, parseTableCommand, type Sheet } from "../../../packages/protocol/src/index.ts";

const sheet: Sheet = {
  classId: "rogue", level: 5, abilities: { str: 8, dex: 18, con: 14, int: 12, wis: 10, cha: 16 },
  saves: ["dex", "int"], skills: { intimidation: 1, stealth: 2 },
  attacks: [{ name: "Rapieira", ability: "dex", proficient: true, bonus: 1, damage: "1d8" }],
};
const expression = (kind: Parameters<typeof resolveCheck>[1]["kind"], key: string) => resolveCheck(sheet, { kind, key })?.expression;

test("checks use the right ability and proficiency", () => {
  assert.equal(expression("skill", "intimidation"), "1d20+6");
  assert.equal(expression("skill", "stealth"), "1d20+10");
  assert.equal(expression("skill", "athletics"), "1d20-1");
  assert.equal(expression("skill", "perception"), "1d20");
  assert.equal(expression("save", "dex"), "1d20+7");
  assert.equal(expression("save", "cha"), "1d20+3");
  assert.equal(expression("attack", "0"), "1d20+8");
  assert.equal(expression("damage", "0"), "1d8+5");
  assert.equal(expression("critical", "0"), "2d8+5");
  assert.equal(expression("attack", "1"), undefined);
  assert.equal(expression("skill", "toString"), undefined);
});
test("a bard adds half proficiency to other skills", () => {
  assert.equal(skillMod({ ...emptySheet(), classId: "bard", level: 5 }, "athletics"), 1);
});
test("a sheet with anything out of range is refused", () => {
  assert.deepEqual(parseSheet(sheet), sheet);
  for (const bad of [
    { ...sheet, level: 21 }, { ...sheet, abilities: { ...sheet.abilities, cha: 99 } }, { ...sheet, skills: { intimidation: 3 } },
    { ...sheet, extra: 1 }, { ...sheet, attacks: [{ ...sheet.attacks[0], damage: "99d99" }] },
  ]) assert.equal(parseSheet(bad), undefined);
});
test("a roll request cannot carry its own modifier", () => {
  const request = { id: "a", kind: "skill", key: "intimidation", advantage: "normal", visibility: "public" };
  assert.ok(parseTableCommand("sheet:roll", request));
  assert.equal(parseTableCommand("sheet:roll", { ...request, expression: "1d20+99" }), undefined);
});
