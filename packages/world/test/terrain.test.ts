import { test } from "node:test";
import assert from "node:assert/strict";
import { makeGrid, paint, paintRect, fillRegion, terrainAt, canWalk, blocksSight, OPEN, WALL, BLOCK_MOVE, BLOCK_SIGHT } from "../src/terrain.ts";
const p = (x: number, y: number) => ({ x, y });

test("validates dimensions and terrain, rejects excessively large maps", () => {
  for (const [w, h] of [[0, 2], [1.5, 2], [-1, 2], [Infinity, 2], [1001, 1000]]) {
    assert.throws(() => makeGrid(w!, h!), RangeError);
  }
  assert.throws(() => makeGrid(2, 2, 4 as never), RangeError);
});
test("movement and sight are independent; outside map is blocked", () => {
  const base = makeGrid(2, 2);
  const table = paint(base, [p(0, 0)], BLOCK_MOVE);
  const smoke = paint(table, [p(1, 0)], BLOCK_SIGHT);
  assert.equal(canWalk(smoke, p(0, 0)), false);
  assert.equal(blocksSight(smoke, p(0, 0)), false);
  assert.equal(canWalk(smoke, p(1, 0)), true);
  assert.equal(blocksSight(smoke, p(1, 0)), true);
  assert.equal(canWalk(smoke, p(-1, 0)), false);
  assert.equal(blocksSight(smoke, p(0, 2)), true);
  assert.equal(terrainAt(smoke, p(.5, 0)), undefined);
});
test("painting one layer preserves the other; previous snapshots do not change", () => {
  const old = makeGrid(2, 2, WALL);
  const next = paint(old, [p(0, 0), p(0, 0), p(-1, 2)], OPEN, BLOCK_MOVE);
  assert.equal(terrainAt(old, p(0, 0)), WALL);
  assert.equal(terrainAt(next, p(0, 0)), BLOCK_SIGHT);
  assert.equal(terrainAt(next, p(1, 0)), WALL);
  assert.equal(paint(next, [p(0, 0)], OPEN, BLOCK_MOVE), next);
  assert.throws(() => paint(next, [], WALL, 4 as never), RangeError);
});
test("rectangle clips at map edges and supports reversed dragging", () => {
  const grid = paintRect(makeGrid(4, 3), p(2, 2), p(-2, 1), WALL);
  assert.deepEqual(grid.cells, [0,0,0,0,3,3,3,0,3,3,3,0]);
  assert.throws(() => paintRect(grid, p(NaN, 0), p(1, 1), WALL), RangeError);
});
test("fill crosses only connected cells in the selected layer", () => {
  const base = paintRect(makeGrid(5, 3), p(2, 0), p(2, 2), BLOCK_MOVE);
  const prior = paint(base, [p(1, 1)], BLOCK_SIGHT);
  const filled = fillRegion(prior, p(0, 0), BLOCK_MOVE, BLOCK_MOVE);
  assert.equal(terrainAt(filled, p(1, 1)), WALL);
  assert.equal(terrainAt(filled, p(1, 2)), BLOCK_MOVE);
  assert.equal(terrainAt(filled, p(3, 0)), OPEN);
  assert.equal(terrainAt(prior, p(0, 0)), OPEN);
  assert.equal(fillRegion(filled, p(0, 0), BLOCK_MOVE, BLOCK_MOVE), filled);
  assert.equal(fillRegion(filled, p(9, 9), WALL), filled);
});
test("diagonally adjacent regions are not filled through corners", () => {
  const base = paint(makeGrid(2, 2), [p(0, 1), p(1, 0)], WALL);
  const filled = fillRegion(base, p(0, 0), BLOCK_SIGHT);
  assert.deepEqual(filled.cells, [2,3,3,0]);
});
test("large fill is iterative, not recursive", () => {
  const filled = fillRegion(makeGrid(150, 150), p(0, 0), WALL);
  assert.equal(filled.cells.every(c => c === WALL), true);
});
