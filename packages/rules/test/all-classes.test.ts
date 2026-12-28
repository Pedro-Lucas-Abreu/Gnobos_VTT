import {test} from "node:test";
import assert from "node:assert/strict";
import {CLASS_IDS,emptySheet,type ClassId,type Picks,type Sheet} from "../../protocol/src/index.ts";
import {CATALOG,SPELLS} from "../src/progression/catalog.ts";
import type {Choice} from "../src/progression/choices.ts";
import {alwaysPrepared,listOf} from "../src/progression/derive.ts";
import {heroLines} from "../src/progression/display.ts";
import {applyLevelUp,planLevelUp} from "../src/progression/level-up.ts";

/** Fills a choice up to its limit with whatever is unlocked, honouring earlier preferences. */
function fill(choice:Choice,wish:Picks):string[]{
  if(wish[choice.id])return [...wish[choice.id]!];
  if(choice.text)return Array.from({length:choice.max},(_,i)=>`Opção ${choice.picked.length+i}`);
  const out:string[]=[];
  for(const o of choice.options)for(let i=0;i<(o.times??1)&&!o.locked&&out.length<choice.max;i++)out.push(o.id);
  return out;
}
/** Answers every choice, optional ones aside unless they fill a gap, until nothing new shows up. */
export function level(sheet:Sheet,wish:Picks={}):{sheet:Sheet;picks:Picks}{
  let picks:Picks={};
  for(let i=0;i<12;i++){
    const plan=planLevelUp(sheet,picks);
    const open=plan.choices.filter(c=>(c.picked.length<c.max)&&(c.min>0||wish[c.id]||(!/swap|-out$|-in$/.test(c.id)&&c.max>0)));
    const next={...picks};
    for(const c of open){const f=fill(c,wish);if(f.length)next[c.id]=f;}
    if(JSON.stringify(next)===JSON.stringify(picks))break;
    picks=next;
  }
  const result=applyLevelUp(sheet,picks);
  assert.ok("sheet" in result,`${sheet.classId} ${sheet.level}: ${"error" in result?result.error:""} ${JSON.stringify(picks)}`);
  return {sheet:result.sheet,picks};
}
const start=(classId:ClassId):Sheet=>({...emptySheet(),classId,abilities:{str:14,dex:14,con:14,int:14,wis:14,cha:14},
  skills:{arcana:1,history:1,insight:1,perception:1,stealth:1,survival:1}});

for(const classId of CLASS_IDS)test(`${classId} goes from 1 to 20 with the totals of the source table`,()=>{
  let sheet=start(classId);
  const table=CATALOG.classes[classId];
  while(sheet.level<20){
    ({sheet}=level(sheet));
    const at=`${classId} ${sheet.level}`,n=sheet.level-1;
    const bonus=listOf(sheet,"options").filter(o=>/thaumaturge|magician/.test(o)).length+(listOf(sheet,"styles").some(s=>/warrior$/.test(s))?2:0);
    assert.equal(listOf(sheet,"cantrips").length,(table.cantrips?.[n]??0)+bonus,`${at}: cantrips`);
    assert.equal(listOf(sheet,"spells").length,table.prepared?.[n]??0,`${at}: prepared`);
    const known=[...listOf(sheet,"cantrips"),...listOf(sheet,"spells"),...alwaysPrepared(sheet)];
    assert.equal(new Set(known).size,known.length,`${at}: repeated spell ${known.filter((s,i)=>known.indexOf(s)!==i)}`);
    const top=table.slots?.[n]?.filter(Boolean).length??0;
    for(const id of listOf(sheet,"spells"))assert.ok(SPELLS.get(id)!.level<=Math.max(top,...(table.slots?.[n]??[]).map((s,i)=>s?i+1:0)),`${at}: ${id}`);
    for(const [,entries] of heroLines(sheet))assert.ok(entries.every(e=>e&&!/undefined/.test(e)),`${at}: ${entries}`);
  }
  assert.ok(sheet.hero!.subclass);
  if(classId==="wizard"){assert.equal(listOf(sheet,"book").length,44+(sheet.hero!.subclass==="evoker"?9:0));
    // The automatic picks may leave fewer than two level 3 spells in the book.
    const picked=(kind:string)=>listOf(sheet,"options").filter(o=>o.startsWith(kind)).length,third=listOf(sheet,"book").filter(id=>SPELLS.get(id)!.level===3).length;
    assert.equal(picked("mastered:"),2);assert.equal(picked("signature:"),Math.min(2,third));}
  if(classId==="druid")assert.equal(listOf(sheet,"forms").length,8);
  if(classId==="warlock")assert.deepEqual(listOf(sheet,"arcanum").map(id=>SPELLS.get(id)!.level).sort(),[6,7,8,9]);
  if(classId==="monk")assert.equal(sheet.saves.length,6);
  if(classId==="sorcerer")assert.equal(listOf(sheet,"metamagic").length,6);
  if(classId==="barbarian")assert.ok(sheet.abilities.str>=18&&sheet.abilities.con>=18);
});

test("class rules that go beyond the tables",()=>{
  // Wild Shape: no flying forms before level 8, nor beasts above the limit.
  const druid=planLevelUp(start("druid"),{}).choices.find(c=>c.id==="forms")!;
  assert.equal(druid.min,4);
  assert.match(druid.options.find(o=>o.id==="owl")!.locked!,/voam/);
  assert.match(druid.options.find(o=>o.id==="black-bear")!.locked!,/nível 4/);
  // The wizard only prepares what is in the book, including what was just written there.
  const wizard=level(start("wizard")).sheet;
  assert.ok(listOf(wizard,"spells").every(id=>listOf(wizard,"book").includes(id)));
  // Expertise needs proficiency, and Scholar has its own list.
  const scholar=planLevelUp(start("wizard"),{}).choices.find(c=>c.id==="expertise-wizard-2")!;
  assert.deepEqual(scholar.options.filter(o=>!o.locked).map(o=>o.id).sort(),["arcana","history"]);
  // A bard borrows from other lists only from level 10 on.
  const cure=(l:number)=>planLevelUp({...start("bard"),level:l},{}).choices.find(c=>c.id==="spells-bard")!.options.some(o=>SPELLS.get(o.id)!.classes.every(c=>c!=="bard"));
  assert.equal(cure(8),false);assert.equal(cure(9),true);
  // Blessed Warrior swaps the style for two cleric cantrips.
  const paladin=level(start("paladin"),{"style-paladin":["blessed-warrior"]}).sheet;
  assert.equal(listOf(paladin,"cantrips").length,2);assert.ok(listOf(paladin,"cantrips").every(id=>SPELLS.get(id)!.classes.includes("cleric")));
  // A spell above the slots is refused even if the client asks for it.
  assert.ok("error" in applyLevelUp(start("sorcerer"),{"spells-sorcerer":["fireball","shield"]}));
});

test("one spell can be traded on a level, and the old one comes back to the list",()=>{
  const two=level(start("sorcerer")).sheet,out=listOf(two,"spells")[0]!;
  const plan=planLevelUp(two,{"spell-sorcerer-out":[out]});
  const into=plan.choices.find(c=>c.id==="spell-sorcerer-in")!;
  const fresh=into.options.filter(o=>!o.locked&&o.id!==out).at(-1)!.id;
  const three=level(two,{"spell-sorcerer-out":[out],"spell-sorcerer-in":[fresh]}).sheet;
  assert.ok(listOf(three,"spells").includes(fresh));
  assert.equal(listOf(three,"spells").length,CATALOG.classes.sorcerer.prepared[2]);
});
