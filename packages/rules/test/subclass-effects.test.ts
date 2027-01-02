import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySheet,skillMod,type ClassId,type Sheet,type Picks} from "../../protocol/src/index.ts";
import {NO_HERO} from "../src/progression/choices.ts";
import {applyLevelUp,planLevelUp} from "../src/progression/level-up.ts";
import {armorClass,attacksPerAction,resourcesOf,trainingOf,alwaysPreparedForClass,speedFeet} from "../src/progression/derive.ts";
import {sheetCheckAdvantage} from "../src/progression/checks.ts";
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
