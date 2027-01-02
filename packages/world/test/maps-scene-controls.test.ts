import test from "node:test";
import assert from "node:assert/strict";
import {makeGrid,canWalk,blocksSight,paint} from "../src/terrain.ts";
import {effectiveGrid,validateDoors,paintFog,validateFog,applyManualFog,maskHiddenMemory,canToggleDoor,type Door} from "../src/maps/scene-controls.ts";
import {computeIllumination,computeVision,DEFAULT_LIGHTING} from "../src/maps/lighting.ts";
import {createDemoMap,serializeMap,restoreMap,realign} from "../src/maps/document.ts";
import {testPath,commit,history,undo} from "../src/maps/editor.ts";
const door:Door={id:"gate",cell:{x:2,y:0},axis:"vertical",open:false};
test("doors block movement and LOS, opening overrides terrain and removal restores it",()=>{
 const base=paint(makeGrid(5,1),[door.cell],3),closed=effectiveGrid(base,[door]),open=effectiveGrid(base,[{...door,open:true}]);
 assert.equal(canWalk(closed,door.cell),false);assert.equal(blocksSight(closed,door.cell),true);
 assert.equal(canWalk(open,door.cell),true);assert.equal(blocksSight(open,door.cell),false);assert.equal(base.cells[2],3);
 const view=(g:typeof base)=>computeVision(g,computeIllumination(g,{...DEFAULT_LIGHTING,ambient:"day"}),{cell:{x:0,y:0},sight:5,darkvision:0,torch:0});
 assert.equal(view(closed).visible[3],0);assert.equal(view(open).visible[3],1);
 assert.equal(canToggleDoor(door,{x:0,y:0},view(closed).visible,closed),false);
 assert.equal(canToggleDoor(door,{x:1,y:0},view(closed).visible,closed),true);
});
test("manual fog overrides visibility and conceals even explored cells without mutating input",()=>{
 const g=makeGrid(3,1),v=computeVision(g,computeIllumination(g,DEFAULT_LIGHTING),{cell:{x:0,y:0},sight:3,darkvision:0,torch:0});
 let f=paintFog(g,undefined,[{x:0,y:0}],1);f=paintFog(g,f,[{x:2,y:0}],2);
 assert.deepEqual([...applyManualFog(v,f).visible],[0,0,1]);assert.deepEqual([...v.visible],[1,0,0]);
 assert.deepEqual([...maskHiddenMemory(Uint8Array.of(1,1,1),f)],[0,1,1]);
 assert.deepEqual(paintFog(g,f,[{x:0,y:0}],0).cells,[0,0,2]);
 assert.throws(()=>validateFog({schemaVersion:1,cells:[0,3,0]},g));
});
test("door and fog document roundtrip, validation, undo and realign",()=>{
 const base=createDemoMap(),d={...door,cell:{x:4,y:14}},doc={...base,doors:[d],fog:paintFog(base.grid,undefined,[d.cell],1),lighting:{...DEFAULT_LIGHTING,lights:[{id:"flame",cell:{x:3,y:14},radius:6,color:"#ffcc88",enabled:true,flicker:true}]}};
 assert.deepEqual(restoreMap(serializeMap(doc)),doc);assert.equal(undo(commit(history(base),doc)).present,base);
 assert.throws(()=>validateDoors([d,{...d,id:"another"}],base.grid));assert.throws(()=>validateDoors([{...d,cell:{x:-1,y:0}}],base.grid));
 assert.equal(realign(doc,{...doc.alignment,cellSize:16}).doors,undefined);assert.equal(realign(doc,{...doc.alignment,cellSize:16}).fog,undefined);
 assert.equal(testPath(doc,base.spawn!,d.cell),undefined);
});
test("flicker is cosmetic and does not change vision or light radius",()=>{
 const g=makeGrid(5,5),source={id:"flame",cell:{x:2,y:2},radius:3,color:"#ffbb77",enabled:true};
 const staticField=computeIllumination(g,{...DEFAULT_LIGHTING,lights:[source]});
 const flickerField=computeIllumination(g,{...DEFAULT_LIGHTING,lights:[{...source,flicker:true}]});
 assert.deepEqual(flickerField.levels,staticField.levels);assert.equal(flickerField.flicker![12],1);
 const observer={cell:{x:0,y:0},sight:5,darkvision:0,torch:0};
 assert.deepEqual(computeVision(g,flickerField,observer).visible,computeVision(g,staticField,observer).visible);
});
