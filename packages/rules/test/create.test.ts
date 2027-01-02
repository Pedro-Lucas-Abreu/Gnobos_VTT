import {test} from "node:test";
import assert from "node:assert/strict";
import {CLASS_IDS,parseCreation,parseSheet,type ClassId,type Creation,type Picks} from "../../protocol/src/index.ts";
import {CATALOG} from "../src/progression/catalog.ts";
import {SUGGESTED,applyCreation,attackRange,planCreation,scoreProblem} from "../src/progression/create.ts";
import {armorClass,combatStats,listOf,maxHp} from "../src/progression/derive.ts";
import {heroLines} from "../src/progression/display.ts";
import {applyLevelUp,planLevelUp} from "../src/progression/level-up.ts";

/** Answers everything still open with the first unlocked options. */
function finish(creation:Creation):Creation{
  let picks:Picks=creation.picks;
  for(let i=0;i<15;i++){
    const next:Record<string,readonly string[]>={...picks};
    for(const c of planCreation({...creation,picks}).choices)if(c.picked.length<c.min){
      const out=[...c.picked];
      for(const o of c.options)for(let t=out.filter(p=>p===o.id).length;t<(o.times??1)&&!o.locked&&out.length<c.min;t++)out.push(o.id);
      next[c.id]=out;
    }
    if(JSON.stringify(next)===JSON.stringify(picks))break;
    picks=next;
  }
  return {...creation,picks};
}
const make=(classId:ClassId,picks:Picks={}):Creation=>finish({method:"array",scores:SUGGESTED[classId],picks:{class:[classId],...picks}});
const built=(creation:Creation)=>{const r=applyCreation(creation);assert.ok("sheet" in r,"error" in r?r.error:"");return r.sheet;};
const refused=(creation:Creation)=>{const r=applyCreation(creation);return "error" in r?r.error:"";};

test("every class, species and background makes a sheet the rest of the app accepts",()=>{
  for(const classId of CLASS_IDS)for(const species of CATALOG.species)for(const background of CATALOG.backgrounds){
    const at=`${classId} ${species.id} ${background.id}`,creation=make(classId,{species:[species.id],background:[background.id]});
    assert.ok(parseCreation(JSON.parse(JSON.stringify(creation))),at);
    const sheet=built(creation),{hero,...typed}=sheet;
    assert.ok(parseSheet(typed),at);
    assert.equal(hero!.background,background.id);
    assert.equal(!!hero!.lineage,species.lineages.length>0,at);
    const table=CATALOG.classes[classId];
    assert.equal(listOf(sheet,"cantrips").length,(table.cantrips?.[0]??0)+listOf(sheet,"options").filter(o=>/thaumaturge|magician/.test(o)).length,at);
    assert.equal(listOf(sheet,"spells").length,table.prepared?.[0]??0,at);
    const skills=Object.keys(sheet.skills).length;
    assert.ok(skills>=table.skills.count+2,`${at}: ${skills} skills`);
    const stats=combatStats(sheet,attackRange(sheet));
    assert.ok(stats.hpMax>=6&&stats.ac>=9&&/^\d+d\d+([+-]\d+)?$/.test(stats.damage),`${at}: ${JSON.stringify(stats)}`);
    for(const [label,entries] of heroLines(sheet))assert.ok(entries.every(e=>e&&!/undefined|^[a-z-]+$/.test(e)),`${at}: ${label} ${entries}`);
  }
});

test("a dwarf fighter soldier, by the book",()=>{
  const sheet=built(make("fighter",{species:["dwarf"],background:["soldier"],"boost-soldier":["str","str","con"],"style-fighter":["defense"],"gear-fighter":["pack-0"],"gear-soldier":["pack-0"]}));
  assert.deepEqual(sheet.abilities,{str:17,dex:14,con:14,int:8,wis:10,cha:12});
  assert.equal(maxHp(sheet),10+2+1);assert.equal(armorClass(sheet),16+1);
  assert.deepEqual(sheet.attacks[0],{name:"Espada grande",ability:"str",proficient:true,bonus:0,damage:"2d6"});
  assert.ok(listOf(sheet,"gear").includes("gp x18"));
  assert.deepEqual(sheet.saves,["str","con"]);assert.equal(sheet.skills.athletics,1);assert.equal(sheet.skills.intimidation,1);
  // And the made character levels up like any other.
  assert.ok(planLevelUp(sheet,{}).gains.length>0);assert.ok("sheet" in applyLevelUp(sheet,{}));
});

test("scores follow the chosen method",()=>{
  const all=(n:number)=>({str:n,dex:n,con:n,int:n,wis:n,cha:n});
  assert.equal(scoreProblem("array",SUGGESTED.wizard),"");assert.match(scoreProblem("array",all(15)),/uma vez/);
  assert.equal(scoreProblem("points",SUGGESTED.wizard),"");assert.match(scoreProblem("points",{...SUGGESTED.wizard,str:10}),/27/);
  assert.match(scoreProblem("points",{...all(8),str:16}),/8 a 15/);assert.equal(scoreProblem("manual",all(18)),"");
  assert.match(refused({...make("wizard"),scores:all(15)}),/uma vez/);
  assert.equal(parseCreation({method:"manual",scores:all(19),picks:{}}),undefined);
  assert.equal(parseCreation({method:"manual",scores:all(18),picks:{},level:20}),undefined);
});

test("what does not belong to the character is refused",()=>{
  const good=make("wizard",{species:["human"],background:["sage"]});
  assert.equal(refused(good),"");
  assert.match(refused({...good,picks:{...good.picks,"boost-sage":["int","int","int"]}}),/repetida/);
  assert.match(refused({...good,picks:{...good.picks,"boost-sage":["str","int","int"]}}),/desconhecida/);
  assert.match(refused({...good,picks:{...good.picks,"spells-wizard":["fireball","shield","sleep","grease"]}}),/desconhecida/);
  assert.match(refused({...good,picks:{...good.picks,"skills-fighter":["athletics"]}}),/não pertence/);
  assert.match(refused({...good,picks:{...good.picks,background:[]}}),/Falta escolher|não pertence/);
  // The background already trained this skill, so it cannot be bought twice.
  assert.match(refused({...good,picks:{...good.picks,"skills-wizard":["arcana","insight"]}}),/já é proficiente/);
  // The sage learns from the wizard list only.
  const lists=planCreation(good).choices.find(c=>c.id==="feat-sage-list")!.options;
  assert.deepEqual(lists.filter(o=>!o.locked).map(o=>o.id),["wizard"]);
});

test("changing one step keeps the others",()=>{
  const first=make("fighter",{species:["elf"],background:["soldier"]});
  const other={...first,picks:{...first.picks,class:["wizard"]}};
  const plan=planCreation(other);
  assert.equal(plan.sheet.hero!.species,"elf");assert.equal(plan.sheet.hero!.background,"soldier");
  assert.deepEqual(planCreation({...other,picks:{...other.picks,class:["fighter"]}}).sheet,planCreation(first).sheet);
});
