import type { SpellRef } from "./catalog.ts";
import type { Option, Run } from "./choices.ts";
import { alwaysPrepared, listOf } from "./derive.ts";
import { SCHOOL_NAMES } from "./gear-pt.ts";

const KNOWN = ["cantrips", "spells", "extraCantrips", "extraSpells", "arcanum"] as const;
export const knownSpells = (run: Run): Set<string> =>
  new Set([...KNOWN.flatMap(list => listOf(run.sheet, list)), ...alwaysPrepared(run.sheet)]);

export function spellOption(run: Run, spell: SpellRef, top = 9, known = knownSpells(run)): Option {
  const locked = known.has(spell.id) ? "Você já tem esta magia" : spell.level > top ? `Exige espaço de nível ${spell.level}` : "";
  return { id: spell.id, name: spell.name, summary: SCHOOL_NAMES[spell.school] ?? spell.school, group: spell.level ? `Nível ${spell.level}` : "Truques", ...(locked ? { locked } : {}) };
}
