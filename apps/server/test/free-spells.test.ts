import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySheet, parseCombatOp,type Sheet} from "@gnobos/protocol";
import {NO_HERO} from "../../../packages/rules/src/progression/choices.ts";
import {buildOf} from "../../../packages/rules/src/progression/derive.ts";
import {Combat} from "../src/combat.ts";
const gm={id:"gm",gm:true,paused:false};
const actor={id:"p",gm:false,paused:false};
const grid={width:5,height:5,cells:Array(25).fill(0)};
const sheet:Sheet={...emptySheet(),classId:"fighter",abilities:{str:14,dex:14,con:14,int:16,wis:12,cha:10},
  hero:{...NO_HERO,lists:{feats:["magic-initiate"],options:["magic-initiate:wizard","magic-initiate-wizard:int","magic-initiate-spell:wizard:magic-missile"]}}};
const host={heroes:()=>[{id:"p",name:"P",x:1,y:1}],grid:()=>grid,seen:()=>true,sheetOf:(id:string)=>id==="p"?sheet:undefined};
test("Magic Initiate's free cast is tracked independently, survives backup, resets only on long rest",()=>{
  const combat=new Combat(host),key="magic-initiate:wizard";
  const view=()=>combat.viewFor("p",false).fighters.find(f=>f.id==="p")!;
  assert.ok(buildOf(sheet)?.spellcasting?.["magic-missile"]===3);
  assert.equal(view().freeSpells?.[0]?.available,true);
  assert.equal(combat.useFreeSpell("p",key,"shield"),false);
  assert.equal(combat.useFreeSpell("p","fake","magic-missile"),false);
  assert.equal(combat.useFreeSpell("p",key,"magic-missile"),true);
  assert.equal(combat.useFreeSpell("p",key,"magic-missile"),false);
  assert.equal(view().freeSpells?.[0]?.available,false);
  const restored=new Combat(host,JSON.parse(JSON.stringify(combat.snapshot())));
  assert.equal(restored.useFreeSpell("p",key,"magic-missile"),false);
  assert.equal(restored.apply(gm,{op:"short-rest"}),undefined);
  assert.equal(restored.useFreeSpell("p",key,"magic-missile"),false);
  assert.equal(restored.apply(gm,{op:"rest"}),undefined);
  assert.equal(restored.useFreeSpell("p",key,"magic-missile"),true);
});
test("combat accepts a free spell on a noncaster and refuses a forged source",()=>{
  const combat=new Combat(host);
  combat.apply(actor,{op:"stats",stats:{hpMax:20,ac:10,attack:4,damage:"1d6",initiative:40,speed:6,range:1}});
  combat.apply(gm,{op:"npc:add",name:"Alvo",x:2,y:1,stats:{hpMax:50,ac:10,attack:0,damage:"1d4",initiative:-20,speed:6,range:1}});
  const target=combat.viewFor("gm",true).fighters.find(f=>f.kind==="npc")!.id;
  assert.equal(combat.apply(gm,{op:"start"}),undefined);
  assert.equal(combat.viewFor("p",false).turn,"p");
  assert.match(combat.apply(actor,{op:"cast",spell:"magic-missile",target,sourceId:"class:wizard",freeUse:"magic-initiate:wizard"})!,/Origem/);
  assert.equal(combat.apply(actor,{op:"cast",spell:"magic-missile",target,sourceId:"feat:magic-initiate:wizard",freeUse:"magic-initiate:wizard"}),undefined);
  assert.equal(combat.viewFor("p",false).fighters.find(f=>f.id==="p")!.freeSpells?.[0]?.available,false);
  assert.equal(parseCombatOp({op:"cast",spell:"magic-missile",target,slot:{pool:"normal",level:1},freeUse:"magic-initiate:wizard"}),undefined);
});
test("a guided caster can expend only one slot per turn, with a new allowance next turn",()=>{
  const cleric:Sheet={...sheet,classId:"cleric",level:3,hero:{...NO_HERO,lists:{spells:["cure-wounds","healing-word"]}}};
  const combat=new Combat({...host,sheetOf:()=>cleric});
  combat.apply(actor,{op:"stats",stats:{hpMax:20,ac:10,attack:4,damage:"1d6",initiative:40,speed:6,range:1}});
  assert.equal(combat.apply(gm,{op:"start"}),undefined);
  assert.equal(combat.apply(actor,{op:"cast",spell:"cure-wounds",target:"p",sourceId:"class:cleric",slot:{pool:"normal",level:1}}),undefined);
  const before=combat.viewFor("p",false).fighters[0]!.slots!.normal[0];
  assert.match(combat.apply(actor,{op:"cast",spell:"healing-word",target:"p",sourceId:"class:cleric",slot:{pool:"normal",level:1}})!,/turno/);
  assert.equal(combat.viewFor("p",false).fighters[0]!.slots!.normal[0],before);
  assert.equal(combat.apply(actor,{op:"next"}),undefined);
  assert.equal(combat.apply(actor,{op:"cast",spell:"healing-word",target:"p",sourceId:"class:cleric",slot:{pool:"normal",level:1}}),undefined);
});

test("lineage charges use proficiency, mastery is unlimited and signature recharge on short rest",()=>{
  const gnome:Sheet={...emptySheet(),classId:"fighter",level:9,hero:{...NO_HERO,species:"gnome",lineage:"gnomish-lineage-forest-gnome",lists:{options:["species-casting:wis"]}}};
  let current=gnome;
  const combat=new Combat({...host,sheetOf:()=>current});
  for(let i=0;i<4;i++)assert.equal(combat.useFreeSpell("p","species:speak-with-animals","speak-with-animals"),true);
  assert.equal(combat.useFreeSpell("p","species:speak-with-animals","speak-with-animals"),false);
  combat.apply(gm,{op:"short-rest"});assert.equal(combat.useFreeSpell("p","species:speak-with-animals","speak-with-animals"),false);
  combat.apply(gm,{op:"rest"});assert.equal(combat.useFreeSpell("p","species:speak-with-animals","speak-with-animals"),true);
  current={...emptySheet(),classId:"wizard",level:20,hero:{...NO_HERO,lists:{options:["mastered:magic-missile","signature:fireball"]}}};
  for(let i=0;i<3;i++)assert.equal(combat.useFreeSpell("p","mastered:magic-missile","magic-missile"),true);
  assert.equal(combat.useFreeSpell("p","signature:fireball","fireball"),true);
  assert.equal(combat.useFreeSpell("p","signature:fireball","fireball"),false);
  combat.apply(gm,{op:"short-rest"});assert.equal(combat.useFreeSpell("p","signature:fireball","fireball"),true);
});

test("reviewed touched feats keep four independent free casts, without spending normal slots",()=>{
  const caster:Sheet={...emptySheet(),classId:"wizard",level:8,hero:{...NO_HERO,lists:{
    feats:["hb-f-fey-touched","hb-f-shadow-touched"],
    options:["reviewed:hb-f-fey-touched:ability:int","reviewed:hb-f-fey-touched:spell:detect-magic",
      "reviewed:hb-f-shadow-touched:ability:wis","reviewed:hb-f-shadow-touched:spell:false-life"],
    spells:["misty-step","detect-magic","invisibility","false-life"],
  }}};
  const combat=new Combat({...host,sheetOf:()=>caster});
  const view=()=>combat.viewFor("p",false).fighters.find(f=>f.id==="p")!;
  const slots=view().slots;
  assert.equal(view().freeSpells!.length,4);
  const grants=view().freeSpells!.map(g=>({key:g.key,spellId:g.spellId}));
  for(const {key,spellId} of grants){
    assert.equal(combat.useFreeSpell("p",key,"shield"),false);
    assert.equal(combat.useFreeSpell("p",key,spellId),true);
    assert.equal(combat.useFreeSpell("p",key,spellId),false);
  }
  assert.deepEqual(view().slots,slots);
  assert.ok(view().freeSpells!.every(g=>!g.available));
  const restored=new Combat({...host,sheetOf:()=>caster},JSON.parse(JSON.stringify(combat.snapshot())));
  restored.apply(gm,{op:"short-rest"});
  for(const {key,spellId} of grants)assert.equal(restored.useFreeSpell("p",key,spellId),false);
  restored.apply(gm,{op:"rest"});
  for(const {key,spellId} of grants)assert.equal(restored.useFreeSpell("p",key,spellId),true);
});

test("leveling into the next Warlock spell circle does not refresh Pact slots",()=>{
  let warlock:Sheet={...emptySheet(),classId:"warlock",level:2,hero:{...NO_HERO,lists:{spells:["hex"]}}};
  const combat=new Combat({...host,sheetOf:()=>warlock});
  assert.equal(combat.useSlot("p",{pool:"pact",level:1},1),"spent");
  warlock={...warlock,level:3};
  assert.equal(combat.viewFor("p",false).fighters[0]!.slots!.pact[1],1);
  assert.equal(combat.useSlot("p",{pool:"pact",level:2},1),"spent");
  assert.equal(combat.viewFor("p",false).fighters[0]!.slots!.pact[1],0);
  assert.equal(combat.useSlot("p",{pool:"pact",level:2},1),undefined);
  const restored=new Combat({...host,sheetOf:()=>warlock},JSON.parse(JSON.stringify(combat.snapshot())));
  restored.apply(gm,{op:"short-rest"});
  assert.equal(restored.viewFor("p",false).fighters[0]!.slots!.pact[1],2);
});

test("Mystic Arcanum's circle stays spent after replacing the spell; old backups migrate",()=>{
  let warlock:Sheet={...emptySheet(),classId:"warlock",level:11,hero:{...NO_HERO,lists:{arcanum:["circle-of-death"]}}};
  const sourceHost={...host,sheetOf:()=>warlock};
  const combat=new Combat(sourceHost);
  assert.equal(combat.useFreeSpell("p","arcanum:6","circle-of-death"),true);
  warlock={...warlock,level:12,hero:{...NO_HERO,lists:{arcanum:["mass-suggestion"]}}};
  assert.equal(combat.useFreeSpell("p","arcanum:6","mass-suggestion"),false);
  const legacy=new Combat(sourceHost,{...combat.snapshot(),spent:[["p:arcanum:circle-of-death",1]]});
  assert.equal(legacy.useFreeSpell("p","arcanum:6","mass-suggestion"),false);
  legacy.apply(gm,{op:"short-rest"});
  assert.equal(legacy.useFreeSpell("p","arcanum:6","mass-suggestion"),false);
  legacy.apply(gm,{op:"rest"});
  assert.equal(legacy.useFreeSpell("p","arcanum:6","mass-suggestion"),true);
});

test("a short rest recovers signature spells for temporarily disconnected members",()=>{
  const mage:Sheet={...emptySheet(),classId:"wizard",level:20,hero:{...NO_HERO,lists:{options:["signature:fireball"],book:["fireball"]}}};
  let connected=true;
  const combat=new Combat({...host,heroes:()=>connected?host.heroes():[],sheetOf:id=>id==="p"?mage:undefined});
  assert.equal(combat.useFreeSpell("p","signature:fireball","fireball"),true);
  connected=false;
  combat.apply(gm,{op:"short-rest"});
  connected=true;
  assert.equal(combat.useFreeSpell("p","signature:fireball","fireball"),true);
});
