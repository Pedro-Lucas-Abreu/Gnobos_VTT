import {test} from "node:test";
import assert from "node:assert/strict";
import {importUvtt} from "../src/maps/uvtt.ts";
import {serializeMap,restoreMap} from "../src/maps/document.ts";
import {findPath} from "../src/navigation.ts";
const png="iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAIAAAAUMWhjAAAAJElEQVR4nGNI63ChKWIYtWDUglELRi0YtWDUglELRi0YGhYAAGu5li4RMp8vAAAAAElFTkSuQmCC";
const base={format:0.3,resolution:{map_origin:{x:10,y:20},map_size:{x:4,y:3},pixels_per_grid:8},image:png,line_of_sight:[[{x:12,y:20},{x:12,y:23}]],portals:[]};
function read(value=base){return importUvtt(JSON.stringify(value),"fixture","UVTT");}
test("UVTT origin, scale, cell collision and locally saved document",()=>{
 const {document:doc,report}=read();
 assert.equal(doc.image.width,32);assert.deepEqual(doc.alignment,{cellSize:8,originX:0,originY:0});
 assert.deepEqual(doc.grid.cells,[0,0,3,0,0,0,3,0,0,0,3,0]);
 assert.equal(report.edgeApproximation,true);
 assert.equal(findPath(doc.grid,{x:1,y:1},{x:3,y:1}),undefined);
 assert.deepEqual(restoreMap(serializeMap(doc)),doc);
});
test("diagonal walls, clipping, outer boundary and portals",()=>{
 const {document:doc,report}=importUvtt(JSON.stringify({...base,line_of_sight:[
   [{x:10,y:20},{x:14,y:20}],[{x:10.5,y:20.5},{x:12.5,y:22.5}],
   [{x:10,y:19},{x:10,y:24}]],portals:[
   {bounds:[{x:13.1,y:20.1},{x:13.1,y:21.9}],closed:true},
   {bounds:[{x:13.5,y:22.1},{x:13.5,y:22.9}],closed:false}]}),"fixture","UVTT");
 assert.deepEqual(doc.grid.cells,[3,0,0,3,0,3,0,3,0,0,3,0]);
 assert.equal(report.closedPortals,1);assert.equal(report.openPortals,1);
});
test("malformed and oversized maps rejected without changing existing document",()=>{
 for(const v of [{...base,format:42},{...base,image:"AAAA"},{...base,resolution:{...base.resolution,pixels_per_grid:0}},
   {...base,line_of_sight:[[{x:0,y:1}]]},{...base,portals:[{bounds:[{x:0,y:0}],closed:true}]},
   {...base,line_of_sight:Array(12001).fill([])},{...base,resolution:{...base.resolution,map_size:{x:900,y:900}}}])
   assert.throws(()=>read(v as typeof base));
 assert.throws(()=>importUvtt("not json","fixture","UVTT"));
});

import {alignmentFromAnchors} from "../src/maps/alignment.ts";
test("alignment from a neighboring intersection works away from the image origin",()=>{
 assert.deepEqual(alignmentFromAnchors({width:320,height:240},{x:73,y:69},{x:105,y:70}),{cellSize:32,originX:9,originY:5});
 assert.deepEqual(alignmentFromAnchors({width:320,height:240},{x:73,y:69},{x:73,y:37}),{cellSize:32,originX:9,originY:5});
 assert.throws(()=>alignmentFromAnchors({width:320,height:240},{x:73,y:69},{x:105,y:101}));
});
