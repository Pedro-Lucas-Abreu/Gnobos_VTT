import {test} from "node:test";
import assert from "node:assert/strict";
import {Client} from "@colyseus/sdk";
import {ROOM,DICE_ROLL,DICE_GET,DICE_RESULT,DICE_HISTORY} from "@gnobos/protocol";
import {createGameServer} from "../src/server.ts";

const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<200;i++){if(fn())return;await delay(25);}assert.fail("No convergence");}

test("dice: the server rolls, identity comes from the session and hidden rolls stay hidden",async()=>{
  const server=createGameServer();await server.listen(2579,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2579");
  try{
    const gm=await sdk.create(ROOM,{name:"GM"});
    const a=await sdk.joinById(gm.roomId,{name:"A"});
    const b=await sdk.joinById(gm.roomId,{name:"B"});
    const results:Record<string,any[]>={},history:Record<string,any[]>={};
    for(const [who,room] of [["gm",gm],["a",a],["b",b]] as const){
      results[who]=[];room.onMessage(DICE_RESULT,(m:unknown)=>results[who]!.push(m));
      room.onMessage(DICE_HISTORY,(m:any)=>{history[who]=m;});
    }
    const roll={id:"r1",expression:"d20+3",advantage:"normal",purpose:"skill",visibility:"public"};
    a.send(DICE_ROLL,{...roll,actorId:gm.sessionId,total:23});
    a.send(DICE_ROLL,{...roll,expression:"d20;alert(1)",id:"bad"});
    await until(()=>results.a!.length===1);
    assert.equal(results.a![0].id,"bad");assert.ok(results.a![0].error);
    await delay(600);a.send(DICE_ROLL,roll);
    await until(()=>history.b?.length===1);
    const first=history.b![0];
    // The author is the server-side identity of A, not the forged field.
    assert.equal(first.actorName,"A");assert.match(first.actorId,/^[0-9a-f]{16}$/);
    assert.ok(first.result.total>=4&&first.result.total<=23);
    // Replaying the same id returns the same result without a second entry.
    await delay(600);a.send(DICE_ROLL,roll);
    await until(()=>results.a!.length===3);
    assert.equal(results.a![2].record.result.total,first.result.total);
    assert.equal(history.b!.length,1);
    // Another player may reuse the same client id.
    b.send(DICE_ROLL,roll);
    await until(()=>history.gm?.length===2);

    await delay(600);a.send(DICE_ROLL,{...roll,id:"secret",visibility:"gm-only"});
    await until(()=>history.gm?.length===3&&results.a!.length===4);
    assert.equal(results.a![3].record,undefined);
    await delay(100);
    assert.equal(history.a!.length,2);assert.equal(history.b!.length,2);
    await delay(600);a.send(DICE_ROLL,{...roll,id:"whisper",visibility:"whisper"});
    await until(()=>history.a?.length===3&&history.gm?.length===4);
    await delay(100);assert.equal(history.b!.length,2);
    history.b=[];b.send(DICE_GET,null);
    await until(()=>history.b!.length===2);
    await a.leave();await b.leave();await gm.leave();
  }finally{await server.gracefullyShutdown(false);}
});
