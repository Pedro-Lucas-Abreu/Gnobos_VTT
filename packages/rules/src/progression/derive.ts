/** Numbers that follow from a sheet. Nothing here is stored, so nothing here can be forged or go stale. */
import {
  ABILITY_IDS, ABILITY_NAMES, CASTING_ABILITY, SKILLS, SKILL_IDS, abilityMod, attackMod, initiativeMod, proficiencyBonus, saveMod, signed, skillMod,
  type AbilityId, type Build, type HeroList, type Sheet, type StatBlock,
} from "../../../protocol/src/index.ts";
import { ARMOR, CATALOG, SPECIES, type ClassTable, type TraitRef } from "./catalog.ts";

export const listOf = (sheet: Sheet, list: HeroList): readonly string[] => sheet.hero?.lists[list] ?? [];
export const classOf = (sheet: Sheet): ClassTable | undefined => sheet.classId ? CATALOG.classes[sheet.classId] : undefined;
export const slotsOf = (sheet: Sheet): readonly number[] => classOf(sheet)?.slots[sheet.level - 1] ?? [];
/** Highest spell level the character has slots for. */
export const topSlot = (sheet: Sheet): number => slotsOf(sheet).reduce((top, count, i) => count ? i + 1 : top, 0);
const isSubclass = (sheet: Sheet, id: string) => sheet.hero?.subclass === id;

export function traitsOf(sheet: Sheet): readonly TraitRef[] {
  const species = SPECIES.get(sheet.hero?.species ?? "");
  const lineage = species?.lineages.find(l => l.id === sheet.hero?.lineage);
  return [...species?.traits ?? [], ...lineage?.traits ?? []].filter(t => t.level <= sheet.level);
}

/** Fixed hit points per level (half the die plus one), the same average the combat form already used. */
export function maxHp(sheet: Sheet): number {
  const die = classOf(sheet)?.hitDie ?? 8, con = abilityMod(sheet.abilities.con);
  const perLevel = (traitsOf(sheet).some(t => t.id === "dwarven-toughness") ? 1 : 0) + (isSubclass(sheet, "draconic-sorcery") && sheet.level >= 3 ? 1 : 0);
  // A level never gives less than one hit point.
  return Math.max(1, die + con) + (sheet.level - 1) * Math.max(1, die / 2 + 1 + con) + perLevel * sheet.level;
}

/** Spells the character always has, which do not count against the limit. */
export function alwaysPrepared(sheet: Sheet): string[] {
  const { classId, level } = sheet, table = classOf(sheet), found: string[] = [];
  if (table && isSubclass(sheet, table.subclass.id))
    for (const [from, ids] of Object.entries(table.subclass.always)) if (Number(from) <= level) found.push(...ids);
  const granted: [string, number, string][] = [
    ["druid", 1, "speak-with-animals"], ["ranger", 1, "hunters-mark"], ["paladin", 2, "divine-smite"], ["paladin", 5, "find-steed"],
    ["warlock", 9, "contact-other-plane"], ["bard", 20, "power-word-heal"], ["bard", 20, "power-word-kill"],
  ];
  for (const [owner, from, id] of granted) if (owner === classId && level >= from) found.push(id);
  for (const option of listOf(sheet, "options")) if (/^(mastered|signature):/.test(option)) found.push(option.slice(option.indexOf(":") + 1));
  return [...new Set([...found, ...traitSpells(sheet)])];
}
/** Cantrips and spells named by species traits. */
export function traitSpells(sheet: Sheet): string[] {
  const found: string[] = [];
  for (const { id } of traitsOf(sheet)) {
    if (id.startsWith("lineage-spell-")) found.push(id.slice("lineage-spell-".length));
    if (id === "high-elf-cantrip-versatility" || id === "gnomish-lineage-rock-gnome") found.push("prestidigitation");
    if (id === "wood-elf-speed-increase") found.push("druidcraft");
    if (id === "gnomish-lineage-forest-gnome") found.push("speak-with-animals");
    if (id === "otherworldly-presence") found.push("thaumaturgy");
  }
  return found;
}

export function speedFeet(sheet: Sheet): number {
  const { classId, level } = sheet, wood = traitsOf(sheet).some(t => t.id === "wood-elf-speed-increase");
  const heavy = listOf(sheet, "gear").some(id => ARMOR.get(id)?.kind === "heavy");
  const armored = listOf(sheet, "gear").some(id => ARMOR.has(id));
  const bonus = classId === "monk" && !armored ? Number(classOf(sheet)!.resources.unarmored_movement_bonus![level - 1])
    : (classId === "barbarian" && level >= 5 || classId === "ranger" && level >= 6) && !heavy ? 10 : 0;
  return (wood ? 35 : SPECIES.get(sheet.hero?.species ?? "")?.speed ?? 30) + bonus;
}

export function armorClass(sheet: Sheet): number {
  const gear = listOf(sheet, "gear").map(id => ARMOR.get(id)).filter(a => a !== undefined);
  const shield = gear.some(a => a.kind === "shield") ? 2 : 0, worn = gear.filter(a => a.kind !== "shield");
  const mod = (a: AbilityId) => abilityMod(sheet.abilities[a]), defense = listOf(sheet, "styles").includes("defense") ? 1 : 0;
  const armored = worn.map(a => a.base + Math.min(a.dex, mod("dex")) + defense + shield);
  if (armored.length) return Math.max(...armored);
  const bare = [10 + mod("dex") + shield];
  if (sheet.classId === "barbarian") bare.push(10 + mod("dex") + mod("con") + shield);
  if (sheet.classId === "monk" && !shield) bare.push(10 + mod("dex") + mod("wis"));
  if (isSubclass(sheet, "draconic-sorcery")) bare.push(10 + mod("dex") + mod("cha") + shield);
  return Math.max(...bare);
}

export const attacksPerAction = ({ classId, level }: Sheet): number =>
  classId === "fighter" ? 1 + Number(level >= 5) + Number(level >= 11) + Number(level >= 20)
    : ["barbarian", "monk", "paladin", "ranger"].includes(classId) && level >= 5 ? 2 : 1;

const RESOURCES: Readonly<Record<string, readonly [label: string, show?: (v: number | string) => string]>> = {
  rage_count: ["Fúrias"], rage_damage_bonus: ["Bônus de dano da Fúria", v => `+${v}`], weapon_mastery: ["Maestrias com armas"],
  bardic_inspiration_die: ["Dado de Inspiração", v => `d${v}`], channel_divinity_charges: ["Usos de Canalizar Divindade"],
  wild_shape_uses: ["Usos de Forma Selvagem"], second_wind_uses: ["Usos de Retomar o Fôlego"], martial_arts_die: ["Dado marcial", v => `d${v}`],
  focus_points: ["Pontos de Foco"], favored_enemies: ["Marca do Caçador grátis"], sneak_attack: ["Ataque Furtivo"],
  sorcery_points: ["Pontos de Feitiçaria"], eldritch_invocations: ["Invocações Místicas"],
};
/** Class counters with a Portuguese label, already formatted. */
export function resourcesOf(sheet: Sheet): [label: string, value: string][] {
  const table = classOf(sheet), found: [string, string][] = [];
  for (const [key, column] of Object.entries(table?.resources ?? {})) {
    const value = column[sheet.level - 1], known = RESOURCES[key];
    if (known && value) found.push([known[0], known[1]?.(value) ?? String(value)]);
  }
  if (sheet.classId === "paladin") found.push(["Reserva de Cura pelas Mãos", `${sheet.level * 5} PV`]);
  return found;
}

/** Every number worth showing in a before and after, in reading order. */
export function figures(sheet: Sheet): Map<string, string> {
  const found = new Map<string, string>(), table = classOf(sheet), bonus = proficiencyBonus(sheet.level);
  const put = (label: string, value: string | number) => found.set(label, String(value));
  put("PV máximos", maxHp(sheet)); put("Bônus de proficiência", signed(bonus));
  if (listOf(sheet, "gear").length) put("Classe de Armadura", armorClass(sheet));
  put("Iniciativa", signed(initiativeMod(sheet)));
  put("Deslocamento", `${(speedFeet(sheet) * 0.3).toLocaleString("pt-BR")} m`);
  for (const a of ABILITY_IDS) put(ABILITY_NAMES[a], `${sheet.abilities[a]} (${signed(abilityMod(sheet.abilities[a]))})`);
  put("Ataques por ação", attacksPerAction(sheet));
  for (const attack of sheet.attacks) put(`Ataque: ${attack.name}`, signed(attackMod(sheet, attack)));
  const casting = sheet.classId ? CASTING_ABILITY[sheet.classId] : undefined;
  if (casting) {
    const mod = abilityMod(sheet.abilities[casting]) + bonus;
    put("CD das magias", 8 + mod); put("Ataque mágico", signed(mod));
    if (table!.cantrips[sheet.level - 1]) put("Truques", table!.cantrips[sheet.level - 1]!);
    put("Magias preparadas", table!.prepared[sheet.level - 1]!);
    slotsOf(sheet).forEach((count, i) => { if (count) put(`Espaços de nível ${i + 1}`, count); });
  }
  for (const [label, value] of resourcesOf(sheet)) put(label, value);
  for (const a of ABILITY_IDS) put(`Resistência de ${ABILITY_NAMES[a]}`, signed(saveMod(sheet, a)));
  for (const s of SKILL_IDS) put(SKILLS[s][0], signed(skillMod(sheet, s)));
  return found;
}
export type Change = Readonly<{ label: string; from: string; to: string }>;
export function compare(before: Sheet, after: Sheet): Change[] {
  const from = figures(before), to = figures(after);
  return [...new Set([...from.keys(), ...to.keys()])].flatMap(label => {
    const a = from.get(label) ?? "—", b = to.get(label) ?? "—";
    return a === b ? [] : [{ label, from: a, to: b }];
  });
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const damageOf = (sheet: Sheet) => {
  const attack = sheet.attacks[0];
  if (!attack) return;
  const mod = abilityMod(sheet.abilities[attack.ability]) + attack.bonus;
  return attack.damage + (mod ? signed(mod) : "");
};
export function buildOf(sheet: Sheet): Build | undefined {
  if (!sheet.classId) return;
  const casting = CASTING_ABILITY[sheet.classId];
  return { classId: sheet.classId, level: sheet.level, casting: casting ? clamp(abilityMod(sheet.abilities[casting]), -5, 10) : 0 };
}
/** Combat numbers for a character made from scratch. */
export function combatStats(sheet: Sheet, range: number): StatBlock {
  const attack = sheet.attacks[0];
  return {
    hpMax: maxHp(sheet), ac: armorClass(sheet), attack: attack ? attackMod(sheet, attack) : proficiencyBonus(sheet.level) + abilityMod(sheet.abilities.str),
    damage: damageOf(sheet) ?? "1d4", initiative: initiativeMod(sheet), speed: Math.floor(speedFeet(sheet) / 5), range,
  };
}
/** Moves combat numbers along with a level, keeping whatever the player had typed over them. */
export function advanceStats(stats: StatBlock, before: Sheet, after: Sheet): StatBlock {
  const [was, now] = [before.attacks[0], after.attacks[0]];
  const linked = was && now && stats.attack === attackMod(before, was);
  const bonus = proficiencyBonus(after.level) - proficiencyBonus(before.level);
  return {
    ...stats,
    hpMax: clamp(stats.hpMax + maxHp(after) - maxHp(before), 1, 999),
    ac: clamp(stats.ac + armorClass(after) - armorClass(before), 0, 40),
    attack: clamp(linked ? attackMod(after, now) : stats.attack + bonus, -20, 30),
    damage: linked && stats.damage === damageOf(before) ? damageOf(after)! : stats.damage,
    initiative: clamp(stats.initiative + initiativeMod(after) - initiativeMod(before), -20, 20),
    speed: clamp(stats.speed + Math.floor(speedFeet(after) / 5) - Math.floor(speedFeet(before) / 5), 0, 24),
  };
}
