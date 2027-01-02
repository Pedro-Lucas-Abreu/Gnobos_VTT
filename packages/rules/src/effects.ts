/**
 * Automatic effects of styles and class features on attacks.
 * To add another one, add an entry to EFFECTS: the server applies whatever it declares.
 * Feats written by a table are plain text and never appear here.
 */
import type { DamageKind, Sheet } from "../../protocol/src/index.ts";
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
  /** Damage types halved for whoever has it. */
  resist?: readonly DamageKind[];
  /**
   * Present when it has to be switched on, with limited uses until a long rest. It costs a
   * bonus action and stays on, unless `instant`: then it gives one more action right away.
   */
  toggle?: { uses: (sheet: Sheet) => number; instant?: boolean };
};

export const EFFECTS: readonly Effect[] = [
  { id: "archery", name: "Arquearia", attack: 2, when: c => c.style("archery") && c.ranged },
  { id: "dueling", name: "Duelismo", damage: 2, when: c => c.style("dueling") && c.melee && !c.twoHanded },
  { id: "great-weapon-fighting", name: "Armas Grandes", minDie: 3, when: c => c.style("great-weapon-fighting") && c.melee && c.twoHanded },
  {
    id: "rage", name: "Fúria", resist: ["bludgeoning", "piercing", "slashing"],
    damage: c => c.strength ? Number(classOf(c.sheet)?.resources.rage_damage_bonus?.[c.sheet.level - 1] ?? 0) : 0,
    when: c => c.sheet.classId === "barbarian" && !listOf(c.sheet, "gear").some(id => ARMOR.get(id)?.kind === "heavy"),
    toggle: { uses: sheet => Number(classOf(sheet)?.resources.rage_count?.[sheet.level - 1] ?? 0) },
  },
  {
    id: "action-surge", name: "Surto de Ação", when: c => c.sheet.classId === "fighter" && c.sheet.level >= 2,
    toggle: { uses: sheet => sheet.level >= 17 ? 2 : 1, instant: true },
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

const DAMAGE_BY_WEAPON: Record<"bludgeoning" | "piercing", string> = {
  bludgeoning: "club greatclub light-hammer mace quarterstaff sling flail maul warhammer",
  piercing: "dagger javelin spear dart light-crossbow shortbow lance morningstar pike rapier shortsword trident war-pick blowgun hand-crossbow heavy-crossbow longbow musket pistol",
};
export const usesRangedWeapon = (sheet: Sheet) => contextOf(sheet).ranged;

/** The damage type of the main weapon; anything not listed above cuts. */
export function weaponType(sheet: Sheet): DamageKind | undefined {
  const main = sheet.attacks[0], id = CATALOG.weapons.find(w => WEAPON_NAMES[w.id] === main?.name)?.id;
  if (!id) return;
  return Object.entries(DAMAGE_BY_WEAPON).find(([, ids]) => ids.split(" ").includes(id))?.[0] as DamageKind | undefined ?? "slashing";
}

/** Switchable effects this character has, whether on or not. */
export function togglesOf(sheet: Sheet): (Effect & { uses: number })[] {
  const context = contextOf(sheet);
  return EFFECTS.flatMap(e => e.toggle && e.when(context) ? [{ ...e, uses: e.toggle.uses(sheet) }] : []);
}

/** Everything that applies to this character right now; `on` holds the switched-on ids. */
export function attackEffects(sheet: Sheet | undefined, on: ReadonlySet<string> = new Set()) {
  const total = { attack: 0, damage: 0, minDie: 1, resist: [] as DamageKind[], offence: [] as string[], defence: [] as string[], damageType: undefined as DamageKind | undefined };
  if (!sheet) return total;
  const context = contextOf(sheet);
  total.damageType = weaponType(sheet);
  for (const effect of EFFECTS) {
    if (effect.toggle && !on.has(effect.id) || !effect.when(context)) continue;
    const damage = typeof effect.damage === "function" ? effect.damage(context) : effect.damage ?? 0;
    total.attack += effect.attack ?? 0;
    total.damage += damage;
    total.minDie = Math.max(total.minDie, effect.minDie ?? 1);
    if (effect.attack || damage || effect.minDie) total.offence.push(effect.name);
    if (effect.resist) { total.resist.push(...effect.resist); total.defence.push(effect.name); }
  }
  return total;
}
