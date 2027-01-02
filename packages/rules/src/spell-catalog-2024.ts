import rawSrd from "./data/srd-5.2-spells.ts";
import { SUPPLEMENTAL_SPELLS } from "./data/supplemental-spells.ts";
import { cleanSpellRange, componentText } from "./spell-components.ts";
import { localSpellAliases } from "./spell-pt.ts";
import { SPELL_ALIASES, withArtificer } from "./spell-lists.ts";
import { spellRecordKey, validateSpell, type Spell } from "./spells.ts";

function readSrd(raw: unknown): Spell {
  const spell = validateSpell(raw);
  const key = spellRecordKey(spell);
  const aliases = SPELL_ALIASES[key] ?? [];
  return localSpellAliases({
    ...spell,
    classes: withArtificer(key, spell.classes),
    aliases: [...spell.aliases, ...aliases],
    components: componentText(spell),
    range: cleanSpellRange(spell.range),
    // The snapshot's duration specifies concentration but its boolean omitted it.
    concentration: spell.concentration || key === "protection-from-evil-and-good",
  });
}

function readSupplement(row: typeof SUPPLEMENTAL_SPELLS[number]): Spell {
  const kind = row.save ? "save" : row.attack ? "attack" : "manual";
  const visual = row.area ? "burst" : row.attack ? "projectile" : "circle";
  const spell: Spell = {
    schemaVersion: 1,
    id: `supplement-2024:${row.id}`,
    source: {kind: "supplement", document: row.document, recordKey: row.id},
    edition: "5e-2024",
    name: row.name,
    aliases: [row.namePt],
    level: row.level,
    school: row.school,
    classes: row.classes,
    castingTime: row.castingTime,
    range: row.range,
    area: row.area ?? "",
    target: "",
    duration: row.duration,
    concentration: row.concentration ?? false,
    ritual: row.ritual ?? false,
    components: row.components,
    resolution: {kind, ability: row.save ?? null, damage: row.damage ?? "", healing: row.healing ?? ""},
    description: row.summary,
    upcast: row.upcast ?? "",
    visual: {kind: visual, color: "#d5b575"},
  };
  return validateSpell(spell);
}

// Both clients and the authoritative server read the same reviewed records.
// Keep the separate 2014 search and table-authored spells out of this snapshot.
export const srdSpells = rawSrd.map(readSrd);
export const catalogSpells = [...srdSpells, ...SUPPLEMENTAL_SPELLS.map(readSupplement)]
  .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "en"));
