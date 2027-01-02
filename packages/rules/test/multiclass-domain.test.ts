import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySheet, type ClassId, type Picks, type Sheet, proficiencyBonus, skillMod } from "../../protocol/src/index.ts";
import { applyLevelUp, availableLevelUpClasses, planLevelUp } from "../src/progression/level-up.ts";
import { classLevelOf, classLevelsOf, classListOf, subclassOf, classSlotsOf, slotsOf, pactSlotsOf, trainingOf, spellCastingClasses, spellcastingAbilityFor, maxHp, attacksPerAction, buildOf } from "../src/progression/derive.ts";
import { SPELLS } from "../src/progression/catalog.ts";

const start = (classId: ClassId = "fighter"): Sheet => ({
  ...emptySheet(), classId, abilities: { str: 14, dex: 14, con: 14, int: 16, wis: 14, cha: 14 },
  saves: ["str", "con"], skills: { arcana: 1, history: 1, perception: 1, stealth: 1, athletics: 1 }, hero: {
    subclass: "", species: "", lineage: "", size: "", background: "", lists: { gear: ["longsword", "chain-mail"] },
  }
});
function up(sheet: Sheet, id: ClassId, wish: Picks = {}): Sheet {
  let picks: Picks = { ...wish };
  for (let i = 0; i < 15; i++) {
    const plan = planLevelUp(sheet, picks, id);
    if (plan.missing.length === 0) break;
    const next = { ...picks };
    for (const choice of plan.choices) {
      if (!choice.min || choice.picked.length >= choice.min || wish[choice.id]) continue;
      const values: string[] = [];
      for (const option of choice.options) if (!option.locked)
        for (let n = 0; n < (option.times ?? 1) && values.length < choice.min; n++) values.push(option.id);
      next[choice.id] = values;
    }
    if (JSON.stringify(next) === JSON.stringify(picks)) break;
    picks = next;
  }
  const result = applyLevelUp(sheet, picks, id);
  assert.ok("sheet" in result, `${id}: ${"error" in result ? result.error : ""} ${JSON.stringify(picks)}`);
  return result.sheet;
}

test("entering a class leaves initial saves and gear intact; a level belongs to exactly one class", () => {
  const fighter = start(), wizard = up(fighter, "wizard", {book: ["shield", "magic-missile", "mage-armor", "detect-magic", "sleep", "burning-hands"], "spells-wizard": ["shield", "magic-missile", "mage-armor", "sleep"]});
  assert.equal(wizard.classId, "fighter");
  assert.deepEqual(wizard.hero!.classHistory, ["fighter", "wizard"]);
  assert.deepEqual(classLevelsOf(wizard), {fighter: 1, wizard: 1});
  assert.equal(wizard.level, 2); assert.equal(maxHp(wizard), 18);
  assert.deepEqual(wizard.saves, fighter.saves);
  assert.deepEqual(wizard.hero!.lists.gear, fighter.hero!.lists.gear);
  assert.equal(classListOf(wizard, "wizard", "book").length, 6);
  assert.deepEqual(spellCastingClasses(wizard, "shield"), ["wizard"]);
  assert.equal(spellcastingAbilityFor(wizard, "shield"), "int");
  assert.equal(buildOf(wizard)?.spellcasting?.shield, 3);
  assert.equal(buildOf(wizard)?.slotCount, 2);
  const next = up(wizard, "fighter");
  assert.equal(classLevelOf(next, "fighter"), 2);
  assert.equal(classListOf(next, "wizard", "book").length, 6);
  assert.equal(next.level, 3);
  const wizard3 = up(up(next, "wizard"), "wizard", {"subclass-wizard": ["evoker"]});
  assert.equal(subclassOf(wizard3, "wizard"), "evoker");
  assert.equal(subclassOf(wizard3, "fighter"), "");
  assert.equal(wizard3.level, 5);
  assert.equal(proficiencyBonus(wizard3.level), 3);
});

test("multiclass requirements cannot be bypassed by picks, character cap or invalid existing history", () => {
  const lowInt: Sheet = { ...start(), abilities: { ...start().abilities, int: 12 } };
  assert.match(availableLevelUpClasses(lowInt).find(c => c.id === "wizard")!.blocked!, /Inteligência/);
  assert.ok("error" in applyLevelUp(lowInt, {}, "wizard"));
  const lowStr: Sheet = { ...start(), abilities: { ...start().abilities, str: 12, dex: 12 } };
  assert.match(availableLevelUpClasses(lowStr).find(c => c.id === "wizard")!.blocked!, /Guerreiro/);
  assert.ok(!availableLevelUpClasses(lowStr).find(c => c.id === "fighter")!.blocked);
  assert.ok("error" in applyLevelUp({...start(), level: 20}, {}, "wizard"));
  const two = up(start(), "wizard");
  assert.ok("error" in applyLevelUp({...two, level: 3}, {}, "fighter"));
});

test("classes learn using their own level even when a shared slot pool has higher slots", () => {
  let sheet = up(start(), "wizard");
  sheet = up(up(up(up(sheet, "wizard"), "wizard"), "wizard"), "wizard");
  const clericPlan = planLevelUp(sheet, {"divine-order": ["divine-order:protector"]}, "cleric");
  assert.equal( clericPlan.level, 7);
  assert.equal(clericPlan.classLevel, 1);
  const spellChoice = clericPlan.choices.find(c => c.id === "spells-cleric")!;
  assert.ok(spellChoice.options.find(s => s.id === "spirit-guardians")?.locked);
  const cleric = up(sheet, "cleric", {"divine-order": ["divine-order:protector"]});
  assert.deepEqual(slotsOf(cleric).slice(0,3), [4,3,3]);
  assert.equal(classListOf(cleric, "cleric", "spells").length, 4);
  assert.ok(classListOf(cleric, "cleric", "spells").every(id => SPELLS.get(id)!.level <= 1));
  const warlock = up(cleric, "warlock");
  assert.deepEqual(slotsOf(warlock), slotsOf(cleric));
  assert.deepEqual(pactSlotsOf(warlock).slice(0,2), [1,0]);
  assert.ok(classListOf(warlock, "warlock", "spells").every(id => SPELLS.get(id)!.level <= 1));
});

test("same spell in two classes retains both casting sources, no duplicated aggregate entries", () => {
  const wizard = up(start(), "wizard", {"cantrips-wizard": ["fire-bolt", "light", "mage-hand"]});
  const sorcerer = up(wizard, "sorcerer", {"cantrips-sorcerer": ["fire-bolt", "light", "ray-of-frost", "mage-hand"]});
  assert.deepEqual(spellCastingClasses(sorcerer, "fire-bolt"), ["wizard", "sorcerer"]);
  assert.equal(spellcastingAbilityFor(sorcerer, "fire-bolt", "wizard"), "int");
  assert.equal(spellcastingAbilityFor(sorcerer, "fire-bolt", "sorcerer"), "cha");
  assert.equal(sorcerer.hero!.lists.cantrips!.filter(id => id === "fire-bolt").length, 1);
});

test("extra attacks use class levels and do not stack; Bard benefits use total proficiency", () => {
  let sheet = start();
  for (let i = 1; i < 5; i++) sheet = up(sheet, "fighter");
  for (let i = 0; i < 5; i++) sheet = up(sheet, "barbarian");
  assert.equal(sheet.level, 10);
  assert.equal(attacksPerAction(sheet), 2);
  sheet = up(up(sheet, "bard"), "bard");
  const untrained = (["medicine","investigation","deception"] as const).find(id => !sheet.skills[id])!;
  const baseline: Sheet = {...sheet, hero: {...sheet.hero!, classHistory: sheet.hero!.classHistory!.map(id => id === "bard" ? "fighter" : id)}};
  assert.equal(skillMod(sheet, untrained), skillMod(baseline, untrained) + Math.floor(proficiencyBonus(sheet.level) / 2));
});

test("Druid 5 / Cleric 3 / Warlock 2 / Barbarian 5: level 15, eight Spellcasting levels and independent Pact Magic", () => {
  let sheet = start("druid");
  for (let i = 1; i < 5; i++) sheet = up(sheet, "druid");
  for (let i = 0; i < 3; i++) sheet = up(sheet, "cleric");
  for (let i = 0; i < 2; i++) sheet = up(sheet, "warlock");
  for (let i = 0; i < 5; i++) sheet = up(sheet, "barbarian");
  assert.equal(sheet.level, 15);
  assert.deepEqual(classLevelsOf(sheet), { druid: 5, cleric: 3, warlock: 2, barbarian: 5 });
  assert.deepEqual(slotsOf(sheet).filter(Boolean), [4, 3, 3, 2]);
  assert.deepEqual(pactSlotsOf(sheet).filter(Boolean), [2]);
  assert.equal(proficiencyBonus(sheet.level), 5);
  for (const [id, max] of [["druid",3],["cleric",2],["warlock",1],["barbarian",0]] as const) {
    assert.equal(classSlotsOf(sheet,id).reduce((high,count,i) => count ? i+1 : high,0), max);
    assert.ok(classListOf(sheet, id, "spells").every(spell => SPELLS.get(spell)!.level <= max));
    if (max) assert.ok(classListOf(sheet, id, "spells").length > 0);
    else assert.equal(classListOf(sheet, id, "spells").length, 0);
  }
});

test("multiclass proficiency gains exclude heavy armor for Fighter entrants", () => {
  const wizard: Sheet = {
    ...start("wizard"),
    attacks: [{ name: "Espada longa", ability: "str", bonus: 0, damage: "1d8", proficient: false }],
  };
  const advanced = up(wizard, "fighter");
  assert.deepEqual(advanced.saves, wizard.saves);
  assert.equal(advanced.attacks[0]!.proficient, true);
  // No new level-1 gear package, saving-throw proficiencies, or heavy armor training.
  assert.deepEqual(advanced.hero!.lists.gear, wizard.hero!.lists.gear);
  assert.ok(trainingOf(advanced).includes("medium-armor"));
  assert.ok(trainingOf(advanced).includes("martial-weapons"));
  assert.ok(!trainingOf(advanced).includes("heavy-armor"));
  assert.ok(!trainingOf(advanced).includes("all-armor"));
});
