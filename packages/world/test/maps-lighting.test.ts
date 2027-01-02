import {test} from "node:test";
import assert from "node:assert/strict";
import {makeGrid,paint,paintRect} from "../src/terrain.ts";
import {computeIllumination,computeVision,DEFAULT_LIGHTING,lineOfSight,rememberVisible,validateLighting,type LightingConfig} from "../src/maps/lighting.ts";
import {createDemoMap,realign,restoreMap,serializeMap} from "../src/maps/document.ts";
const c=(x:number,y:number)=>({x,y});
const light=(x:number,y:number,radius=8)=>({id:"lamp",cell:c(x,y),radius,color:"#ffbb88",enabled:true});
test("vision and light use sight-mask, not movement-mask; opaque target face visible, area behind hidden",()=>{
 let grid=makeGrid(9,5);grid=paintRect(grid,c(4,0),c(4,4),2,2);
 assert.equal(lineOfSight(grid,c(1,2),c(4,2)),true);
 assert.equal(lineOfSight(grid,c(1,2),c(5,2)),false);
 const config={...DEFAULT_LIGHTING,lights:[light(1,2)]};
 const field=computeIllumination(grid,config);
 assert.ok(field.levels[2*9+4]!>0);assert.equal(field.levels[2*9+5],0);
 const view=computeVision(grid,field,{cell:c(1,2),sight:8,darkvision:0,torch:0});
 assert.equal(view.visible[2*9+5],0);assert.equal(view.visible[2*9+4],1);
 grid=paintRect(grid,c(4,0),c(4,4),1,3);
 assert.equal(lineOfSight(grid,c(1,2),c(5,2)),true);
});
test("two opaque side cells prevent diagonal leaks; opening one permits corner",()=>{
 let grid=paint(makeGrid(5,5),[c(2,1),c(1,2)],2);
 assert.equal(lineOfSight(grid,c(1,1),c(2,2)),false);
 grid=paint(grid,[c(2,1)],0);
 assert.equal(lineOfSight(grid,c(1,1),c(2,2)),true);
});
test("darkness requires light or darkvision; carried torch moves without mutating cached ambient",()=>{
 const grid=makeGrid(12,12),field=computeIllumination(grid,DEFAULT_LIGHTING);
 const obs={cell:c(2,2),sight:5,darkvision:0,torch:0};
 const dark=computeVision(grid,field,obs);
 assert.equal(dark.visible.reduce((a,b)=>a+b,0),1);
 const torch=computeVision(grid,field,{...obs,torch:3});
 assert.equal(torch.visible[2*12+5],1);assert.equal(torch.visible[2*12+6],0);assert.equal(field.levels[2*12+2],0);
 const moved=computeVision(grid,field,{...obs,cell:c(8,8),torch:3});assert.equal(moved.visible[2*12+2],0);
 const darkvision=computeVision(grid,field,{...obs,darkvision:3});assert.equal(darkvision.visible[2*12+5],1);assert.equal(darkvision.brightness[2*12+5],95);
 const day=computeVision(grid,computeIllumination(grid,{...DEFAULT_LIGHTING,ambient:"day"}),obs);
 assert.equal(day.visible[2*12+7],1);assert.equal(day.visible[2*12+8],0);
});
test("exploration masks are independent and immutable; memory can be disabled",()=>{
 const a=new Uint8Array([1,0,0]),b=new Uint8Array([0,1,0]),blank=new Uint8Array(3);
 const first=rememberVisible(blank,a),second=rememberVisible(blank,b);
 assert.deepEqual([...rememberVisible(first,b)],[1,1,0]);assert.deepEqual([...second],[0,1,0]);assert.deepEqual([...first],[1,0,0]);assert.deepEqual([...blank],[0,0,0]);
 assert.deepEqual([...rememberVisible(first,b,false)],[0,1,0]);
});
test("lighting configuration roundtrips, old maps unchanged, malformed sources rejected, realign resets positions",()=>{
 const base=createDemoMap(),lighting:LightingConfig={...DEFAULT_LIGHTING,lights:[light(2,2)]};
 assert.deepEqual(restoreMap(serializeMap(base)),base);
 const doc={...base,lighting};assert.deepEqual(restoreMap(serializeMap(doc)),doc);
 assert.deepEqual(realign(doc,{cellSize:64,originX:0,originY:0}).lighting?.lights,[]);
 for(const bad of [{...lighting,schemaVersion:2},{...lighting,lights:[light(100,2)]},{...lighting,lights:[light(2,2,1000)]},{...lighting,lights:[light(2,2),light(3,3)]},{...lighting,lights:[{...light(2,2),color:"url(fake)"}]}])assert.throws(()=>validateLighting(bad,base.grid));
});
