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

test("multiclass Second Wind uses fighter level, bonus action, and partial short-rest recovery",()=>{
  const sheet:Sheet={...emptySheet(),classId:"fighter",level:9,hero:{...NO_HERO,lists:{},classHistory:["fighter","fighter","fighter","fighter","rogue","rogue","rogue","rogue","rogue"],classProgress:{fighter:{subclass:"hb-s-fighter-battle-master",lists:{}},rogue:{subclass:"",lists:{}}}}};
  const host={heroes:()=>[{id:"a",name:"A",x:1,y:1}],grid:()=>makeGrid(8,6),seen:()=>true,sheetOf:(id:string)=>id==="a"?sheet:undefined};
  const combat=new Combat(host), gm={id:"gm",gm:true,paused:false}, player={id:"a",gm:false,paused:false};
  const op={op:"effect",id:"a",effect:"second-wind",on:true} as const;
  const f=()=>combat.viewFor("a",false).fighters[0]!;
  const remaining=()=>f().toggles!.find(t=>t.id==="second-wind")!.left;
  assert.equal(remaining(),3);
  assert.match(combat.apply(player,op)!,/completos/);
  assert.equal(remaining(),3);
  combat.apply(gm,{op:"stats",id:"a",stats:{hpMax:60,ac:10,attack:0,damage:"1d4",initiative:0,speed:6,range:1}});
  combat.apply(gm,{op:"hp",id:"a",delta:-40});
  assert.equal(combat.apply(gm,{op:"start"}),undefined);
  assert.equal(combat.apply({id:"b",gm:false,paused:false},op)?.includes("Só o mestre"),true);
  assert.equal(combat.apply(player,op),undefined);
  assert.ok(f().hp!>=25&&f().hp!<=34);
  assert.equal(remaining(),2);
  assert.equal(combat.viewFor("a",false).resources!.bonus,0);
  assert.match(combat.apply(player,op)!,/Sem ação bônus/);
  assert.equal(remaining(),2);
  combat.apply(gm,{op:"end"});
  assert.equal(combat.apply(player,op),undefined);
  assert.equal(remaining(),1);
  combat.apply(gm,{op:"short-rest"});
  assert.equal(remaining(),2);
  combat.apply(gm,{op:"rest"});
  assert.equal(remaining(),3);
});

test("Battle Master rolls and spends class-level superiority dice, persists and restores them independently",()=>{
  const sheet:Sheet={...emptySheet(),classId:"fighter",level:18,hero:{...NO_HERO,subclass:"hb-s-fighter-battle-master",lists:{}}};
  const host={heroes:()=>[{id:"a",name:"A",x:1,y:1}],grid:()=>makeGrid(8,6),seen:()=>true,sheetOf:(id:string)=>id==="a"?sheet:undefined};
  const gm={id:"gm",gm:true,paused:false}, player={id:"a",gm:false,paused:false};
  const combat=new Combat(host), op={op:"effect",id:"a",effect:"superiority-die",on:true} as const;
  const view=(c:Combat)=>c.viewFor("a",false).fighters[0]!.toggles!.find(t=>t.id==="superiority-die")!;
  assert.equal(view(combat).die,12);assert.equal(view(combat).left,6);
  assert.ok(combat.apply({id:"b",gm:false,paused:false},op));
  assert.equal(combat.viewFor("b",false).fighters[0]!.toggles,undefined);
  for(let i=0;i<6;i++)assert.equal(combat.apply(player,op),undefined);
  assert.match(combat.apply(player,op)!,/Sem usos/);
  assert.equal(view(combat).left,0);
  assert.match(combat.viewFor("a",false).log[0]!,/d12 = (?:[1-9]|1[0-2])\./);
  const restored=new Combat(host,JSON.parse(JSON.stringify(combat.snapshot())));
  assert.equal(view(restored).left,0);
  assert.equal(restored.apply(gm,{op:"short-rest"}),undefined);
  assert.equal(view(restored).left,6);
  assert.equal(restored.apply(gm,{op:"start"}),undefined);
  const surge={op:"effect",id:"a",effect:"action-surge",on:true} as const;
  assert.equal(restored.apply(player,surge),undefined);
  assert.match(restored.apply(player,surge)!,/Só uma vez/);
  restored.apply(gm,{op:"end"});restored.apply(gm,{op:"short-rest"});
  assert.equal(restored.viewFor("a",false).fighters[0]!.toggles!.find(t=>t.id==="action-surge")!.left,2);
});

test("short rest ends Rage and restores one use, not the whole pool",()=>{
  const combat=new Combat({heroes:()=>[{id:"a",name:"A",x:1,y:1}],grid:()=>makeGrid(8,6),seen:()=>true,sheetOf:id=>id==="a"?barbarian:undefined});
  const player={id:"a",gm:false,paused:false},gm={id:"gm",gm:true,paused:false};
  const rage={op:"effect",id:"a",effect:"rage",on:true} as const;
  combat.apply(player,rage);combat.apply(player,{...rage,on:false});combat.apply(player,rage);
  combat.apply(gm,{op:"short-rest"});
  const view=combat.viewFor("a",false).fighters[0]!.toggles!.find(t=>t.id==="rage")!;
  assert.equal(view.left,1);assert.equal(view.on,false);
});

test("Champion regeneration triggers once at the start of a turn, only alive and bloodied",()=>{
  const sheet:Sheet={...emptySheet(),classId:"fighter",level:18,abilities:{...emptySheet().abilities,con:16},hero:{...NO_HERO,subclass:"champion",lists:{}}};
  const host={heroes:()=>[{id:"a",name:"A",x:1,y:1}],grid:()=>makeGrid(8,6),seen:()=>true,sheetOf:(id:string)=>id==="a"?sheet:undefined};
  const gm={id:"gm",gm:true,paused:false}, player={id:"a",gm:false,paused:false};
  const combat=new Combat(host);
  const hp=(c:Combat)=>c.viewFor("a",false).fighters[0]!.hp;
  combat.apply(gm,{op:"stats",id:"a",stats:{hpMax:100,ac:10,attack:0,damage:"1d4",initiative:0,speed:6,range:1}});
  combat.apply(gm,{op:"hp",id:"a",delta:-60});
  combat.apply(gm,{op:"start"});
  assert.equal(hp(combat),48);assert.equal(hp(combat),48);
  const restored=new Combat(host,JSON.parse(JSON.stringify(combat.snapshot())));
  assert.equal(hp(restored),48);
  restored.apply(player,{op:"next"});assert.equal(hp(restored),56);
  restored.apply(player,{op:"next"});assert.equal(hp(restored),56);
  restored.apply(gm,{op:"hp",id:"a",delta:-99});
  restored.apply(player,{op:"next"});assert.equal(hp(restored),0);
});
