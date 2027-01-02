import {test} from "node:test";
import assert from "node:assert/strict";
import {Client} from "@colyseus/sdk";
import {ROOM,SCENE_GET,SCENE_PUBLISH,SCENE_UPDATE,SCENE_RESULT,parseTableCommand,type TableView,type PublishedSceneV1,type SceneResult} from "@gnobos/protocol";
import {createGameServer} from "../src/server.ts";
import {crc32,deflateSync} from "node:zlib";
import {sceneCooldown} from "../src/png.ts";
import {prepareScene,entryCells} from "../src/scene.ts";
const dataUrl="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAIAAAAUMWhjAAAAJElEQVR4nGNI63ChKWIYtWDUglELRi0YtWDUglELRi0YGhYAAGu5li4RMp8vAAAAAElFTkSuQmCC";
const doc={schemaVersion:1,id:"test-map",title:"Novo mapa",image:{kind:"raster",mime:"image/png",dataUrl,width:32,height:24},
  alignment:{cellSize:8,originX:0,originY:0},grid:{width:4,height:3,cells:[0,0,3,0,0,0,3,0,0,0,0,0]},spawn:{x:0,y:0},secret:"GM_ONLY_SENTINEL"};
function chunk(type:string,data:Buffer){const b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);b.write(type,4,"ascii");data.copy(b,8);b.writeUInt32BE(crc32(b.subarray(4,b.length-4)),b.length-4);return b;}
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const header=Buffer.alloc(13);header.writeUInt32BE(32);header.writeUInt32BE(24,4);header[8]=8;header[9]=2;
const end=chunk("IEND",Buffer.alloc(0)),head=chunk("IHDR",header);
const encoded=(...parts:Buffer[])=>"data:image/png;base64,"+Buffer.concat([signature,...parts]).toString("base64");
const invalidPng=encoded(head,end);
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<200;i++){if(fn())return;await delay(25);}assert.fail("State did not converge");}
test("publication rejects invalid dimensions, blocked terrain and forged revision",()=>{
  assert.throws(()=>prepareScene({...doc,image:{...doc.image,width:33}},1),/PNG/);
  assert.throws(()=>prepareScene({...doc,spawn:null,grid:{...doc.grid,cells:Array(12).fill(3)}},1),/livre/);
  assert.equal(parseTableCommand("move",{direction:"right",sceneRevision:-1}),undefined);
  assert.equal(parseTableCommand("move",{direction:"right",sceneRevision:1,id:"host"}),undefined);
  const scene=prepareScene(doc,1);
  assert.equal(JSON.stringify(scene).includes(doc.secret),false);
  assert.deepEqual(entryCells(scene).slice(0,2),[{x:0,y:0},{x:1,y:0}]);
});
test("PNG chunks, CRC, compressed size, filters and metadata are validated",()=>{
  const rowBytes=32*3+1,raw=Buffer.alloc(rowBytes*24);
  const valid=encoded(head,chunk("IDAT",deflateSync(raw)),end);
  assert.equal(prepareScene({...doc,image:{...doc.image,dataUrl:valid}},1).raster?.dataUrl,valid);
  const invalidFilter=Buffer.from(raw);invalidFilter[0]=5;
  const forged=Buffer.from(valid.split(",")[1]!,"base64");forged[forged.length-1]^=1;
  for(const dataUrl of [invalidPng,encoded(head,chunk("IDAT",deflateSync(Buffer.alloc(raw.length+1))),end),
    encoded(head,chunk("IDAT",deflateSync(invalidFilter)),end),encoded(head,chunk("IDAT",Buffer.concat([deflateSync(raw),Buffer.from("extra")])),end),"data:image/png;base64,"+forged.toString("base64")]){
    assert.throws(()=>prepareScene({...doc,image:{...doc.image,dataUrl}},1),/PNG/);
  }
  const withMetadata=encoded(head,chunk("tEXt",Buffer.from("comment\0private")),chunk("IDAT",deflateSync(raw)),end);
  assert.equal(prepareScene({...doc,image:{...doc.image,dataUrl:withMetadata}},1).raster?.dataUrl,valid);
  assert.equal(sceneCooldown(),500);assert.equal(sceneCooldown("a".repeat(10*1024*1024)),5000);
});
test("real transport: only GM publishes; revisions, collisions, isolation and late join",async()=>{
  const server=createGameServer();await server.listen(2573,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2573");
  try{
    const gm=await sdk.create<{toJSON():TableView}>(ROOM,{name:"GM"});
    const p=await sdk.joinById<{toJSON():TableView}>(gm.roomId,{name:"P"});
    const other=await sdk.create<{toJSON():TableView}>(ROOM,{name:"Outra"});
    const updates:PublishedSceneV1[]=[],results:SceneResult[]=[],outside:PublishedSceneV1[]=[];
    gm.onMessage(SCENE_UPDATE,()=>{});gm.onMessage(SCENE_RESULT,(v:SceneResult)=>results.push(v));
    p.onMessage(SCENE_UPDATE,(v:PublishedSceneV1)=>updates.push(v));
    other.onMessage(SCENE_UPDATE,(v:PublishedSceneV1)=>outside.push(v));
    await until(()=>!!p.state?.toJSON()?.players?.[p.sessionId]);
    p.send(SCENE_PUBLISH,doc);await delay(200);
    assert.equal(p.state.toJSON().sceneRevision,0);assert.equal(updates.length,0);
    gm.send(SCENE_PUBLISH,{...doc,spawn:{x:2,y:0}});await until(()=>results.length===1);
    assert.equal(results[0]!.ok,false);assert.equal(updates.length,0);
    await delay(550);gm.send(SCENE_PUBLISH,doc);
    await until(()=>updates.length===1&&results.length===2&&p.state.toJSON().sceneRevision===1);
    assert.deepEqual(updates[0],prepareScene(doc,1));assert.deepEqual(results[1],{ok:true,revision:1});
    await delay(550);gm.send(SCENE_PUBLISH,{...doc,image:{...doc.image,dataUrl:invalidPng}});
    await until(()=>results.length===3);assert.equal(results[2]!.ok,false);assert.match((results[2] as {ok:false;error:string}).error,/PNG/);assert.equal(updates.length,1);assert.equal(p.state.toJSON().sceneRevision,1);
    assert.equal(outside.length,0);assert.equal(other.state.toJSON().sceneRevision,0);
    assert.equal(JSON.stringify(p.state.toJSON()).includes("data:image"),false);
    const pos=()=>p.state.toJSON().players[p.sessionId]!;
    assert.equal(pos().x,1);assert.equal(pos().y,0);
    p.send("move",{direction:"down",sceneRevision:0});await delay(150);assert.equal(pos().y,0);
    p.send("move",{direction:"right",sceneRevision:1});await delay(150);assert.equal(pos().x,1);
    const expectedMoves=pos().moves;
    p.send("move",{direction:"down",sceneRevision:1,expectedMoves});await until(()=>pos().y===1);
    await delay(150);p.send("move",{direction:"down",sceneRevision:1,expectedMoves});await delay(150);assert.equal(pos().y,1);
    const late=await sdk.joinById<{toJSON():TableView}>(gm.roomId,{name:"Late"});
    let received:PublishedSceneV1|undefined;
    late.onMessage(SCENE_UPDATE,(v:PublishedSceneV1)=>{received=v;});
    late.send(SCENE_GET,null);await until(()=>received?.revision===1&&late.state?.toJSON()?.sceneRevision===1);
    assert.deepEqual(received,updates[0]);
    // SDK reconnect is enabled after its minimum connection uptime.
    await delay(5000);let reconnected=false;
    p.onReconnect(()=>{reconnected=true;p.send(SCENE_GET,null);});
    void p.leave(false);await until(()=>reconnected&&updates.length===2);
    assert.deepEqual(updates[1],updates[0]);assert.equal(pos().y,1);
    await late.leave();await p.leave();await gm.leave();await other.leave();
  }finally{await server.gracefullyShutdown(false);}
});
