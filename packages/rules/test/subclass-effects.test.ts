import { RollLedger,rollExpression,applyD20Floor } from "../src/dice/roller.ts";
import {championCriticalThreshold,assassinFirstRoundAdvantage} from "../src/progression/subclass-combat.ts";
import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySheet,skillMod,initiativeMod,attackMode,type ClassId,type Sheet,type Picks} from "../../protocol/src/index.ts";
import {NO_HERO} from "../src/progression/choices.ts";
import {applyLevelUp,planLevelUp} from "../src/progression/level-up.ts";
import {armorClass,attacksPerAction,resourcesOf,trainingOf,alwaysPreparedForClass,speedFeet} from "../src/progression/derive.ts";
import {sheetCheckAdvantage,sheetCheckFloor} from "../src/progression/checks.ts";
import {attackEffects} from "../src/effects.ts";
import {wildShapeOptions} from "../src/progression/wild-shape.ts";
import {applyRestPreparation,planRestPreparation} from "../src/progression/rest-preparation.ts";
import {BEASTS,SPELLS} from "../src/progression/catalog.ts";

const sheet=(classId:ClassId,level:number,subclass="",lists:NonNullable<Sheet["hero"]>["lists"]={}):Sheet=>({...emptySheet(),classId,level,abilities:{str:16,dex:14,con:14,int:16,wis:16,cha:18},hero:{...NO_HERO,subclass,lists}});
function complete(s:Sheet,desired:Picks):Sheet{
  let picks:Record<string,readonly string[]>={...desired};
  for(let n=0;n<24;n++){
    const plan=planLevelUp(s,picks);
    if(!plan.missing.length){const result=applyLevelUp(s,picks);assert.ok("sheet" in result,"error" in result?result.error:"");return result.sheet;}
    for(const c of plan.choices)if(c.picked.length<c.min){const found=[...c.picked];for(const o of c.options)if(!o.locked)while(found.length<c.min&&found.filter(x=>x===o.id).length<(o.times??1))found.push(o.id);picks[c.id]=found;}
  }
  assert.fail("Level-up did not converge");
}

test("Battle Master level-up chooses maneuvers, skill and tool, rejects forged maneuvers",()=>{
  const pre=sheet("fighter",2), base={"subclass-fighter":["hb-s-fighter-battle-master"]};
  const plan=planLevelUp(pre,base),choice=plan.choices.find(c=>c.id==="battle-master-maneuvers")!;
  assert.equal(choice.min,3);assert.equal(choice.options.length,19);
  const result=complete(pre,base);
  assert.equal(result.hero!.lists.options!.filter(x=>x.startsWith("bm-maneuver:")).length,3);
  assert.ok(result.hero!.lists.tools!.length);
  assert.ok(resourcesOf(result).some(([k,v])=>k.includes("superioridade")&&v==="4d8"));
  const next=planLevelUp(pre,{...base,"battle-master-maneuvers":["unknown"]});assert.ok(next.refused.length);
});
test("new subclass passives, training and extra attacks do not stack incorrectly",()=>{
  assert.equal(armorClass(sheet("bard",3,"hb-s-bard-college-of-dance")),16);
  assert.equal(armorClass(sheet("bard",3,"hb-s-bard-college-of-dance",{gear:["shield"]})),14);
  assert.ok(trainingOf(sheet("bard",3,"hb-s-bard-valor")).includes("martial-weapons"));
  assert.equal(attacksPerAction(sheet("bard",5,"hb-s-bard-valor")),1);
  assert.equal(attacksPerAction(sheet("bard",6,"hb-s-bard-valor")),2);
  assert.equal(attacksPerAction(sheet("wizard",6,"hb-s-wizard-bladesinger")),2);
  assert.equal(armorClass(sheet("paladin",3,"hb-s-paladin-oath-of-the-noble-genies",{gear:["shield"]})),18);
  assert.deepEqual(attackEffects(sheet("cleric",6,"hb-s-cleric-forge")).resist,["fire"]);
  assert.deepEqual(attackEffects(sheet("cleric",17,"hb-s-cleric-forge")).immune,["fire"]);
  assert.deepEqual(attackEffects(sheet("sorcerer",18,"hb-s-sorcerer-storm-sorcery")).immune,["lightning","thunder"]);
  assert.deepEqual(attackEffects(sheet("warlock",6,"hb-s-warlock-celestial")).resist,["radiant"]);
  assert.equal(sheetCheckAdvantage(sheet("rogue",3,"hb-s-rogue-assassin"),"initiative","disadvantage"),"normal");
  assert.equal(sheetCheckAdvantage(sheet("rogue",13,"hb-s-rogue-scout"),"initiative","normal"),"advantage");
  assert.equal(sheetCheckAdvantage(sheet("fighter",3,"champion"),"skill","normal","athletics"),"advantage");
  assert.equal(speedFeet(sheet("rogue",9,"hb-s-rogue-scout")),40);
  assert.equal(skillMod(sheet("fighter",7,"hb-s-fighter-samurai"),"persuasion"),7);
});
test("wizard savants grant the selected school, at native wizard level",()=>{
  for(const [id,school] of [["abjurer","abjuration"],["diviner","divination"],["illusionist","illusion"],["conjurer","conjuration"]] as const){
    const s=sheet("wizard",2),p=planLevelUp(s,{"subclass-wizard":[`hb-s-wizard-${id}`]});
    const choice=p.choices.find(c=>c.id===`book-${school}`)!;assert.equal(choice.min,2);
    assert.ok(choice.options.every(o=>SPELLS.get(o.id)!.school===school));
  }
  assert.ok(alwaysPreparedForClass(sheet("wizard",10,"hb-s-wizard-abjurer"),"wizard").includes("counterspell"));
});
test("Moon Druid may exchange one legal form at rest, using Druid level and not multiclass level",()=>{
  const known=wildShapeOptions(2,"").filter(o=>!o.locked).slice(0,4).map(o=>o.id);
  const moon=sheet("druid",3,"hb-s-druid-moon",{forms:known});
  const forms=planRestPreparation(moon).classes.find(c=>c.classId==="druid")!.forms!;
  const cr1=forms.options.find(o=>BEASTS.get(o.id)!.cr===1)!;assert.ok(cr1);
  assert.ok(forms.options.every(o=>!BEASTS.get(o.id)!.fly));
  const next=[...known.slice(1),cr1.id];const result=applyRestPreparation(moon,{druidForms:next});assert.ok("sheet" in result);assert.deepEqual(result.sheet.hero!.lists.forms,next);
  assert.ok("error" in applyRestPreparation(sheet("druid",3,"circle-of-the-land",{forms:known}),{druidForms:next}));
  assert.ok("error" in applyRestPreparation(moon,{druidForms:known.slice(2)}));
  assert.ok("error" in applyRestPreparation(moon,{druidForms:[...known.slice(1),"unrecognized"]}));
});

test("additional subclass training, defenses, and initiative use class level",()=>{
  assert.ok(trainingOf(sheet("bard",3,"hb-s-bard-swords")).includes("scimitars"));
  assert.ok(trainingOf(sheet("warlock",3,"hb-s-warlock-hexblade")).includes("shields"));
  assert.equal(attacksPerAction(sheet("bard",6,"hb-s-bard-swords")),2);
  assert.deepEqual(attackEffects(sheet("fighter",15,"hb-s-fighter-sorrow-knight")).resist,["necrotic","psychic"]);
  assert.deepEqual(attackEffects(sheet("warlock",6,"hb-s-warlock-fathomless")).resist,["cold"]);
  assert.equal(initiativeMod(sheet("wizard",3,"hb-s-wizard-chronurgy")),5);
  assert.equal(initiativeMod(sheet("wizard",2,"hb-s-wizard-war-magic")),2);
  const storm=complete(sheet("barbarian",2),{"subclass-barbarian":["hb-s-barbarian-storm-herald"],"storm-aura":["storm-aura:sea"]});
  assert.ok(storm.hero!.lists.options!.includes("storm-aura:sea"));
  assert.deepEqual(attackEffects({...storm,level:6}).resist,["lightning"]);
  assert.deepEqual(attackEffects(sheet("warlock",6,"hb-s-warlock-genie",{options:["genie-kind:dao"]})).resist,["bludgeoning"]);
  assert.deepEqual(attackEffects(sheet("warlock",5,"hb-s-warlock-genie",{options:["genie-kind:dao"]})).resist,[]);
});

test("minimum d20 preserves raw dice and applies only to relevant skill checks",()=>{
  const bard=sheet("bard",3,"hb-s-bard-eloquence");
  assert.equal(sheetCheckFloor(bard,"skill","deception"),10);
  assert.equal(sheetCheckFloor(bard,"skill","stealth"),1);
  assert.equal(sheetCheckFloor(bard,"save","cha"),1);
  const rogue={...sheet("rogue",7),skills:{stealth:1 as const}};
  assert.equal(sheetCheckFloor(rogue,"skill","stealth"),10);
  assert.equal(sheetCheckFloor(rogue,"skill","deception"),1);
  const result=applyD20Floor(rollExpression("1d20+3","normal",()=>0),10);
  assert.equal(result.total,13);assert.equal(result.dice[0]!.subtotal,1);assert.equal(result.modifier,3);
  assert.deepEqual(result.floor,{minimum:10,adjustment:9});
  const ledger=new RollLedger(()=>0,()=>1),request={id:"floor",actorId:"actor",expression:"1d20+3",advantage:"normal",purpose:"skill",visibility:"public"} as const;
  assert.equal(ledger.resolve(request,10).result.total,13);
  assert.deepEqual(ledger.resolve(request,10),ledger.resolve(request,10));
  assert.throws(()=>ledger.resolve(request,1),/Roll ID already used/);
});

test("critical range and first-round advantage are scoped to eligible attacks",()=>{
  const sword={name:"Espada longa",ability:"str" as const,proficient:true,bonus:0,damage:"1d8+3"};
  const champion={...sheet("fighter",3,"champion"),attacks:[sword]};
  assert.equal(championCriticalThreshold(champion),19);
  assert.equal(championCriticalThreshold({...champion,level:15}),18);
  assert.equal(championCriticalThreshold({...champion,attacks:[{...sword,name:"Feitiço"}]}),20);
  const assassin=sheet("rogue",3,"hb-s-rogue-assassin");
  assert.equal(assassinFirstRoundAdvantage(assassin,1,0,1),true);
  assert.equal(assassinFirstRoundAdvantage(assassin,1,1,0),false);
  assert.equal(assassinFirstRoundAdvantage(assassin,2,0,1),false);
  assert.equal(attackMode(["poisoned"],[],false,true),"normal");
});

test("legacy subclass choices and resource counters are exposed at their own class levels",()=>{
  const swords=complete(sheet("bard",2),{"subclass-bard":["hb-s-bard-swords"],"swords-style":["two-weapon-fighting"]});
  assert.ok(swords.hero!.lists.styles!.includes("two-weapon-fighting"));
  const cavalier=complete(sheet("fighter",2),{"subclass-fighter":["hb-s-fighter-cavalier"],"cavalier-proficiency":["persuasion"]});
  assert.equal(cavalier.skills.persuasion,1);
  const mastermind=complete(sheet("rogue",2),{"subclass-rogue":["hb-s-rogue-mastermind"]});
  assert.ok(mastermind.hero!.lists.tools!.includes("forgery-kit"));
  assert.equal(mastermind.hero!.lists.languages!.length,2);
  assert.ok(resourcesOf(sheet("fighter",15,"hb-s-fighter-sorrow-knight")).some(([label,value])=>label.includes("desespero")&&value==="5d12"));
  assert.ok(resourcesOf(sheet("fighter",10,"hb-s-fighter-arcane-archer")).some(([label,value])=>label.includes("Disparos arcanos")&&value==="3d8"));
});
