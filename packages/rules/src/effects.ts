/**
 * Automatic effects of styles and class features on attacks.
 * To add another one, add an entry to EFFECTS: the server applies whatever it declares.
 * Feats written by a table are plain text and never appear here.
 */
import { proficiencyBonus, type DamageKind, type Sheet } from "../../protocol/src/index.ts";
import { ARMOR, CATALOG, WEAPONS } from "./progression/catalog.ts";
import { WEAPON_NAMES } from "./progression/gear-pt.ts";
import { listOf } from "./progression/derive.ts";
import { classLevelOf } from "./progression/class-levels.ts";
import { featIsOwned, featModifiers, hasGreatWeaponMaster } from "./progression/feat-mechanics.ts";
import {reviewedSubclassPassives} from "./progression/reviewed-subclasses.ts";
import {superiorityDice} from "./progression/reviewed-martials.ts";
import {classLevelsOf,subclassOf} from "./progression/class-levels.ts";
import type { Resolved } from "./dice/roller.ts";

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
   * bonus action and stays on, unless instant. Instant effects have their own activation rules.
   */
  toggle?: { uses: (sheet: Sheet) => number; instant?: boolean; mode?: "heal" | "manual-die"; die?: (sheet: Sheet) => number; shortRest?: "all" | "one" };
};

export const EFFECTS: readonly Effect[] = [
  { id: "archery", name: "Arquearia", attack: 2, when: c => c.style("archery") && c.ranged },
  { id: "dueling", name: "Duelismo", damage: 2, when: c => c.style("dueling") && c.melee && !c.twoHanded },
  { id: "great-weapon-fighting", name: "Armas Grandes", minDie: 3, when: c => c.style("great-weapon-fighting") && c.melee && c.twoHanded },
  {
    id: "rage", name: "Fúria", resist: ["bludgeoning", "piercing", "slashing"],
    damage: c => c.strength ? Number(CATALOG.classes.barbarian.resources.rage_damage_bonus?.[classLevelOf(c.sheet, "barbarian") - 1] ?? 0) : 0,
    when: c => classLevelOf(c.sheet, "barbarian") >= 1 && !listOf(c.sheet, "gear").some(id => ARMOR.get(id)?.kind === "heavy"),
    toggle: { uses: sheet => Number(CATALOG.classes.barbarian.resources.rage_count?.[classLevelOf(sheet, "barbarian") - 1] ?? 0), shortRest: "one" },
  },
  {
    id: "action-surge", name: "Surto de Ação", when: c => classLevelOf(c.sheet, "fighter") >= 2,
    toggle: { uses: sheet => classLevelOf(sheet, "fighter") >= 17 ? 2 : 1, instant: true, shortRest: "all" },
  },
  {
    id: "second-wind", name: "Retomar o Fôlego", when: c => classLevelOf(c.sheet, "fighter") >= 1,
    toggle: { uses: sheet => Number(CATALOG.classes.fighter.resources.second_wind_uses?.[classLevelOf(sheet,"fighter")-1] ?? 0), instant: true, mode: "heal", shortRest: "one" },
  },
  {
    id: "superiority-die", name: "Dado de superioridade (resolver manobra)", 
    when: c => classLevelOf(c.sheet,"fighter") >= 3 && subclassOf(c.sheet,"fighter") === "hb-s-fighter-battle-master",
    toggle: { uses: sheet => superiorityDice(classLevelOf(sheet,"fighter")).count, die: sheet => superiorityDice(classLevelOf(sheet,"fighter")).faces, instant: true, mode: "manual-die", shortRest: "all" },
  },
];

function contextOf(sheet: Sheet): AttackContext {
  const main = sheet.attacks[0], found = CATALOG.weapons.find(w => WEAPON_NAMES[w.id] === main?.name), weapon = found && WEAPONS.get(found.id);
  const style = (id: string) => featIsOwned(sheet, id);
  const shield = listOf(sheet, "gear").some(id => ARMOR.get(id)?.kind === "shield");
  // A versatile weapon is held in both hands only by someone without a shield who fights that way.
  const twoHanded = !!weapon && (weapon.properties.includes("two-handed") || weapon.properties.includes("versatile") && !shield && style("great-weapon-fighting"));
  return { sheet, style, twoHanded, melee: !!weapon && !weapon.ranged, ranged: !!weapon?.ranged, strength: main?.ability === "str" };
}

const DAMAGE_BY_WEAPON: Record<"bludgeoning" | "piercing", string> = {
  bludgeoning: "club greatclub light-hammer mace quarterstaff sling flail maul warhammer",
  piercing: "dagger javelin spear dart light-crossbow shortbow lance morningstar pike rapier shortsword trident war-pick blowgun hand-crossbow heavy-crossbow longbow musket pistol",
};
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
  const total = { attack: 0, damage: 0, minDie: 1, resist: [] as DamageKind[], immune: [] as DamageKind[], offence: [] as string[], defence: [] as string[],
    damageType: undefined as DamageKind | undefined, savageAttacker: false, ignoreResistance: [] as DamageKind[], naturalTwentyDamage: 0 };
  if (!sheet) return total;
  const context = contextOf(sheet);
  total.damageType = weaponType(sheet);
  for(const [id,n] of Object.entries(classLevelsOf(sheet))){
    const subclass=subclassOf(sheet,id as import("../../protocol/src/index.ts").ClassId),passive=reviewedSubclassPassives(subclass,n,Math.floor((sheet.abilities.wis-10)/2),listOf(sheet,"options"));
    if(passive.immunity.length){total.immune.push(...passive.immunity);total.defence.push("Imunidade da subclasse");}
    if(passive.resistance.length){total.resist.push(...passive.resistance);total.defence.push("Resistência da subclasse");}
  }
  const mods = featModifiers(sheet);
  total.savageAttacker = !!total.damageType && mods.savageAttacker;
  total.ignoreResistance = [...mods.ignoreResistance];
  total.naturalTwentyDamage = mods.naturalTwentyDamage;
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

/** Adjust only kept dice (never the ability or other flat modifier). The caller
 * can choose the better of two damage rolls without double-counting the modifier. */
export function weaponDamageTotal(roll: Resolved, minDie = 1): number {
  return roll.modifier + roll.dice.reduce((sum, die) => sum + die.kept.reduce((kept, i) => kept + Math.max(minDie, die.values[i]!), 0), 0);
}

/** 2024 heavy-weapon feat: only a recognized Heavy weapon during the actor's Attack action.
 * The ability is not applied to reactions, spell attacks or an arbitrary manually typed weapon. */
export function heavyWeaponDamageBonus(sheet: Sheet | undefined, ownAttackAction: boolean): number {
  if (!sheet || !ownAttackAction || !hasGreatWeaponMaster(sheet)) return 0;
  const weapon=CATALOG.weapons.find(w=>WEAPON_NAMES[w.id]===sheet.attacks[0]?.name);
  return weapon?.properties.includes("heavy") ? proficiencyBonus(sheet.level) : 0;
}
