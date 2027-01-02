import assert from "node:assert/strict";
import test from "node:test";
import { areaCells, distanceText, parseTableCommand, squares, type MarkKind } from "../../../packages/protocol/src/index.ts";

const area = (kind: MarkKind, x: number, y: number) => areaCells({ kind, from: { x: 10, y: 10 }, to: { x, y } });
const has = (cells: { x: number; y: number }[], x: number, y: number) => cells.some(c => c.x === x && c.y === y);

test("distance counts diagonals as one square", () => {
  assert.equal(squares({ x: 0, y: 0 }, { x: 3, y: 2 }), 3);
  assert.equal(distanceText(3), "3 casas · 4,5 m");
});
test("each area has its own shape", () => {
  assert.equal(area("line", 14, 10).length, 4);
  const cone = area("cone", 14, 10);
  assert.ok(has(cone, 14, 12) && !has(cone, 11, 12) && !has(cone, 9, 10) && !has(cone, 10, 10));
  const sphere = area("sphere", 12, 10);
  assert.ok(has(sphere, 10, 8) && has(sphere, 10, 10) && !has(sphere, 12, 12));
  assert.equal(area("cube", 12, 8).length, 9);
  assert.equal(area("ruler", 14, 10).length, 0);
});
test("a mark carries no name of its own", () => {
  const mark = { kind: "ping", x: 1, y: 1, toX: 1, toY: 1, show: true };
  assert.ok(parseTableCommand("map:mark", mark));
  assert.equal(parseTableCommand("map:mark", { ...mark, name: "Mestre" }), undefined);
});
