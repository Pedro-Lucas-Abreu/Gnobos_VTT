import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Client} from "@colyseus/sdk";
import {ROOM,SCENE_GET,SCENE_PUBLISH,SCENE_UPDATE,MAP_VIEW,DOOR_TOGGLE,FOG_PAINT,type TableView,type PublishedSceneV1,type MapViewV1} from "@gnobos/protocol";
import {createGameServer} from "../src/server.ts";
import {decodePng,encodePng} from "../src/png.ts";

const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<300;i++){if(fn())return;await delay(20);}assert.fail("State did not converge");}
// 8x6 cells of 4px. A wall splits the map at column 4; everything beyond it is painted red.
const rgba=new Uint8Array(32*24*4);
for(let y=0;y<24;y++)for(let x=0;x<32;x++)rgba.set(x>=20?[255,0,0,255]:[0,90,0,255],(y*32+x)*4);
const cells=Array.from({length:48},(_,i)=>i%8===4?3:0);
const doc={schemaVersion:1,id:"two-rooms",title:"Duas salas",image:{kind:"raster",mime:"image/png",width:32,height:24,dataUrl:encodePng({width:32,height:24,rgba})},
  alignment:{cellSize:4,originX:0,originY:0},grid:{width:8,height:6,cells},spawn:{x:0,y:0},
  doors:[{id:"porta",cell:{x:4,y:0},open:false,axis:"vertical"}],vision:true};
const beyond=(i:number)=>i%8>4;
const red=(view:MapViewV1)=>view.atlases.some(a=>{const p=decodePng(a.dataUrl).rgba;for(let i=0;i<p.length;i+=4)if(p[i]===255&&p[i+1]===0)return true;return false;});

test("fog of war: a player receives only what the party has seen, and doors and memory persist",async()=>{
  const dataDir=mkdtempSync(join(tmpdir(),"gnobos-fog-"));
  const server=createGameServer({dataDir});await server.listen(2581,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2581");
  try{
    const gm=await sdk.create<{toJSON():TableView}>(ROOM,{name:"GM",token:"g".repeat(40)});
    const p=await sdk.joinById<{toJSON():TableView}>(gm.roomId,{name:"P",token:"p".repeat(40)});
    const scenes:PublishedSceneV1[]=[],views:MapViewV1[]=[],master:PublishedSceneV1[]=[],masterViews:MapViewV1[]=[];
    p.onMessage(SCENE_UPDATE,(v:PublishedSceneV1)=>scenes.push(v));p.onMessage(MAP_VIEW,(v:MapViewV1)=>views.push(v));
    gm.onMessage(SCENE_UPDATE,(v:PublishedSceneV1)=>master.push(v));gm.onMessage(MAP_VIEW,(v:MapViewV1)=>masterViews.push(v));
    gm.onMessage("scene:result",()=>{});
    await until(()=>!!p.state?.toJSON()?.players?.[p.sessionId]);
    gm.send(SCENE_PUBLISH,doc);
    await until(()=>scenes.length===1&&views.some(v=>v.revision===1&&v.cells.length>0));
    const scene=scenes[0]!;
    assert.equal(scene.fog,true);assert.equal(scene.raster?.dataUrl,undefined);assert.equal(scene.prep,undefined);
    assert.ok(scene.scene.grid.cells.every(c=>c===3));
    assert.equal(master[0]!.raster?.dataUrl,doc.image.dataUrl);
    const current=()=>views.filter(v=>v.revision===1);
    assert.ok(current().every(v=>v.cells.every(([i])=>!beyond(i))&&v.visible.every(i=>!beyond(i))&&!red(v)));

    // Players cannot paint fog, and cannot open a door from a distance.
    p.send(FOG_PAINT,{x:6,y:2,mode:2});p.send(DOOR_TOGGLE,{id:"porta"});await delay(200);
    assert.ok(current().every(v=>v.cells.every(([i])=>!beyond(i))&&v.doors.every(d=>!d.open)));
    const pos=()=>p.state.toJSON().players[p.sessionId]!;
    while(pos().x<3){const x=pos().x;await delay(150);p.send("move",{direction:"right",sceneRevision:1});await until(()=>pos().x>x);}
    p.send("move",{direction:"right",sceneRevision:1});await delay(150);assert.equal(pos().x,3,"closed door blocks");
    await delay(300);p.send(DOOR_TOGGLE,{id:"porta"});
    await until(()=>current().some(v=>v.cells.some(([i])=>beyond(i))));
    assert.ok(current().some(red));
    assert.ok(current().some(v=>v.doors.some(d=>d.id==="porta"&&d.open)));

    // A closed door stays a barrier for newcomers, and unexplored points cannot be used by guessing ids.
    const notices:{text:string}[]=[],gmNotices:unknown[]=[];
    p.onMessage("table:notice",(v:{text:string})=>notices.push(v));gm.onMessage("table:notice",(v:unknown)=>gmNotices.push(v));
    gm.send("poi:save",{schemaVersion:1,id:"mesa",points:[{id:"ponto-1",kind:"sign",label:"Segredo",visibility:"public",text:"x",range:20,position:{x:7,y:5},actions:[{type:"message",text:"SEGREDO"}]}]});
    await delay(200);gm.send(FOG_PAINT,{x:7,y:5,mode:1});await delay(200);
    p.send("poi:interact",{poiId:"ponto-1",expectedRevision:1});
    await until(()=>notices.length>0);
    assert.ok(notices.every(n=>!n.text.includes("SEGREDO")));
    p.send(DOOR_TOGGLE,{id:"porta"});await delay(300);p.send(DOOR_TOGGLE,{id:"porta"});
    const late=await sdk.joinById<{toJSON():TableView}>(gm.roomId,{name:"Late"});
    await until(()=>!!late.state?.toJSON()?.players?.[late.sessionId]);
    assert.ok(late.state.toJSON().players[late.sessionId]!.x<4);
    await late.leave();

    // The master hides the far room: the player is told to forget it.
    await delay(100);gm.send(FOG_PAINT,{x:7,y:2,mode:1});
    await until(()=>current().some(v=>v.forget.some(beyond)));

    // Saved with the table: a full resend carries the memory and nothing hidden.
    await delay(1800);
    const saved=JSON.parse(readFileSync(join(dataDir,`${gm.roomId}.json`),"utf8"));
    assert.equal(saved.map.doors[0].open,true);assert.equal(Buffer.from(saved.map.seen,"base64").length,48);
    const before=views.length;p.send(SCENE_GET,null);
    await until(()=>views.slice(before).some(v=>v.reset&&v.cells.length>0));
    assert.ok(views.at(-1)!.cells.every(([i])=>i%8<5||saved.map.fog.cells[i]!==1));
    await p.leave();await gm.leave();
  }finally{await server.gracefullyShutdown(false);rmSync(dataDir,{recursive:true,force:true});}
});
