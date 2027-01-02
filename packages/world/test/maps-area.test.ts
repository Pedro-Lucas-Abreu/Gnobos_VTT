import {test} from "node:test";
import assert from "node:assert/strict";
import {canWalk,blocksSight} from "../src/terrain.ts";
import {createDemoMap,realign,serializeMap,restoreMap} from "../src/maps/document.ts";
import {editWholeLayer,editCells,editPolygon,history,commit,undo,redo,testPath} from "../src/maps/editor.ts";
const c=(x:number,y:number)=>({x,y});
const blank=()=>realign(createDemoMap(),{cellSize:64,originX:0,originY:0});
test("whole layer supports blocking, clearing and bitwise inversion; spawn repaired and undo atomic",()=>{
  const base=editCells(blank(),"brush",2,c(2,2));
  const blocked=editWholeLayer(base,1,"block");
  assert.equal(blocked.spawn,null);assert.ok(blocked.grid.cells.every(x=>x&1));assert.equal(blocksSight(blocked.grid,c(2,2)),true);
  const open=editWholeLayer(blocked,1,"clear");assert.deepEqual(open,base);
  const inverted=editWholeLayer(base,3,"invert");
  assert.equal(inverted.grid.cells[2+2*base.grid.width],1);assert.deepEqual(editWholeLayer(inverted,3,"invert").grid,base.grid);
  assert.equal(editWholeLayer(blocked,1,"block"),blocked);
  const h=commit(history(base),blocked);assert.equal(undo(h).present,base);assert.equal(redo(undo(h)).present,blocked);
});
test("carve free rooms and corridors into a solid mask without touching the sight layer",()=>{
  const base=editWholeLayer(blank(),3,"block");
  const room=editCells(base,"rectangle",1,c(1,1),c(3,3),true);
  const corridor=editCells(room,"brush",1,c(3,2),c(8,2),true);
  assert.deepEqual(corridor.spawn,c(1,1));assert.ok(testPath(corridor,c(1,1),c(8,2)));
  assert.equal(testPath(corridor,c(1,1),c(9,2)),undefined);assert.ok(corridor.grid.cells.every(x=>x&2));
  assert.deepEqual(restoreMap(serializeMap(corridor)),corridor);
});
test("large brush interpolates and clips to bounds; keeps unrelated layer",()=>{
  const base=editWholeLayer(blank(),2,"block");
  const doc=editCells(base,"brush",1,c(0,0),c(5,0),false,3);
  assert.equal(doc.grid.cells.filter(x=>x&1).length,14);assert.ok(doc.grid.cells.every(x=>x&2));
  const cleared=editCells(doc,"erase",1,c(0,0),c(5,0),false,3);
  assert.deepEqual(cleared.grid,base.grid);assert.ok(cleared.spawn&&canWalk(cleared.grid,cleared.spawn));
});
test("polygon fill includes boundary and concavity; accepts either orientation",()=>{
  const base=editWholeLayer(blank(),3,"block");
  const points=[c(1,1),c(6,1),c(6,3),c(3,3),c(3,6),c(1,6)];
  const result=editPolygon(base,1,points,true);
  assert.deepEqual(editPolygon(base,1,[...points].reverse(),true),result);
  assert.equal(canWalk(result.grid,c(2,5)),true);assert.equal(canWalk(result.grid,c(5,2)),true);
  assert.equal(canWalk(result.grid,c(5,5)),false);assert.equal(canWalk(result.grid,c(6,3)),true);
  assert.ok(result.grid.cells.every(x=>x&2));assert.equal(base.spawn,null);
});
test("invalid polygons reject crossing, overlaps, duplicates, collinear and out-of-bounds",()=>{
  const base=blank();
  for(const vertices of [[c(1,1),c(3,3)],[c(1,1),c(5,5),c(1,5),c(5,1)],[c(1,1),c(4,1),c(2,1),c(2,3)],[c(1,1),c(4,1),c(1,1)],[c(0,0),c(1,1),c(2,2)],[c(1,1),c(3,3),c(999,1)]])assert.throws(()=>editPolygon(base,3,vertices));
});
