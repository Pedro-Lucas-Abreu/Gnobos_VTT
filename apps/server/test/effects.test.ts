import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySheet,type Sheet} from "@gnobos/protocol";
import {makeGrid} from "@gnobos/world/terrain";
import {Combat} from "../src/combat.ts";

const barbarian:Sheet={...emptySheet(),classId:"barbarian",level:1,hero:{lists:{}} as unknown as Sheet["hero"]};

test("rage is switched on by its owner, spends uses and comes back after a rest",()=>{
  const combat=new Combat({heroes:()=>[{id:"a",name:"Brom",x:1,y:1},{id:"b",name:"Ana",x:2,y:1}],grid:()=>makeGrid(8,6),seen:()=>true,sheetOf:id=>id==="a"?barbarian:undefined});
  const run=(command:Parameters<Combat["apply"]>[1],id:string,gm=false)=>combat.apply({id,gm,paused:false},command);
  const rage=(on:boolean)=>({op:"effect",id:"a",effect:"rage",on}) as const;
  const state=(viewer:string)=>combat.viewFor(viewer,false).fighters.find(f=>f.id==="a")!.toggles?.[0];
  assert.ok(run(rage(true),"b"),"another player cannot switch it on");
  assert.equal(state("b"),undefined,"nor see it");
  assert.equal(run(rage(true),"a"),undefined);
  assert.deepEqual([state("a")!.on,state("a")!.left],[true,1]);
  run(rage(false),"a");run(rage(true),"a");run(rage(false),"a");
  assert.match(run(rage(true),"a")!,/Sem usos/);
  run({op:"rest"},"gm",true);
  assert.equal(state("a")!.left,2);
});
