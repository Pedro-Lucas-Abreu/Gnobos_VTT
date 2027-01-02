import assert from "node:assert/strict";
import test from "node:test";
import { emptySheet, proficiencyBonus, type ClassId, type Picks, type Sheet } from "../../protocol/src/index.ts";
import { CATALOG, subclassesFor, subclassText } from "../src/progression/catalog.ts";
import { advanceStats, maxHp } from "../src/progression/derive.ts";
import { FEATS, FEATURES } from "../src/progression/features-pt.ts";
import { MASTERY_NAMES, WEAPON_NAMES } from "../src/progression/gear-pt.ts";
import { applyLevelUp, planLevelUp } from "../src/progression/level-up.ts";

const fighter: Sheet = {
  classId: "fighter", level: 1, abilities: { str: 16, dex: 12, con: 14, int: 8, wis: 10, cha: 10 }, saves: ["str", "con"], skills: { athletics: 1 },
  attacks: [{ name: "Espada longa", ability: "str", proficient: true, bonus: 0, damage: "1d8" }],
  hero: { subclass: "", species: "", lineage: "", background: "", size: "", lists: { styles: ["defense"], masteries: ["longsword", "javelin", "flail"] } },
};
const up = (sheet: Sheet, picks: Picks = {}): Sheet => {
  const result = applyLevelUp(sheet, picks);
  assert.ok("sheet" in result, "error" in result ? result.error : "");
  return result.sheet;
};
const refused = (sheet: Sheet, picks: Picks) => { const result = applyLevelUp(sheet, picks); assert.ok("error" in result); return result.error; };

test("every feature, subclass, feat and weapon has a Portuguese name", () => {
  for (const [id, table] of Object.entries(CATALOG.classes)) {
    const subclasses = subclassesFor(id as ClassId);
    for (const subclass of subclasses) assert.ok(subclassText(subclass).every(Boolean), subclass.id);
    for (const [feature] of [...table.features, ...subclasses.flatMap(s=>s.features)])
      if (!/-(subclass|ability-score-improvement|epic-boon)$/.test(feature)) assert.ok(FEATURES[feature], feature);
  }
  for (const feat of CATALOG.feats) assert.ok(FEATS[feat.id], feat.id);
  for (const w of CATALOG.weapons) { assert.ok(WEAPON_NAMES[w.id], w.id); assert.ok(MASTERY_NAMES[w.mastery], w.mastery); }
});

test("a fighter goes from 1 to 20 with the gains of the SRD table", () => {
  const asi = (...abilities: string[]): Picks => ({ feat: ["ability-score-improvement"], "feat-ability-score-improvement-abilities": abilities });
  const steps: Record<number, Picks> = {
    3: { "subclass-fighter": ["champion"] },
    4: { ...asi("str", "str"), "masteries-fighter": ["greatsword"] }, 6: asi("str", "str"), 7: { "style-fighter": ["archery"] }, 8: asi("con", "con"),
    10: { "masteries-fighter": ["maul"] }, 12: asi("con", "con"), 14: asi("con", "con"),
    16: { feat: ["grappler"], "feat-grappler-abilities": ["dex"], "masteries-fighter": ["spear"] },
    19: { feat: ["boon-of-combat-prowess"], "feat-boon-of-combat-prowess-abilities": ["str"] },
  };
  let sheet = fighter;
  for (let level = 2; level <= 20; level++) sheet = up(sheet, steps[level]);
  assert.equal(sheet.level, 20);
  assert.deepEqual(sheet.abilities, { str: 21, dex: 13, con: 20, int: 8, wis: 10, cha: 10 });
  assert.equal(sheet.hero!.subclass, "champion");
  assert.deepEqual(sheet.hero!.lists.styles, ["defense", "archery"]);
  assert.equal(sheet.hero!.lists.masteries!.length, 6);
  assert.equal(maxHp(sheet), 10 + 5 + 19 * (6 + 5));
  assert.match(refused(sheet, {}), /máximo/);
});

test("a level shows what changes before it is confirmed", () => {
  const plan = planLevelUp({ ...fighter, level: 4 }, {});
  assert.deepEqual(plan.gains.map(g => g.id), ["fighter-extra-attack", "fighter-tactical-shift"]);
  const change = (label: string) => plan.changes.find(c => c.label === label);
  assert.deepEqual(change("PV máximos"), { label: "PV máximos", from: "36", to: "44" });
  assert.deepEqual(change("Bônus de proficiência"), { label: "Bônus de proficiência", from: "+2", to: "+3" });
  assert.deepEqual(change("Ataques por ação"), { label: "Ataques por ação", from: "1", to: "2" });
});

test("illegal choices are refused with a reason", () => {
  const three = { ...fighter, level: 3, hero: { ...fighter.hero!, subclass: "champion" } }, mastery = { "masteries-fighter": ["greatsword"] };
  assert.match(refused({ ...fighter, level: 2 }, {}), /Falta escolher: Subclasse/);
  assert.match(refused(three, mastery), /Falta escolher: Aumento/);
  assert.match(refused(three, { ...mastery, feat: ["boon-of-fate"] }), /Exige nível 19/);
  assert.match(refused({ ...three, abilities: { ...three.abilities, str: 12 } }, { ...mastery, feat: ["grappler"] }), /Força ou Destreza 13/);
  assert.match(refused(three, { ...mastery, feat: ["defense"] }), /já tem/);
  assert.match(refused(three, { feat: ["ability-score-improvement"], "feat-ability-score-improvement-abilities": ["str", "str", "str"], ...mastery }), /demais/);
  assert.match(refused({ ...three, abilities: { ...three.abilities, str: 19 } }, { feat: ["ability-score-improvement"], "feat-ability-score-improvement-abilities": ["str", "str"], ...mastery }), /repetida/);
  assert.match(refused(three, { ...mastery, feat: ["alert"], "masteries-fighter": ["longsword"] }), /já domina/);
  assert.match(refused(fighter, { feat: ["alert"] }), /não pertence/);
  assert.match(refused(fighter, { constructor: ["x"] } as Picks), /não pertence/);
  assert.match(refused({ ...fighter, classId: "" }, {}), /Escolha uma classe/);
});

test("a feat with its own choices asks for them", () => {
  const three = { ...fighter, level: 3, hero: { ...fighter.hero!, subclass: "champion" } }, base: Picks = { "masteries-fighter": ["greatsword"], feat: ["magic-initiate"] };
  const plan = planLevelUp(three, { ...base, "feat-magic-initiate-list": ["wizard"] });
  assert.ok(plan.missing.some(m => m.includes("truques")));
  const done = up(three, { ...base, "feat-magic-initiate-list": ["wizard"], "feat-magic-initiate-casting": ["int"], "feat-magic-initiate-cantrips-wizard": ["fire-bolt", "light"], "feat-magic-initiate-spell-wizard": ["shield"] });
  assert.deepEqual(done.hero!.lists.extraSpells, ["shield"]);
  assert.match(refused(three, { ...base, "feat-magic-initiate-list": ["wizard"], "feat-magic-initiate-cantrips-wizard": ["guidance"] }), /desconhecida/);
});

test("a fighting style may be swapped at any fighter level", () => {
  assert.deepEqual(up(fighter, { "style-out": ["defense"], "style-in": ["archery"] }).hero!.lists.styles, ["archery"]);
  assert.match(refused(fighter, { "style-out": ["defense"] }), /a nova/);
  assert.match(refused(fighter, { "style-out": ["defense"], "style-in": ["defense"] }), /já tem/);
});

test("a sheet typed by hand can level up and catch up", () => {
  const old: Sheet = { ...emptySheet(), classId: "fighter", level: 4 };
  const plan = planLevelUp(old, {});
  assert.deepEqual(plan.missing, ["Subclasse", "Estilo de luta"]);
  const mastery = plan.choices.find(c => c.id === "masteries-fighter")!;
  assert.deepEqual([mastery.min, mastery.max], [0, 4]);
});

test("combat numbers follow the level without undoing manual edits", () => {
  const before = { ...fighter, level: 4 }, after = up(before, { "subclass-fighter": ["champion"] });
  const stats = { hpMax: 36, ac: 18, attack: 5, damage: "1d8+3", initiative: 1, speed: 6, range: 1 };
  assert.deepEqual(advanceStats(stats, before, after), { ...stats, hpMax: 44, attack: 6 });
  assert.equal(advanceStats({ ...stats, attack: 9, hpMax: 50 }, before, after).attack, 10);
  assert.equal(proficiencyBonus(5), 3);
});
