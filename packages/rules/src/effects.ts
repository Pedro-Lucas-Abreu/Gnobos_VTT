/**
 * Automatic effects of styles and class features on attacks.
 * To add another one, add an entry to EFFECTS: the server applies whatever it declares.
 * Feats written by a table are plain text and never appear here.
 */
import type { Sheet } from "../../protocol/src/index.ts";
import { ARMOR, CATALOG, WEAPONS } from "./progression/catalog.ts";
import { WEAPON_NAMES } from "./progression/gear-pt.ts";
import { classOf, listOf } from "./progression/derive.ts";

/** What an effect may look at: the sheet and the main attack, the one the table rolls. */
export type AttackContext = { sheet: Sheet; melee: boolean; ranged: boolean; twoHanded: boolean; strength: boolean; style: (id: string) => boolean };
export type Effect = {
  id: string;
  name: string;
  when: (context: AttackContext) => boolean;
  /** Added to the roll to hit. */
  attack?: number;
  /** Added to the damage. */
  damage?: number | ((context: AttackContext) => number);
  /** Damage dice showing less than this count as this. */
  minDie?: number;
  /** Halves damage from weapon attacks against whoever has it. */
  resist?: boolean;
  /** Present when it has to be switched on: a bonus action, limited uses until a long rest. */
  toggle?: { uses: (sheet: Sheet) => number };
};

export const EFFECTS: readonly Effect[] = [
  { id: "archery", name: "Arquearia", attack: 2, when: c => c.style("archery") && c.ranged },
  { id: "dueling", name: "Duelismo", damage: 2, when: c => c.style("dueling") && c.melee && !c.twoHanded },
  { id: "great-weapon-fighting", name: "Armas Grandes", minDie: 3, when: c => c.style("great-weapon-fighting") && c.melee && c.twoHanded },
  {
    id: "rage", name: "Fúria", resist: true,
    damage: c => c.strength ? Number(classOf(c.sheet)?.resources.rage_damage_bonus?.[c.sheet.level - 1] ?? 0) : 0,
    when: c => c.sheet.classId === "barbarian" && !listOf(c.sheet, "gear").some(id => ARMOR.get(id)?.kind === "heavy"),
    toggle: { uses: sheet => Number(classOf(sheet)?.resources.rage_count?.[sheet.level - 1] ?? 0) },
  },
];

function contextOf(sheet: Sheet): AttackContext {
  const main = sheet.attacks[0], found = CATALOG.weapons.find(w => WEAPON_NAMES[w.id] === main?.name), weapon = found && WEAPONS.get(found.id);
  const style = (id: string) => listOf(sheet, "styles").includes(id);
  const shield = listOf(sheet, "gear").some(id => ARMOR.get(id)?.kind === "shield");
  // A versatile weapon is held in both hands only by someone without a shield who fights that way.
  const twoHanded = !!weapon && (weapon.properties.includes("two-handed") || weapon.properties.includes("versatile") && !shield && style("great-weapon-fighting"));
  return { sheet, style, twoHanded, melee: !!weapon && !weapon.ranged, ranged: !!weapon?.ranged, strength: main?.ability === "str" };
}

/** Switchable effects this character has, whether on or not. */
export function togglesOf(sheet: Sheet): (Effect & { uses: number })[] {
  const context = contextOf(sheet);
  return EFFECTS.flatMap(e => e.toggle && e.when(context) ? [{ ...e, uses: e.toggle.uses(sheet) }] : []);
}

/** Everything that applies to this character right now; `on` holds the switched-on ids. */
export function attackEffects(sheet: Sheet | undefined, on: ReadonlySet<string> = new Set()) {
  const total = { attack: 0, damage: 0, minDie: 1, resist: false, offence: [] as string[], defence: [] as string[] };
  if (!sheet) return total;
  const context = contextOf(sheet);
  for (const effect of EFFECTS) {
    if (effect.toggle && !on.has(effect.id) || !effect.when(context)) continue;
    const damage = typeof effect.damage === "function" ? effect.damage(context) : effect.damage ?? 0;
    total.attack += effect.attack ?? 0;
    total.damage += damage;
    total.minDie = Math.max(total.minDie, effect.minDie ?? 1);
    if (effect.attack || damage || effect.minDie) total.offence.push(effect.name);
    if (effect.resist) { total.resist = true; total.defence.push(effect.name); }
  }
  return total;
}
