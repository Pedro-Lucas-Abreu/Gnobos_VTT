import test from "node:test";
import assert from "node:assert/strict";
import {parseStats} from "@gnobos/protocol";
import {loadMonsters2024} from "../../../packages/rules/src/monsters2024.ts";

test("every SRD monster is accepted by the server as it comes",async()=>{
  const monsters=await loadMonsters2024();
  assert.ok(monsters.length>300);
  for(const m of monsters)assert.ok(parseStats(m.stats),m.id+" "+JSON.stringify(m.stats));
  assert.equal(monsters.find(m=>m.alias==="Goblin")?.id,"goblin-warrior");
});
