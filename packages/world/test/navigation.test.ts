import { test } from "node:test";
import assert from "node:assert/strict";
import { makeGrid, paint, WALL } from "../src/terrain.ts";
import { findPath } from "../src/navigation.ts";
test("routes around a wall without diagonal steps", () => {
  const grid = paint(makeGrid(3,3), [{x:1,y:1}], WALL);
  const path = findPath(grid,{x:0,y:1},{x:2,y:1});
  assert.equal(path?.length,4);
  assert.deepEqual(path?.at(-1),{x:2,y:1});
  let last = {x:0,y:1};
  for(const cell of path!) { assert.equal(Math.abs(last.x-cell.x)+Math.abs(last.y-cell.y),1); last=cell; }
});
test("rejects walls, unreachable destinations and out of bounds", () => {
  const grid = paint(makeGrid(3,2), [{x:1,y:0},{x:1,y:1}], WALL);
  assert.equal(findPath(grid,{x:0,y:0},{x:2,y:0}),undefined);
  assert.equal(findPath(grid,{x:0,y:0},{x:1,y:0}),undefined);
  assert.equal(findPath(grid,{x:0,y:0},{x:-1,y:0}),undefined);
  assert.deepEqual(findPath(grid,{x:0,y:0},{x:0,y:0}),[]);
});
