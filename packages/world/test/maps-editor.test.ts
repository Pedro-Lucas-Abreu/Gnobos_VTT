import {test} from "node:test";
import assert from "node:assert/strict";
import {canWalk,blocksSight} from "../src/terrain.ts";
import {createDemoMap,createRasterMap,dimensions,pixelToCell,cellCenter,realign,restoreMap,serializeMap,validateDocument} from "../src/maps/document.ts";
import {commit,editCells,history,lineCells,redo,testPath,undo} from "../src/maps/editor.ts";
const blank=()=>realign(createDemoMap(),{cellSize:64,originX:0,originY:0});
const c=(x:number,y:number)=>({x,y});
test("map document roundtrips and rejects version/dimension/terrain/spawn corruption",()=>{
 const doc=createDemoMap();assert.deepEqual(restoreMap(serializeMap(doc)),doc);
 for(const bad of [{...doc,schemaVersion:2},{...doc,grid:{...doc.grid,width:5}},{...doc,grid:{...doc.grid,cells:Array(doc.grid.cells.length).fill(4)}},{...doc,spawn:c(0,0)}])assert.throws(()=>validateDocument(bad));
 assert.throws(()=>dimensions(doc.image,{cellSize:0,originX:0,originY:0}));
 assert.throws(()=>dimensions({width:4096,height:4096},{cellSize:4,originX:0,originY:0}));
});
test("raster references reject malicious MIME, incorrect signature or oversized dimensions",()=>{
 const image={kind:"raster" as const,width:128,height:96,mime:"image/png" as const,dataUrl:"data:image/png;base64,iVBORw0KGgo="};
 const doc=createRasterMap("map-1","Mapa",image);assert.deepEqual([doc.grid.width,doc.grid.height],[4,3]);
 assert.throws(()=>createRasterMap("x","Mapa",{...image,dataUrl:"data:image/png;base64,AAAA"}));
 assert.throws(()=>createRasterMap("x","Mapa",{...image,width:8192}));
 assert.throws(()=>validateDocument({...doc,image:{...image,mime:"image/svg+xml"}}));
});
test("aligned coordinate transforms and incomplete edge cells",()=>{
 const doc=realign(createDemoMap(),{cellSize:40,originX:10,originY:12});
 assert.deepEqual(pixelToCell(doc,10,12),c(0,0));assert.equal(pixelToCell(doc,9,12),undefined);
 assert.deepEqual(pixelToCell(doc,cellCenter(doc,c(3,4)).x,cellCenter(doc,c(3,4)).y),c(3,4));
 assert.equal(pixelToCell(doc,831,543),undefined);
});
test("brush interpolates and erase preserves other collision layer",()=>{
 const base=blank();assert.equal(lineCells(c(0,1),c(8,1)).length,9);
 assert.throws(()=>lineCells(c(0,0),c(Infinity,0)));assert.equal(editCells(base,"brush",1,c(0,0),c(1e9,1)),base);
 const move=editCells(base,"brush",1,c(0,1),c(8,1));const both=editCells(move,"brush",2,c(3,1));
 const erase=editCells(both,"erase",1,c(3,1));assert.equal(canWalk(erase.grid,c(3,1)),true);assert.equal(blocksSight(erase.grid,c(3,1)),true);
 assert.equal(canWalk(erase.grid,c(2,1)),false);assert.equal(canWalk(base.grid,c(2,1)),true);
});
test("rectangle, fill, undo and redo are immutable and invalidate redo on new edit",()=>{
 const base=blank();const rect=editCells(base,"rectangle",3,c(4,4),c(2,2));assert.equal(canWalk(rect.grid,c(3,3)),false);
 const fill=editCells(rect,"fill",1,c(0,0));assert.equal(canWalk(fill.grid,c(0,0)),false);
 let state=commit(commit(history(base),rect),fill);state=undo(state);assert.deepEqual(state.present,rect);state=redo(state);assert.deepEqual(state.present,fill);
 state=undo(state);state=commit(state,editCells(state.present,"erase",3,c(3,3)));assert.equal(state.future.length,0);
 assert.equal(canWalk(base.grid,c(3,3)),true);
});
test("click path walks around blocks and rejects isolated or blocked destination",()=>{
 const doc=editCells(blank(),"rectangle",1,c(2,0),c(2,2));const route=testPath(doc,c(1,1),c(3,1))!;
 assert.ok(route.length>2);assert.ok(route.every(p=>canWalk(doc.grid,p)));assert.equal(testPath(doc,c(1,1),c(2,1)),undefined);
 const wall=editCells(doc,"rectangle",1,c(2,0),c(2,doc.grid.height-1));assert.equal(testPath(wall,c(1,1),c(3,1)),undefined);
});
