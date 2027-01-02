import {test} from "node:test";
import assert from "node:assert/strict";
import {type CombatOp,type StatBlock} from "@gnobos/protocol";
import {makeGrid} from "@gnobos/world/terrain";
import {footprint} from "../../../packages/world/src/hex.ts";
import {Combat} from "../src/combat.ts";

const stats:StatBlock={hpMax:100,ac:10,attack:5,damage:"1d4",initiative:0,speed:6,range:1};

function table(hero={x:1,y:1},seen:(c:{x:number;y:number})=>boolean=()=>true){
  const combat=new Combat({heroes:()=>[{id:"a",name:"Brom",...hero}],grid:()=>makeGrid(12,10),seen});
  const run=(command:CombatOp)=>combat.apply({id:"gm",gm:true,paused:false},command);
  const add=(x:number,y:number,size:number)=>run({op:"npc:add",name:"Dragão",x,y,stats:{...stats,size}});
  return {combat,run,add};
}

test("footprints cover the right number of neighbouring cells",()=>{
  assert.deepEqual([1,2,3,4].map(n=>footprint(false,{x:5,y:5},n).length),[1,4,9,16]);
  assert.deepEqual([1,2,3,4].map(n=>footprint(true,{x:5,y:5},n).length),[1,3,7,19]);
});

test("a big foe blocks all its cells and needs room for all of them",()=>{
  const {combat,add}=table();
  assert.equal(add(4,4,3),undefined);
  assert.ok(combat.blocks({x:6,y:6}));
  assert.ok(!combat.blocks({x:7,y:4}));
  assert.ok(add(6,6,1),"inside the big one");
  assert.ok(add(3,3,2),"overlaps a corner");
  assert.ok(add(0,0,2),"on the hero");
  assert.ok(add(11,2,2),"off the map");
});

test("reach is measured to the nearest cell, and one visible cell shows the foe",()=>{
  // The hero stands to the right of a 3x3 block whose anchor is three cells away.
  const {combat,run,add}=table({x:7,y:5},c=>c.x===6&&c.y===6);
  assert.equal(add(4,4,3),undefined);
  const foe=combat.viewFor("a",false).fighters.find(f=>f.kind==="npc");
  assert.equal(foe?.size,3);
  run({op:"start"});
  for(let i=0;i<3&&combat.viewFor("gm",true).turn!=="a";i++)run({op:"next"});
  assert.equal(run({op:"attack",target:foe!.id}),undefined);
});
