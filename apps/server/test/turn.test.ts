import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySheet,parseCombatOp,type CombatOp,type Sheet,type CombatImpact,type StatBlock} from "@gnobos/protocol";
import {makeGrid} from "@gnobos/world/terrain";
import {Combat} from "../src/combat.ts";

const stats:StatBlock={hpMax:100,ac:10,attack:30,damage:"1d4+5",initiative:0,speed:6,range:10};
const sheet=(classId:Sheet["classId"],level:number):Sheet=>({...emptySheet(),classId,level,hero:{lists:{}} as unknown as Sheet["hero"]});

function table(sheets:Record<string,Sheet>,foe:Partial<StatBlock>={},impact?:(impact:CombatImpact)=>void){
  const combat=new Combat({heroes:()=>[{id:"a",name:"Brom",x:1,y:1},{id:"b",name:"Ana",x:2,y:1}],grid:()=>makeGrid(8,6),seen:()=>true,sheetOf:id=>sheets[id],...(impact?{impact}:{})});
  const run=(command:CombatOp,id="gm")=>combat.apply({id,gm:id==="gm",paused:false},command);
  assert.equal(run({op:"npc:add",name:"Ogro",x:3,y:3,stats:{...stats,...foe}}),undefined);
  for(const id of ["a","b"]){
    const own=sheets[id];
    run({op:"stats",id,stats,...(own?.classId?{build:{classId:own.classId,level:own.level,casting:3}}:{})});
  }
  run({op:"start"});
  const view=(id="gm")=>combat.viewFor(id,id==="gm");
  const foeId=view().fighters.find(f=>f.kind==="npc")!.id;
  const until=(id:string)=>{for(let i=0;i<6&&view().turn!==id;i++)run({op:"next"});assert.equal(view().turn,id);};
  const hp=(id:string)=>view().fighters.find(f=>f.id===id)!.hp!;
  return {combat,run,view,foeId,until,hp};
}

test("extra attack and action surge give the extra swings, and only once",()=>{
  const {run,view,foeId,until}=table({a:sheet("fighter",5)});
  until("a");
  const attack=()=>run({op:"attack",target:foeId},"a");
  assert.equal(attack(),undefined);
  assert.equal(view().resources!.attacks,1);
  assert.equal(attack(),undefined);
  assert.ok(attack(),"no third attack");
  const surge={op:"effect",id:"a",effect:"action-surge",on:true} as const;
  assert.equal(run(surge,"a"),undefined);
  assert.equal(attack(),undefined);assert.equal(attack(),undefined);assert.ok(attack());
  assert.ok(run(surge,"a"),"no uses left");
});

test("resistance, immunity and vulnerability change the damage",()=>{
  for(const [defence,low,high] of [[{resist:["slashing"]},3,4],[{immune:["slashing"]},0,0],[{vulnerable:["slashing"]},12,18]] as const){
    const {run,foeId,until,hp}=table({},defence as Partial<StatBlock>);
    until("a");
    const before=hp(foeId);run({op:"attack",target:foeId},"a");
    const lost=before-hp(foeId);
    // A natural 1 misses and a natural 20 doubles the die.
    if(lost||high===0)assert.ok(lost>=low&&lost<=high+8,`${lost}`);
    run({op:"hp",id:foeId,delta:-10});
    assert.equal(before-lost-hp(foeId),10,"untyped damage from the master is not changed");
  }
});

test("a wizard raises Shield on someone else's turn and takes the blow back",()=>{
  const {run,view,foeId,until,hp}=table({a:sheet("wizard",3)},{attack:-9,ac:10});
  const shield={op:"react",id:"a",kind:"shield"} as const;
  run({op:"stats",id:"a",stats:{...stats,ac:1}});
  let landed=false;
  for(let i=0;i<20&&!landed;i++){
    until(foeId);const before=hp("a");
    run({op:"attack",target:"a"});
    const total=/\((-?\d+)/.exec(view().log[0]!)![1]!;
    landed=hp("a")<before&&Number(total)<6&&!view().log[0]!.includes("crítico");
    if(!landed){until("b");continue;}
    assert.ok(run(shield,"b"),"nobody else may use it");
    assert.equal(run(shield,"a"),undefined);
    assert.equal(hp("a"),before,"the hit is undone");
    assert.match(view().log[0]!,/Escudo/);
    assert.ok(run({op:"react",id:"a",kind:"other",text:"Contramágica",slot:true},"a"),"one reaction per round");
    assert.equal(view("a").fighters.find(f=>f.id==="a")!.reaction!.shielded,true);
    until("a");
    assert.equal(view("a").fighters.find(f=>f.id==="a")!.reaction!.shielded,false);
  }
});

test("anyone may react off turn, with an attack or an announced reaction",()=>{
  const {run,view,foeId,until}=table({b:sheet("cleric",3)});
  until("a");
  assert.equal(run({op:"react",id:"b",kind:"attack",target:foeId},"b"),undefined);
  assert.match(view().log[0]!,/reagiu atacando/);
  assert.ok(run({op:"react",id:"b",kind:"cast",spell:"sacred-flame",target:foeId},"b"));
  assert.equal(run({op:"react",id:"a",kind:"other",text:"Aparar",slot:false},"a"),undefined);
  assert.ok(run({op:"react",id:"a",kind:"shield"},"a"),"not a wizard");
  assert.equal(view("b").fighters.find(f=>f.id==="a")!.reaction,undefined);
});

test("legendary resistance turns failed saves into successes until it runs out",()=>{
  const {run,view,foeId,until}=table({a:sheet("cleric",3)},{legendary:1,initiative:-20});
  let used=0;
  for(let i=0;i<12;i++){until("a");run({op:"cast",spell:"sacred-flame",target:foeId},"a");used+=Number(view().log[0]!.includes("Lendária"));until("b");}
  assert.equal(used,1);
});

test("the new commands are parsed strictly",()=>{
  assert.ok(parseCombatOp({op:"react",id:"a",kind:"other",text:"Aparar",slot:false}));
  assert.equal(parseCombatOp({op:"react",id:"a",kind:"shield",target:"b"}),undefined);
  assert.equal(parseCombatOp({op:"hp",id:"a",delta:-1,type:"water"}),undefined);
  assert.equal(parseCombatOp({op:"stats",stats:{...stats,resist:["fire","fire"]}}),undefined);
});

test("an area spell rolls once and respects saves, resistance and legendary resistance",()=>{
  const {run,view,foeId,hp}=table({},{resist:["fire"],legendary:1});
  const blast=(outcome:"roll"|"fail"|"save",dc=40)=>run({op:"blast",name:"Bola de Fogo",dice:"8d6",type:"fire",save:"dex",dc,half:true,targets:[{id:foeId,outcome},{id:"a",outcome:"save"}]});
  const before=hp(foeId),hero=hp("a");
  assert.equal(blast("roll"),undefined);
  assert.match(view().log[0]!,/Resistência Lendária/);
  const first=before-hp(foeId);
  assert.ok(first>=2&&first<=12,"half, then halved again by resistance");
  assert.ok(hero-hp("a")>=4&&hero-hp("a")<=24,"passing still takes half");
  assert.equal(blast("roll"),undefined);
  assert.match(view().log[0]!,/falhou/);
  assert.ok(before-first-hp(foeId)>=4);
  assert.ok(!view("a").log[0]!.includes("CD"),"players are not told the difficulty");
  assert.ok(run({op:"blast",name:"x",dice:"1d6",type:"fire",save:null,dc:10,half:false,targets:[{id:"b",outcome:"roll"}]},"a"),"only the master");
});

test("a grimoire spell costs its action and a slot of its level or higher",()=>{
  const {combat,until,view}=table({a:sheet("wizard",5)});
  const pay=(level:number,castingTime="1 ação")=>combat.pay({id:"a",gm:false,paused:false},{name:"Bola de Fogo",level,castingTime});
  until("b");
  assert.deepEqual(pay(3),{refused:"Aguarde o seu turno."});
  until("a");
  assert.deepEqual(pay(3),{spent:"a ação e um espaço de nível 3",slot:3});
  assert.deepEqual(pay(1),{refused:"Sem ação disponível."});
  assert.deepEqual(pay(1,"Reaction, which you take when you are hit"),{spent:"a reação e um espaço de nível 1",slot:1});
  until("b");until("a");
  // A wizard of level 5 has two level 3 slots.
  assert.ok("spent" in pay(3));
  until("b");until("a");
  assert.deepEqual(pay(3),{refused:"Sem espaço de magia de nível 3 ou maior."});
  assert.deepEqual(pay(0),{spent:"a ação"});
  assert.match(view().log.join(),/gastou a ação/);
});

test("a player may choose a higher slot, but only one they have free",()=>{
  const {combat,until}=table({a:sheet("wizard",5)});
  const pay=(slot:number)=>combat.pay({id:"a",gm:false,paused:false},{name:"Mãos Flamejantes",level:1,castingTime:"1 ação"},slot);
  until("a");
  assert.deepEqual(pay(3),{spent:"a ação e um espaço de nível 3",slot:3});
  until("b");until("a");
  assert.deepEqual(pay(4),{refused:"Sem espaço de magia de nível 4."});
});

test("Hex adds its die to attacks on the marked foe and rides on concentration",()=>{
  const {combat,run,view,foeId,until,hp}=table({a:sheet("warlock",1)});
  const hex={name:"Hex",level:1,castingTime:"1 ação bônus",concentration:true,mark:"hex" as const};
  const pay=(at:{x:number;y:number})=>combat.pay({id:"a",gm:false,paused:false},hex,undefined,at);
  until("a");
  assert.deepEqual(pay({x:7,y:5}),{refused:"Toque em um inimigo para marcar."});
  assert.ok("spent" in pay({x:3,y:3}));
  assert.deepEqual(view("a").fighters.find(f=>f.id===foeId)!.marks,["Hex de Brom"]);
  assert.equal(view("b").fighters.find(f=>f.id===foeId)!.marks,undefined);
  assert.equal(view().fighters.find(f=>f.id==="a")!.focus,"Hex");
  // A natural 1 misses, so try until the blow lands.
  let line="";
  for(let i=0;i<40&&!line.includes("de Hex");i++){until("a");run({op:"attack",target:foeId},"a");line=view().log[0]!;}
  assert.match(line,/\+\d de Hex/);
  // Moving the mark from a fallen foe costs no slot.
  run({op:"hp",id:foeId,delta:-999});
  run({op:"npc:add",name:"Lobo",x:4,y:4,stats});
  run({op:"next"});until("a");
  assert.deepEqual(pay({x:4,y:4}),{spent:"a ação bônus"});
  // Dropping to 0 hit points ends concentration.
  run({op:"hp",id:"a",delta:-999});
  assert.equal(view().fighters.find(f=>f.id==="a")!.focus,undefined);
  assert.ok(hp(foeId)===0);
});

test("the master sets a foe's concentration, damage breaks it, and players drop only their own",()=>{
  const {run,view,foeId}=table({a:sheet("warlock",1)});
  const focus=()=>view().fighters.find(f=>f.id===foeId)!.focus;
  assert.equal(run({op:"focus",id:foeId,name:"Invisibilidade"}),undefined);
  assert.equal(view("a").fighters.find(f=>f.id===foeId)!.focus,"Invisibilidade");
  assert.ok(run({op:"focus",id:foeId,name:""},"a"),"not a player's to end");
  run({op:"reveal",id:foeId,what:"conditions",on:false});
  assert.equal(view("a").fighters.find(f=>f.id===foeId)!.focus,undefined);
  // A difficulty of 30 cannot be reached.
  run({op:"hp",id:foeId,delta:-99});
  assert.equal(focus(),undefined);
  assert.ok(!view("a").log[0]!.includes("concentração"),"a hidden condition is not announced");
  run({op:"focus",id:"a",name:"Hex"});
  assert.ok(run({op:"focus",id:"a",name:"Outra"},"a"),"players only drop");
  assert.equal(run({op:"focus",id:"a",name:""},"a"),undefined);
  assert.match(view().log[0]!,/largou/);
});

test("a weapon attack says how it should sound",()=>{
  const heard:(string|undefined)[]=[];
  const {run,foeId,until}=table({a:sheet("fighter",1)},{},impact=>{heard.push(impact.strike);});
  until("a");run({op:"attack",target:foeId},"a");
  assert.ok(heard.length===1&&["slashing","piercing","bludgeoning"].includes(heard[0]!));
});

test("death saves: damage at 0 counts, the master steadies, healing wipes and death holds",()=>{
  const {run,view}=table({a:sheet("fighter",1)});
  const me=()=>view().fighters.find(f=>f.id==="a")!;
  run({op:"hp",id:"a",delta:-100});
  assert.deepEqual(me().death,{ok:0,fail:0});
  assert.ok(run({op:"death:save",id:"a"},"b"),"only your own");
  run({op:"hp",id:"a",delta:-1});
  assert.equal(me().death!.fail,1);
  assert.equal(view().toll!.kind,"fail");
  run({op:"death:stabilize",id:"a"});
  assert.equal(me().death!.stable,true);
  assert.ok(run({op:"death:save",id:"a"}));
  run({op:"hp",id:"a",delta:5});
  assert.equal(me().death,undefined);
  run({op:"hp",id:"a",delta:-300});
  assert.equal(me().death!.dead,true);
  assert.equal(view().toll!.kind,"dead");
  assert.ok(run({op:"death:save",id:"a"}));
  run({op:"hp",id:"a",delta:1});
  assert.equal(me().death,undefined,"the master may bring them back");
});

test("rolled death saves end in stable, dead or back on their feet",()=>{
  const seen=new Set<string>();
  for(let round=0;round<60;round++){
    const {run,view}=table({a:sheet("fighter",1)});
    run({op:"hp",id:"a",delta:-100});
    for(let i=0;i<6&&!run({op:"death:save",id:"a"});i++){
      seen.add(view().toll!.kind);
      assert.ok(view().fighters.find(f=>f.id==="a")!.death,"a save never puts them back up by itself");
    }
    const me=view().fighters.find(f=>f.id==="a")!;
    assert.ok(!me.death||me.death.dead||me.death.stable);
  }
  for(const kind of ["save","fail","nat20","stable","dead"])assert.ok(seen.has(kind),kind);
});

test("negative hit points: healing pays the debt first and keeps the saves",()=>{
  const {run,view}=table({a:sheet("fighter",1)});
  const me=()=>view().fighters.find(f=>f.id==="a")!;
  const max=me().stats!.hpMax;
  run({op:"hp",id:"a",delta:-(max+15)});
  assert.equal(me().hp,-15);
  run({op:"hp",id:"a",delta:-1});
  assert.equal(me().hp,-16);
  run({op:"hp",id:"a",delta:8});
  assert.equal(me().hp,-8);
  assert.equal(me().death!.fail,1);
  run({op:"hp",id:"a",delta:8});
  assert.equal(me().hp,0);
  assert.equal(me().death!.fail,1);
  run({op:"hp",id:"a",delta:5});
  assert.equal(me().hp,5);
  assert.equal(me().death,undefined);
  run({op:"hp",id:"a",delta:-(5+max-1)});
  assert.equal(me().death!.dead,undefined);
  run({op:"hp",id:"a",delta:-1});
  assert.equal(me().death!.dead,true);
});
