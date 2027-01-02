import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySheet, type Sheet } from "../../protocol/src/index.ts";
import { CATALOG, FEAT_REFS, newestSubclasses, subclassFor, subclassesFor, subclassText, type SubclassRef } from "../src/progression/catalog.ts";
import { NO_HERO, Run } from "../src/progression/choices.ts";
import { featOption, featOptionsForLevel, magicInitiateSwap, takeFeat } from "../src/progression/feats.ts";
import { FEAT_AUTOMATION, featModifiers, magicInitiateGrants } from "../src/progression/feat-mechanics.ts";
import { attackEffects, togglesOf, weaponDamageTotal } from "../src/effects.ts";
import { WEAPON_NAMES } from "../src/progression/gear-pt.ts";
import { rollExpression } from "../src/dice/roller.ts";

const hero = (withHero: Partial<NonNullable<Sheet["hero"]>> = {}) => ({ ...NO_HERO, ...withHero });
const character = (weapon = "longbow"): Sheet => ({
  ...emptySheet(), level: 4, classId: "fighter", hero: hero(),
  attacks: [{ name: WEAPON_NAMES[weapon]!, ability: "str", proficient: true, bonus: 0, damage: "1d8" }],
});

test("multiple subclass rows share only explicit lineage ids and newest edition wins", () => {
  const land = subclassFor("druid", "circle-of-the-land")!;
  const old = { ...land, edition: 2014, name: "Terra antiga" };
  const future = { ...land, edition: 2024, source: "Revisão", name: "Terra nova", summary: "Regras revisadas" };
  const alternative: SubclassRef = { id: "test-original", edition: 2014, name: "Círculo de teste", always: {}, features: [], summary: "Subclasse de teste." };
  assert.deepEqual(newestSubclasses([old, alternative, future]).map(s => s.name), ["Terra nova", "Círculo de teste"]);
  assert.deepEqual(newestSubclasses([future, old, alternative]), [future, alternative]);
  assert.deepEqual(subclassText(future), ["Terra nova", "Regras revisadas"]);
  assert.deepEqual(subclassesFor("druid", { ...CATALOG.classes.druid, subclasses: [old, alternative] }), [land, alternative]);
  assert.equal(Object.keys(CATALOG.classes).length, 14);
  for (const [id, table] of Object.entries(CATALOG.classes)) assert.equal(subclassesFor(id as keyof typeof CATALOG.classes)[0], table.subclass);
});

test("every bundled talent has an explicit automation status and appears at level-up", () => {
  const run = new Run(character(), {});
  assert.equal(CATALOG.feats.length, 32);
  const options = featOptionsForLevel(run);
  assert.equal(options.length, CATALOG.feats.length);
  for (const feat of CATALOG.feats) {
    const auto = FEAT_AUTOMATION[feat.id];
    assert.ok(auto?.detail);
    assert.match(options.find(o => o.id === feat.id)!.summary, new RegExp(auto.label));
  }
  assert.equal(featOptionsForLevel(run, true)[0]!.id, "boon-of-combat-prowess");
});

test("feat prerequisites use total level, available class features and actual stats", () => {
  const sheet: Sheet = { ...character(), classId: "wizard", level: 17 };
  const run = new Run(sheet, {}, { totalLevel: 19, classLevels: { fighter: 2, wizard: 17 }, otherStyles: ["defense"] });
  const option = (id: string, r = run) => featOption(r, FEAT_REFS.get(id)!);
  assert.equal(option("archery").locked, undefined);
  assert.match(option("defense").locked!, /já tem/);
  assert.equal(option("boon-of-fate").locked, undefined);
  assert.equal(option("boon-of-spell-recall").locked, undefined);
  assert.match(option("grappler").locked!, /Força ou Destreza 13/);
  assert.match(option("boon-of-fate", new Run(character(), {})).locked!, /nível 19/);
  assert.match(option("boon-of-spell-recall", new Run({ ...sheet, classId: "warlock", level: 19 }, {})).locked!, /Conjuração/);
});

test("the Irresistible Offense boon records the improved ability rather than guessing", () => {
  const sheet: Sheet = { ...character(), level: 19, abilities: { ...emptySheet().abilities, str: 20, wis: 14 } };
  const run = new Run(sheet, { "feat-boon-of-irresistible-offense-abilities": ["wis"] });
  takeFeat(run, "boon-of-irresistible-offense", "feat-boon-of-irresistible-offense");
  assert.equal(run.sheet.abilities.wis, 15);
  assert.equal(run.sheet.abilities.str, 20);
  const effects = attackEffects(run.sheet);
  assert.equal(effects.naturalTwentyDamage, 15);
  assert.deepEqual(effects.ignoreResistance, ["bludgeoning", "piercing", "slashing"]);
  assert.equal(featModifiers({ ...sheet, hero: hero({ lists: { feats: ["boon-of-irresistible-offense"] } }) }).naturalTwentyDamage, 0);
});

test("style feats stored independently work in combat and do not double stack", () => {
  const sheet = character();
  assert.equal(attackEffects({ ...sheet, hero: hero({ lists: { feats: ["archery"] } }) }).attack, 2);
  assert.equal(attackEffects({ ...sheet, hero: hero({ lists: { feats: ["archery"], styles: ["archery"] } }) }).attack, 2);
  assert.equal(attackEffects({ ...sheet, hero: hero({ lists: { feats: ["savage-attacker"] } }) }).savageAttacker, true);
  assert.equal(attackEffects({ ...sheet, attacks: [], hero: hero({ lists: { feats: ["savage-attacker"] } }) }).savageAttacker, false);
  let i = 0;
  const rolled = rollExpression("2d8+3", "normal", () => [0, 7][i++]!);
  assert.equal(weaponDamageTotal(rolled), 12);
  assert.equal(weaponDamageTotal(rolled, 3), 14);
  const kept = rollExpression("2d8kh1+3", "normal", () => 0);
  assert.equal(weaponDamageTotal(kept, 3), 6);
});

test("rage uses barbarian levels and class action surge remains available after multiclassing", () => {
  const sheet: Sheet = { ...character("greatsword"), level: 8, hero: hero({ classHistory: ["fighter", "fighter", "barbarian", "barbarian", "barbarian", "barbarian", "barbarian", "barbarian"] }) };
  assert.deepEqual(togglesOf(sheet).map(t => t.id), ["rage", "action-surge", "second-wind"]);
  assert.equal(attackEffects(sheet, new Set(["rage"])).damage, 2);
});

test("Magic Initiate records source-specific spells and supports a same-level replacement", () => {
  const run = new Run(character(), {
    "feat-magic-initiate-list": ["wizard"], "feat-magic-initiate-casting": ["wis"],
    "feat-magic-initiate-cantrips-wizard": ["fire-bolt", "light"], "feat-magic-initiate-spell-wizard": ["shield"],
  });
  takeFeat(run, "magic-initiate", "feat-magic-initiate");
  assert.deepEqual(run.missing, []);
  assert.deepEqual(magicInitiateGrants(run.sheet), [
    { list: "wizard", spellId: "fire-bolt", level: 0, ability: "wis" },
    { list: "wizard", spellId: "light", level: 0, ability: "wis" },
    { list: "wizard", spellId: "shield", level: 1, ability: "wis", freeUseKey: "magic-initiate:wizard" },
  ]);
  const next = new Run(run.sheet, { "magic-initiate-swap-out": ["magic-initiate-spell:wizard:shield"], "magic-initiate-swap-in": ["magic-missile"] });
  magicInitiateSwap(next);
  assert.deepEqual(next.refused, []);
  assert.deepEqual(next.sheet.hero!.lists.extraSpells, ["magic-missile"]);
  assert.equal(magicInitiateGrants(next.sheet).find(s => s.level === 1)?.spellId, "magic-missile");
  assert.equal(magicInitiateGrants(next.sheet).find(s => s.level === 1)?.freeUseKey, "magic-initiate:wizard");
  const invalid = new Run(run.sheet, { "magic-initiate-swap-out": ["magic-initiate-spell:wizard:shield"], "magic-initiate-swap-in": ["guidance"] });
  magicInitiateSwap(invalid);
  assert.match(invalid.refused[0]!, /desconhecida/);
  const shared: Sheet = { ...run.sheet, hero: hero({ lists: { ...run.sheet.hero!.lists, options: [...run.sheet.hero!.lists.options!, "lore-discovery:shield"] } }) };
  const preserve = new Run(shared, { "magic-initiate-swap-out": ["magic-initiate-spell:wizard:shield"], "magic-initiate-swap-in": ["magic-missile"] });
  magicInitiateSwap(preserve);
  assert.deepEqual(preserve.sheet.hero!.lists.extraSpells, ["shield", "magic-missile"]);
});

test("reviewed feats apply HP, abilities, proficiencies and speed without manual math",async()=>{
  const {maxHp,speedFeet}=await import("../src/progression/derive.ts");
  const sheet:Sheet={...character(),abilities:{...emptySheet().abilities,dex:14,con:14},saves:["str","con"],skills:{...emptySheet().skills,perception:2}};
  const tough=new Run(sheet,{});takeFeat(tough,"tough","feat");
  assert.equal(maxHp(tough.sheet)-maxHp(sheet),8);
  const resilient=new Run(sheet,{"feat-abilities":["wis"]});takeFeat(resilient,"resilient","feat");
  assert.equal(resilient.sheet.abilities.wis,sheet.abilities.wis+1);
  assert.ok(resilient.sheet.saves.includes("wis"));
  const wrong=new Run(sheet,{"feat-abilities":["con"]});takeFeat(wrong,"resilient","feat");assert.ok(wrong.refused.length);
  const expert=new Run(sheet,{"feat-abilities":["int"],"feat-skill":["arcana"],"feat-expertise":["arcana"]});takeFeat(expert,"skill-expert","feat");
  assert.equal(expert.sheet.skills.arcana,2);assert.equal(expert.sheet.skills.perception,2);assert.equal(expert.sheet.abilities.int,sheet.abilities.int+1);
  const speedy=new Run(sheet,{"feat-abilities":["dex"]});takeFeat(speedy,"speedy","feat");
  assert.equal(speedy.sheet.abilities.dex,15);assert.equal(speedFeet(speedy.sheet)-speedFeet(sheet),10);
  const epic=new Run({...sheet,level:19},{"feat-abilities":["dex"],"feat-expertise":["arcana"]});takeFeat(epic,"boon-of-skill","feat");
  assert.equal(epic.sheet.skills.arcana,2);assert.equal(epic.sheet.skills.perception,2);assert.equal(epic.sheet.skills.animalHandling,1);
});
