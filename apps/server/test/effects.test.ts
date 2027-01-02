import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySheet,type Sheet} from "@gnobos/protocol";
import {makeGrid} from "@gnobos/world/terrain";
import {NO_HERO} from "../../../packages/rules/src/progression/choices.ts";
import {heavyWeaponDamageBonus} from "../../../packages/rules/src/effects.ts";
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

test("Great Weapon Master adds proficiency on Heavy Attack-action hits, not reactions or other weapons", t=>{
  const sheet:Sheet={...emptySheet(),classId:"fighter",level:17,abilities:{...emptySheet().abilities,str:16},hero:{...NO_HERO,lists:{feats:["hb-f-great-weapon-master"],options:["reviewed:hb-f-great-weapon-master:ability:str"]}},
    attacks:[{name:"Espada grande",ability:"str",proficient:true,bonus:0,damage:"2d6"}]};
  assert.equal(heavyWeaponDamageBonus(sheet,true),6);
  assert.equal(heavyWeaponDamageBonus(sheet,false),0);
  assert.equal(heavyWeaponDamageBonus({...sheet,attacks:[{...sheet.attacks[0]!,name:"Arco longo"}]},true),6);
  assert.equal(heavyWeaponDamageBonus({...sheet,attacks:[{...sheet.attacks[0]!,name:"Rapieira"}]},true),0);
  assert.equal(heavyWeaponDamageBonus({...sheet,hero:{...sheet.hero!,lists:{feats:["hb-f-great-weapon-master"]}}},true),0);
  // A fixed entropy result gives a normal hit and 2 damage on 1d4, making the
  // exact attack-action bonus and the unmodified reaction deterministic.
  t.mock.method(globalThis.crypto,"getRandomValues",(a:Uint32Array)=>{a.fill(9);return a;});
  const combat=new Combat({heroes:()=>[{id:"a",name:"A",x:1,y:1}],grid:()=>makeGrid(8,6),seen:()=>true,sheetOf:id=>id==="a"?sheet:undefined});
  const gm={id:"gm",gm:true,paused:false},a={id:"a",gm:false,paused:false};
  const stats={hpMax:100,ac:10,attack:8,damage:"1d4",initiative:40,speed:6,range:1};
  assert.equal(combat.apply(a,{op:"stats",stats}),undefined);
  assert.equal(combat.apply(gm,{op:"npc:add",name:"Alvo",x:2,y:1,stats:{...stats,initiative:-20}}),undefined);
  const target=combat.viewFor("gm",true).fighters.find(f=>f.kind==="npc")!.id;
  const hp=()=>combat.viewFor("gm",true).fighters.find(f=>f.id===target)!.hp;
  assert.equal(combat.apply(gm,{op:"start"}),undefined);
  assert.equal(combat.apply(a,{op:"attack",target}),undefined);
  assert.equal(hp(),92);
  assert.match(combat.viewFor("gm",true).log[0]!,/Mestre de Armas Grandes/);
  assert.equal(combat.apply(a,{op:"react",id:"a",kind:"attack",target}),undefined);
  assert.equal(hp(),90);
  assert.doesNotMatch(combat.viewFor("gm",true).log[0]!,/Mestre de Armas Grandes/);
});

test("2024 Heavy Armor Master reduces physical attack damage before resistance", t => {
  t.mock.method(globalThis.crypto, "getRandomValues", (words: Uint32Array) => { words.fill(9); return words; });
  const sheet: Sheet = {...emptySheet(), classId: "fighter", level: 5,
    hero: {...NO_HERO, lists: {feats: ["hb-f-heavy-armor-master"], gear: ["chain-mail"]}}};
  const heroes = [{id:"a", name:"A", x:1,y:1}, {id:"b", name:"B", x:2,y:1}];
  const combat = new Combat({heroes:()=>heroes,grid:()=>makeGrid(8,6),seen:()=>true,sheetOf:id=>id==="b"?sheet:undefined});
  const gm = {id:"gm",gm:true,paused:false}, actor = {id:"a",gm:false,paused:false};
  const stats = {hpMax:100,ac:10,attack:8,damage:"1d4+7",initiative:20,speed:6,range:1};
  assert.equal(combat.apply(gm,{op:"stats",id:"a",stats}),undefined);
  assert.equal(combat.apply(gm,{op:"stats",id:"b",stats:{...stats,initiative:0,resist:["slashing"]}}),undefined);
  assert.equal(combat.apply(gm,{op:"start"}),undefined);
  assert.equal(combat.apply(actor,{op:"attack",target:"b"}),undefined);
  const result = combat.viewFor("gm",true);
  assert.equal(result.fighters.find(f=>f.id==="b")?.hp,97);
  assert.match(result.log[0]!,/Mestre de Armadura Pesada/);
});
