/** Numbers that follow from a sheet. Nothing here is stored, so nothing here can be forged or go stale. */
import {
  ABILITY_IDS, ABILITY_NAMES, CASTING_ABILITY, CLASS_NAMES, COMBAT_SPELLS, SKILLS, SKILL_IDS, abilityMod, attackMod, initiativeMod, proficiencyBonus, saveMod, signed, skillMod,
  type AbilityId, type Build, type ClassId, type HeroList, type Sheet, type StatBlock,
} from "../../../protocol/src/index.ts";
import { ARMOR, CATALOG, SPECIES, reviewedCastingSubclass, subclassFor, type ClassTable, type TraitRef, type WeaponRef } from "./catalog.ts";

import {ARTIFICER_SUBCLASS_TRAINING,ARTIFICER_EXTRA_ATTACK_SUBCLASSES} from "./artificer.ts";
import {superiorityDice,psionicDice,zealotHealingDice} from "./reviewed-martials.ts";
import {reviewedSubclassPassives} from "./reviewed-subclasses.ts";
import { magicInitiateGrants, touchedFeatGrants } from "./feat-mechanics.ts";
import { classHistoryOf, classLevelsOf, classLevelOf, subclassOf, classListOf } from "./class-levels.ts";
export { classHistoryOf, classLevelsOf, classLevelOf, subclassOf, classListOf } from "./class-levels.ts";

export const listOf = (sheet: Sheet, list: HeroList): readonly string[] => sheet.hero?.lists[list] ?? [];
export const classOf = (sheet: Sheet): ClassTable | undefined => sheet.classId ? CATALOG.classes[sheet.classId] : undefined;
/** RAW 2024 entry packages omit starting armor/weapon proficiencies not explicitly granted by the class. */
const MULTICLASS_TRAINING: Record<ClassId, readonly string[]> = {
  artificer: ["light-armor", "medium-armor", "shields"], "blood-hunter": ["simple-weapons", "martial-weapons", "light-armor", "medium-armor", "shields"],
  barbarian: ["martial-weapons", "shields"], bard: ["light-armor"], cleric: ["light-armor", "medium-armor", "shields"],
  druid: ["light-armor", "shields"], fighter: ["martial-weapons", "light-armor", "medium-armor", "shields"],
  monk: [], paladin: ["martial-weapons", "light-armor", "medium-armor", "shields"],
  ranger: ["martial-weapons", "light-armor", "medium-armor", "shields"], rogue: ["light-armor"],
  sorcerer: [], warlock: ["light-armor"], wizard: [],
};
export function trainingOf(sheet: Sheet, entering?: ClassId): readonly string[] {
  const known = new Set(Object.keys(classLevelsOf(sheet)) as ClassId[]);
  if (entering) known.add(entering);
  const training = new Set<string>(sheet.classId ? CATALOG.classes[sheet.classId].training : []);
  for (const id of known) if (id !== sheet.classId) for (const item of MULTICLASS_TRAINING[id]) training.add(item);
  if(classLevelOf(sheet,"artificer")>=3)for(const item of ARTIFICER_SUBCLASS_TRAINING[subclassOf(sheet,"artificer")]??[])training.add(item);
  const cleric=subclassOf(sheet,"cleric"), bard=subclassOf(sheet,"bard");
  if(classLevelOf(sheet,"cleric")>=3){
    if(["hb-s-cleric-forge","hb-s-cleric-tempest","hb-s-cleric-twilight","hb-s-cleric-nature","hb-s-cleric-order"].includes(cleric))training.add("heavy-armor");
    if(["hb-s-cleric-tempest","hb-s-cleric-twilight","hb-s-cleric-death"].includes(cleric))training.add("martial-weapons");
  }
  if(classLevelOf(sheet,"bard")>=3&&bard==="hb-s-bard-valor"){training.add("medium-armor");training.add("shields");training.add("martial-weapons");}
  if(classLevelOf(sheet,"bard")>=3&&bard==="hb-s-bard-swords"){training.add("medium-armor");training.add("scimitars");}
  if(classLevelOf(sheet,"warlock")>=3&&subclassOf(sheet,"warlock")==="hb-s-warlock-hexblade"){training.add("medium-armor");training.add("shields");training.add("martial-weapons");}
  const options = listOf(sheet, "options");
  if (options.includes("divine-order:protector")) { training.add("martial-weapons"); training.add("heavy-armor"); }
  if (options.includes("primal-order:warden")) { training.add("martial-weapons"); training.add("medium-armor"); }
  return [...training];
}
export const usesWeapon = (training: readonly string[], w: WeaponRef) => training.includes(w.martial ? "martial-weapons" : "simple-weapons") || training.includes(`${w.id}s`) || (w.martial&&w.ranged&&training.includes("martial-ranged-weapons"));

const HALF_CASTERS = ["artificer", "paladin", "ranger"] as const;
export type ClassCastingProgression = Readonly<{
  ability: AbilityId; factor: "full"|"half"|"third"|"pact";
  prepared: readonly number[]; cantrips: readonly number[]; slots: readonly (readonly number[])[];
  spellList: ClassId; fixedCantrip?: string;
}>;
const THIRD_PREPARED = [0,0,3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13];
/** The single-class third-caster table advances on class levels 3, 4, 7, 10, 13, 16 and 19. */
const THIRD_SLOTS = Array.from({length:20},(_,i)=>i<2?[]:CATALOG.classes.wizard.slots[Math.ceil((i+1)/3)-1]!);
export function castingProgressionForClass(sheet: Sheet, id: ClassId): ClassCastingProgression | undefined {
  const level=classLevelOf(sheet,id);
  if(!level)return;
  if(level>=3&&id==="monk"&&subclassOf(sheet,id)==="hb-s-monk-mystic-arts")return {
    ability:"wis",factor:"third",prepared:THIRD_PREPARED,slots:THIRD_SLOTS,spellList:"sorcerer",
    cantrips:Array.from({length:20},(_,i)=>i<2?0:i<9?2:3),
  };
  if(level>=3&&reviewedCastingSubclass(id,subclassOf(sheet,id)))return {
    ability:"int",factor:"third",prepared:THIRD_PREPARED,slots:THIRD_SLOTS,spellList:"wizard",
    cantrips:Array.from({length:20},(_,i)=>i<2?0:(i<9?2:3)+Number(id==="rogue")),
    ...(id==="rogue"?{fixedCantrip:"mage-hand"}:{}),
  };
  const ability=CASTING_ABILITY[id],table=CATALOG.classes[id];
  return ability?{ability,factor:id==="warlock"?"pact":(HALF_CASTERS as readonly string[]).includes(id)?"half":"full",prepared:table.prepared,cantrips:table.cantrips,slots:table.slots,spellList:id}:undefined;
}
export const castingAbilityForClass = (sheet: Sheet, id: ClassId): AbilityId | undefined => castingProgressionForClass(sheet,id)?.ability;
export const classSlotsOf = (sheet: Sheet, id: ClassId): readonly number[] => castingProgressionForClass(sheet,id)?.slots[classLevelOf(sheet,id)-1]??[];
/** Single Spellcasting class uses its own table (also if other class has Pact Magic).
 * Multiclass Spellcasting: add full levels, ceil each half, floor each third; Pact Magic is separate. */
export function slotsOf(sheet: Sheet): readonly number[] {
  const levels=classLevelsOf(sheet);
  const normal=(Object.keys(levels) as ClassId[]).flatMap(id=>{
    const progression=castingProgressionForClass(sheet,id);
    return progression&&progression.factor!=="pact"?[{id,progression}]:[];
  });
  if(normal.length===1)return classSlotsOf(sheet,normal[0]!.id);
  const casterLevel=normal.reduce((sum,{id,progression})=>{
    const level=levels[id]!;
    return sum+(progression.factor==="half"?Math.ceil(level/2):progression.factor==="third"?Math.floor(level/3):level);
  },0);
  return CATALOG.classes.wizard.slots[casterLevel-1]??[];
}
export const pactSlotsOf = (sheet: Sheet): readonly number[] => classSlotsOf(sheet, "warlock");
/** Highest slot usable; not a permission to learn a spell above the individual class limit. */
export const topSlot = (sheet: Sheet): number => Math.max(
  ...slotsOf(sheet).map((count, i) => count ? i + 1 : 0),
  ...pactSlotsOf(sheet).map((count, i) => count ? i + 1 : 0), 0);
const isSubclass = (sheet: Sheet, id: string) => Object.keys(classLevelsOf(sheet)).some(cls => subclassOf(sheet, cls as ClassId) === id);

export function traitsOf(sheet: Sheet): readonly TraitRef[] {
  const species = SPECIES.get(sheet.hero?.species ?? "");
  const lineage = species?.lineages.find(l => l.id === sheet.hero?.lineage);
  return [...species?.traits ?? [], ...lineage?.traits ?? []].filter(t => t.level <= sheet.level);
}

/** Fixed hit points per level (half the die plus one), the same average the combat form already used. */
export function maxHp(sheet: Sheet): number {
  const history = classHistoryOf(sheet), con = abilityMod(sheet.abilities.con);
  const dice = history.length ? history.map(id => CATALOG.classes[id].hitDie) : Array<number>(sheet.level).fill(8);
  const dwarf = traitsOf(sheet).some(t => t.id === "dwarven-toughness") ? sheet.level : 0;
  const draconic = subclassOf(sheet, "sorcerer") === "draconic-sorcery" && classLevelOf(sheet, "sorcerer") >= 3 ? classLevelOf(sheet, "sorcerer") : 0;
  const tough = listOf(sheet, "feats").includes("tough") ? 2 * sheet.level : 0;
  return dice.reduce((sum, die, i) => sum + Math.max(1, (i === 0 ? die : die / 2 + 1) + con), 0) + dwarf + draconic + tough;
}

/** Always-prepared spells attached to one class, not a character's species or unrelated feat. */
export function alwaysPreparedForClass(sheet: Sheet, classId: ClassId): string[] {
  const level = classLevelOf(sheet, classId), found: string[] = [];
  if (!level) return found;
  const subclass = subclassFor(classId, subclassOf(sheet, classId));
  if (subclass) for (const [from, ids] of Object.entries(subclass.always)) if (Number(from) <= level) found.push(...ids);
  const granted: [ClassId, number, string][] = [
    ["artificer",1,"mending"], ["druid", 1, "speak-with-animals"], ["ranger", 1, "hunters-mark"], ["paladin", 2, "divine-smite"], ["paladin", 5, "find-steed"],
    ["warlock", 9, "contact-other-plane"], ["bard", 20, "power-word-heal"], ["bard", 20, "power-word-kill"],
  ];
  for (const [owner, from, id] of granted) if (owner === classId && level >= from) found.push(id);
  for (const option of listOf(sheet, "options")) {
    if (classId === "wizard" && /^(mastered|signature):/.test(option)) found.push(option.slice(option.indexOf(":") + 1));
    if (classId === "bard" && option.startsWith("lore-discovery:")) found.push(option.slice("lore-discovery:".length));
  }
  return [...new Set(found)];
}
export function alwaysPrepared(sheet: Sheet): string[] {
  return [...new Set([...Object.keys(classLevelsOf(sheet)).flatMap(id => alwaysPreparedForClass(sheet, id as ClassId)), ...traitSpells(sheet), ...touchedFeatGrants(sheet).map(g=>g.spellId)])];
}
/** Classes that grant the ability to cast this spell; a spell can legitimately have more than one source. */
export function spellCastingClasses(sheet: Sheet, spellId: string): ClassId[] {
  return (Object.keys(classLevelsOf(sheet)) as ClassId[]).filter(id => !!castingAbilityForClass(sheet,id)
    && (["spells", "cantrips", "arcanum"].some(list => classListOf(sheet, id, list as HeroList).includes(spellId)) || alwaysPreparedForClass(sheet, id).includes(spellId)));
}
export function spellcastingAbilityFor(sheet: Sheet, spellId: string, id?: ClassId): AbilityId | undefined {
  const classes = spellCastingClasses(sheet, spellId);
  if (id) return classes.includes(id) ? castingAbilityForClass(sheet,id) : undefined;
  if (classes.length) return castingAbilityForClass(sheet,classes[0]!);
  const options = listOf(sheet, "options");
  const featGrant = [...magicInitiateGrants(sheet),...touchedFeatGrants(sheet)].find(g => g.spellId === spellId);
  if (featGrant) return featGrant.ability;
  const ability = options.find(o => traitSpells(sheet).includes(spellId) && o.startsWith("species-casting:"))?.split(":")[1];
  return ABILITY_IDS.find(a => a === ability);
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
  const wood = traitsOf(sheet).some(t => t.id === "wood-elf-speed-increase");
  const heavy = listOf(sheet, "gear").some(id => ARMOR.get(id)?.kind === "heavy");
  const armored = listOf(sheet, "gear").some(id => ARMOR.has(id));
  const monk = classLevelOf(sheet, "monk"), barbarian = classLevelOf(sheet, "barbarian"), ranger = classLevelOf(sheet, "ranger");
  const bonus = (monk && !armored ? Number(CATALOG.classes.monk.resources.unarmored_movement_bonus![monk - 1]) : 0)
    + (barbarian >= 5 && !heavy ? 10 : 0) + (ranger >= 6 && !heavy ? 10 : 0);
  const passive=Object.entries(classLevelsOf(sheet)).reduce((sum,[id,n])=>sum+reviewedSubclassPassives(subclassOf(sheet,id as ClassId),n,abilityMod(sheet.abilities.wis)).speedFeet,0);
  const blood=classLevelOf(sheet,"blood-hunter")>=10?5:0;
  return passive+blood+(wood ? 35 : SPECIES.get(sheet.hero?.species ?? "")?.speed ?? 30) + bonus + (listOf(sheet,"feats").includes("speedy")?10:0);
}

export function armorClass(sheet: Sheet): number {
  const gear = listOf(sheet, "gear").map(id => ARMOR.get(id)).filter(a => a !== undefined);
  const shield = gear.some(a => a.kind === "shield") ? 2 : 0, worn = gear.filter(a => a.kind !== "shield");
  const mod = (a: AbilityId) => abilityMod(sheet.abilities[a]), defense = (listOf(sheet, "styles").includes("defense") || listOf(sheet, "feats").includes("defense")) ? 1 : 0;
  const forge=classLevelOf(sheet,"cleric")>=6&&subclassOf(sheet,"cleric")==="hb-s-cleric-forge";
  const armored = worn.map(a => a.base + Math.min(a.dex, mod("dex")) + defense + shield + Number(forge&&a.kind==="heavy"));
  if (armored.length) return Math.max(...armored);
  const bare = [10 + mod("dex") + shield];
  const defenseClass = classHistoryOf(sheet).find(id => id === "barbarian" || id === "monk");
  if (defenseClass === "barbarian") bare.push(10 + mod("dex") + mod("con") + shield);
  if (defenseClass === "monk" && !shield) bare.push(10 + mod("dex") + mod("wis"));
  if (classLevelOf(sheet,"bard")>=3&&subclassOf(sheet,"bard")==="hb-s-bard-college-of-dance"&&!shield)bare.push(10+mod("dex")+mod("cha"));
  if(classLevelOf(sheet,"paladin")>=3&&subclassOf(sheet,"paladin")==="hb-s-paladin-oath-of-the-noble-genies")bare.push(10+mod("dex")+mod("cha")+shield);
  if (isSubclass(sheet, "draconic-sorcery")) bare.push(10 + mod("dex") + mod("cha") + shield);
  return Math.max(...bare);
}

export const attacksPerAction = (sheet: Sheet): number => {
  const fighter = classLevelOf(sheet, "fighter");
  const art=classLevelOf(sheet,"artificer")>=5&&ARTIFICER_EXTRA_ATTACK_SUBCLASSES.has(subclassOf(sheet,"artificer"));
  return Math.max(art?2:1,(classLevelOf(sheet,"bard")>=6&&["hb-s-bard-valor","hb-s-bard-swords"].includes(subclassOf(sheet,"bard"))||classLevelOf(sheet,"wizard")>=6&&subclassOf(sheet,"wizard")==="hb-s-wizard-bladesinger")?2:1,1 + Number(fighter >= 5) + Number(fighter >= 11) + Number(fighter >= 20),
    (["barbarian", "monk", "paladin", "ranger", "blood-hunter"] as const).some(id => classLevelOf(sheet, id) >= 5) ? 2 : 1);
};

const RESOURCES: Readonly<Record<string, readonly [label: string, show?: (v: number | string) => string]>> = {
  artificer_plans:["Projetos de itens mágicos"], artificer_items:["Itens replicados"], artificer_attunements:["Limite de sintonização (conferir com mestre)"],
  hemocraft_die:["Dado de Hemocraft",v=>`d${v}`], blood_curses_known:["Maldições conhecidas"], blood_maledict_uses:["Usos de maldição"], crimson_rites_known:["Ritos carmesins"],
  rage_count: ["Fúrias"], rage_damage_bonus: ["Bônus de dano da Fúria", v => `+${v}`], weapon_mastery: ["Maestrias com armas"],
  bardic_inspiration_die: ["Dado de Inspiração", v => `d${v}`], channel_divinity_charges: ["Usos de Canalizar Divindade"],
  wild_shape_uses: ["Usos de Forma Selvagem"], second_wind_uses: ["Usos de Retomar o Fôlego"], martial_arts_die: ["Dado marcial", v => `d${v}`],
  focus_points: ["Pontos de Foco"], favored_enemies: ["Marca do Caçador grátis"], sneak_attack: ["Ataque Furtivo"],
  sorcery_points: ["Pontos de Feitiçaria"], eldritch_invocations: ["Invocações Místicas"],
};
/** Class counters with a Portuguese label, already formatted. */
export function resourcesOf(sheet: Sheet): [label: string, value: string][] {
  const levels = classLevelsOf(sheet), found: [string, string][] = [];
  const multi = Object.keys(levels).length > 1;
  for (const [id, level] of Object.entries(levels) as [ClassId, number][]) {
    for (const [key, column] of Object.entries(CATALOG.classes[id].resources)) {
      const value = column[level - 1], known = RESOURCES[key];
      if (known && value) found.push([multi ? `${known[0]} (${CLASS_NAMES[id]})` : known[0], known[1]?.(value) ?? String(value)]);
    }
    const sub=subclassOf(sheet,id);
    if(sub==="hb-s-fighter-battle-master"&&level>=3){const d=superiorityDice(level);found.push(["Dados de superioridade (capacidade máxima)",`${d.count}d${d.faces}`]);}
    if((sub==="hb-s-fighter-psi-warrior"||sub==="hb-s-rogue-soulknife")&&level>=3){const d=psionicDice(level);found.push([`Dados de energia psiônica (${CLASS_NAMES[id]})`,`${d.count}d${d.faces}`]);}
    if(sub==="hb-s-barbarian-zealot"&&level>=3)found.push(["Reserva de cura do Fanático (capacidade máxima)",`${zealotHealingDice(level)}d12`]);
    if(sub==="hb-s-fighter-sorrow-knight"&&level>=3)found.push(["Dados de desespero (controle manual)",level>=15?"5d12":level>=10?"4d10":"3d8"]);
    if(sub==="hb-s-fighter-arcane-archer"&&level>=3)found.push(["Disparos arcanos (controle manual)",`${Math.max(1,abilityMod(sheet.abilities.int))}d${level>=18?12:level>=15?10:level>=10?8:6}`]);
    if (id === "paladin") found.push(["Reserva de Cura pelas Mãos", `${level * 5} PV`]);
  }
  return found;
}

/** Every number worth showing in a before and after, in reading order. */
export function figures(sheet: Sheet): Map<string, string> {
  const found = new Map<string, string>(), bonus = proficiencyBonus(sheet.level);
  const put = (label: string, value: string | number) => found.set(label, String(value));
  put("PV máximos", maxHp(sheet)); put("Bônus de proficiência", signed(bonus));
  if (listOf(sheet, "gear").length) put("Classe de Armadura", armorClass(sheet));
  put("Iniciativa", signed(initiativeMod(sheet)));
  put("Deslocamento", `${(speedFeet(sheet) * 0.3).toLocaleString("pt-BR")} m`);
  for (const a of ABILITY_IDS) put(ABILITY_NAMES[a], `${sheet.abilities[a]} (${signed(abilityMod(sheet.abilities[a]))})`);
  put("Ataques por ação", attacksPerAction(sheet));
  for (const attack of sheet.attacks) put(`Ataque: ${attack.name}`, signed(attackMod(sheet, attack)));
  const levels = classLevelsOf(sheet), multi = Object.keys(levels).length > 1;
  for (const [id, level] of Object.entries(levels) as [ClassId, number][]) {
    const table = castingProgressionForClass(sheet,id);
    if (!table) continue;
    const casting = table.ability;
    const mod = abilityMod(sheet.abilities[casting]) + bonus, suffix = multi ? ` (${CLASS_NAMES[id]})` : "";
    put(`CD das magias${suffix}`, 8 + mod); put(`Ataque mágico${suffix}`, signed(mod));
    if (table.cantrips[level - 1]) put(`Truques${suffix}`, table.cantrips[level - 1]!);
    put(`Magias preparadas${suffix}`, table.prepared[level - 1]!);
  }
  slotsOf(sheet).forEach((count, i) => { if (count) put(`Espaços de nível ${i + 1}`, count); });
  pactSlotsOf(sheet).forEach((count, i) => { if (count) put(`Espaços de Pacto de nível ${i + 1}`, count); });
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
  const casting = castingAbilityForClass(sheet,sheet.classId);
  const build: Build = { classId: sheet.classId, level: sheet.level, casting: casting ? clamp(abilityMod(sheet.abilities[casting]), -5, 10) : 0 };
  if (!sheet.hero) return build;
  const spellcasting: Record<string, number> = {};
  for (const id of [...COMBAT_SPELLS.map(s => s.id), "shield"]) {
    const ability = spellcastingAbilityFor(sheet, id);
    if (ability) spellcasting[id] = clamp(abilityMod(sheet.abilities[ability]), -5, 10);
  }
  const slotCount = [...slotsOf(sheet), ...pactSlotsOf(sheet)].reduce((sum, value) => sum + value, 0);
  return { ...build, spellcasting, slotCount, classLevels: classLevelsOf(sheet), slotPools: { normal: slotsOf(sheet), pact: pactSlotsOf(sheet) } };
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
