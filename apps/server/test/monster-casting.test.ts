import test from "node:test";
import assert from "node:assert/strict";
import { emptySheet, parseCombatOp, type CombatOp, type MapCast, type SpellEffect, type StatBlock } from "@gnobos/protocol";
import { makeGrid, paint, WALL, type Cell } from "@gnobos/world/terrain";
import { Combat } from "../src/combat.ts";
import { NO_HERO } from "../../../packages/rules/src/progression/choices.ts";
import { mapSpellCells } from "../../../packages/rules/src/combat/map-spells.ts";

const gm = {id:"gm",gm:true,paused:false};
const player = {id:"ana",gm:false,paused:false};
const robust:StatBlock = {hpMax:300,ac:15,attack:4,damage:"1d6",initiative:-20,speed:6,range:1,
  saves:{str:-20,dex:-20,con:-20,wis:-20}};
const open = makeGrid(18,12);

function encounter(heroes = [{id:"ana",name:"Ana",x:5,y:4},{id:"bia",name:"Bia",x:4,y:7}], grid = open) {
  const effects:SpellEffect[] = [];
  const cast = new Combat({heroes:()=>heroes,grid:()=>grid,seen:()=>true,mapEffect:e=>effects.push(e)});
  for (const hero of heroes) assert.equal(cast.apply(gm,{op:"stats",id:hero.id,stats:robust}),undefined);
  assert.equal(cast.apply(gm,{op:"npc:add",name:"Dragão",x:3,y:4,art:"adult-red-dragon",stats:{...robust,initiative:20,spellDc:40}}),undefined);
  const view = () => cast.viewFor("gm",true);
  const npc = view().fighters.find(f=>f.kind==="npc")!;
  const fighter = (id:string) => view().fighters.find(f=>f.id===id)!;
  const apply = (command:CombatOp) => cast.apply(gm,command);
  assert.equal(apply({op:"start"}),undefined);
  const magic = (key:string, x:number, y:number, automatic = true):MapCast => ({op:"npc:cast",id:npc.id,spell:key,x,y,automatic});
  return {cast,apply,magic,npc,fighter,view,effects};
}

test("a dragon breathes from its own token, hits only creatures in its cone and spends its action",()=>{
  const {cast,apply,magic,npc,fighter,view,effects} = encounter();
  const breath = magic("dragon-breath",15,4);
  assert.equal(parseCombatOp({...breath,dc:1}),undefined);
  assert.match(cast.apply(player,breath)!,/mestre/);
  assert.equal(view().resources?.action,1);
  assert.match(apply({...breath,x:3,y:4})!,/direção/);
  assert.equal(apply(breath),undefined);
  assert.equal(view().resources?.action,0);
  assert.equal(fighter(npc.id).breathReady,false);
  assert.ok(fighter("ana").hp! <= 283);
  assert.equal(fighter("bia").hp,300);
  assert.deepEqual(effects[0]?.from,{x:3,y:4});
  assert.equal(effects[0]?.caster,"Dragão");
  assert.ok(effects[0]?.cells?.some(c=>c.x===5&&c.y===4));
  assert.match(apply(magic("srd-2024:fear",12,4))!,/recurso/);
  assert.equal(effects.length,1);
  const restored = new Combat({heroes:()=>[],grid:()=>open,seen:()=>true},JSON.parse(JSON.stringify(cast.snapshot())));
  assert.equal(restored.viewFor("gm",true).fighters.find(f=>f.id===npc.id)?.breathReady,false);
});

test("a failed save, wall cover, expiry, and manual conditions are tracked independently",()=>{
  const grid = paint(open,[{x:5,y:4}],WALL);
  const heroes = [{id:"ana",name:"Ana",x:6,y:4},{id:"bia",name:"Bia",x:7,y:6},{id:"cai",name:"Cai",x:8,y:6}];
  const {apply,magic,npc,fighter,view,cast,effects} = encounter(heroes,grid);
  apply({op:"stats",id:"cai",stats:{...robust,saves:{wis:25}}});
  apply({op:"stats",id:npc.id,stats:{...robust,initiative:20,spellDc:15}});
  apply({op:"condition",id:"bia",kind:"frightened",on:true});
  assert.equal(apply(magic("srd-2024:fear",10,4)),undefined);
  assert.equal(fighter(npc.id).concentration,"Medo");
  assert.ok(!fighter("ana").conditions.includes("frightened"));
  assert.ok(effects[0]?.cells?.some(c=>c.x===8 && c.y===6));
  assert.ok(!fighter("cai").conditions.includes("frightened"));
  assert.ok(fighter("bia").conditions.includes("frightened"));
  // Verify the tracked condition separately from the master's manual copy.
  assert.ok(cast.snapshot().spells?.[0]?.targets.includes("bia"));
  assert.equal(JSON.stringify(cast.viewFor("ana",false).fighters).includes('"concentration"'),false);
  assert.equal(apply({op:"concentration:end",id:npc.id}),undefined);
  assert.deepEqual(fighter("bia").conditions,["frightened"]);
  assert.equal(view().resources?.action,0);
});

test("falling and failing concentration on damage release effects, including after loading a save",()=>{
  const heroes = [{id:"ana",name:"Ana",x:5,y:4},{id:"bia",name:"Bia",x:6,y:4}];
  const {cast,apply,magic,npc,fighter} = encounter(heroes);
  assert.equal(apply(magic("srd-2024:hold-person",5,4)),undefined);
  assert.deepEqual(fighter("ana").conditions,["paralyzed"]);
  const restored = new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>true},JSON.parse(JSON.stringify(cast.snapshot())));
  assert.deepEqual(restored.conditionsOf("ana"),["paralyzed"]);
  assert.equal(restored.apply(gm,{op:"hp",id:npc.id,delta:-1}),undefined);
  assert.deepEqual(restored.conditionsOf("ana"),[]);
  assert.equal(apply({op:"hp",id:npc.id,delta:-999}),undefined);
  assert.equal(fighter(npc.id).health,"down");
  assert.deepEqual(fighter("ana").conditions,[]);
});

test("condition immunity, repeating successful saves, and concentration replacement",()=>{
  const {apply,magic,npc,fighter,view} = encounter();
  apply({op:"stats",id:"bia",stats:{...robust,conditionImmune:["paralyzed"]}});
  assert.equal(apply(magic("srd-2024:hold-monster",4,7)),undefined);
  assert.deepEqual(fighter("bia").conditions,[]);
  const nextRound=()=>{do {apply({op:"next"});} while(view().turn!==npc.id);};
  nextRound();
  assert.equal(apply(magic("srd-2024:hold-person",5,4)),undefined);
  assert.deepEqual(fighter("ana").conditions,["paralyzed"]);
  nextRound();
  apply({op:"stats",id:npc.id,stats:{...robust,initiative:20,spellDc:15}});
  assert.equal(apply(magic("srd-2024:fear",10,4)),undefined);
  assert.deepEqual(fighter("ana").conditions,["frightened"]);
  nextRound();
  assert.equal(apply(magic("srd-2024:hold-monster",5,4)),undefined);
  apply({op:"stats",id:"ana",stats:{...robust,saves:{wis:25}}});
  nextRound();
  assert.deepEqual(fighter("ana").conditions,[]);
  assert.equal(fighter(npc.id).concentration,undefined);
});

test("a player can resolve a prepared spell with their own token and a server-validated slot",()=>{
  const heroes=[{id:"ana",name:"Ana",x:3,y:4}];
  const sheet={...emptySheet(),classId:"wizard" as const,level:3,hero:{...NO_HERO,lists:{book:["hold-person"],spells:["hold-person"]}}};
  const combat=new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>true,sheetOf:()=>sheet});
  combat.apply(gm,{op:"stats",id:"ana",stats:{...robust,initiative:20}});
  combat.apply(gm,{op:"npc:add",name:"Bandido",x:5,y:4,stats:{...robust,creatureType:"humanoid"}});
  combat.apply(gm,{op:"start"});
  const spell={op:"spell:resolve",id:"ana",spell:"srd-2024:hold-person",x:5,y:4,automatic:true,
    sourceId:"class:wizard",slot:{pool:"normal",level:2}} as const;
  assert.equal(combat.apply(player,{...spell,spell:"srd-2024:hold-monster"}),"Prepare ou aprenda essa magia antes de conjurar.");
  assert.equal(combat.viewFor(player.id,false).resources?.action,1);
  const slots=combat.availableSlots(player.id)?.normal[1];
  assert.equal(combat.apply(player,spell),undefined);
  assert.equal(combat.availableSlots(player.id)?.normal[1],slots!-1);
  assert.equal(combat.viewFor(player.id,false).resources?.action,0);
  const npc=combat.viewFor(player.id,false).fighters.find(f=>f.kind==="npc")!;
  assert.deepEqual(npc.conditions,["paralyzed"]);
  assert.equal(combat.apply(player,{op:"concentration:end",id:player.id}),undefined);
  assert.deepEqual(combat.conditionsOf(npc.id),[]);
});

test("the same wall-clipped footprint works on square and hex maps",()=>{
  const from:Cell = {x:2,y:4}, bearing:Cell = {x:10,y:4}, wall:Cell = {x:4,y:4};
  for (const hex of [undefined,true] as const) {
    const grid = paint({...open,hex},[wall],WALL);
    const cells = mapSpellCells(grid,from,bearing,{kind:"cone",feet:30});
    assert.ok(cells.some(c => c.x === 3 && c.y === 4));
    assert.ok(!cells.some(c => c.y === 4 && c.x >= 4));
    assert.ok(!cells.some(c => c.x <= from.x));
    assert.deepEqual(mapSpellCells(grid,from,from,{kind:"cone",feet:30}),[]);
  }
});

test("Color Spray ends at the end of the caster's next turn, even without concentration",()=>{
  const {apply,magic,npc,fighter,view} = encounter();
  assert.equal(apply(magic("srd-2024:color-spray",10,4)),undefined);
  assert.deepEqual(fighter("ana").conditions,["blinded"]);
  assert.equal(fighter(npc.id).concentration,undefined);
  do { assert.equal(apply({op:"next"}),undefined); } while(view().turn!==npc.id);
  assert.deepEqual(fighter("ana").conditions,["blinded"]);
  apply({op:"next"});
  assert.deepEqual(fighter("ana").conditions,[]);
});

test("Hypnotic Pattern ends per target, on damage or the master's wake command",()=>{
  const {apply,magic,npc,fighter,cast} = encounter([{id:"ana",name:"Ana",x:8,y:4},{id:"bia",name:"Bia",x:8,y:5}]);
  assert.equal(apply(magic("srd-2024:hypnotic-pattern",8,4)),undefined);
  assert.deepEqual(fighter("ana").conditions,["charmed","incapacitated"]);
  assert.match(cast.apply(player,{op:"spell:wake",id:"ana"})!,/mestre/);
  assert.match(cast.apply(player,{op:"concentration:end",id:npc.id})!,/mestre/);
  apply({op:"hp",id:"ana",delta:-1});
  assert.deepEqual(fighter("ana").conditions,[]);
  assert.deepEqual(fighter("bia").conditions,["charmed","incapacitated"]);
  assert.ok(fighter(npc.id).concentration);
  assert.equal(apply({op:"spell:wake",id:"bia"}),undefined);
  assert.deepEqual(fighter("bia").conditions,[]);
  assert.equal(fighter(npc.id).concentration,undefined);
});

test("out of turn, out of range and unsupported casts are atomic and ending combat releases conditions",()=>{
  const {apply,magic,npc,view,cast,fighter,effects} = encounter();
  assert.match(apply(magic("srd-2024:hold-person",17,4))!,/alcance/);
  assert.match(apply(magic("srd-2024:web",5,4))!,/automática/);
  assert.match(apply(magic("srd-2024:hold-person",8,4))!,/único/);
  assert.equal(view().resources?.action,1);
  assert.equal(effects.length,0);
  assert.equal(apply(magic("srd-2024:hold-person",5,4)),undefined);
  apply({op:"next"});
  assert.match(apply(magic("srd-2024:burning-hands",10,4))!,/turno/);
  assert.equal(view().resources?.action,1);
  assert.equal(effects.length,1);
  assert.equal(apply({op:"end"}),undefined);
  assert.deepEqual(fighter("ana").conditions,[]);
  assert.equal(fighter(npc.id).concentration,undefined);
  assert.equal(cast.apply(player,{op:"stats",stats:{...robust,saves:{con:25},conditionImmune:["paralyzed"]}}),undefined);
  assert.equal(fighter("ana").stats?.conditionImmune,undefined);
  assert.equal(fighter("ana").stats?.saves?.con,-20);
});

test("only the GM can link a save and a condition to an active manual concentration",()=>{
  const {cast,apply,magic,npc,fighter} = encounter();
  assert.equal(apply(magic("srd-2024:web",7,4,false)),undefined);
  const ref = fighter(npc.id).concentrationRef!;
  assert.ok(ref);
  assert.equal(JSON.stringify(cast.viewFor("ana",false)).includes(ref),false);
  const bind = {op:"spell:bind",ref,id:"ana",kind:"restrained",save:"dex"} as const;
  assert.deepEqual(parseCombatOp(bind),bind);
  assert.equal(parseCombatOp({...bind,dc:99}),undefined);
  assert.equal(parseCombatOp({...bind,save:"magic"}),undefined);
  assert.match(cast.apply(player,bind)!,/mestre/);
  assert.equal(apply(bind),undefined);
  assert.deepEqual(fighter("ana").conditions,["restrained"]);
  assert.match(apply(bind)!,/já está/);
  apply({op:"stats",id:"bia",stats:{...robust,saves:{dex:25},conditionImmune:["blinded"]}});
  assert.match(apply({...bind,id:"bia",kind:"blinded"})!,/imune/);
  apply({op:"condition",id:"ana",kind:"poisoned",on:true});
  apply({op:"condition",id:npc.id,kind:"incapacitated",on:true});
  assert.deepEqual(fighter("ana").conditions,["poisoned"]);
  assert.match(apply(bind)!,/terminou/);
});

test("independent casters can maintain the same condition on the same target",()=>{
  const {cast,apply,magic,npc,fighter,view} = encounter();
  assert.equal(apply({op:"npc:add",name:"Segundo",x:7,y:4,stats:{...robust,spellDc:40}}),undefined);
  const second = view().fighters.find(f=>f.name==="Segundo")!;
  assert.equal(apply(magic("srd-2024:hold-person",5,4)),undefined);
  for(let i=0;i<4 && view().turn!==second.id;i++) apply({op:"next"});
  assert.equal(view().turn,second.id);
  assert.equal(apply({...magic("srd-2024:hold-person",5,4),id:second.id}),undefined);
  assert.equal(cast.snapshot().spells?.length,2);
  apply({op:"concentration:end",id:npc.id});
  assert.deepEqual(fighter("ana").conditions,["paralyzed"]);
  apply({op:"npc:remove",id:second.id});
  assert.deepEqual(fighter("ana").conditions,[]);
});

test("domination blocks attacks on its source and permits a new save after damage",()=>{
  const {apply,cast,magic,view,npc,fighter} = encounter();
  apply({op:"stats",id:"ana",stats:{...robust,range:3}});
  apply({op:"stats",id:npc.id,stats:{...robust,spellDc:15}});
  assert.match(apply(magic("srd-2024:dominate-beast",5,4))!,/fera/);
  assert.equal(apply(magic("srd-2024:dominate-person",5,4)),undefined);
  for(let i=0;i<3 && view().turn!=="ana";i++) apply({op:"next"});
  assert.match(cast.apply(player,{op:"attack",target:npc.id})!,/Enfeitiçado/);
  apply({op:"stats",id:"ana",stats:{...robust,saves:{wis:25}}});
  apply({op:"hp",id:"ana",delta:-1});
  assert.deepEqual(fighter("ana").conditions,[]);
});

test("action, bonus action and reaction are independent for a monster",()=>{
  const {apply,magic,view} = encounter();
  assert.equal(apply(magic("srd-2024:misty-step",3,4,false)),undefined);
  assert.equal(view().resources?.bonus,0);
  assert.equal(view().resources?.action,1);
  assert.equal(apply(magic("srd-2024:shield",3,4,false)),undefined);
  assert.equal(view().resources?.reaction,0);
  assert.match(apply(magic("srd-2024:shield",3,4,false))!,/recurso/);
  assert.equal(apply(magic("srd-2024:burning-hands",7,4)),undefined);
  assert.equal(view().resources?.action,0);
});

test("a player can maintain a prepared manual spell and the GM can bind its conditions",()=>{
  const heroes=[{id:"ana",name:"Ana",x:3,y:4}];
  const sheet={...emptySheet(),classId:"wizard" as const,level:3,hero:{...NO_HERO,lists:{book:["web"],spells:["web"]}}};
  const combat=new Combat({heroes:()=>heroes,grid:()=>open,seen:()=>true,sheetOf:()=>sheet});
  combat.apply(gm,{op:"stats",id:"ana",stats:{...robust,initiative:20}});
  combat.apply(gm,{op:"npc:add",name:"Bandido",x:5,y:4,stats:robust});
  const spell={op:"spell:resolve",id:"ana",spell:"srd-2024:web",x:5,y:4,automatic:false,
    sourceId:"class:wizard",slot:{pool:"normal",level:2}} as const;
  assert.deepEqual(parseCombatOp(spell),spell);
  assert.match(combat.apply(player,spell)!,/combate/);
  combat.apply(gm,{op:"start"});
  const slots=combat.availableSlots(player.id)?.normal[1];
  assert.equal(combat.apply(player,spell),undefined);
  assert.equal(combat.availableSlots(player.id)?.normal[1],slots!-1);
  const [hero,foe]=combat.viewFor(gm.id,true).fighters;
  assert.ok(hero?.concentrationRef);
  assert.equal(combat.viewFor("ana",false).fighters[0]?.concentrationRef,undefined);
  assert.equal(combat.apply(gm,{op:"spell:bind",id:foe!.id,ref:hero.concentrationRef,kind:"restrained",save:"dex"}),undefined);
  assert.deepEqual(combat.conditionsOf(foe!.id),["restrained"]);
  assert.equal(combat.apply(player,{op:"concentration:end",id:"ana"}),undefined);
  assert.deepEqual(combat.conditionsOf(foe!.id),[]);
});

test("Mage Slayer makes the target roll concentration at disadvantage after damage", t => {
  const fighterSheet = {...emptySheet(), level:4, classId:"fighter" as const,
    hero:{...NO_HERO, lists:{feats:["hb-f-mage-slayer"]}}};
  const cast = new Combat({
    heroes:()=>[{id:"ana",name:"Ana",x:4,y:4}], grid:()=>open, seen:()=>true,
    sheetOf:id=>id==="ana"?fighterSheet:undefined,
  });
  const mock = t.mock.method(globalThis.crypto,"getRandomValues",(words:Uint32Array)=>{words.fill(9);return words;});
  assert.equal(cast.apply(gm,{op:"stats",id:"ana",stats:{...robust,attack:12}}),undefined);
  assert.equal(cast.apply(gm,{op:"npc:add",name:"Mago",x:3,y:4,art:"adult-red-dragon",
    stats:{...robust,initiative:20,saves:{con:0}}}),undefined);
  const view = () => cast.viewFor("gm",true);
  const npc = view().fighters.find(f=>f.kind==="npc")!;
  assert.equal(cast.apply(gm,{op:"start"}),undefined);
  assert.equal(cast.apply(gm,{op:"npc:cast",id:npc.id,spell:"srd-2024:fear",x:2,y:4,automatic:false}),undefined);
  assert.equal(view().fighters.find(f=>f.id===npc.id)?.concentration,"Medo");
  assert.equal(cast.apply(gm,{op:"next"}),undefined);
  assert.equal(view().turn,"ana");
  const rolls = [14, 1, 18, 2];
  mock.mock.mockImplementation((words:Uint32Array)=>{words.fill(rolls.shift()??9);return words;});
  assert.equal(cast.apply(player,{op:"attack",target:npc.id}),undefined);
  assert.equal(view().fighters.find(f=>f.id===npc.id)?.concentration,undefined);
  assert.ok(view().log.some(line=>line.includes("perdeu a concentração (3 contra CD 10)")));
});
