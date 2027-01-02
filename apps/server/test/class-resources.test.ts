import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySheet,parseCombatOp,type Sheet,type ClassId,type ClassResourceOp} from "@gnobos/protocol";
import {makeGrid} from "@gnobos/world/terrain";
import {NO_HERO} from "../../../packages/rules/src/progression/choices.ts";
import {classResourceMax,sorcerySlotCost,monkMartialDie} from "../../../packages/rules/src/progression/class-resources.ts";
import {Combat} from "../src/combat.ts";
const gm={id:"gm",gm:true,paused:false},player={id:"a",gm:false,paused:false};
function sheet(id:ClassId,level:number):Sheet{return {...emptySheet(),classId:id,level,abilities:{str:14,dex:16,con:14,int:14,wis:16,cha:16},hero:{...NO_HERO,lists:{}}};}
function fixture(pc:Sheet){
  const heroes=[{id:"a",name:"A",x:1,y:1},{id:"b",name:"B",x:2,y:1},{id:"c",name:"C",x:6,y:6}];
  const host={heroes:()=>heroes,grid:()=>makeGrid(8,8),seen:()=>true,sheetOf:(id:string)=>id==="a"?pc:undefined};
  const c=new Combat(host);
  for(const id of ["a","b","c"])c.apply(gm,{op:"stats",id,stats:{hpMax:60,ac:10,attack:4,damage:"1d6+2",initiative:id==="a"?20:-20,speed:6,range:1}});
  const run=(cmd:Omit<ClassResourceOp,"op"|"id">&Record<string,unknown>)=>c.apply(player,{op:"class-resource",id:"a",...cmd} as ClassResourceOp);
  const view=(combat=c)=>combat.viewFor("a",false).fighters.find(f=>f.id==="a")!;
  const left=(id:string,combat=c)=>view(combat).classResources!.find(r=>r.id===id)!.left;
  return {c,host,run,view,left};
}
test("Paladin touch healing and poison removal spend class-local pool, enforce action and range",()=>{
  const pc={...sheet("paladin",8),hero:{...NO_HERO,lists:{},classHistory:["paladin","paladin","paladin","fighter","fighter","fighter","fighter","fighter"] as ClassId[],classProgress:{paladin:{subclass:"",lists:{}},fighter:{subclass:"",lists:{}}}}};
  const {c,run,left,view}=fixture(pc);
  assert.equal(left("lay-on-hands"),15);assert.equal(c.viewFor("b",false).fighters.find(f=>f.id==="a")!.classResources,undefined);
  c.apply(gm,{op:"hp",id:"b",delta:-12});c.apply(gm,{op:"hp",id:"c",delta:-12});
  assert.match(run({kind:"lay-heal",target:"c",amount:5})!,/alcance/);
  assert.ok(c.apply({id:"b",gm:false,paused:false},{op:"class-resource",id:"a",kind:"lay-heal",target:"b",amount:5}));
  c.apply(gm,{op:"start"});
  assert.equal(run({kind:"lay-heal",target:"b",amount:5}),undefined);
  assert.equal(left("lay-on-hands"),10);assert.equal(c.viewFor("a",false).fighters.find(f=>f.id==="b")!.hp,53);
  assert.match(run({kind:"lay-heal",target:"b",amount:1})!,/bônus/);
  c.apply(gm,{op:"end"});c.apply(gm,{op:"condition",id:"b",kind:"poisoned",on:true});
  assert.equal(run({kind:"lay-poison",target:"b"}),undefined);
  assert.equal(left("lay-on-hands"),5);assert.ok(!c.conditionsOf("b").includes("poisoned"));
  assert.equal(run({kind:"lay-heal",target:"b",amount:5}),undefined);
  assert.equal(left("lay-on-hands"),0);c.apply(gm,{op:"short-rest"});assert.equal(left("lay-on-hands"),0);
  c.apply(gm,{op:"rest"});assert.equal(left("lay-on-hands"),15);assert.equal(view().hp,60);
});
test("Monk Focus, Flurry attacks, action economy, short rest and initiative floor",()=>{
  const {c,run,left,view,host}=fixture(sheet("monk",15));
  assert.equal(left("focus"),15);assert.equal(run({kind:"focus-spend",amount:13}),undefined);
  c.apply(gm,{op:"start"});assert.equal(left("focus"),4,"Perfect Focus");
  assert.equal(run({kind:"monk-metabolism"}),undefined);assert.equal(left("focus"),15);
  assert.ok(run({kind:"monk-metabolism"}),"once per long rest");
  assert.equal(run({kind:"monk-flurry"}),undefined);assert.equal(left("focus"),14);
  assert.equal(view().monkStrikes,3);assert.equal(c.viewFor("a",false).resources!.bonus,0);
  assert.ok(run({kind:"monk-strike",target:"c"}));assert.equal(view().monkStrikes,3);
  for(let i=0;i<3;i++)assert.equal(run({kind:"monk-strike",target:"b"}),undefined);
  assert.ok(run({kind:"monk-strike",target:"b"}));assert.equal(c.viewFor("a",false).resources!.action,1);
  assert.ok(run({kind:"monk-wind"}));
  c.apply(gm,{op:"end"});
  const restored=new Combat(host,JSON.parse(JSON.stringify(c.snapshot())));assert.equal(left("focus",restored),14);
  restored.apply(gm,{op:"short-rest"});assert.equal(left("focus",restored),15);
  restored.apply(gm,{op:"start"});
  assert.equal(restored.apply(player,{op:"class-resource",id:"a",kind:"monk-dash"}),undefined);
  assert.equal(restored.viewFor("a",false).resources!.movement,12);
  assert.equal(left("focus",restored),15);
});
test("Sorcery slots are created and converted separately from casting; persist until long rest",()=>{
  const {c,run,left,view,host}=fixture(sheet("sorcerer",5));
  const start=view().slots!.normal[0]!;
  assert.equal(left("sorcery"),5);assert.equal(run({kind:"sorcery-create",level:1}),undefined);
  assert.equal(left("sorcery"),3);assert.equal(view().slots!.normal[0],start+1);
  assert.match(run({kind:"sorcery-create",level:4})!,/indisponível/);
  assert.equal(run({kind:"sorcery-convert",slot:{pool:"normal",level:1}}),undefined);
  assert.equal(left("sorcery"),4);assert.equal(view().slots!.normal[0],start);
  assert.equal(run({kind:"sorcery-spend",amount:4}),undefined);
  const saved=new Combat(host,JSON.parse(JSON.stringify(c.snapshot())));
  assert.equal(left("sorcery",saved),0);
  saved.apply(gm,{op:"short-rest"});assert.equal(left("sorcery",saved),2);
  saved.apply(gm,{op:"short-rest"});assert.equal(left("sorcery",saved),2);
  saved.apply(gm,{op:"rest"});assert.equal(left("sorcery",saved),5);assert.equal(view(saved).slots!.normal[0],start);
});
test("resource capacities, conversion prerequisites and parser reject malformed and forged parameters",()=>{
  assert.equal(classResourceMax(sheet("monk",1),"focus"),0);assert.equal(monkMartialDie(sheet("monk",17)),12);
  assert.equal(sorcerySlotCost(8,5),undefined);assert.equal(sorcerySlotCost(9,5),7);
  assert.equal(parseCombatOp({op:"class-resource",id:"a",kind:"lay-heal",target:"b",amount:-1}),undefined);
  assert.equal(parseCombatOp({op:"class-resource",id:"a",kind:"sorcery-create",level:9}),undefined);
  assert.equal(parseCombatOp({op:"class-resource",id:"a",kind:"monk-flurry",amount:0}),undefined);
  assert.deepEqual(parseCombatOp({op:"class-resource",id:"a",kind:"sorcery-convert",slot:{pool:"pact",level:3}}),{op:"class-resource",id:"a",kind:"sorcery-convert",slot:{pool:"pact",level:3}});
});

test("multiclass Psi Warrior and Soulknife have independent class dice pools and partial short-rest recovery",()=>{
  const pc:Sheet={...sheet("fighter",14),attacks:[{name:"Espada longa",ability:"str",proficient:true,bonus:0,damage:"1d8"}],
    hero:{...NO_HERO,lists:{},classHistory:[...Array<ClassId>(9).fill("fighter"),...Array<ClassId>(5).fill("rogue")],classProgress:{fighter:{subclass:"hb-s-fighter-psi-warrior",lists:{}},rogue:{subclass:"hb-s-rogue-soulknife",lists:{}}}}};
  const {c,run,left,view,host}=fixture(pc);
  assert.equal(left("psi-fighter"),8);assert.equal(left("psi-rogue"),6);
  for(let i=0;i<2;i++)assert.equal(run({kind:"psi-fighter-die",roll:true}),undefined);
  assert.equal(run({kind:"psi-rogue-die",roll:false}),undefined);
  assert.equal(left("psi-fighter"),6);assert.equal(left("psi-rogue"),5);
  c.apply(gm,{op:"short-rest"});assert.equal(left("psi-fighter"),7);assert.equal(left("psi-rogue"),6);
  const saved=new Combat(host,JSON.parse(JSON.stringify(c.snapshot())));assert.equal(left("psi-fighter",saved),7);
  saved.apply(gm,{op:"rest"});assert.equal(left("psi-fighter",saved),8);assert.equal(left("psi-rogue",saved),6);
  // High attack roll makes all but a natural 1 hit; use a low-AC target and retry turns if needed.
  c.apply(gm,{op:"stats",id:"a",stats:{hpMax:60,ac:10,attack:30,damage:"1d4",initiative:20,speed:6,range:1}});
  c.apply(gm,{op:"start"});
  assert.match(run({kind:"psi-strike",target:"b"})!,/indisponível/);
  for(let i=0;i<10&&!view().psiStrikeTarget;i++){
    c.apply(player,{op:"attack",target:"b"});
    if(!view().psiStrikeTarget){for(let j=0;j<3;j++)c.apply(gm,{op:"next"});}
  }
  assert.equal(view().psiStrikeTarget,"b");const hp=c.viewFor("a",false).fighters.find(f=>f.id==="b")!.hp!;
  assert.equal(run({kind:"psi-strike",target:"b"}),undefined);assert.equal(left("psi-fighter"),6);
  assert.ok(c.viewFor("a",false).fighters.find(f=>f.id==="b")!.hp!<hp);
  assert.ok(run({kind:"psi-strike",target:"b"}),"once per turn");
});
test("Zealot healing consumes selected dice, uses bonus action, and refreshes only on long rest",()=>{
  const pc:Sheet={...sheet("barbarian",6),hero:{...NO_HERO,subclass:"hb-s-barbarian-zealot",lists:{}}};
  const {c,run,left,view}=fixture(pc);
  assert.equal(left("zealot-healing"),5);
  c.apply(gm,{op:"hp",id:"a",delta:-35});
  c.apply(gm,{op:"start"});
  assert.equal(run({kind:"zealot-heal",amount:2}),undefined);
  assert.ok(view().hp!>=27&&view().hp!<=49);assert.equal(left("zealot-healing"),3);
  assert.ok(run({kind:"zealot-heal",amount:1}));
  c.apply(gm,{op:"end"});c.apply(gm,{op:"short-rest"});assert.equal(left("zealot-healing"),3);
  c.apply(gm,{op:"rest"});assert.equal(left("zealot-healing"),5);
});

test("Battle Master Parry requires known maneuver and recent melee damage; Relentless uses no die",()=>{
  const pc:Sheet={...sheet("fighter",15),hero:{...NO_HERO,subclass:"hb-s-fighter-battle-master",lists:{options:["bm-maneuver:parry"]}}};
  const {c,view}=fixture(pc);
  for(const id of ["b","c"])c.apply(gm,{op:"stats",id,stats:{hpMax:60,ac:10,attack:30,damage:"1d4+8",initiative:-20,speed:6,range:1}});
  // Only B is adjacent. Advance until B's turn, then attack.
  c.apply(gm,{op:"start"});
  assert.ok(c.apply(player,{op:"react",id:"a",kind:"parry"}));
  const count=()=>view().toggles!.find(t=>t.id==="superiority-die")!.left;
  const strike=()=>{
    for(let i=0;i<20;i++){
      const now=c.viewFor("a",false);
      if(now.fighters.find(f=>f.id===now.turn)?.name==="B"){
        c.apply(gm,{op:"attack",target:"a"});
        if(view().reaction?.parry)return;
      }
      c.apply(gm,{op:"next"});
    }
    assert.fail("No hit");
  };
  strike();const harmed=view().hp!;
  assert.equal(c.apply(player,{op:"react",id:"a",kind:"parry",free:true}),undefined);
  assert.ok(view().hp!>harmed);assert.equal(count(),6);
  assert.ok(c.apply(player,{op:"react",id:"a",kind:"parry",free:true}));
  c.apply(gm,{op:"next"});
  strike();const before=view().hp!;
  assert.equal(c.apply(player,{op:"react",id:"a",kind:"parry"}),undefined);
  assert.ok(view().hp!>before);assert.equal(count(),5);
});

test("Unarmed action and free bonus strike, Stunning Strike only after hit and expires at the monk's turn",()=>{
  const {c,run,left,view,host}=fixture(sheet("monk",5));
  c.apply(gm,{op:"stats",id:"b",stats:{hpMax:200,ac:0,attack:4,damage:"1d6+2",initiative:-20,speed:6,range:1,conSave:-20}});
  c.apply(gm,{op:"start"});
  assert.ok(run({kind:"monk-stun",target:"b"}));
  for(let i=0;i<8&&!view().monkStunTarget;i++){
    assert.equal(run({kind:"monk-attack",target:"b"}),undefined);
    if(!view().monkStunTarget)assert.equal(run({kind:"monk-bonus",target:"b"}),undefined);
    if(!view().monkStunTarget)for(let j=0;j<3;j++)c.apply(gm,{op:"next"});
  }
  assert.equal(view().monkStunTarget,"b");
  assert.ok(run({kind:"monk-stun",target:"c"}));
  assert.equal(run({kind:"monk-stun",target:"b"}),undefined);
  assert.ok(c.conditionsOf("b").includes("stunned"));
  assert.equal(left("focus"),4);
  assert.ok(run({kind:"monk-stun",target:"b"}));
  const saved=new Combat(host,JSON.parse(JSON.stringify(c.snapshot())));
  assert.ok(saved.conditionsOf("b").includes("stunned"));
  for(let j=0;j<3;j++)saved.apply(gm,{op:"next"});
  assert.ok(!saved.conditionsOf("b").includes("stunned"));
});

test("Stunning Strike on successful CON save slows movement and grants one attack advantage",()=>{
  const {c,run,view}=fixture(sheet("monk",5));
  c.apply(gm,{op:"stats",id:"b",stats:{hpMax:200,ac:0,attack:4,damage:"1d6+2",initiative:-20,speed:6,range:1,conSave:30}});
  c.apply(gm,{op:"start"});
  for(let i=0;i<8&&!view().monkStunTarget;i++){
    run({kind:"monk-bonus",target:"b"});
    if(!view().monkStunTarget)for(let j=0;j<3;j++)c.apply(gm,{op:"next"});
  }
  assert.equal(view().monkStunTarget,"b");
  assert.equal(run({kind:"monk-stun",target:"b"}),undefined);
  assert.equal(c.snapshot().encounter!.combatants.find(x=>x.id==="b")!.speed,3);
  assert.ok(!c.conditionsOf("b").includes("stunned"));
  assert.equal(run({kind:"monk-attack",target:"b"}),undefined);
  assert.equal(c.snapshot().turnState!.monkEffects![0]!.advantage,false);
  for(let j=0;j<3;j++)c.apply(gm,{op:"next"});
  assert.equal(c.snapshot().encounter!.combatants.find(x=>x.id==="b")!.speed,6);
});

test("Deflect Attacks is a reaction, only for eligible damage types until monk level 13",()=>{
  for(const level of [3,13]){
    const {c,view,host}=fixture(sheet("monk",level));
    c.apply(gm,{op:"start"});
    const snap=c.snapshot();
    snap.turnState!.blows=[["a",{lost:8,total:22,critical:false,missile:false,damageType:"fire",dealt:8,tempBefore:0}]];
    snap.encounter={...snap.encounter!,combatants:snap.encounter!.combatants.map(x=>x.id==="a"?{...x,hp:52}:x)};
    const saved=new Combat(host,snap);
    assert.equal(view(saved).reaction!.deflect,level===13);
    const op={op:"react",kind:"deflect",id:"a"} as const;
    assert.ok(saved.apply({id:"b",gm:false,paused:false},op));
    if(level===3)assert.ok(saved.apply(player,op));
    else{
      assert.equal(saved.apply(player,op),undefined);
      assert.equal(view(saved).hp,60);
      assert.ok(saved.apply(player,op));
      assert.equal(view(saved).reaction!.ready,false);
    }
  }
});

test("Metamagic requires a known option, uses correct action and only charges accepted casts",()=>{
  const pc={...sheet("sorcerer",7),hero:{...NO_HERO,lists:{cantrips:["fire-bolt"],spells:["magic-missile"],metamagic:["quickened-spell","distant-spell","seeking-spell"]}}};
  const {c,run,left,view}=fixture(pc);
  c.apply(gm,{op:"start"});
  assert.deepEqual(view().metamagic,["distant-spell","quickened-spell","seeking-spell"]);
  assert.equal(c.viewFor("b",false).fighters.find(f=>f.id==="a")!.metamagic,undefined);
  assert.ok(c.apply(player,{op:"cast",spell:"fire-bolt",target:"b",metamagic:"heightened-spell"}));
  assert.equal(left("sorcery"),7);
  assert.equal(c.apply(player,{op:"cast",spell:"magic-missile",target:"b",metamagic:"quickened-spell"}),undefined);
  assert.equal(left("sorcery"),5);
  assert.equal(c.viewFor("a",false).resources!.bonus,0);
  assert.equal(c.viewFor("a",false).resources!.action,1);
  assert.ok(c.apply(player,{op:"cast",spell:"magic-missile",target:"b",metamagic:"distant-spell"}));
  assert.equal(left("sorcery"),5);
  assert.equal(c.apply(player,{op:"cast",spell:"fire-bolt",target:"b"}),undefined);
  assert.equal(c.viewFor("a",false).resources!.action,0);
  assert.ok(run({kind:"sorcery-innate"}));
});
test("Innate Sorcery is available at level one, lasts ten turns and has two uses per long rest",()=>{
  const {c,run,view,host}=fixture(sheet("sorcerer",1));
  c.apply(gm,{op:"start"});
  assert.equal(view().innateSorcery!.left,2);
  assert.equal(run({kind:"sorcery-innate"}),undefined);
  assert.equal(view().innateSorcery!.left,1);
  assert.equal(view().innateSorcery!.active,true);
  assert.ok(run({kind:"sorcery-innate"}));
  const saved=new Combat(host,JSON.parse(JSON.stringify(c.snapshot())));
  assert.equal(view(saved).innateSorcery!.active,true);
  for(let i=0;i<30;i++)saved.apply(gm,{op:"next"});
  assert.equal(view(saved).innateSorcery!.active,false);
  assert.equal(saved.apply(player,{op:"class-resource",id:"a",kind:"sorcery-innate"}),undefined);
  saved.apply(gm,{op:"end"});saved.apply(gm,{op:"short-rest"});
  assert.equal(view(saved).innateSorcery!.left,0);
  saved.apply(gm,{op:"rest"});assert.equal(view(saved).innateSorcery!.left,2);
});

test("Quickened cantrip cannot follow a leveled spell even when the bonus action is still available",()=>{
  const pc={...sheet("sorcerer",5),hero:{...NO_HERO,lists:{cantrips:["fire-bolt"],spells:["magic-missile"],metamagic:["quickened-spell"]}}};
  const {c,left}=fixture(pc);
  c.apply(gm,{op:"start"});
  assert.equal(c.apply(player,{op:"cast",spell:"magic-missile",target:"b"}),undefined);
  assert.match(c.apply(player,{op:"cast",spell:"fire-bolt",target:"b",metamagic:"quickened-spell"})!,/Magia Acelerada/);
  assert.equal(left("sorcery"),5);
  assert.equal(c.viewFor("a",false).resources!.bonus,1);
  for(let i=0;i<3;i++)c.apply(gm,{op:"next"});
  assert.equal(c.apply(player,{op:"cast",spell:"fire-bolt",target:"b",metamagic:"quickened-spell"}),undefined);
  assert.match(c.apply(player,{op:"cast",spell:"magic-missile",target:"b"})!,/Magia Acelerada/);
  assert.equal(c.viewFor("a",false).resources!.action,1);
});
