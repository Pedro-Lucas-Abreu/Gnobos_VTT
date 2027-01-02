import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySheet, type ClassId, type Hero, type Sheet } from "../../protocol/src/index.ts";
import { NO_HERO } from "../src/progression/choices.ts";
import { classListOf, classLevelsOf } from "../src/progression/class-levels.ts";
import { slotsOf, pactSlotsOf } from "../src/progression/derive.ts";
import { applyRestPreparation, planRestPreparation, type RestPreparationClass } from "../src/progression/rest-preparation.ts";
import { SPELLS } from "../src/progression/catalog.ts";

const start=(classId:ClassId, level:number, lists:Hero["lists"]={}, subclass=""):Sheet=>({...emptySheet(),classId,level,hero:{...NO_HERO,subclass,lists}});
const optionsFor=(sheet:Sheet,id:ClassId):RestPreparationClass=>planRestPreparation(sheet).classes.find(c=>c.classId===id)!;
const applied=(sheet:Sheet, picks:unknown):Sheet=>{const result=applyRestPreparation(sheet,picks); assert.ok("sheet" in result,"error" in result?result.error:""); return result.sheet;};
const refused=(sheet:Sheet,picks:unknown,pattern:RegExp)=>{const result=applyRestPreparation(sheet,picks);assert.ok("error" in result);assert.match(result.error,pattern);assert.equal(planRestPreparation(sheet,picks).sheet,sheet);};

function multi(history:ClassId[], classProgress:NonNullable<Hero["classProgress"]>, shared:Hero["lists"]={}):Sheet {
  const main=history[0]!, aggregate:Hero["lists"]={...shared,
    spells:[...new Set(Object.values(classProgress).flatMap(p=>p?.lists.spells??[]))],
    cantrips:[...new Set(Object.values(classProgress).flatMap(p=>p?.lists.cantrips??[]))],
    book:[...new Set(Object.values(classProgress).flatMap(p=>p?.lists.book??[]))],
  };
  return {...start(main,history.length),hero:{...NO_HERO,subclass:classProgress[main]!.subclass,classHistory:history,classProgress,lists:aggregate}};
}

test("cleric and druid may reprepare full legal class lists, without counting always-prepared or modifying feat/species choices",()=>{
  const druid=start("druid",3,{spells:["animal-friendship"],cantrips:["druidcraft","guidance"],extraSpells:["shield"],feats:["magic-initiate"],options:["magic-initiate:wizard"]},"circle-of-the-land");
  const plan=optionsFor(druid,"druid");
  assert.equal(plan.mode,"all");assert.equal(plan.limit,6);
  assert.ok(plan.alwaysPrepared.some(s=>s.id==="speak-with-animals"&&s.locked));
  assert.ok(!plan.options.some(s=>s.id==="speak-with-animals"));
  assert.ok(plan.options.every(s=>SPELLS.get(s.id)!.level<=2));
  const next=plan.options.slice(0,plan.limit).map(o=>o.id), result=applied(druid,{prepared:{druid:next}});
  assert.deepEqual(result.hero!.lists,{...druid.hero!.lists,spells:next});
  assert.equal(result.level,3);assert.equal(result.classId,"druid");
  assert.deepEqual(druid.hero!.lists.spells,["animal-friendship"]);
  refused(druid,{prepared:{druid:[...next.slice(1),"speak-with-animals"]}},/sempre preparada/);
  refused(druid,{prepared:{druid:next.slice(1)}},/escolha 6/);
  refused(druid,{prepared:{druid:[...next.slice(1),"fireball"]}},/não pertence/);
  const cleric=start("cleric",3,{spells:["guiding-bolt"]},"life-domain"), clericPlan=optionsFor(cleric,"cleric");
  for(const id of ["aid","bless","cure-wounds","lesser-restoration"]){
    assert.ok(clericPlan.alwaysPrepared.some(s=>s.id===id));assert.ok(!clericPlan.options.some(s=>s.id===id));
  }
  const nextCleric=clericPlan.options.slice(0,clericPlan.limit).map(o=>o.id);
  assert.deepEqual(applied(cleric,{prepared:{cleric:nextCleric}}).hero!.lists.spells,nextCleric);
});

test("wizard prepares only legal spells already in their own book and can replace just one wizard cantrip",()=>{
  const book=["detect-magic","shield","magic-missile","sleep","grease","burning-hands","mage-armor","feather-fall"];
  const wizard=start("wizard",2,{spells:book.slice(0,5),book,cantrips:["fire-bolt","light","mage-hand"],extraCantrips:["guidance"],extraSpells:["bless"]},"evoker");
  const plan=optionsFor(wizard,"wizard");
  assert.equal(plan.limit,5);assert.equal(plan.options.length,book.length);assert.ok(plan.options.every(s=>book.includes(s.id)));
  assert.ok(plan.cantrips?.options.some(s=>s.id==="minor-illusion"));
  const next=book.slice(3), cantrips=["fire-bolt","minor-illusion","mage-hand"];
  const result=applied(wizard,{prepared:{wizard:next},wizardCantrips:cantrips});
  assert.deepEqual(result.hero!.lists,{...wizard.hero!.lists,spells:next,cantrips});
  refused(wizard,{prepared:{wizard:[...next.slice(1),"chromatic-orb"]}},/grimório/);
  refused(wizard,{wizardCantrips:["ray-of-frost","minor-illusion","mage-hand"]},/uma escolha/);
  refused(wizard,{wizardCantrips:["guidance","light","mage-hand"]},/não pertence/);
  refused(wizard,{wizardCantrips:["fire-bolt","light"]},/uma escolha/);
  refused(wizard,{wizardCantrips:["fire-bolt","fire-bolt","mage-hand"]},/inválidas/);
});

test("paladin and ranger may exchange no more than one prepared spell and retain class bonus spells",()=>{
  for(const [id,subclass] of [["paladin","oath-of-devotion"],["ranger","hunter"]] as const){
    const base=start(id,5,{},subclass), plan=optionsFor(base,id), available=plan.options.map(s=>s.id);
    assert.equal(plan.mode,"one");assert.equal(plan.limit,6);assert.equal(plan.cantrips,undefined);
    const current=available.slice(0,6), sheet=start(id,5,{spells:current},subclass);
    const swap=[...current.slice(1),available[6]!];
    assert.deepEqual(applied(sheet,{prepared:{[id]:swap}}).hero!.lists.spells,swap);
    refused(sheet,{prepared:{[id]:[...current.slice(2),...available.slice(6,8)]}},/uma escolha/);
    refused(sheet,{prepared:{[id]:current.slice(1)}},/uma escolha/);
    refused(sheet,{prepared:{[id]:[...current.slice(1),plan.alwaysPrepared[0]!.id]}},/sempre preparada/);
    assert.equal(applied(sheet,{}),sheet);
  }
});

test("level-15 druid/cleric/warlock/barbarian changes isolated lists; combined slots do not unlock higher spells",()=>{
  const initial=multi([
    ...Array<ClassId>(5).fill("druid"),...Array<ClassId>(3).fill("cleric"),...Array<ClassId>(2).fill("warlock"),...Array<ClassId>(5).fill("barbarian"),
  ],{
    druid:{subclass:"circle-of-the-land",lists:{spells:["healing-word","animal-friendship"],cantrips:["guidance"]}},
    cleric:{subclass:"life-domain",lists:{spells:["healing-word","guiding-bolt"],cantrips:["guidance","light"]}},
    warlock:{subclass:"",lists:{spells:["armor-of-agathys"],cantrips:["eldritch-blast"],invocations:["agonizing-blast"]}},
    barbarian:{subclass:"berserker",lists:{masteries:["greataxe"]}},
  },{extraSpells:["healing-word"],feats:["magic-initiate"],options:["magic-initiate:druid"]});
  const rest=planRestPreparation(initial);
  assert.deepEqual(rest.classes.map(c=>c.classId),["cleric","druid"]);
  assert.ok(optionsFor(initial,"druid").options.every(s=>SPELLS.get(s.id)!.level<=3));
  assert.ok(optionsFor(initial,"cleric").options.every(s=>SPELLS.get(s.id)!.level<=2));
  const druid=optionsFor(initial,"druid"), chosen=druid.options.filter(s=>s.id!=="healing-word").slice(0,druid.limit).map(s=>s.id);
  const after=applied(initial,{prepared:{druid:chosen}});
  assert.deepEqual(classListOf(after,"druid","spells"),chosen);
  assert.deepEqual(after.hero!.classProgress!.cleric,initial.hero!.classProgress!.cleric);
  assert.deepEqual(after.hero!.classProgress!.warlock,initial.hero!.classProgress!.warlock);
  assert.deepEqual(after.hero!.classProgress!.barbarian,initial.hero!.classProgress!.barbarian);
  assert.ok(after.hero!.lists.spells!.includes("healing-word"));assert.equal(after.hero!.lists.spells!.filter(id=>id==="healing-word").length,1);
  assert.deepEqual(after.hero!.lists.extraSpells,initial.hero!.lists.extraSpells);
  assert.deepEqual(after.hero!.classHistory,initial.hero!.classHistory);
  assert.deepEqual(classLevelsOf(after),classLevelsOf(initial));assert.equal(after.level,15);
  assert.deepEqual(slotsOf(after),slotsOf(initial));assert.deepEqual(pactSlotsOf(after),pactSlotsOf(initial));
  refused(initial,{prepared:{druid:[...chosen.slice(1),"blight"]}},/não pertence/);
  refused(initial,{prepared:{warlock:["hex"]}},/Esta classe/);
  const cleric=optionsFor(initial,"cleric"), other=cleric.options.slice(0,cleric.limit).map(s=>s.id);
  const both=applied(initial,{prepared:{druid:chosen,cleric:other}});
  assert.deepEqual(classListOf(both,"cleric","spells"),other);assert.deepEqual(classListOf(both,"druid","spells"),chosen);
});

test("wizard cantrip replacement in multiclass preserves cantrips held by another class",()=>{
  const sheet=multi(["wizard","cleric","cleric"],{
    wizard:{subclass:"",lists:{cantrips:["light","fire-bolt","mage-hand"],spells:[],book:[]}},
    cleric:{subclass:"",lists:{cantrips:["light","guidance","thaumaturgy"],spells:[]}},
  });
  const after=applied(sheet,{wizardCantrips:["minor-illusion","fire-bolt","mage-hand"]});
  assert.deepEqual(classListOf(after,"wizard","cantrips"),["minor-illusion","fire-bolt","mage-hand"]);
  assert.deepEqual(classListOf(after,"cleric","cantrips"),classListOf(sheet,"cleric","cantrips"));
  assert.ok(after.hero!.lists.cantrips!.includes("light"));
});

test("invalid shape/history and unsupported classes are refused atomically; there is no rest resource grant",()=>{
  const sheet=start("cleric",1,{spells:["guiding-bolt"]}), plan=optionsFor(sheet,"cleric");
  assert.equal(applied(sheet,{}),sheet);
  refused(sheet,{prepared:{cleric:plan.options.slice(0,4).map(s=>s.id)},wizardCantrips:["light"]},/Só magos/);
  refused(sheet,{prepared:{sorcerer:["shield"]}},/Esta classe/);
  refused(sheet,{prepared:{druid:["guidance"]}},/Esta classe/);
  for(const bad of [null,[],{prepared:["light"]},{prepared:{cleric:[1]}},{prepared:{cleric:["x","x"]}},{magic:1}]) refused(sheet,bad,/inválidas/);
  const broken={...sheet,hero:{...sheet.hero!,classHistory:["cleric"] as ClassId[],classProgress:{}}};
  refused(broken,{prepared:{cleric:["guiding-bolt"]}},/histórico/);
  const plain={...emptySheet(),classId:"wizard" as ClassId};
  assert.deepEqual(planRestPreparation(plain).classes,[]);assert.equal(applied(plain,{}),plain);
  refused(plain,{wizardCantrips:["light"]},/não tem escolhas/);
});

test("wizard with high combined slots still cannot prepare a spell above their own class limit, even if recorded in their book",()=>{
  const book=["detect-magic","shield","magic-missile","sleep","grease","burning-hands","mage-armor","feather-fall","fireball"];
  const sheet=multi([...Array<ClassId>(2).fill("wizard"),...Array<ClassId>(10).fill("cleric")],{
    wizard:{subclass:"",lists:{book,spells:book.slice(0,5)}},
    cleric:{subclass:"life-domain",lists:{spells:["healing-word"]}},
  });
  assert.ok(slotsOf(sheet)[2]);
  const plan=optionsFor(sheet,"wizard");assert.ok(!plan.options.some(o=>o.id==="fireball"));
  refused(sheet,{prepared:{wizard:[...book.slice(0,4),"fireball"]}},/círculo permitido/);
  assert.deepEqual(applied(sheet,{prepared:{wizard:book.slice(3,8)}}).hero!.classProgress!.wizard?.lists.book,book);
});

test("Artificer fully reprepares class spells and replaces only one selected cantrip, preserving the fixed Mending grant",()=>{
  const artificer=start("artificer",3,{spells:["cure-wounds"],cantrips:["fire-bolt","light"]},"hb-s-artificer-alchemist");
  const plan=optionsFor(artificer,"artificer");
  assert.equal(plan.mode,"all");assert.equal(plan.limit,4);
  assert.ok(plan.alwaysPrepared.some(s=>s.id==="mending"));assert.ok(plan.alwaysPrepared.some(s=>s.id==="healing-word"));
  assert.ok(plan.cantrips);assert.equal(plan.cantrips.limit,2);
  assert.ok(plan.cantrips.options.some(s=>s.id==="guidance"));
  for(const id of ["mending","eldritch-blast"])assert.ok(!plan.cantrips.options.some(s=>s.id===id));
  const next=plan.options.slice(0,plan.limit).map(s=>s.id);
  const result=applied(artificer,{prepared:{artificer:next},artificerCantrips:["guidance","light"]});
  assert.deepEqual(result.hero!.lists.spells,next);
  assert.deepEqual(result.hero!.lists.cantrips,["guidance","light"]);
  assert.ok(optionsFor(result,"artificer").alwaysPrepared.some(s=>s.id==="mending"));
  refused(artificer,{artificerCantrips:["guidance","message"]},/uma escolha/);
  refused(artificer,{artificerCantrips:["fire-bolt","mending"]},/não pertence/);
  refused(artificer,{artificerCantrips:["fire-bolt","eldritch-blast"]},/não pertence/);
  refused(artificer,{artificerCantrips:["fire-bolt","fire-bolt"]},/inválidas/);
  refused(artificer,{artificerCantrips:["fire-bolt"]},/uma escolha/);
});

test("multiclass Artificer and Wizard can each make one independent cantrip exchange after a long rest",()=>{
  const sheet=multi(["artificer","wizard"],{
    artificer:{subclass:"",lists:{cantrips:["light","fire-bolt"]}},
    wizard:{subclass:"",lists:{cantrips:["light","mage-hand","ray-of-frost"],book:[]}},
  });
  const after=applied(sheet,{artificerCantrips:["guidance","fire-bolt"],wizardCantrips:["light","minor-illusion","ray-of-frost"]});
  assert.deepEqual(classListOf(after,"artificer","cantrips"),["guidance","fire-bolt"]);
  assert.deepEqual(classListOf(after,"wizard","cantrips"),["light","minor-illusion","ray-of-frost"]);
  assert.deepEqual(after.hero!.lists.cantrips,["guidance","fire-bolt","light","minor-illusion","ray-of-frost"]);
  assert.deepEqual(slotsOf(after),slotsOf(sheet));
  refused(sheet,{artificerCantrips:["guidance","fire-bolt"],wizardCantrips:["guidance","minor-illusion","ray-of-frost"]},/não pertence/);
  refused(start("wizard",1,{cantrips:["light"]}),{artificerCantrips:["guidance"]},/Só artífices/);
});
