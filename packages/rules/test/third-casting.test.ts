import { test } from "node:test";
import assert from "node:assert/strict";
import { CLASS_IDS, emptyInventory, emptySheet, type ClassId, type Hero, type Picks, type Sheet } from "../../protocol/src/index.ts";
import { CATALOG, FEAT_REFS, REVIEWED_CASTING_SUBCLASSES, SPELLS, subclassesFor } from "../src/progression/catalog.ts";
import { NO_HERO, Run } from "../src/progression/choices.ts";
import { classListOf } from "../src/progression/class-levels.ts";
import { buildOf, castingAbilityForClass, castingProgressionForClass, classSlotsOf, pactSlotsOf, slotsOf } from "../src/progression/derive.ts";
import { applyLevelUp, gainsAt, planLevelUp } from "../src/progression/level-up.ts";
import { castingSourcesFor, resolveCastingSource } from "../src/progression/casting-sources.ts";
import { featOption } from "../src/progression/feats.ts";
import { inventoryComponentPlan } from "../src/cast-inventory.ts";
import { loadSrd2024 } from "../src/srd2024.ts";
import { DEFAULT_SUBCLASSES } from "../src/data/supplemental-subclasses.ts";
import { buildSupplementalCatalog, supplementalSubclassName } from "../src/progression/supplemental.ts";

const EK=REVIEWED_CASTING_SUBCLASSES.fighter.id, AT=REVIEWED_CASTING_SUBCLASSES.rogue.id;
const start=(classId:ClassId, level=2, subclass="", lists:Hero["lists"]={}):Sheet=>({...emptySheet(),classId,level,abilities:{str:16,dex:16,con:14,int:16,wis:14,cha:14},hero:{...NO_HERO,subclass,lists}});
const EXPECTED=[0,0,3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13];
function picksFor(sheet:Sheet,id:ClassId,wish:Picks={}):Picks {
  let picks={...wish};
  for(let i=0;i<16;i++) {
    const plan=planLevelUp(sheet,picks,id);
    if(!plan.missing.length)return picks;
    const next={...picks};
    for(const choice of plan.choices) {
      if(choice.picked.length>=choice.min||Object.hasOwn(wish,choice.id))continue;
      const values=[...choice.picked];
      for(const o of choice.options)if(!o.locked)
        for(let n=values.filter(v=>v===o.id).length;n<(o.times??1)&&values.length<choice.min;n++)values.push(o.id);
      next[choice.id]=values;
    }
    if(JSON.stringify(picks)===JSON.stringify(next))break;
    picks=next;
  }
  return picks;
}
function up(sheet:Sheet,id:ClassId,wish:Picks={}):Sheet {
  const result=applyLevelUp(sheet,picksFor(sheet,id,wish),id);
  assert.ok("sheet" in result,"error" in result?result.error:"");return result.sheet;
}

test("reviewed subclass IDs replace existing manual references, not add duplicate variants",()=>{
  const supplemental=buildSupplementalCatalog({subclasses:DEFAULT_SUBCLASSES});
  const core=CLASS_IDS.flatMap(id=>subclassesFor(id));
  assert.equal(core.length,143);assert.equal(supplemental.subclasses.length,23);
  assert.equal(core.length+supplemental.subclasses.length,166);
  assert.ok(!supplemental.subclasses.some(s=>s.id===EK||s.id===AT));
  assert.equal(supplementalSubclassName(EK),REVIEWED_CASTING_SUBCLASSES.fighter.name);
  assert.ok(gainsAt("fighter",3,EK).some(g=>g.summary.includes("demais benefícios")));
});

test("both third-caster classes advance level 3–20 by their own spell tables and do not get a spellbook",()=>{
  for(const [id,sub] of [["fighter",EK],["rogue",AT]] as const){
    let sheet=start(id,2);
    assert.equal(castingAbilityForClass(sheet,id),undefined);
    for(let level=3;level<=20;level++){
      sheet=up(sheet,id,level===3?{[`subclass-${id}`]:[sub]}:{});
      assert.equal(sheet.level,level); assert.equal(sheet.hero!.subclass,sub);
      assert.equal(castingAbilityForClass(sheet,id),"int");
      assert.deepEqual(classSlotsOf(sheet,id),CATALOG.classes.wizard.slots[Math.ceil(level/3)-1]);
      assert.deepEqual(slotsOf(sheet),classSlotsOf(sheet,id));
      assert.equal(classListOf(sheet,id,"spells").length,EXPECTED[level-1],`${id} level ${level}`);
      assert.equal(classListOf(sheet,id,"cantrips").length,(level<10?2:3)+Number(id==="rogue"));
      if(id==="rogue")assert.equal(classListOf(sheet,id,"cantrips").filter(s=>s==="mage-hand").length,1);
      assert.equal(classListOf(sheet,id,"book").length,0);
      assert.ok(classListOf(sheet,id,"spells").every(s=>SPELLS.get(s)!.classes.includes("wizard")));
    }
  }
});

test("class spell/cantrip swaps respect wizard list, individual level, fixed Mage Hand, and are optional",()=>{
  const rogue=up(start("rogue"),"rogue",{"subclass-rogue":[AT],"cantrips-rogue":["light","fire-bolt"],"spells-rogue":["shield","magic-missile","mage-armor"]});
  const plan=planLevelUp(rogue,{},"rogue");
  const fixed=plan.choices.find(c=>c.id==="cantrip-rogue-out")!.options.find(o=>o.id==="mage-hand");
  assert.ok(fixed?.locked);
  const invalid={"cantrip-rogue-out":["mage-hand"],"cantrip-rogue-in":["ray-of-frost"]};
  assert.ok("error" in applyLevelUp(rogue,picksFor(rogue,"rogue",invalid),"rogue"));
  assert.ok("error" in applyLevelUp(rogue,picksFor(rogue,"rogue",{"spell-rogue-out":["shield"],"spell-rogue-in":["fireball"]}),"rogue"));
  const picks={"cantrip-rogue-out":["light"],"cantrip-rogue-in":["ray-of-frost"],"spell-rogue-out":["shield"],"spell-rogue-in":["detect-magic"]};
  const after=up(rogue,"rogue",picks);
  assert.ok(after.hero!.lists.cantrips!.includes("mage-hand"));assert.ok(!after.hero!.lists.cantrips!.includes("light"));
  assert.ok(after.hero!.lists.cantrips!.includes("ray-of-frost"));assert.ok(after.hero!.lists.spells!.includes("detect-magic"));
  assert.ok(!after.hero!.lists.spells!.includes("shield"));assert.equal(after.hero!.lists.spells!.length,4);
});

test("single casting class uses its own slot progression with Pact; multiple casting classes sum full + rounded half + rounded third",()=>{
  const fighter=up(up(start("fighter"),"fighter",{"subclass-fighter":[EK]}),"fighter");
  assert.equal(classSlotsOf(fighter,"fighter")[0],3); // level 4 single-class
  const pact=up(fighter,"warlock");
  assert.equal(slotsOf(pact)[0],3);assert.equal(pactSlotsOf(pact)[0],1);
  const wizard=up(pact,"wizard");
  assert.equal(slotsOf(wizard)[0],3); // floor(4/3) + wizard 1 = caster level2
  assert.equal(pactSlotsOf(wizard)[0],1);
  assert.equal(classListOf(wizard,"fighter","book").length,0);assert.equal(classListOf(wizard,"wizard","book").length,6);
  let more=up(up(wizard,"fighter"),"fighter");
  assert.equal(slotsOf(more)[0],4);assert.equal(slotsOf(more)[1],2); // floor(6/3)+1
  assert.equal(classSlotsOf(more,"fighter")[0],3); // individual still first rank until class level7
  const options=planLevelUp(more,{},"fighter");
  const afterSwap=planLevelUp(more,{"spell-fighter-out":[classListOf(more,"fighter","spells")[0]!]},"fighter");
  assert.ok(afterSwap.choices.find(c=>c.id==="spell-fighter-in")?.options.every(o=>SPELLS.get(o.id)!.level<=2));
  assert.equal(options.classLevel,7);
  // The prior project's rounding convention: each half contributes ceil(level/2).
  let half=up(start("paladin",1),"ranger");
  assert.deepEqual(slotsOf(half),CATALOG.classes.wizard.slots[1]);
  // Two third casters independently contribute floor; class 5 + class 5 = effective 2.
  const t:Sheet={...start("fighter",10),hero:{...NO_HERO,subclass:EK,classHistory:[...Array<ClassId>(5).fill("fighter"),...Array<ClassId>(5).fill("rogue")],classProgress:{fighter:{subclass:EK,lists:{}},rogue:{subclass:AT,lists:{}}}}};
  assert.deepEqual(slotsOf(t),CATALOG.classes.wizard.slots[1]);
});

test("casting source, feat prerequisite, and arcane focus depend on reviewed subclass, not fighter/rogue class name alone",async()=>{
  const fighter=start("fighter",13,EK,{spells:["fireball"],cantrips:["light"]});
  assert.equal(castingProgressionForClass(fighter,"fighter")?.factor,"third");
  const source=resolveCastingSource(fighter,"fireball","class:fighter");
  assert.equal(source?.ability,"int");assert.equal(source?.modifier,3);
  assert.equal(buildOf(fighter)?.casting,3);
  const normal=start("fighter",13,"champion",{spells:["fireball"]});
  assert.deepEqual(castingSourcesFor(normal,"fireball"),[]);assert.equal(slotsOf(normal).length,0);
  const boon=FEAT_REFS.get("boon-of-spell-recall")!;
  assert.equal(featOption(new Run({...fighter,level:19},{}),boon).locked,undefined);
  assert.match(featOption(new Run({...normal,level:19},{}),boon).locked!,/Conjuração/);
  const spell=(await loadSrd2024()).find(s=>s.id==="srd-2024:fireball")!;
  const bag={...emptyInventory(),items:[{name:"Foco arcano",qty:1,slot:"mainHand" as const,note:"",attuned:false}]};
  assert.ok(inventoryComponentPlan(spell,fighter,bag,[],"class:fighter").satisfied.some(s=>s.via==="focus"));
  assert.ok(inventoryComponentPlan(spell,normal,bag,[],"class:fighter").warnings.length);
});

test("third-caster advancement ignores higher multiclass slots and shares the Spellcasting prerequisite across classes",()=>{
  const high:Sheet={...start("wizard",13),hero:{...NO_HERO,classHistory:[...Array<ClassId>(10).fill("wizard"),...Array<ClassId>(3).fill("fighter")],classProgress:{
    wizard:{subclass:"evoker",lists:{spells:["fireball"],book:["fireball"]}},fighter:{subclass:EK,lists:{spells:["shield","mage-armor","magic-missile"],cantrips:["light","fire-bolt"]}},
  }}};
  assert.ok(slotsOf(high)[5]);
  const next=planLevelUp(high,{"spell-fighter-out":["shield"]},"fighter");
  assert.ok(next.choices.find(c=>c.id==="spell-fighter-in")?.options.every(o=>SPELLS.get(o.id)!.level===1));
  assert.ok(next.choices.find(c=>c.id==="spells-fighter")?.options.every(o=>SPELLS.get(o.id)!.level===1));
  const multiclass:Sheet={...start("fighter",18,EK),hero:{...NO_HERO,subclass:EK,classHistory:[...Array<ClassId>(15).fill("fighter"),...Array<ClassId>(3).fill("barbarian")],classProgress:{fighter:{subclass:EK,lists:{}},barbarian:{subclass:"berserker",lists:{}}}}};
  const feat=planLevelUp(multiclass,{},"barbarian").choices.find(c=>c.id==="feat")?.options.find(o=>o.id==="boon-of-spell-recall");
  assert.ok(feat);assert.equal(feat.locked,undefined);
});

test("Mystic Arts monk uses Wisdom, Sorcerer spells and one-third multiclass slots",()=>{
  const id="hb-s-monk-mystic-arts";
  const monk=up(start("monk"),"monk",{"subclass-monk":[id]});
  assert.equal(castingAbilityForClass(monk,"monk"),"wis");
  assert.deepEqual(classSlotsOf(monk,"monk").slice(0,2),[2,0]);
  assert.equal(classListOf(monk,"monk","spells").length,3);
  assert.equal(classListOf(monk,"monk","cantrips").length,2);
  assert.ok(classListOf(monk,"monk","spells").every(id=>SPELLS.get(id)!.classes.includes("sorcerer")));
  const multi=up(monk,"cleric");
  assert.equal(slotsOf(multi)[0],3);
  assert.equal(castingSourcesFor(monk,classListOf(monk,"monk","spells")[0]!)[0]!.ability,"wis");
});
