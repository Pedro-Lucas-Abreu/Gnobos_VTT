import {test} from "node:test";
import assert from "node:assert/strict";
import {Client} from "@colyseus/sdk";
import {ROOM,APPEARANCE_SET,type TableView} from "@gnobos/protocol";
import {DEFAULT_APPEARANCE} from "@gnobos/world/characters/appearance";
import {toAppearanceRef} from "@gnobos/world/characters/ref";
import {createGameServer} from "../src/server.ts";
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<200;i++){if(fn())return;await delay(25);}assert.fail("State did not converge");}

test("appearance: only the sender's avatar changes, forged refs are ignored, late join and reconnect see it",async()=>{
  const server=createGameServer();await server.listen(2577,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2577");
  type State={toJSON():TableView};
  try{
    const gm=await sdk.create<State>(ROOM,{name:"GM"});
    const p=await sdk.joinById<State>(gm.roomId,{name:"P"});
    const other=await sdk.create<State>(ROOM,{name:"Outra"});
    const of=(room:typeof gm,id:string)=>room.state?.toJSON()?.players?.[id];
    await until(()=>!!of(gm,p.sessionId)&&!!of(p,gm.sessionId));
    const ref=toAppearanceRef({...DEFAULT_APPEARANCE,species:"orc"});
    p.send(APPEARANCE_SET,ref);
    await until(()=>of(gm,p.sessionId)?.appearanceId===ref.appearanceId);
    assert.equal(of(gm,gm.sessionId)!.appearanceId,"");
    const forged=toAppearanceRef({...DEFAULT_APPEARANCE,species:"elf"});
    for(const bad of [null,"x",{...forged,sessionId:gm.sessionId},{...forged,schemaVersion:2},
      {schemaVersion:1,appearanceId:forged.appearanceId.replace("elf","dragon")},{schemaVersion:1,appearanceId:"x".repeat(5000)}]){
      await delay(260);p.send(APPEARANCE_SET,bad);
    }
    await delay(200);
    assert.equal(of(gm,p.sessionId)!.appearanceId,ref.appearanceId);
    assert.equal(of(gm,gm.sessionId)!.appearanceId,"");
    assert.equal(of(other,other.sessionId)!.appearanceId,"");
    const late=await sdk.joinById<State>(gm.roomId,{name:"Late"});
    await until(()=>of(late,p.sessionId)?.appearanceId===ref.appearanceId);
    // SDK reconnect is enabled after its minimum connection uptime.
    await delay(5000);let reconnected=false;
    p.onReconnect(()=>{reconnected=true;});
    void p.leave(false);await until(()=>reconnected&&of(gm,p.sessionId)?.connected===true);
    assert.equal(of(gm,p.sessionId)!.appearanceId,ref.appearanceId);
    await late.leave();await p.leave();await gm.leave();await other.leave();
  }finally{await server.gracefullyShutdown(false);}
});
