import test from "node:test";
import assert from "node:assert/strict";
import {makeGrid,paint} from "../src/terrain.ts";
import {computeIllumination,DEFAULT_LIGHTING} from "../src/maps/lighting.ts";
import {computePartyVision,partyPerspective,updatePartyMemory,projectSceneCells,projectRasterTiles,type PartyObserver} from "../src/maps/party-vision.ts";
import {paintFog} from "../src/maps/scene-controls.ts";
const a:PartyObserver={id:"a",cell:{x:1,y:0},sight:4,darkvision:0,torch:0};
const b:PartyObserver={id:"b",cell:{x:7,y:0},sight:4,darkvision:0,torch:3};
test("independent sight, shared physical torch, wall occlusion and opt-in group union",()=>{
 const g=paint(makeGrid(10,1),[{x:5,y:0}],3),light=computeIllumination(g,DEFAULT_LIGHTING);
 const frames=computePartyVision(g,light,[a,b]);
 assert.equal(frames.get("a")!.visible[7],0);assert.equal(frames.get("b")!.visible[7],1);
 assert.equal(frames.get("a")!.illumination.levels[4],0);assert.equal(light.levels[7],0);
 const memory=updatePartyMemory(frames,new Map(),true);
 assert.equal(partyPerspective(frames,memory,["a"]).field.visible[7],0);
 assert.equal(partyPerspective(frames,memory,["a","b"]).field.visible[7],1);
 assert.equal(memory.get("a")![7],0);assert.throws(()=>partyPerspective(frames,memory,["c"]));
 const near=computePartyVision(makeGrid(10,1),light,[{...a,cell:{x:6,y:0}},b]);
 assert.equal(near.get("a")!.visible[7],1,"other player's torch physically lights nearby floor");
 assert.throws(()=>computePartyVision(g,light,[a,a]));
});
test("individual memories update without copying shared vision; hide takes precedence",()=>{
 const g=makeGrid(10,1),light=computeIllumination(g,{...DEFAULT_LIGHTING,ambient:"day"});
 const initial=computePartyVision(g,light,[a,b]),memory=updatePartyMemory(initial,new Map(),true);
 assert.equal(memory.get("a")![0],1);assert.equal(memory.get("b")![0],0);
 const fog=paintFog(g,undefined,[{x:0,y:0}],1),frames=computePartyVision(g,light,[{...a,cell:{x:8,y:0}},b],fog);
 const next=updatePartyMemory(frames,memory,true,fog);
 assert.equal(partyPerspective(frames,next,["a","b"]).memory[0],0);
 assert.equal(next.get("a")![1],1);assert.equal(next.get("b")![1],0);assert.equal(memory.get("a")![0],1);
 assert.equal(updatePartyMemory(frames,next,false,fog).get("a")![1],0);
});
test("projection excludes secret terrain/doors; remembered raster crops never include unknown pixels or margins",()=>{
 const g=makeGrid(3,1),light=computeIllumination(g,DEFAULT_LIGHTING),frames=computePartyVision(g,light,[{...a,cell:{x:0,y:0},sight:1}]);
 const mem=new Map([["a",Uint8Array.of(1,1,0)]]),p=partyPerspective(frames,mem,["a"]);
 const projected=projectSceneCells(g,p,[{id:"secret-door",axis:"vertical",open:false,cell:{x:1,y:0}}]);
 assert.deepEqual(projected.cells.map(c=>c.x),[0]);assert.deepEqual(projected.doors,[]);
 assert.ok(!JSON.stringify(projected).includes("secret-door"));
 const width=15,height=6,rgba=new Uint8Array(width*height*4).fill(222);
 for(let y=1;y<5;y++)for(let x=1;x<13;x++)rgba.fill(x<5?11:x<9?22:199,(y*width+x)*4,(y*width+x+1)*4);
 const tiles=[...projectRasterTiles({width,height,rgba},g,{cellSize:4,originX:1,originY:1},p)];
 assert.deepEqual(tiles.map(t=>[t.x,t.y,t.remembered]),[[1,1,false],[5,1,true]]);
 assert.ok(tiles[0]!.rgba.every(v=>v===11));assert.ok(tiles[1]!.rgba.every(v=>v===22));
 assert.ok(!tiles.some(t=>t.rgba.includes(199)||t.rgba.includes(222)));
 tiles[0]!.rgba[0]=7;assert.equal(rgba[(width+1)*4],11);
 assert.throws(()=>Array.from(projectRasterTiles({width,height,rgba},g,{cellSize:8,originX:1,originY:1},p)));
});

test("memory cannot transfer across equally sized scene or raster revisions",async()=>{
 const {updateSceneExploration}=await import("../src/maps/party-vision.ts");
 const g=makeGrid(10,1),light=computeIllumination(g,{...DEFAULT_LIGHTING,ambient:"day"});
 const initial=computePartyVision(g,light,[a]),next=computePartyVision(g,light,[{...a,cell:{x:9,y:0},sight:1}]);
 const identity={sceneId:"room-a",imageRevision:"v1",alignment:{cellSize:4,originX:0,originY:0},width:10,height:1};
 const before=updateSceneExploration(identity,initial,undefined,true);
 assert.equal(updateSceneExploration(identity,next,before,true).memory.get("a")![0],1);
 assert.equal(updateSceneExploration({...identity,sceneId:"room-b"},next,before,true).memory.get("a")![0],0);
 assert.equal(updateSceneExploration({...identity,imageRevision:"v2"},next,before,true).memory.get("a")![0],0);
 assert.equal(updateSceneExploration({...identity,alignment:{...identity.alignment,originX:1}},next,before,true).memory.get("a")![0],0);
});
