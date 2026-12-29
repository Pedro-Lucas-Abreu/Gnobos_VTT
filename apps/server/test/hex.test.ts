import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Client} from "@colyseus/sdk";
import {ROOM,SCENE_PUBLISH,SCENE_GET,SCENE_UPDATE,MAP_VIEW,stepFrom,type TableView,type PublishedSceneV1,type MapViewV1} from "@gnobos/protocol";
import {cellAt,center,neighbors,steps,hexLine,gridSize} from "../../../packages/world/src/hex.ts";
import {findPath} from "../../../packages/world/src/navigation.ts";
import {makeGrid,type Grid} from "../../../packages/world/src/terrain.ts";
import {lineOfSight} from "../../../packages/world/src/maps/lighting.ts";
import {createGameServer} from "../src/server.ts";
import {decodePng,encodePng} from "../src/png.ts";

test("hex geometry: six neighbours one step away, and positions map back to their cell",()=>{
  for(const cell of [{x:3,y:2},{x:3,y:3}]){
    const around=neighbors(true,cell);
    assert.equal(new Set(around.map(c=>`${c.x},${c.y}`)).size,6);
    for(const n of around){
      assert.equal(steps(true,cell,n),1);
      const a=center(true,cell),b=center(true,n);
      assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-1)<1e-9);
      assert.ok(["left","right","upleft","upright","downleft","downright"].some(d=>{const to=stepFrom(true,cell,d as never);return to?.x===n.x&&to.y===n.y;}));
    }
    const at=center(true,cell);assert.deepEqual(cellAt(true,at.x+.3,at.y-.2),cell);
  }
  assert.equal(stepFrom(true,{x:1,y:1},"up"),undefined);
  assert.equal(stepFrom(false,{x:1,y:1},"upleft"),undefined);
  const line=hexLine({x:0,y:0},{x:4,y:5});
  assert.equal(line.length,steps(true,{x:0,y:0},{x:4,y:5})+1);
  line.slice(1).forEach((c,i)=>assert.equal(steps(true,line[i]!,c),1));
  const open:Grid={...makeGrid(8,6),hex:true};
  assert.equal(findPath(open,{x:0,y:0},{x:4,y:5})!.length,steps(true,{x:0,y:0},{x:4,y:5}));
});

// 8x6 hexes of 8px with a wall down column 4. Every pixel beyond it is painted red.
const size=gridSize(true,8,6),width=Math.ceil(size.width*8),height=Math.ceil(size.height*8);
const rgba=new Uint8Array(width*height*4);
for(let y=0;y<height;y++)for(let x=0;x<width;x++)rgba.set(cellAt(true,(x+.5)/8,(y+.5)/8).x>4?[255,0,0,255]:[0,90,0,255],(y*width+x)*4);
const cells=Array.from({length:48},(_,i)=>i%8===4?3:0);

test("on a hex map the wall blocks sight, and no pixel from behind it reaches a player",async()=>{
  const wall:Grid={width:8,height:6,cells:cells as Grid["cells"],hex:true};
  for(let y=0;y<6;y++)for(let x=5;x<8;x++)for(let from=0;from<6;from++)assert.equal(lineOfSight(wall,{x:0,y:from},{x,y}),false);
  const dataDir=mkdtempSync(join(tmpdir(),"gnobos-hex-"));
  const server=createGameServer({dataDir});await server.listen(2597,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2597");
  try{
    const gm=await sdk.create<{toJSON():TableView}>(ROOM,{name:"GM",token:"g".repeat(40)});
    const p=await sdk.joinById<{toJSON():TableView}>(gm.roomId,{name:"P",token:"p".repeat(40)});
    const scenes:PublishedSceneV1[]=[],views:MapViewV1[]=[];
    p.onMessage(SCENE_UPDATE,s=>scenes.push(s));p.onMessage(MAP_VIEW,v=>views.push(v));
    gm.onMessage("*",()=>{});p.onMessage("*",()=>{});
    gm.send(SCENE_PUBLISH,{schemaVersion:1,id:"hex",title:"Hex",image:{kind:"raster",mime:"image/png",width,height,dataUrl:encodePng({width,height,rgba})},
      alignment:{cellSize:8,originX:0,originY:0},grid:{width:8,height:6,cells,hex:true},spawn:{x:0,y:0},vision:true});
    for(let i=0;i<200&&!(views.some(v=>v.atlases.length)&&scenes.some(s=>s.scene.grid.hex));i++){
      await new Promise(r=>setTimeout(r,25));
      if(i%20===19)p.send(SCENE_GET,null);
    }
    assert.ok(scenes.some(s=>s.scene.grid.hex&&!s.raster?.dataUrl));
    const pixels=views.flatMap(v=>v.atlases).map(a=>decodePng(a.dataUrl).rgba);
    assert.ok(pixels.length);
    for(const data of pixels)for(let i=0;i<data.length;i+=4)assert.ok(data[i]!==255,"a pixel from behind the wall was sent");
    await gm.leave();await p.leave();
  }finally{await server.gracefullyShutdown(false);rmSync(dataDir,{recursive:true,force:true});}
});
