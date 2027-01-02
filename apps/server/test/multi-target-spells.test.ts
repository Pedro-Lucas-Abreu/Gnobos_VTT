import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import {
  emptySheet, parseCombatOp, COMBAT, COMBAT_VIEW, COMBAT_CAST_RESULT, COMBAT_IMPACT, FOG_PAINT, MAP_VIEW, ROOM,
  SCENE_PUBLISH, SCENE_RESULT, SPELL_EFFECT, type CombatCastResult, type CombatViewV1, type MapViewV1,
  type CombatImpact, type CombatOp, type MapCast,
  type Sheet, type SpellEffect, type StatBlock,
} from "@gnobos/protocol";
import { makeGrid, paint, WALL, type Cell, type Grid } from "@gnobos/world/terrain";
import { NO_HERO } from "../../../packages/rules/src/progression/choices.ts";
import { clearMultiTargetAim, multiTargetSpell } from "../../../packages/rules/src/combat/map-spells.ts";
import { Combat, type Hero } from "../src/combat.ts";
import { Client } from "@colyseus/sdk";
import { encodePng } from "../src/png.ts";
import { createGameServer } from "../src/server.ts";

const GM = {id:"gm",gm:true,paused:false};
const PLAYER = {id:"ana",gm:false,paused:false};
const RAY = "srd-2024:scorching-ray";
const CHAIN = "srd-2024:chain-lightning";
const ROBUST: StatBlock = {hpMax:300,ac:15,attack:4,damage:"1d6",initiative:-20,speed:6,range:1,
  saves:{str:-20,dex:-20,con:-20,wis:-20}};
const OPEN = makeGrid(40,20);
const HEROES: Hero[] = [
  {id:"ana",name:"Ana",x:5,y:4},
  {id:"bia",name:"Bia",x:7,y:4},
  {id:"cai",name:"Cai",x:9,y:4},
  {id:"dora",name:"Dora",x:5,y:7},
  {id:"eva",name:"Eva",x:10,y:7},
  {id:"far",name:"Longe",x:13,y:4},
];
const base = (op:"npc:cast"|"spell:resolve",id:string,spell:string,targets:readonly string[],at:Cell) =>
  ({op,id,spell,targets,x:at.x,y:at.y,automatic:true});
const rng = (t: TestContext, values: number[] | number) => {
  let i = 0;
  t.mock.method(globalThis.crypto,"getRandomValues",<T extends ArrayBufferView | null>(array:T):T => {
    assert.ok(array instanceof Uint32Array);
    assert.equal(array.length,1);
    const value = typeof values === "number" ? values : values[i];
    assert.notEqual(value,undefined,"unexpected extra roll");
    array[0] = value!;
    i++;
    return array;
  });
  return () => i;
};
const clone = <T>(v:T):T => structuredClone(v);
function npcEncounter({heroes=HEROES,grid=OPEN,seen=()=>true,stats={}}:
  {heroes?:Hero[];grid?:Grid;seen?:(cell:Cell)=>boolean;stats?:Record<string,Partial<StatBlock>>}={}) {
  const impacts:CombatImpact[] = [], effects:SpellEffect[] = [];
  const combat = new Combat({heroes:()=>heroes,grid:()=>grid,seen,impact:e=>impacts.push(e),mapEffect:e=>effects.push(e)});
  const apply = (op:CombatOp) => combat.apply(GM,op);
  for(const h of heroes) assert.equal(apply({op:"stats",id:h.id,stats:{...ROBUST,...stats[h.id]}}),undefined);
  assert.equal(apply({op:"npc:add",name:"Arcanista inimigo",x:3,y:4,
    stats:{...ROBUST,initiative:20,attack:30,spellDc:40,...stats.caster}}),undefined);
  const view=()=>combat.viewFor("gm",true);
  const caster=view().fighters.find(f=>f.kind==="npc")!;
  assert.equal(apply({op:"start"}),undefined);
  assert.equal(view().turn,caster.id);
  const hp=(id:string)=>view().fighters.find(f=>f.id===id)!.hp!;
  const cast=(spell:string,targets:readonly string[],at=heroes.find(h=>h.id===targets[0])??{x:5,y:4},
    more:Record<string,unknown>={}): MapCast => ({...base("npc:cast",caster.id,spell,targets,at),...more}) as MapCast;
  function rejected(command: MapCast, by=GM) {
    view(); // Initialize turn resource projection before measuring state.
    const before=clone(combat.snapshot()), counts=[impacts.length,effects.length];
    assert.ok(combat.apply(by,command),"command must be refused");
    assert.deepEqual(combat.snapshot(),before,"a rejected spell must not change resources, HP, or the combat log");
    assert.deepEqual([impacts.length,effects.length],counts,"a rejected spell must not emit any result");
  }
  return {combat,apply,view,caster,hp,cast,rejected,impacts,effects};
}

test("multi-target protocol accepts ordered ids and only safe payload shapes",()=>{
  const ray={...base("npc:cast","npc-1",RAY,["ana","ana","bia"],{x:5,y:4}),castLevel:2};
  assert.deepEqual(parseCombatOp(ray),ray);
  assert.deepEqual(parseCombatOp({...ray,requestId:"ray-1"}),{...ray,requestId:"ray-1"});
  const high={...base("spell:resolve","ana",CHAIN,["npc-1","npc-2"],{x:5,y:4}),
    sourceId:"class:wizard",slot:{pool:"normal",level:7}};
  assert.deepEqual(parseCombatOp(high),high);
  for(const payload of [
    {...ray,targets:[]},
    {...ray,targets:["ana",null,"bia"]},
    {...ray,targets:["bad id","ana","bia"]},
    {...ray,targets:Array(11).fill("ana")},
    {...ray,targets:"ana"},
    {...ray,castLevel:1},
    {...ray,castLevel:10},
    {...ray,castLevel:3.5},
    {...ray,damage:999},
    {...ray,requestId:"bad request"},
    {...ray,targets:undefined,requestId:"valid-id"},
    {...high,castLevel:7},
    {...high,slot:{pool:"normal",level:10}},
  ]) assert.equal(parseCombatOp(payload),undefined,JSON.stringify(payload));
});

test("Scorching Ray resolves misses, separate attacks, critical dice and resistance/vulnerability from its real NPC origin", t=>{
  const {cast,apply,view,hp,effects,impacts,rejected}=npcEncounter({stats:{ana:{resist:["fire"]},bia:{vulnerable:["fire"]}}});
  const command=cast(RAY,["ana","ana","bia"]);
  rejected(command,PLAYER);
  rejected(cast(RAY,["ana","bia"]));
  rejected(cast(RAY,["ana","ana","bia","bia"]));
  rejected(cast(RAY,["ana","unknown","bia"]));
  rejected(cast(RAY,["ana","ana","bia"],{x:6,y:4}));
  rejected({...command,automatic:false});
  rejected(cast("srd-2024:fireball",["ana","bia"]));
  rejected({...command,deafened:true});
  // d20 natural 1, d20 natural 10 + 30 / 2d6: 6+1, d20 natural 20 / 4d6: 2+3+4+5
  const used=rng(t,[0,9,5,0,19,1,2,3,4]);
  assert.equal(apply(command),undefined);
  assert.equal(used(),9,"one attack per ray plus correct hit/critical damage dice");
  assert.equal(view().resources?.action,0);
  assert.equal(hp("ana"),297,"normal damage 7 → resistance floors to 3");
  assert.equal(hp("bia"),272,"critical dice 14 → vulnerability doubles to 28");
  assert.equal(hp("cai"),300,"unselected creatures are unaffected");
  assert.equal(effects.length,3);
  assert.ok(effects.every(e=>e.from.x===3&&e.from.y===4&&e.caster==="Arcanista inimigo"));
  assert.deepEqual(effects.map(e=>({x:e.x,y:e.y})),[{x:5,y:4},{x:5,y:4},{x:7,y:4}]);
  assert.deepEqual(impacts.map(e=>({kind:e.kind,amount:e.amount,critical:e.critical})),[
    {kind:"miss",amount:0,critical:false},{kind:"damage",amount:3,critical:false},{kind:"damage",amount:28,critical:true}
  ]);
  rejected(command);
});

test("Shared preview targeting profiles have the same range, wall and secondary-primary semantics on hex and square maps",()=>{
  assert.equal(multiTargetSpell("scorching-ray",1),undefined);
  assert.equal(multiTargetSpell("chain-lightning",5),undefined);
  assert.equal(multiTargetSpell("chain-lightning",9)?.count,7);
  assert.equal(multiTargetSpell("scorching-ray",9)?.count,10);
  assert.equal(multiTargetSpell("scorching-ray",10),undefined);
  const origin={x:3,y:4},first={x:5,y:4},last={x:11,y:4},tooFar={x:12,y:4};
  const ray=multiTargetSpell("scorching-ray",2)!,chain=multiTargetSpell("chain-lightning",6)!;
  for(const hex of [undefined,true] as const){
    const grid:Grid={...OPEN,...(hex?{hex}:{})};
    assert.ok(clearMultiTargetAim(grid,origin,first,chain));
    assert.ok(clearMultiTargetAim(grid,origin,last,chain,first));
    assert.ok(!clearMultiTargetAim(grid,origin,tooFar,chain,first));
    assert.ok(clearMultiTargetAim(grid,origin,tooFar,ray,first),"rays always use caster range");
    const blocked=paint(grid,[{x:8,y:4}],WALL);
    assert.ok(!clearMultiTargetAim(blocked,origin,last,chain,first));
    assert.ok(!clearMultiTargetAim(blocked,origin,last,ray,first));
  }
});
test("NPC Scorching Ray uses exactly one extra ray per higher spell level and one action",t=>{
  const {cast,apply,view,hp,effects,rejected}=npcEncounter();
  rejected(cast(RAY,["ana","ana","ana"],undefined,{castLevel:3}));
  rejected(cast(RAY,Array(5).fill("ana"),undefined,{castLevel:3}));
  const used=rng(t,5); // each natural 6, damage 2×6
  assert.equal(apply(cast(RAY,["ana","ana","bia","bia"],undefined,{castLevel:3})),undefined);
  assert.equal(used(),12);
  assert.equal(hp("ana"),276);
  assert.equal(hp("bia"),276);
  assert.equal(effects.length,4);
  assert.equal(view().resources?.action,0);
});

test("Chain Lightning rolls shared damage once, applies individual saves and defences, and emanates branches from the first target",t=>{
  const {cast,apply,view,hp,effects,impacts,rejected}=npcEncounter({stats:{
    caster:{spellDc:15}, ana:{saves:{dex:-20}},bia:{saves:{dex:25}},cai:{resist:["lightning"]},dora:{vulnerable:["lightning"]}
  }});
  rejected(cast(CHAIN,["ana","ana","bia"]));
  rejected(cast(CHAIN,["ana","far"]));
  rejected(cast(CHAIN,["ana","bia","cai","dora","eva"]));
  rejected(cast(CHAIN,["ana"],undefined,{castLevel:5}));
  const used=rng(t,5); // 10d8=60; Ana fails, Bia succeeds; Cai resist, Dora vulnerable
  assert.equal(apply(cast(CHAIN,["ana","bia","cai","dora"])),undefined);
  assert.equal(used(),14,"10 shared damage dice plus four independent saves");
  assert.deepEqual(["ana","bia","cai","dora","eva"].map(hp),[240,270,270,180,300]);
  assert.equal(effects.length,4);
  assert.deepEqual(effects.map(e=>({from:e.from,x:e.x,y:e.y})),[
    {from:{x:3,y:4},x:5,y:4},{from:{x:5,y:4},x:7,y:4},
    {from:{x:5,y:4},x:9,y:4},{from:{x:5,y:4},x:5,y:7}
  ]);
  assert.equal(impacts.length,4);
  assert.equal(view().resources?.action,0);
});

test("Chain Lightning never propagates beyond the primary radius or through a wall",()=>{
  const grid=paint(OPEN,[{x:8,y:4}],WALL);
  const {cast,rejected}=npcEncounter({grid});
  rejected(cast(CHAIN,["ana","cai"]));
  rejected(cast(CHAIN,["ana","bia","far"],undefined,{castLevel:7}));
  rejected(cast(RAY,["ana","cai","ana"]));
  const distant=npcEncounter({heroes:[...HEROES,{id:"distant",name:"Distant",x:35,y:4}]});
  distant.rejected(distant.cast(CHAIN,["distant"]));
  distant.rejected(distant.cast(RAY,["distant","distant","distant"]));
});

test("Chain Lightning upcasts for one additional distinct secondary per higher slot, optional targets stay optional",t=>{
  const {cast,apply,view,hp,rejected,impacts}=npcEncounter();
  rejected(cast(CHAIN,["ana","bia","cai","dora","eva"]));
  rejected(cast(CHAIN,["ana","bia","cai","dora","eva","eva"],undefined,{castLevel:7}));
  rng(t,5);
  assert.equal(apply(cast(CHAIN,["ana","bia","cai","dora","eva"],undefined,{castLevel:7})),undefined);
  assert.deepEqual(["ana","bia","cai","dora","eva","far"].map(hp),[240,240,240,240,240,300]);
  assert.equal(view().resources?.action,0);
  assert.equal(impacts.length,5);
});
test("Chain Lightning may use just its first target",t=>{
  const {cast,apply,hp,effects}=npcEncounter();
  rng(t,5);
  assert.equal(apply(cast(CHAIN,["ana"])),undefined);
  assert.equal(hp("ana"),240);
  assert.equal(hp("bia"),300);
  assert.equal(effects.length,1);
});

function playerEncounter(seen:(cell:Cell)=>boolean=()=>true) {
  const hero={id:"ana",name:"Ana",x:3,y:4};
  const baseSheet=emptySheet();
  const sheet:Sheet={...baseSheet,classId:"wizard",level:13,abilities:{...baseSheet.abilities,int:20},
    hero:{...NO_HERO,lists:{book:["scorching-ray","chain-lightning"],spells:["scorching-ray","chain-lightning"]}}};
  const effects:SpellEffect[]=[], impacts:CombatImpact[]=[];
  const combat=new Combat({heroes:()=>[hero],grid:()=>OPEN,seen,sheetOf:id=>id===hero.id?sheet:undefined,
    mapEffect:e=>effects.push(e),impact:e=>impacts.push(e)});
  const apply=(op:CombatOp)=>combat.apply(GM,op), view=()=>combat.viewFor("ana",false);
  assert.equal(apply({op:"stats",id:"ana",stats:{...ROBUST,initiative:20}}),undefined);
  for(const [name,x] of [["Guardião A",5],["Guardião B",8],["Segredo",13]] as const)
    assert.equal(apply({op:"npc:add",name,x,y:4,stats:{...ROBUST,ac:0}}),undefined);
  const [a,b,secret]=combat.viewFor("gm",true).fighters.filter(f=>f.kind==="npc");
  assert.equal(apply({op:"start"}),undefined);
  assert.equal(view().turn,"ana");
  const cast=(spell:string,level:number,targets:readonly string[],at:Cell=a!)=>
    ({...base("spell:resolve","ana",spell,targets,at),sourceId:"class:wizard",slot:{pool:"normal",level}}) as MapCast;
  return {combat,view,cast,effects,impacts,a:a!,b:b!,secret:secret!};
}

test("Player casts use one valid higher-level slot, cannot target hidden creatures or another caster, and invalid retries are atomic", t=>{
  const {combat,view,cast,a,b,secret,effects,impacts}=playerEncounter(c=>c.x!==13);
  function rejected(command:MapCast) {
    view();
    const before=clone(combat.snapshot()), slots=clone(combat.availableSlots("ana"));
    assert.ok(combat.apply(PLAYER,command));
    assert.deepEqual(combat.snapshot(),before);
    assert.deepEqual(combat.availableSlots("ana"),slots);
    assert.equal(effects.length,0);
    assert.equal(impacts.length,0);
  }
  rejected(cast(RAY,3,[a.id,a.id,b.id,secret.id]));
  rejected(cast(RAY,1,[a.id,a.id,b.id]));
  rejected(cast(RAY,9,Array(10).fill(a.id)));
  rejected(cast(RAY,3,[a.id,b.id,a.id])); // missing fourth ray
  rejected({...cast(RAY,3,[a.id,a.id,b.id,b.id]),id:a.id});
  assert.equal(view().fighters.some(f=>f.id===secret.id),false);
  const before=combat.availableSlots("ana")!;
  const used=rng(t,5); // d20=6 vs AC0, independently 2d6 per hit
  assert.equal(combat.apply(PLAYER,cast(RAY,3,[a.id,a.id,b.id,b.id])),undefined);
  assert.equal(used(),12);
  const after=combat.availableSlots("ana")!;
  assert.equal(after.normal[2],before.normal[2]!-1);
  assert.deepEqual(after.normal.filter((_,i)=>i!==2),before.normal.filter((_,i)=>i!==2));
  assert.deepEqual(after.pact,before.pact);
  assert.equal(view().resources?.action,0);
  assert.equal(effects.length,4);
  assert.ok(effects.every(e=>e.caster==="Ana"&&e.from.x===3&&e.from.y===4));
  assert.equal(impacts.length,4);
  assert.ok(combat.apply(PLAYER,cast(RAY,3,[a.id,a.id,b.id,b.id])));
  assert.deepEqual(combat.availableSlots("ana"),after);
});
test("Player Chain Lightning upcasts with a selected higher slot and cannot name duplicate secondary targets", t=>{
  const {combat,view,cast,a,b,effects}=playerEncounter();
  const before=combat.availableSlots("ana")!;
  const snapshot=clone(combat.snapshot());
  assert.ok(combat.apply(PLAYER,cast(CHAIN,7,[a.id,b.id,b.id])));
  assert.deepEqual(combat.snapshot(),snapshot);
  rng(t,5);
  assert.equal(combat.apply(PLAYER,cast(CHAIN,7,[a.id,b.id])),undefined);
  assert.equal(combat.availableSlots("ana")?.normal[6],before.normal[6]!-1);
  assert.equal(view().resources?.action,0);
  assert.equal(effects.length,2);
});

test("A hidden monster's multi-target spell never exposes its identity in the player's projected combat log",t=>{
  const {combat,cast,apply}=npcEncounter({seen:at=>at.x!==3});
  rng(t,5);
  assert.equal(apply(cast(CHAIN,["ana","bia"])),undefined);
  const playerView=combat.viewFor("ana",false);
  assert.ok(!JSON.stringify(playerView.log).includes("Arcanista inimigo"));
  assert.ok(!playerView.fighters.some(f=>f.name==="Arcanista inimigo"));
});


const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(ok:()=>boolean,label:string) {
  for(let i=0;i<200;i++){if(ok())return;await delay(25);}
  assert.fail("State did not converge: "+label);
}
test("Wire: ordered chain acknowledgments are private and idempotent; hidden caster coordinates and identity do not leak",async()=>{
  const server=createGameServer();
  await server.listen(2611,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2611");
  try {
    const gm=await sdk.create(ROOM,{name:"Mestre"}),p=await sdk.joinById(gm.roomId,{name:"Ana"}),q=await sdk.joinById(gm.roomId,{name:"Bia"});
    let gv:CombatViewV1|undefined,pv:CombatViewV1|undefined,qv:CombatViewV1|undefined,pmap:MapViewV1|undefined;
    const gacks:CombatCastResult[]=[],packs:CombatCastResult[]=[],qacks:CombatCastResult[]=[];
    const geffects:SpellEffect[]=[],peffects:SpellEffect[]=[],qeffects:SpellEffect[]=[];
    const gimpacts:CombatImpact[]=[],pimpacts:CombatImpact[]=[],qimpacts:CombatImpact[]=[];
    gm.onMessage(COMBAT_VIEW,(v:CombatViewV1)=>gv=v);p.onMessage(COMBAT_VIEW,(v:CombatViewV1)=>pv=v);q.onMessage(COMBAT_VIEW,(v:CombatViewV1)=>qv=v);
    gm.onMessage(COMBAT_CAST_RESULT,(r:CombatCastResult)=>gacks.push(r));
    p.onMessage(COMBAT_CAST_RESULT,(r:CombatCastResult)=>packs.push(r));
    q.onMessage(COMBAT_CAST_RESULT,(r:CombatCastResult)=>qacks.push(r));
    gm.onMessage(SPELL_EFFECT,(v:SpellEffect)=>geffects.push(v));p.onMessage(SPELL_EFFECT,(v:SpellEffect)=>peffects.push(v));q.onMessage(SPELL_EFFECT,(v:SpellEffect)=>qeffects.push(v));
    gm.onMessage(COMBAT_IMPACT,(v:CombatImpact)=>gimpacts.push(v));p.onMessage(COMBAT_IMPACT,(v:CombatImpact)=>pimpacts.push(v));q.onMessage(COMBAT_IMPACT,(v:CombatImpact)=>qimpacts.push(v));
    p.onMessage(MAP_VIEW,(m:MapViewV1)=>pmap=m);
    let published=false;
    gm.onMessage(SCENE_RESULT,(r:{ok:boolean})=>published=r.ok);
    const width=20,height=10,px=4,rgba=new Uint8Array(width*height*px*px*4).fill(255);
    const doc={schemaVersion:1,id:"chain-privacy",title:"Campo aberto",image:{kind:"raster",mime:"image/png",
      width:width*px,height:height*px,dataUrl:encodePng({width:width*px,height:height*px,rgba})},
      alignment:{cellSize:px,originX:0,originY:0},grid:{width,height,cells:Array(width*height).fill(0)},
      spawn:{x:1,y:4},vision:true};
    gm.send(SCENE_PUBLISH,doc);
    await until(()=>published&&!!gv?.fighters.find(f=>f.name==="Ana")&&!!gv?.fighters.find(f=>f.name==="Bia")&&!!pmap,"map + both players");
    const ana=gv!.fighters.find(f=>f.name==="Ana")!,bia=gv!.fighters.find(f=>f.name==="Bia")!;
    const origin={x:12,y:4};
    gm.send(FOG_PAINT,{...origin,mode:1});
    await until(()=>!!pmap&&!pmap.visible.includes(origin.y*width+origin.x),"caster fogged");
    gm.send(COMBAT,{op:"stats",id:ana.id,stats:ROBUST});
    await until(()=>gv?.fighters.find(f=>f.id===ana.id)?.hp===300,"Ana stats");
    await delay(180);
    gm.send(COMBAT,{op:"stats",id:bia.id,stats:ROBUST});
    await until(()=>gv?.fighters.find(f=>f.id===bia.id)?.hp===300,"Bia stats");
    await delay(180);
    gm.send(COMBAT,{op:"npc:add",name:"ORIGEM OCULTA",...origin,stats:{...ROBUST,initiative:20,spellDc:40}});
    await until(()=>!!gv?.fighters.find(f=>f.name==="ORIGEM OCULTA"),"NPC added");
    const caster=gv!.fighters.find(f=>f.name==="ORIGEM OCULTA")!;
    await delay(180);
    gm.send(COMBAT,{op:"start"});
    await until(()=>gv?.turn===caster.id&&gv.resources?.action===1&&!!pv?.active&&!!qv?.active,"NPC turn");
    assert.ok(!pv!.fighters.some(f=>f.id===caster.id));
    assert.ok(!qv!.fighters.some(f=>f.id===caster.id));
    const command={...base("npc:cast",caster.id,CHAIN,[ana.id,bia.id],ana),requestId:"chain-cast"};
    p.send(COMBAT,command);
    await until(()=>packs.length===1,"forged player's ACK");
    assert.equal(packs[0]?.ok,false);
    assert.equal(gacks.length,0);
    assert.equal(qacks.length,0);
    await delay(180);
    gm.send(COMBAT,{...command,targets:[ana.id,ana.id],requestId:"bad-chain"});
    await until(()=>gacks.length===1,"invalid target receipt");
    assert.equal(gacks[0]?.ok,false);
    assert.equal(gv!.resources?.action,1);
    assert.equal(gv!.fighters.find(f=>f.id===ana.id)?.hp,300);
    assert.equal(geffects.length,0);
    await delay(180);
    // Same requestId as the unauthorized player: receipts are scoped to member.
    gm.send(COMBAT,command);
    await until(()=>gacks.length===2&&geffects.length===2&&gv?.resources?.action===0&&
      (gv.fighters.find(f=>f.id===ana.id)?.hp??300)<300,"successful ACK + two effects");
    assert.deepEqual(gacks[1],{requestId:"chain-cast",ok:true});
    const hp=gv!.fighters.map(f=>[f.id,f.hp]);
    gm.send(COMBAT,command);
    await until(()=>gacks.length===3,"retry ACK");
    assert.deepEqual(gacks[2],gacks[1]);
    await delay(150);
    assert.deepEqual(gv!.fighters.map(f=>[f.id,f.hp]),hp);
    assert.equal(geffects.length,2,"retry does not repeat spell");
    assert.deepEqual(geffects[0]?.from,origin);
    assert.deepEqual(geffects[1]?.from,{x:ana.x,y:ana.y});
    assert.ok(geffects.every(e=>e.caster==="ORIGEM OCULTA"));
    assert.equal(peffects.length,0,"hidden caster cannot disclose first or secondary arcs");
    assert.equal(qeffects.length,0);
    assert.ok(!JSON.stringify(pv!.log).includes("ORIGEM OCULTA"));
    assert.ok(!JSON.stringify(qv!.log).includes("ORIGEM OCULTA"));
    assert.equal(packs.length,1,"only its refused cast ACK reached the player");
    assert.equal(qacks.length,0);
    assert.deepEqual(gimpacts.map(e=>e.sequence),[0,1]);
    assert.equal(pimpacts.length,0);assert.equal(qimpacts.length,0);

    // The caster now becomes visible. Put a hidden secondary between the first
    // and final visible segment. Neither ordinal gaps nor denominators may leak
    // the number or identity of creatures hidden by the master.
    await delay(180);
    gm.send(COMBAT,{op:"end"});
    await until(()=>gv?.active===false,"first encounter ended");
    gm.send(FOG_PAINT,{...origin,mode:2});
    await until(()=>!!pmap?.visible.includes(origin.y*width+origin.x),"origin revealed");
    const hiddenCell={x:ana.x+5,y:ana.y+3};
    gm.send(FOG_PAINT,{...hiddenCell,mode:1});
    await until(()=>!!pmap&&!pmap.visible.includes(hiddenCell.y*width+hiddenCell.x),"secondary fogged");
    await delay(180);
    gm.send(COMBAT,{op:"npc:add",name:"ALVO OCULTO",...hiddenCell,stats:ROBUST});
    await until(()=>!!gv?.fighters.find(f=>f.name==="ALVO OCULTO"),"hidden target added");
    const hidden=gv!.fighters.find(f=>f.name==="ALVO OCULTO")!;
    await delay(180);
    gm.send(COMBAT,{op:"start"});
    await until(()=>gv?.turn===caster.id&&gv.resources?.action===1&&!!pv?.active&&!!qv?.active,"second NPC turn");
    assert.ok(!pv!.fighters.some(f=>f.id===hidden.id));
    assert.ok(pv!.fighters.some(f=>f.id===caster.id));
    geffects.length=peffects.length=qeffects.length=0;
    gimpacts.length=pimpacts.length=qimpacts.length=0;
    await delay(180);
    gm.send(COMBAT,{...command,targets:[ana.id,hidden.id,bia.id],requestId:"chain-gap-test"});
    await until(()=>gacks.length===4&&geffects.length===3&&peffects.length===2&&qeffects.length===2&&
      gimpacts.length===3&&pimpacts.length===2&&qimpacts.length===2,"three private and two public results");
    assert.equal(gacks[3]?.ok,true);
    for(const [effects,impacts,expected] of [[geffects,gimpacts,[0,1,2]],[peffects,pimpacts,[0,1]],[qeffects,qimpacts,[0,1]]] as const){
      assert.deepEqual(effects.map(e=>e.sequence),expected);
      assert.deepEqual(impacts.map(e=>e.sequence),expected);
    }
    for(const effects of [peffects,qeffects]) assert.deepEqual(effects.map(e=>({x:e.x,y:e.y})),[{x:ana.x,y:ana.y},{x:bia.x,y:bia.y}]);
    await until(()=>!!gv?.log.some(line=>line.includes("ALVO OCULTO"))&&!!pv?.log.some(line=>line.includes("Relâmpago em Bia"))&&
      !!qv?.log.some(line=>line.includes("Relâmpago em Bia")),"updated private and public combat logs");
    const privateLog=JSON.stringify(gv!.log);
    assert.match(privateLog,/ALVO OCULTO/);
    assert.match(privateLog,/Relâmpago 2\/3/);
    for(const v of [pv!,qv!]){
      const publicLog=JSON.stringify(v.log);
      assert.ok(!publicLog.includes("ALVO OCULTO"));
      assert.ok(!/Relâmpago \d+\/3|3 relâmpagos/.test(publicLog));
    }
    await q.leave();await p.leave();await gm.leave();
  }finally{await server.gracefullyShutdown(false);}
});
