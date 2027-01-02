import {emptySheet,resolveCheck,exhaustionPenalty} from "@gnobos/protocol";
import {test} from "node:test";
import assert from "node:assert/strict";
import {Client} from "@colyseus/sdk";
import {ROOM,COMBAT,COMBAT_VIEW,SCENE_PUBLISH,parseCombatOp,attackMode,type CombatViewV1,type TableView} from "@gnobos/protocol";
import {createGameServer} from "../src/server.ts";
import {Combat} from "../src/combat.ts";
import {encodePng} from "../src/png.ts";

const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<300;i++){if(fn())return;await delay(20);}assert.fail("State did not converge");}
const stats={hpMax:10,ac:0,attack:30,damage:"1d4+20",initiative:20,speed:2,range:1};
const open={width:10,height:3,cells:Array(30).fill(0)};

test("commands are exact: no extra fields, no free-form damage",()=>{
  assert.ok(parseCombatOp({op:"stats",stats}));
  for(const bad of [{op:"start",gm:true},{op:"attack",target:"a",damage:99},{op:"stats",stats:{...stats,damage:"999d100"}},{op:"stats",stats:{...stats,hp:999}},{op:"npc:add",name:"x",x:-1,y:0,stats}])
    assert.equal(parseCombatOp(bad),undefined);
});
test("turns, resources, reach and unseen foes are enforced by the server",()=>{
  const heroes=[{id:"ana",name:"Ana",x:1,y:0},{id:"bia",name:"Bia",x:1,y:1}];
  let seen=false;
  const impacts:{kind:string;x:number;y:number}[]=[];
  const combat=new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>seen,impact:i=>impacts.push(i)});
  const gm={id:"gm",gm:true,paused:false},ana={id:"ana",gm:false,paused:false},bia={id:"bia",gm:false,paused:false};
  assert.equal(combat.apply(ana,{op:"stats",stats}),undefined);
  assert.equal(combat.apply(gm,{op:"npc:add",name:"Lobo",x:2,y:0,stats:{...stats,initiative:-20}}),undefined);
  const wolfId=combat.viewFor("gm",true).fighters.find(f=>f.kind==="npc")!.id;
  assert.match(combat.apply(ana,{op:"start"})!,/mestre/);
  assert.match(combat.apply(ana,{op:"npc:remove",id:wolfId})!,/mestre/);
  // Unseen foes are absent from the player's view and cannot be targeted.
  assert.equal(JSON.stringify(combat.viewFor("ana",false)).includes("Lobo"),false);
  assert.equal(combat.apply(gm,{op:"start"}),undefined);
  assert.equal(combat.viewFor("ana",false).turn,"ana");
  assert.match(combat.apply(bia,{op:"next"})!,/turno/);
  assert.match(combat.apply(ana,{op:"attack",target:wolfId})!,/indisponível/);
  assert.equal(combat.apply(ana,{op:"attack",target:"npc-none"}),combat.apply(ana,{op:"attack",target:wolfId}));
  seen=true;
  assert.equal(combat.step("bia"),false);
  assert.equal(combat.step("ana"),true);assert.equal(combat.step("ana"),true);assert.equal(combat.step("ana"),false);
  assert.match(combat.apply(ana,{op:"stats",stats:{...stats,hpMax:999}})!,/fora do combate/);
  assert.equal(combat.apply(ana,{op:"attack",target:wolfId}),undefined);
  assert.match(combat.apply(ana,{op:"attack",target:wolfId})!,/não pode/);
  // Refused attacks animate nothing; the resolved one animates once, on the target's cell.
  assert.deepEqual(impacts.map(i=>[i.x,i.y,i.kind!=="heal"]),[[2,0,true]]);
  const view=combat.viewFor("ana",false),wolf=view.fighters.find(f=>f.id===wolfId)!;
  assert.equal(wolf.hp,undefined);assert.equal(wolf.stats,undefined);
  // A natural 1 misses; otherwise 20+ damage drops the wolf.
  assert.ok(wolf.health==="down"||view.log[0]!.includes("errou"));
  combat.apply(gm,{op:"hp",id:wolfId,delta:-999});
  combat.apply(ana,{op:"next"});combat.apply(bia,{op:"next"});
  assert.equal(combat.viewFor("gm",true).turn,"ana","a fallen foe is skipped");
  const resumed=new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>true},JSON.parse(JSON.stringify(combat.snapshot())));
  assert.deepEqual(resumed.viewFor("gm",true).fighters,combat.viewFor("gm",true).fighters);
});
test("the master chooses what players learn about a foe; exact hit points never", () => {
  const combat=new Combat({heroes:()=>[{id:"ana",name:"Ana",x:1,y:0}],grid:()=>open,seen:()=>true});
  const gm={id:"gm",gm:true,paused:false},ana={id:"ana",gm:false,paused:false};
  combat.apply(gm,{op:"npc:add",name:"Lobo",x:2,y:0,stats});
  const id=combat.viewFor("gm",true).fighters.find(f=>f.kind==="npc")!.id;
  const seen=(master=false)=>combat.viewFor(master?"gm":"ana",master).fighters.find(f=>f.id===id)!;
  combat.apply(gm,{op:"hp",id,delta:-5});combat.apply(gm,{op:"condition",id,kind:"poisoned",on:true});
  assert.equal(seen().health,"bloodied");assert.deepEqual(seen().conditions,["poisoned"]);assert.equal(seen().hp,undefined);
  assert.match(combat.apply(ana,{op:"reveal",id,what:"health",on:true})!,/mestre/);
  combat.apply(gm,{op:"reveal",id,what:"health",on:false});combat.apply(gm,{op:"reveal",id,what:"conditions",on:false});
  assert.equal(seen().health,"unknown");assert.deepEqual(seen().conditions,[]);assert.equal(seen().hides,undefined);
  assert.equal(seen(true).health,"bloodied");assert.deepEqual(seen(true).conditions,["poisoned"]);
  const resumed=new Combat({heroes:()=>[],grid:()=>open,seen:()=>true},JSON.parse(JSON.stringify(combat.snapshot())));
  assert.deepEqual(resumed.viewFor("x",false).fighters[0]!.conditions,[]);
  assert.ok(parseCombatOp({op:"reveal",id,what:"health",on:false}));assert.equal(parseCombatOp({op:"reveal",id,what:"hp",on:true}),undefined);
});
test("conditions change the odds, and hidden ones are not given away by the log", () => {
  assert.equal(attackMode(["poisoned"],[],true),"disadvantage");
  assert.equal(attackMode(["poisoned"],["restrained"],true),"normal");
  assert.equal(attackMode([],["prone"],true),"advantage");
  assert.equal(attackMode([],["prone"],false),"disadvantage");
  const heroes=[{id:"ana",name:"Ana",x:1,y:0}];
  const combat=new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>true});
  const gm={id:"gm",gm:true,paused:false},ana={id:"ana",gm:false,paused:false};
  combat.apply(ana,{op:"stats",stats});
  combat.apply(gm,{op:"npc:add",name:"Estátua",x:2,y:0,stats:{...stats,hpMax:999,initiative:-20}});
  const id=combat.viewFor("gm",true).fighters.find(f=>f.kind==="npc")!.id;
  combat.apply(gm,{op:"condition",id,kind:"paralyzed",on:true});
  combat.apply(gm,{op:"reveal",id,what:"conditions",on:false});
  combat.apply(gm,{op:"start"});combat.apply(ana,{op:"attack",target:id});
  const master=combat.viewFor("gm",true).log[0]!,player=combat.viewFor("ana",false).log[0]!;
  assert.match(master,/vantagem/);assert.doesNotMatch(player,/vantagem/);
  assert.ok(master.includes("errou")||master.includes("acerto crítico"),master);
});
test("real transport: roles come from the server and fogged foes never reach players",async()=>{
  const server=createGameServer();await server.listen(2582,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2582");
  try{
    const gm=await sdk.create<{toJSON():TableView}>(ROOM,{name:"GM"});
    const p=await sdk.joinById<{toJSON():TableView}>(gm.roomId,{name:"P"});
    const views:CombatViewV1[]=[],master:CombatViewV1[]=[],notices:{text:string}[]=[];
    p.onMessage(COMBAT_VIEW,(v:CombatViewV1)=>views.push(v));gm.onMessage(COMBAT_VIEW,(v:CombatViewV1)=>master.push(v));
    p.onMessage("table:notice",(v:{text:string})=>notices.push(v));gm.onMessage("scene:result",()=>{});
    await until(()=>!!p.state?.toJSON()?.players?.[p.sessionId]);
    // A wall splits an 8x3 map; the foe waits behind it.
    const rgba=new Uint8Array(32*12*4).fill(255);
    gm.send(SCENE_PUBLISH,{schemaVersion:1,id:"m",title:"M",image:{kind:"raster",mime:"image/png",width:32,height:12,dataUrl:encodePng({width:32,height:12,rgba})},
      alignment:{cellSize:4,originX:0,originY:0},grid:{width:8,height:3,cells:Array.from({length:24},(_,i)=>i%8===4?3:0)},spawn:{x:0,y:0},vision:true});
    await until(()=>p.state.toJSON().sceneRevision===1);
    await delay(100);gm.send(COMBAT,{op:"npc:add",name:"Segredo",x:7,y:1,stats});
    await until(()=>master.some(v=>v.fighters.some(f=>f.name==="Segredo")));
    p.send(COMBAT,{op:"start"});await until(()=>notices.length>0);
    await delay(200);gm.send(COMBAT,{op:"start"});
    await until(()=>views.some(v=>v.active));
    assert.ok(views.every(v=>!JSON.stringify(v).includes("Segredo")&&!v.fighters.some(f=>f.kind==="npc")));
    assert.equal(JSON.stringify(p.state.toJSON()).includes("Segredo"),false);
    await p.leave();await gm.leave();
  }finally{await server.gracefullyShutdown(false);}
});

test("sheet edits are not healing, turns never stall and hidden foes cost a step",()=>{
  let heroes=[{id:"ana",name:"Ana",x:1,y:0},{id:"bia",name:"Bia",x:1,y:1}],seen=false,away=false;
  const combat=new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>seen,masterAway:()=>away});
  const gm={id:"gm",gm:true,paused:false},ana={id:"ana",gm:false,paused:false},bia={id:"bia",gm:false,paused:false};
  combat.apply(ana,{op:"stats",stats});
  combat.apply(gm,{op:"hp",id:"ana",delta:-9});
  assert.match(combat.apply(ana,{op:"stats",stats:{...stats,hpMax:1}})!,/mestre/);
  assert.equal(combat.viewFor("ana",false).fighters.find(f=>f.id==="ana")!.hp,1);
  combat.apply(gm,{op:"npc:add",name:"Vulto",x:2,y:0,stats:{...stats,initiative:-20}});
  assert.equal(combat.ambush({x:2,y:0}),true);seen=true;assert.equal(combat.ambush({x:2,y:0}),false);
  combat.apply(gm,{op:"start"});
  combat.apply(ana,{op:"next"});
  const foeFirst=()=>combat.viewFor("gm",true).turn!.startsWith("npc-");
  if(!foeFirst())combat.apply(bia,{op:"next"});
  assert.match(combat.apply(ana,{op:"next"})!,/turno/);
  away=true;assert.equal(combat.apply(ana,{op:"next"}),undefined);
  // A player who leaves is skipped; a removed combatant hands over a fresh turn.
  heroes=[heroes[0]!];combat.skipIdle();
  assert.equal(combat.viewFor("gm",true).turn,"ana");
  combat.forget("ana");
  assert.ok(combat.viewFor("gm",true).turn!.startsWith("npc-"));
  combat.apply(gm,{op:"hp",id:combat.viewFor("gm",true).turn!,delta:-999});
  assert.equal(combat.blocks({x:2,y:0}),false);
});

test("spells: the server owns the numbers, slots run out and rest restores them",()=>{
  const heroes=[{id:"ana",name:"Ana",x:1,y:0}],drawn:string[]=[];
  const combat=new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>true,effect:spell=>drawn.push(spell.id)});
  const gm={id:"gm",gm:true,paused:false},ana={id:"ana",gm:false,paused:false};
  assert.equal(parseCombatOp({op:"cast",spell:"fire-bolt",target:"a",damage:99}),undefined);
  assert.equal(parseCombatOp({op:"cast",spell:"wish",target:"a"}),undefined);
  combat.apply(ana,{op:"stats",stats});
  combat.apply(gm,{op:"npc:add",name:"Lobo",x:4,y:0,stats:{...stats,hpMax:999,initiative:-20}});
  combat.apply(gm,{op:"start"});
  const wolf=combat.viewFor("gm",true).fighters.find(f=>f.kind==="npc")!.id;
  assert.match(combat.apply(ana,{op:"cast",spell:"cure-wounds",target:wolf})!,/alcance/);
  const round=()=>{combat.apply(ana,{op:"next"});combat.apply(gm,{op:"next"});};
  for(let i=0;i<2;i++){assert.equal(combat.apply(ana,{op:"cast",spell:"magic-missile",target:wolf}),undefined);round();}
  assert.ok(combat.viewFor("gm",true).fighters.find(f=>f.id===wolf)!.hp!<=999-12);
  assert.match(combat.apply(ana,{op:"cast",spell:"magic-missile",target:wolf})!,/espaços/);
  assert.match(combat.apply(ana,{op:"rest"})!,/mestre/);
  combat.apply(gm,{op:"end"});combat.apply(gm,{op:"rest"});combat.apply(gm,{op:"start"});
  assert.equal(combat.viewFor("ana",false).resources!.slots,2);
  assert.deepEqual(drawn,["magic-missile","magic-missile"]);
});

test("a chosen class limits spells and slots; only the owner changes it outside combat",()=>{
  const heroes=[{id:"ana",name:"Ana",x:1,y:0},{id:"bia",name:"Bia",x:2,y:0}];
  const combat=new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>true});
  const gm={id:"gm",gm:true,paused:false},ana={id:"ana",gm:false,paused:false};
  const build={classId:"wizard" as const,level:5,casting:4};
  assert.ok(parseCombatOp({op:"stats",stats,build}));
  for(const bad of [{...build,level:21},{...build,classId:"god"},{...build,slots:9}])assert.equal(parseCombatOp({op:"stats",stats,build:bad}),undefined);
  assert.match(combat.apply(ana,{op:"stats",stats,build,id:"bia"})!,/ficha/);
  assert.equal(combat.apply(ana,{op:"stats",stats,build}),undefined);
  assert.equal(combat.apply(gm,{op:"start"}),undefined);
  assert.equal(combat.viewFor("ana",false).turn,"ana");
  assert.equal(combat.viewFor("ana",false).resources!.slots,4);
  assert.match(combat.apply(ana,{op:"stats",stats,build:{...build,classId:"cleric"}})!,/fora do combate/);
  assert.match(combat.apply(ana,{op:"cast",spell:"cure-wounds",target:"bia"})!,/classe/);
  assert.equal(combat.apply(ana,{op:"cast",spell:"magic-missile",target:"bia"}),undefined);
  assert.equal(combat.viewFor("ana",false).resources!.slots,3);
  const resumed=new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>true},JSON.parse(JSON.stringify(combat.snapshot())));
  assert.deepEqual(resumed.viewFor("ana",false).fighters.find(f=>f.id==="ana")!.build,build);
});

test("exhaustion lowers d20 tests and speed, a long rest removes one level and six kills",()=>{
  const sheet={...emptySheet(),abilities:{...emptySheet().abilities,cha:14}};
  assert.equal(resolveCheck(sheet,{kind:"skill",key:"intimidation"},exhaustionPenalty(1))!.expression,"1d20");
  assert.equal(resolveCheck(sheet,{kind:"ability",key:"str"},exhaustionPenalty(2))!.expression,"1d20-4");
  const combat=new Combat({heroes:()=>[{id:"ana",name:"Ana",x:1,y:0}],grid:()=>open,seen:()=>true});
  const gm={id:"gm",gm:true,paused:false},ana={id:"ana",gm:false,paused:false};
  const me=()=>combat.viewFor("ana",false).fighters.find(f=>f.id==="ana")!;
  combat.apply(ana,{op:"stats",stats});
  assert.match(combat.apply(ana,{op:"exhaustion",id:"ana",level:0})!,/mestre/);
  combat.apply(gm,{op:"start"});
  combat.apply(gm,{op:"exhaustion",id:"ana",level:2});
  assert.equal(combat.viewFor("ana",false).resources!.movement,stats.speed-2);
  combat.apply(gm,{op:"end"});combat.apply(gm,{op:"rest"});
  assert.equal(me().exhaustion,1);
  combat.apply(gm,{op:"exhaustion",id:"ana",level:6});
  combat.apply(gm,{op:"hp",id:"ana",delta:50});combat.apply(gm,{op:"rest"});
  assert.equal(me().health,"down");assert.equal(me().exhaustion,6);
  assert.equal(parseCombatOp({op:"exhaustion",id:"ana",level:7}),undefined);
});

test("typed damage respects subclass resistance and immunity on server, untyped master override remains final",()=>{
  const hero={id:"forge",name:"Forja",x:1,y:1};
  let sheet={...emptySheet(),classId:"cleric" as const,level:6,hero:{subclass:"hb-s-cleric-forge",species:"",lineage:"",background:"",size:"",lists:{}}};
  const combat=new Combat({heroes:()=>[hero],grid:()=>open,seen:()=>true,sheetOf:()=>sheet});
  const player={id:hero.id,gm:false,paused:false},gm={id:"gm",gm:true,paused:false};
  combat.apply(player,{op:"stats",stats:{...stats,hpMax:30}});
  const hp=()=>combat.viewFor("gm",true).fighters.find(f=>f.id===hero.id)!.hp;
  const before=hp()!;
  combat.apply(gm,{op:"hp",id:hero.id,delta:-6,type:"fire"});
  assert.equal(hp(),before-3);
  sheet={...sheet,level:17};
  combat.apply(gm,{op:"hp",id:hero.id,delta:-6,type:"fire"});
  assert.equal(hp(),before-3);
  combat.apply(gm,{op:"hp",id:hero.id,delta:-1});
  assert.equal(hp(),before-4);
});
