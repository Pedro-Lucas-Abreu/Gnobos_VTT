import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySheet, type ClassId, type Sheet } from "../../protocol/src/index.ts";
import { FEAT_REFS, SPELLS } from "../src/progression/catalog.ts";
import { NO_HERO, Run } from "../src/progression/choices.ts";
import { featOption, magicInitiateSwap, takeFeat } from "../src/progression/feats.ts";
import { alwaysPrepared, alwaysPreparedForClass, spellcastingAbilityFor, maxHp } from "../src/progression/derive.ts";
import { castingSourcesFor, freeSpellGrants, resolveCastingSource } from "../src/progression/casting-sources.ts";
import { GREAT_WEAPON_MASTER_FEAT as GWM, OBSERVANT_FEAT as OBS, KEEN_MIND_FEAT as KEEN, FEY_TOUCHED_FEAT as FEY, SHADOW_TOUCHED_FEAT as SHADOW, WAR_CASTER_FEAT as WAR, hasWarCaster, hasGreatWeaponMaster, magicInitiateGrants,
  ATTRIBUTE_FEAT_RULES, hasReviewedAttributeFeat, reviewedFeatAbilityRecord, reviewedFeatNeedsVerification, reviewedFeatSkill, reviewedFeatSkillRecord, touchedFeatGrants, touchedFeatSpellRecord, touchedSpellEligible } from "../src/progression/feat-mechanics.ts";
import { planLevelUp, applyLevelUp } from "../src/progression/level-up.ts";

const hero = (patch: Partial<NonNullable<Sheet["hero"]>> = {}) => ({ ...NO_HERO, ...patch });
const sheet = (classId: ClassId = "wizard", level = 4, patch: Partial<Sheet> = {}): Sheet => ({
  ...emptySheet(), classId, level, abilities: { str: 13, dex: 14, con: 14, int: 14, wis: 15, cha: 16 }, hero: hero(), ...patch,
});
const option = (run: Run, id = WAR) => featOption(run, FEAT_REFS.get(id)!);
const withLevels = (history: ClassId[], progress: NonNullable<NonNullable<Sheet["hero"]>["classProgress"]>): Sheet =>
  sheet(history[0]!, history.length, { hero: hero({ subclass: progress[history[0]!]!.subclass, classHistory: history, classProgress: progress }) });
const advanceOption = (s:Sheet, cls:ClassId, picks = {}) => {
  const plan = planLevelUp(s, picks, cls);
  return plan.choices.find(c => c.id === "feat")!.options.find(o => o.id === WAR)!;
};

test("War Caster uses actual spellcasting or pact magic, not merely granted spells", () => {
  assert.match(option(new Run(sheet("wizard", 3), {})).locked!, /nível 4/);
  for (const cls of ["wizard", "warlock", "paladin", "ranger", "cleric"] as const)
    assert.equal(option(new Run(sheet(cls), {})).locked, undefined, cls);
  const initiate = sheet("fighter", 4, {hero:hero({subclass:"champion", lists:{ feats:["magic-initiate"], options:["magic-initiate:wizard", "magic-initiate-wizard:int", "magic-initiate-spell:wizard:shield"] }})});
  assert.equal(magicInitiateGrants(initiate).length, 1);
  assert.match(option(new Run(initiate, {})).locked!, /Conjuração ou Magia de Pacto/);
  const ek = sheet("fighter",4,{hero:hero({subclass:"hb-s-fighter-eldritch-knight"})});
  const at = sheet("rogue",4,{hero:hero({subclass:"hb-s-rogue-arcane-trickster"})});
  for (const caster of [ek,at]) assert.equal(option(new Run(caster,{})).locked,undefined);
  const noSubclass = sheet("fighter", 4, {hero:hero({subclass:"champion"})});
  assert.ok(option(new Run(noSubclass,{})).locked);
});

test("War Caster prerequisite follows the entire multiclass history at an ASI", () => {
  for (const other of ["warlock","wizard"] as const) {
    const s = withLevels(["fighter","fighter","fighter",other], {
      fighter:{subclass:"champion",lists:{}},[other]:{subclass:"",lists:{}},
    });
    assert.equal(advanceOption(s,"fighter").locked,undefined);
  }
  const s = withLevels(["rogue","rogue","rogue","fighter","fighter","fighter"], {
    rogue:{subclass:"hb-s-rogue-arcane-trickster",lists:{}},fighter:{subclass:"champion",lists:{}},
  });
  assert.equal(advanceOption(s,"fighter").locked,undefined);
  const non = withLevels(["fighter","fighter","fighter","barbarian"],{
    fighter:{subclass:"champion",lists:{}},barbarian:{subclass:"",lists:{}},
  });
  assert.match(advanceOption(non,"fighter").locked!, /Conjuração ou Magia de Pacto/);
  assert.ok("error" in applyLevelUp(non,{feat:[WAR]},"fighter"));
});

test("reviewed attributes cap at 20 without losing the chosen spellcasting attribute", () => {
  const initial = sheet("wizard",4,{abilities:{...emptySheet().abilities,int:20,wis:19,cha:20}});
  const war = new Run(initial, {"war-abilities":["wis"]});
  takeFeat(war,WAR,"war");
  assert.deepEqual(war.missing,[]);
  assert.equal(war.sheet.abilities.wis,20);
  assert.ok(hasWarCaster(war.sheet));
  const fey = new Run(war.sheet,{"fey-abilities":["int"],"fey-spell":["detect-magic"]});
  takeFeat(fey,FEY,"fey");
  assert.deepEqual(fey.missing,[]);
  assert.equal(fey.sheet.abilities.int,20);
  assert.equal(touchedFeatGrants(fey.sheet).length,2);
  assert.ok(touchedFeatGrants(fey.sheet).every(g=>g.ability==="int"));
  const shadow = new Run(fey.sheet,{"shadow-abilities":["cha"],"shadow-spell":["false-life"]});
  takeFeat(shadow,SHADOW,"shadow");
  assert.deepEqual(shadow.missing,[]);
  assert.equal(shadow.sheet.abilities.cha,20);
  const wrong = new Run(initial,{"war-abilities":["dex"]});
  takeFeat(wrong,WAR,"war");
  assert.ok(wrong.missing.length && wrong.refused.length);
  assert.ok(!hasWarCaster(wrong.sheet));
});

test("each Touched choice is exactly level one in the stated schools and has no class-list restriction", () => {
  for(const [id, allowed] of [[FEY, new Set(["divination","enchantment"])],[SHADOW,new Set(["illusion","necromancy"])]] as const) {
    const run = new Run(sheet(),{"t-abilities":["wis"]});
    takeFeat(run,id,"t");
    const choice = run.choices.find(c=>c.id==="t-spell")!;
    assert.equal(choice.min,1);
    assert.equal(choice.max,1);
    assert.deepEqual(new Set(choice.options.map(o=>o.id)),new Set([...SPELLS.values()].filter(s=>s.level===1&&allowed.has(s.school)).map(s=>s.id)));
    for(const s of SPELLS.values()) assert.equal(touchedSpellEligible(id,s),s.level===1&&allowed.has(s.school));
    assert.ok(choice.options.some(o=>!SPELLS.get(o.id)!.classes.includes("wizard")));
    assert.equal(touchedFeatGrants(run.sheet).length,0);
    const bad = new Run(sheet(),{"t-abilities":["wis"],"t-spell":[id===FEY?"misty-step":"detect-magic"]});
    takeFeat(bad,id,"t");
    assert.ok(bad.refused.length);
    assert.equal(touchedFeatGrants(bad.sheet).length,0);
  }
});

test("legacy feat ids cannot retroactively grant advantages/uses, malformed records do not count", () => {
  const previous = sheet("wizard",8,{hero:hero({lists:{feats:[WAR,FEY,SHADOW]}})});
  assert.ok(!hasWarCaster(previous));
  assert.deepEqual(touchedFeatGrants(previous),[]);
  assert.ok([WAR,FEY,SHADOW].every(id=>reviewedFeatNeedsVerification(previous,id)));
  assert.deepEqual(freeSpellGrants(previous),[]);
  assert.ok([WAR,FEY,SHADOW].every(id=>option(new Run(previous,{}),id).locked?.includes("já tem")));
  const invalid = {...previous,hero:hero({lists:{feats:[WAR,FEY,SHADOW],options:[
    reviewedFeatAbilityRecord(WAR,"int"),reviewedFeatAbilityRecord(WAR,"wis"),
    reviewedFeatAbilityRecord(FEY,"int"),touchedFeatSpellRecord(FEY,"invisibility"),
    reviewedFeatAbilityRecord(SHADOW,"wis"),touchedFeatSpellRecord(SHADOW,"false-life"),touchedFeatSpellRecord(SHADOW,"disguise-self"),
  ]}})};
  assert.ok(!hasWarCaster(invalid));
  assert.deepEqual(touchedFeatGrants(invalid),[]);
  assert.ok([WAR,FEY,SHADOW].every(id=>reviewedFeatNeedsVerification(invalid,id)));
  assert.ok(!hasWarCaster(sheet("wizard",4,{hero:hero({lists:{options:[reviewedFeatAbilityRecord(WAR,"int")]}})})));
});

test("Touched, class and Magic Initiate sources coexist, with separate uses and attributes", () => {
  const base=sheet("wizard",8,{hero:hero({lists:{spells:["detect-magic","misty-step","invisibility","false-life"]}})});
  const fey = new Run(base,{"fey-abilities":["wis"],"fey-spell":["detect-magic"]}); takeFeat(fey,FEY,"fey");
  const shadow = new Run(fey.sheet,{"shadow-abilities":["cha"],"shadow-spell":["false-life"]}); takeFeat(shadow,SHADOW,"shadow");
  assert.ok([FEY,SHADOW].every(id=>!reviewedFeatNeedsVerification(shadow.sheet,id)));
  const initiate = new Run(shadow.sheet,{"init-list":["wizard"],"init-casting":["int"],"init-cantrips-wizard":["light","fire-bolt"],"init-spell-wizard":["detect-magic"]});
  takeFeat(initiate,"magic-initiate","init");
  assert.deepEqual(initiate.missing,[]);
  const result=initiate.sheet;
  assert.deepEqual(new Set(alwaysPrepared(result)),new Set(["misty-step","detect-magic","invisibility","false-life"]));
  assert.deepEqual(alwaysPreparedForClass(result,"wizard"),[]);
  const detect=castingSourcesFor(result,"detect-magic");
  assert.deepEqual(detect.map(g=>[g.id,g.ability,g.modifier]),[
    ["class:wizard","int",2],["feat:magic-initiate:wizard","int",2],["feat:"+FEY,"wis",3],
  ]);
  assert.equal(spellcastingAbilityFor(result,"detect-magic"),"int");
  assert.equal(resolveCastingSource(result,"detect-magic","feat:"+FEY,FEY+":detect-magic")?.ability,"wis");
  assert.equal(resolveCastingSource(result,"detect-magic","feat:"+FEY,"magic-initiate:wizard"),undefined);
  const free=freeSpellGrants(result);
  assert.equal(free.length,5);
  assert.equal(new Set(free.map(g=>g.key)).size,5);
  assert.ok(free.every(g=>g.recovery==="long"&&g.uses===1));
  assert.deepEqual(new Set(free.map(g=>g.key)),new Set([FEY+":detect-magic",FEY+":misty-step",SHADOW+":false-life",SHADOW+":invisibility","magic-initiate:wizard"]));
  assert.ok(!result.hero!.lists.options!.includes("legacy-extra:detect-magic"));
  const swap = new Run(result,{"magic-initiate-swap-out":["magic-initiate-spell:wizard:detect-magic"],"magic-initiate-swap-in":["shield"]});
  magicInitiateSwap(swap);
  assert.deepEqual(swap.refused,[]);
  assert.ok(swap.sheet.hero!.lists.extraSpells!.includes("detect-magic"));
  assert.equal(castingSourcesFor(swap.sheet,"detect-magic").length,2);
  assert.equal(castingSourcesFor(swap.sheet,"shield")[0]?.id,"feat:magic-initiate:wizard");
});

test("2024 GWM, Observant and Keen Mind use ability prerequisites and preserve stable ownership ids", () => {
  const low=sheet("fighter",4,{abilities:{...emptySheet().abilities}});
  for(const id of [GWM,OBS,KEEN])assert.ok(option(new Run(low,{}),id).locked);
  const high=sheet("fighter",4,{abilities:{...emptySheet().abilities,str:13,int:13}});
  for(const id of [GWM,OBS,KEEN])assert.equal(option(new Run(high,{}),id).locked,undefined);
  assert.equal(option(new Run({...low,abilities:{...low.abilities,wis:13}},{}),OBS).locked,undefined);
  assert.ok(option(new Run({...low,abilities:{...low.abilities,wis:13}},{}),KEEN).locked);
  const plan=planLevelUp({...low,level:3,hero:hero({subclass:"champion"})},{feat:[GWM]},"fighter");
  assert.ok(plan.refused.some(text=>text.includes("Força 13")));
  const legacy=sheet("fighter",4,{hero:hero({lists:{feats:[GWM,OBS,KEEN]}})});
  assert.ok(!hasGreatWeaponMaster(legacy));
  for(const id of [GWM,OBS,KEEN]){
    assert.ok(reviewedFeatNeedsVerification(legacy,id));
    assert.match(option(new Run(legacy,{}),id).locked!, /já tem/);
  }
  const invalid=sheet("fighter",4,{hero:hero({lists:{feats:[GWM],options:[reviewedFeatAbilityRecord(GWM,"int")]}})});
  assert.ok(!hasGreatWeaponMaster(invalid));
});

test("GWM records the fixed Strength increase and honors the ability cap", () => {
  for(const str of [13,19,20,21]){
    const run=new Run(sheet("fighter",4,{abilities:{...emptySheet().abilities,str}}),{});
    takeFeat(run,GWM,"gwm");
    assert.deepEqual(run.missing,[]);
    assert.deepEqual(run.refused,[]);
    assert.ok(hasGreatWeaponMaster(run.sheet));
    assert.ok(!reviewedFeatNeedsVerification(run.sheet,GWM));
    assert.equal(run.sheet.abilities.str,str<20?str+1:str);
    assert.equal(run.choices.length,0);
    assert.deepEqual(run.sheet.hero!.lists.options,[reviewedFeatAbilityRecord(GWM,"str")]);
  }
});

test("skill feats implement proficiency or expertise without lowering an existing specialization", () => {
  for(const [id,skill,ability] of [[OBS,"perception","wis"],[KEEN,"arcana","int"]] as const){
    for(const rank of [undefined,1,2] as const){
      const initial=sheet("wizard",4,{skills:rank?{[skill]:rank}:{},abilities:{...emptySheet().abilities,int:19,wis:20}});
      const run=new Run(initial,{...(id===OBS?{"s-abilities":[ability]}:{}),"s-skill":[skill]});
      takeFeat(run,id,"s");
      assert.deepEqual(run.missing,[]);
      assert.deepEqual(run.refused,[]);
      assert.equal(run.sheet.abilities[ability],20);
      assert.equal(run.sheet.skills[skill],rank?2:1);
      assert.equal(reviewedFeatSkill(run.sheet,id),skill);
      assert.ok(!reviewedFeatNeedsVerification(run.sheet,id));
      assert.ok(run.sheet.hero!.lists.options!.includes(reviewedFeatSkillRecord(id,skill)));
    }
    const bad=new Run(sheet(),{...(id===OBS?{"s-abilities":[ability]}:{}),"s-skill":["stealth"]});
    takeFeat(bad,id,"s");
    assert.ok(bad.refused.length);
    assert.equal(reviewedFeatSkill(bad.sheet,id),undefined);
    assert.ok(reviewedFeatNeedsVerification(bad.sheet,id));
  }
  const obs=new Run(sheet(),{"s-abilities":["cha"],"s-skill":["perception"]});
  takeFeat(obs,OBS,"s");assert.ok(obs.refused.length);
});

test("level-up persists a feat's spell sources across a new class and the original class", () => {
  const multiclass=withLevels(["wizard","wizard","fighter","fighter","fighter"],{
    wizard:{subclass:"",lists:{spells:["detect-magic"]}},fighter:{subclass:"champion",lists:{styles:["defense"],masteries:["longsword","shortsword","scimitar","greataxe"]}},
  });
  const picks={feat:[FEY],"feat-hb-f-fey-touched-abilities":["wis"],"feat-hb-f-fey-touched-spell":["detect-magic"]};
  const result=applyLevelUp(multiclass,picks,"fighter");
  assert.ok("sheet" in result,JSON.stringify(result));
  assert.equal(result.sheet.level,6);
  assert.equal(result.sheet.hero!.classProgress!.wizard!.lists.spells![0],"detect-magic");
  assert.equal(result.sheet.hero!.lists.extraSpells!.length,2);
  assert.deepEqual(castingSourcesFor(result.sheet,"detect-magic").map(g=>g.id),["class:wizard","feat:"+FEY]);
});

test("2024 Athlete, Actor, Durable and Mage Slayer keep ownership IDs and distinct requirements", () => {
  const low=sheet("fighter",4,{abilities:{...emptySheet().abilities}});
  for(const id of ["hb-f-athlete", "hb-f-actor", "hb-f-durable", "hb-f-mage-slayer"] as const){
    assert.equal(FEAT_REFS.get(id)?.level,4);
    assert.ok(option(new Run({...low,level:3},{}),id).locked?.includes("nível 4"));
    const legacy={...low,hero:hero({lists:{feats:[id]}})};
    assert.ok(reviewedFeatNeedsVerification(legacy,id));
    assert.ok(!hasReviewedAttributeFeat(legacy,id));
    assert.ok(option(new Run(legacy,{}),id).locked?.includes("já tem"));
    assert.equal(option(new Run(low,{}),id).locked!==undefined,id==="hb-f-athlete"||id==="hb-f-actor");
  }
  for(const ability of ["str","dex"] as const)
    assert.equal(option(new Run({...low,abilities:{...low.abilities,[ability]:13}},{}),"hb-f-athlete").locked,undefined);
  assert.equal(option(new Run({...low,abilities:{...low.abilities,cha:13}},{}),"hb-f-actor").locked,undefined);
});
test("reviewed attribute talents record exactly one legal ability, cap at 20, and adjust derived HP", () => {
  for(const [id,rule] of Object.entries(ATTRIBUTE_FEAT_RULES) as [keyof typeof ATTRIBUTE_FEAT_RULES,typeof ATTRIBUTE_FEAT_RULES[keyof typeof ATTRIBUTE_FEAT_RULES]][]){
    for(const ability of rule.abilities){
      for(const score of [13,19,20,21]){
        const initial=sheet("fighter",4,{abilities:{str:13,dex:13,con:13,int:13,wis:13,cha:13,[ability]:score}});
        const run=new Run(initial,rule.abilities.length===1?{}:{"a-abilities":[ability]});
        takeFeat(run,id,"a");
        assert.deepEqual(run.missing,[]);
        assert.deepEqual(run.refused,[]);
        assert.deepEqual(run.sheet.abilities,{...initial.abilities,[ability]:score<20?score+1:score});
        assert.ok(hasReviewedAttributeFeat(run.sheet,id));
        assert.deepEqual(run.sheet.hero!.lists.options,[reviewedFeatAbilityRecord(id,ability)]);
        assert.ok(!reviewedFeatNeedsVerification(run.sheet,id));
        if(ability==="con"&&score===13)assert.equal(maxHp(run.sheet),maxHp(initial)+4);
      }
      const invalid=sheet("fighter",4,{hero:hero({lists:{feats:[id],options:[reviewedFeatAbilityRecord(id,"wis")]}})});
      assert.ok(!hasReviewedAttributeFeat(invalid,id));
    }
    if(rule.abilities.length>1){
      const invalid=new Run(sheet(),{"a-abilities":["wis"]});
      takeFeat(invalid,id,"a");
      assert.ok(invalid.refused.length);
      assert.ok(!hasReviewedAttributeFeat(invalid.sheet,id));
    }
  }
});
