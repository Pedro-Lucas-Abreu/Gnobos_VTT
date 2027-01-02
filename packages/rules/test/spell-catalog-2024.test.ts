import test from "node:test";
import assert from "node:assert/strict";
import { filterSpells, spellRecordKey, validateSpell } from "../src/spells.ts";
import { loadSpellCatalog2024 } from "../src/srd2024.ts";
import { spellPt } from "../src/spell-pt.ts";
import { CATALOG, SPELLS, spellNamePt } from "../src/progression/catalog.ts";
import { planSpellComponents, resolveSpellComponents } from "../src/spell-components.ts";
import { SUPPLEMENTAL_SPELLS } from "../src/data/supplemental-spells.ts";
import { SPELL_ALIASES } from "../src/spell-lists.ts";

test("the 2024 catalog matches Spells Data by level and character progression by key", async () => {
  const spells = await loadSpellCatalog2024();
  const totals = [34, 66, 67, 56, 44, 50, 36, 22, 19, 17];
  const added = [7, 9, 10, 14, 10, 12, 5, 2, 2, 1];
  assert.deepEqual(totals.map((_, level) => filterSpells(spells, {level}).length), totals);
  assert.deepEqual(added.map((_, level) => filterSpells(spells, {level, source: "supplement"}).length), added);
  assert.equal(spells.length, 411);
  assert.equal(CATALOG.spells.length, spells.length);
  assert.equal(SPELLS.size, spells.length);
  assert.equal(new Set(spells.map(spellRecordKey)).size, spells.length);
  assert.equal(new Set(spells.map(s => spellPt(s).name)).size, spells.length);
  for (const spell of spells) {
    const key = spellRecordKey(spell);
    assert.equal(spell.edition, "5e-2024");
    assert.deepEqual(validateSpell(spell), spell);
    assert.ok(spellPt(spell).summary, key);
    assert.equal(spellNamePt(key), spellPt(spell).name);
    const ref = SPELLS.get(key)!;
    assert.equal(ref.name, spell.name);
    assert.equal(ref.level, spell.level);
    assert.equal(ref.school, spell.school);
    assert.deepEqual([...ref.classes].sort(), [...spell.classes].sort());
    if (spell.source.kind === "supplement") assert.equal(ref.action, spell.castingTime === "1 ação");
  }
});

test("named versions retain existing IDs, even with a curly apostrophe", async () => {
  const spells = await loadSpellCatalog2024();
  assert.equal(Object.keys(SPELL_ALIASES).length, 17);
  for (const [key, aliases] of Object.entries(SPELL_ALIASES)) {
    const [name, localized] = aliases;
    assert.ok(filterSpells(spells, {query: localized}).some(s => spellRecordKey(s) === key));
    const hits = filterSpells(spells, {query: name.replace("'", "’")});
    assert.ok(hits.some(s => s.id === "srd-2024:" + key), name);
    assert.equal(spells.filter(s => s.name === name || s.aliases.includes(name)).length, 1);
  }
  assert.equal(filterSpells(spells, {spellClass: "artificer"}).length, 79);
  assert.equal(filterSpells(spells, {ritual: true}).length, 33);
  assert.equal(filterSpells(spells, {concentration: true}).length, 171);
  assert.equal(filterSpells(spells, {query: "lamina do desastre", level: 9})[0]?.name, "Blade of Disaster");
  assert.equal(filterSpells(spells, {query: "Blade of Disaster", level: 8}).length, 0);
  assert.equal(filterSpells(spells, {query: "sentidos da besta", ritual: true, spellClass: "ranger"})[0]?.name, "Beast Sense");
});

test("supplements have a distinct source, reviewed component costs and no inferred charges", async () => {
  const list = await loadSpellCatalog2024();
  const find = (name: string) => list.find(s => s.name === name)!;
  const armor = find("Death Armor");
  assert.throws(() => validateSpell({...armor, edition: "5e-2014"}));
  assert.throws(() => validateSpell({...armor, id: "srd-2024:death-armor"}));
  assert.equal(SUPPLEMENTAL_SPELLS.length, 72);
  const plan = (name: string) => planSpellComponents(resolveSpellComponents(find(name)), {
    focusEligible: true, pouchAccessible: true, inventory: {"onyx-50gp": 1},
  });
  assert.deepEqual(plan("Death Armor").proposedCharges, [{itemId: "onyx-50gp", quantity: 1}]);
  assert.equal(plan("Witch Bolt").satisfied[0]?.via, "focus");
  assert.equal(plan("Deryan's Helpful Homunculi").requiresAcknowledgement, true);
  assert.equal(plan("Deryan's Helpful Homunculi").proposedCharges.length, 0);
});
