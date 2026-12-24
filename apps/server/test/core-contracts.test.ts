import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@colyseus/sdk";
import { GM_CONTEXT_REQUEST, GM_CONTEXT_RESPONSE, ROOM, isSceneView, projectSceneView, parseTableCommand, type GmContextV1, type TableView } from "@gnobos/protocol";
import { mayExecute } from "../src/access.ts";
import { createGameServer } from "../src/server.ts";

test("strict commands accept intent, not identity or injected fields", () => {
  assert.deepEqual(parseTableCommand("move", { direction: "up" }), { type: "move", direction: "up" });
  assert.equal(parseTableCommand("move", {direction:"up",role:"gm"}), undefined);
  assert.equal(parseTableCommand("pause", { paused: true }), undefined);
  assert.equal(parseTableCommand(GM_CONTEXT_REQUEST, { role: "gm" }), undefined);
  assert.equal(parseTableCommand("unknown", null), undefined);
  const pause = parseTableCommand("pause", true)!;
  assert.equal(mayExecute(pause, "guest", "host", true), false);
  assert.equal(mayExecute(pause, "host", "host", false), false);
  assert.equal(mayExecute(pause, "host", "host", true), true);
});

test("scene projection validates version, shape, size and terrain", () => {
  const scene = { schemaVersion:1,id:"demo",title:"Demo",grid:{width:2,height:1,cells:[0,3]} };
  assert.equal(isSceneView(scene), true);
  const projected = projectSceneView({...scene, secret:"gm-only", grid:{...scene.grid, secret:"not public"}});
  assert.deepEqual(projected, scene);
  assert.notEqual(projected?.grid.cells, scene.grid.cells);
  assert.equal(projectSceneView({...scene,schemaVersion:2}),undefined);
  for (const bad of [
    {...scene,schemaVersion:2},
    {...scene,grid:{...scene.grid,cells:[0]}},
    {...scene,grid:{...scene.grid,cells:[0,4]}},
    {...scene,grid:{...scene.grid,cells:Array(2)}},
    {...scene,grid:{...scene.grid,width:1e8}},
  ]) assert.equal(isSceneView(bad), false);
});

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(fn: () => boolean) {
  for(let i=0;i<100;i++){ if(fn())return; await delay(25); }
  assert.fail("Room state/message did not arrive");
}

test("real transport: private preparation context reaches only the connected GM", async () => {
  const server = createGameServer();
  await server.listen(2572,"127.0.0.1");
  const client = new Client("ws://127.0.0.1:2572");
  try {
    const host = await client.create<{toJSON():TableView}>(ROOM,{name:"Mestre"});
    const guest = await client.joinById<{toJSON():TableView}>(host.roomId,{name:"Jogador",role:"gm"});
    const other = await client.create<{toJSON():TableView}>(ROOM,{name:"Outro mestre"});
    const hostMessages:GmContextV1[] = [], guestMessages:GmContextV1[] = [], otherMessages:GmContextV1[] = [];
    host.onMessage(GM_CONTEXT_RESPONSE, (p:GmContextV1)=>hostMessages.push(p));
    guest.onMessage(GM_CONTEXT_RESPONSE, (p:GmContextV1)=>guestMessages.push(p));
    other.onMessage(GM_CONTEXT_RESPONSE, (p:GmContextV1)=>otherMessages.push(p));
    await waitFor(()=>!!guest.state?.toJSON().players?.[host.sessionId]);
    guest.send(GM_CONTEXT_REQUEST,null);
    guest.send(GM_CONTEXT_REQUEST,{role:"gm",sessionId:host.sessionId});
    host.send(GM_CONTEXT_REQUEST,{role:"gm"});
    await delay(150);
    assert.equal(hostMessages.length,0);
    host.send(GM_CONTEXT_REQUEST,null);
    other.send(GM_CONTEXT_REQUEST,null);
    await waitFor(()=>hostMessages.length===1&&otherMessages.length===1);
    assert.equal(hostMessages[0]!.schemaVersion,1);
    assert.notEqual(hostMessages[0]!.preparationId,otherMessages[0]!.preparationId);
    await delay(150);
    assert.deepEqual(guestMessages,[]);
    assert.equal(JSON.stringify(guest.state.toJSON()).includes(hostMessages[0]!.preparationId),false);
    assert.equal(JSON.stringify(host.state.toJSON()).includes("preparationId"),false);
    await guest.leave(); await host.leave(); await other.leave();
  }finally{await server.gracefullyShutdown(false);}
});
