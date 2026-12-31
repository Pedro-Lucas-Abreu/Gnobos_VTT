import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Client,type Room} from "@colyseus/sdk";
import {ROOM,PLACE_OP,PLACE_RESULT,PLACES_GET,PLACES_VIEW,BACKUP_GET,BACKUP_PART,type BackupPart,COMBAT,COMBAT_VIEW,SCENE_UPDATE,type PlacesView,type CombatViewV1,type PublishedSceneV1} from "@gnobos/protocol";
import {createDemoMap} from "@gnobos/world/maps/document";
import {parseBackup} from "../src/backup.ts";
import {createGameServer} from "../src/server.ts";
import {encodePng} from "../src/png.ts";

const wait=(ms=300)=>new Promise(done=>setTimeout(done,ms));
const listen=(room:Room)=>{
  const got:{places?:PlacesView;combat?:CombatViewV1;scene?:PublishedSceneV1;wire:string}={wire:""};
  room.onMessage("*",(type,data)=>{got.wire+=JSON.stringify([type,data]);
    if(type===PLACES_VIEW)got.places=data as PlacesView;
    if(type===COMBAT_VIEW)got.combat=data as CombatViewV1;
    if(type===SCENE_UPDATE)got.scene=data as PublishedSceneV1;});
  return got;
};

test("each place keeps its foes, survives a restart, and unvisited places stay with the master",async()=>{
  const dataDir=mkdtempSync(join(tmpdir(),"gnobos-places-"));
  let server=createGameServer({dataDir});await server.listen(2599,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2599"),gmToken="g".repeat(40);
  try{
    const gm=await sdk.create(ROOM,{name:"GM",token:gmToken}),g=listen(gm);
    const p=await sdk.joinById(gm.roomId,{name:"P",token:"p".repeat(40)}),seen=listen(p);
    await wait();
    const demo=createDemoMap(),{width,height}=demo.grid;
    const rgba=new Uint8Array(width*8*height*8*4).fill(90);
    const image={kind:"raster",width:width*8,height:height*8,mime:"image/png",dataUrl:encodePng({width:width*8,height:height*8,rgba})};
    gm.send(PLACE_OP,{op:"add",name:"Torre oculta",document:{...demo,alignment:{cellSize:8,originX:0,originY:0},image}});
    await wait();
    assert.ok(g.places,g.wire.slice(-600));
    const [first,second]=g.places!.places;
    assert.equal(second!.name,"Torre oculta",g.wire.includes(PLACE_RESULT)?g.wire.slice(-400):"no answer");

    gm.send(COMBAT,{op:"npc:add",name:"Ogro de casa",x:8,y:8,stats:{hpMax:30,ac:12,attack:3,damage:"1d6",initiative:0,speed:5,range:1}});
    await wait();
    const foes=()=>g.combat!.fighters.filter(f=>f.kind==="npc").map(f=>f.name);
    assert.deepEqual(foes(),["Ogro de casa"]);

    // A player can neither travel nor edit the web, and learns nothing about the new place.
    p.send(PLACE_OP,{op:"go",id:second!.id});p.send(PLACES_GET,null);
    await wait();
    assert.equal(seen.places!.places.length,1);
    assert.ok(!seen.wire.includes("Torre oculta")&&!seen.wire.includes(second!.id));

    gm.send(PLACE_OP,{op:"go",id:second!.id});await wait();
    assert.equal(seen.scene!.scene.title,"Torre oculta");
    assert.deepEqual(foes(),[]);

    // Everyone leaves, the server restarts, and the web is still there.
    await p.leave();await gm.leave();await wait(2200);
    await server.gracefullyShutdown(false);
    server=createGameServer({dataDir});await server.listen(2599,"127.0.0.1");
    const again=await sdk.joinOrCreate(ROOM,{name:"GM",token:gmToken,campaign:gm.roomId}).catch(()=>sdk.create(ROOM,{name:"GM",token:gmToken,campaign:gm.roomId})),a=listen(again);
    await wait();
    again.send(PLACE_OP,{op:"go",id:first!.id});await wait();
    assert.deepEqual(a.combat!.fighters.filter(f=>f.kind==="npc").map(f=>f.name),["Ogro de casa"]);
    // The backup carries the place left behind.
    let file="";again.onMessage(BACKUP_PART,(part:BackupPart)=>{file+=part.part;});
    again.send(BACKUP_GET);await wait();
    const backup=parseBackup(file)!;
    assert.deepEqual(backup.places!.map(([id])=>id),[second!.id]);
    assert.equal(parseBackup(JSON.stringify({...backup,places:[]})),undefined,"a web with a missing map is refused");
    await again.leave();
  }finally{await server.gracefullyShutdown(false);rmSync(dataDir,{recursive:true,force:true});}
});
