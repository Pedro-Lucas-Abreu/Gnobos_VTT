import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Client} from "@colyseus/sdk";
import {ROOM} from "@gnobos/protocol";
import {createGameServer} from "../src/server.ts";

test("client options cannot replace or disable the server's table store",async()=>{
  const dataDir=mkdtempSync(join(tmpdir(),"gnobos-"));
  const server=createGameServer({dataDir});await server.listen(2581,"127.0.0.1");
  try{
    const gm=await new Client("ws://127.0.0.1:2581").create(ROOM,{token:"t".repeat(48),store:null});
    await new Promise(r=>setTimeout(r,2000));
    assert.deepEqual(readdirSync(dataDir),[`${gm.roomId}.json`]);
    await gm.leave();
  }finally{await server.gracefullyShutdown(false);rmSync(dataDir,{recursive:true,force:true});}
});
