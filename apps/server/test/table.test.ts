import {test} from "node:test";
import assert from "node:assert/strict";
import {Client} from "@colyseus/sdk";
import {ROOM,type TableView} from "@gnobos/protocol";
import {createGameServer} from "../src/server.ts";

const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(predicate:()=>boolean,timeout=4000){
  const end=Date.now()+timeout;
  while(Date.now()<end){if(predicate())return;await delay(30);}
  assert.fail("State did not converge");
}
test("real room: authoritative roles, movement, isolation and walls",async()=>{
  const server=createGameServer();
  const port=2571;
  await server.listen(port,"127.0.0.1");
  const client=new Client(`ws://127.0.0.1:${port}`);
  try{
    const a=await client.create<{toJSON():TableView}>(ROOM,{name:"Mestre",role:"player"});
    const b=await client.joinById<{toJSON():TableView}>(a.roomId,{name:"Jogador",role:"gm"});
    const c=await client.create<{toJSON():TableView}>(ROOM,{name:"Outra mesa"});
    const state=()=>a.state?.toJSON();
    const peer=()=>b.state?.toJSON();
    // SDK room creation resolves before the initial schema patch may arrive.
    await until(()=>!!state()?.players?.[a.sessionId]&&!!state()?.players?.[b.sessionId]&&
      !!peer()?.players?.[a.sessionId]&&!!peer()?.players?.[b.sessionId]&&
      !!c.state?.toJSON()?.players?.[c.sessionId]);
    assert.equal(state().players[a.sessionId]!.role,"gm");
    assert.equal(peer().players[b.sessionId]!.role,"player");
    assert.equal(c.state.toJSON().players[a.sessionId],undefined);
    const x=state().players[b.sessionId]!.x;
    b.send("move",{direction:"right"});
    await until(()=>state()?.players?.[b.sessionId]?.x===x+1&&peer()?.players?.[b.sessionId]?.x===x+1);
    await delay(140);
    b.send("move",{direction:"right",id:a.sessionId,x:100});
    await delay(180);
    assert.equal(state().players[b.sessionId]!.x,x+1);
    b.send("pause",true);
    await delay(180);
    assert.equal(state().paused,false);
    a.send("pause",true);
    await until(()=>peer()?.paused===true);
    b.send("move",{direction:"down"});
    await delay(180);
    assert.equal(state().players[b.sessionId]!.y,14);
    a.send("pause",false);
    await until(()=>peer()?.paused===false);
    b.send("move",{direction:"down"});
    await until(()=>state()?.players?.[b.sessionId]?.y===15);
    await delay(150);
    b.send("move",{direction:"down"});
    await delay(180);
    assert.equal(state().players[b.sessionId]!.y,15);
    const previousId=b.sessionId;
    await delay(5000);
    let reconnected=false;
    b.onReconnect(()=>{reconnected=true;});
    void b.leave(false);
    await until(()=>reconnected,10000);
    await until(()=>state()?.players?.[previousId]?.connected===true&&peer()?.players?.[previousId]?.connected===true);
    assert.equal(b.sessionId,previousId);
    assert.equal(peer().players[previousId]!.y,15);
    await b.leave();await a.leave();await c.leave();
  }finally{await server.gracefullyShutdown(false);}
});
