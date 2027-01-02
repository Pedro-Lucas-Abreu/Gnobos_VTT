// D&D character sheet. The client only names the check; the server builds the dice expression
// from the stored sheet, so a modifier cannot be tampered with at roll time.
import { CLASS_IDS, proficiencyBonus, type ClassId } from "./combat.ts";

export const SHEET_GET = "sheet:get", SHEET_SAVE = "sheet:save", SHEET_ROLL = "sheet:roll", SHEET_VIEW = "sheet:view";
/** Sent to the GM only. */
export const SHEET_PARTY = "sheet:party";
/** Choices for the next level, and for a whole new character. The server builds the sheet from them. */
export const SHEET_LEVELUP = "sheet:levelup", SHEET_CREATE = "sheet:create";
export const SHEET_PREPARE = "sheet:prepare", PREPARATION_VIEW = "sheet:preparation";
/** Private, single-consumption permission opened by a successful long rest. */
export type PreparationView = Readonly<{ ticket: string }> | null;
export type RestPreparationPicks = Readonly<{
  prepared?: Readonly<Partial<Record<ClassId, readonly string[]>>>;
  wizardCantrips?: readonly string[];
  artificerCantrips?: readonly string[];
  druidForms?: readonly string[];
}>;
export type PartySheet = Readonly<{ id: string; name: string; sheet: Sheet }>;
export const ABILITY_IDS = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type AbilityId = (typeof ABILITY_IDS)[number];
export const ABILITY_NAMES: Record<AbilityId, string> = { str: "Força", dex: "Destreza", con: "Constituição", int: "Inteligência", wis: "Sabedoria", cha: "Carisma" };

export const SKILLS = {
  acrobatics: ["Acrobacia", "dex"], animalHandling: ["Adestrar Animais", "wis"], arcana: ["Arcanismo", "int"],
  athletics: ["Atletismo", "str"], performance: ["Atuação", "cha"], deception: ["Enganação", "cha"],
  stealth: ["Furtividade", "dex"], history: ["História", "int"], intimidation: ["Intimidação", "cha"],
  insight: ["Intuição", "wis"], investigation: ["Investigação", "int"], medicine: ["Medicina", "wis"],
  nature: ["Natureza", "int"], perception: ["Percepção", "wis"], persuasion: ["Persuasão", "cha"],
  sleightOfHand: ["Prestidigitação", "dex"], religion: ["Religião", "int"], survival: ["Sobrevivência", "wis"],
} as const satisfies Record<string, readonly [string, AbilityId]>;
export type SkillId = keyof typeof SKILLS;
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];

export const CLASS_NAMES: Record<ClassId, string> = {
  artificer: "Artífice", "blood-hunter": "Caçador de Sangue (Blood Hunter)",
  barbarian: "Bárbaro", bard: "Bardo", cleric: "Clérigo", druid: "Druida", fighter: "Guerreiro", monk: "Monge",
  paladin: "Paladino", ranger: "Patrulheiro", rogue: "Ladino", sorcerer: "Feiticeiro", warlock: "Bruxo", wizard: "Mago",
};
export const CLASS_SAVES: Record<ClassId, readonly AbilityId[]> = {
  artificer: ["con", "int"], "blood-hunter": ["dex", "int"],
  barbarian: ["str", "con"], bard: ["dex", "cha"], cleric: ["wis", "cha"], druid: ["int", "wis"],
  fighter: ["str", "con"], monk: ["str", "dex"], paladin: ["wis", "cha"], ranger: ["str", "dex"],
  rogue: ["dex", "int"], sorcerer: ["con", "cha"], warlock: ["wis", "cha"], wizard: ["int", "wis"],
};
export const CASTING_ABILITY: Partial<Record<ClassId, AbilityId>> = {
  artificer: "int", bard: "cha", cleric: "wis", druid: "wis", paladin: "cha", ranger: "wis", sorcerer: "cha", warlock: "cha", wizard: "int",
};

export const MAX_ATTACKS = 6;
export type SheetAttack = Readonly<{ name: string; ability: AbilityId; proficient: boolean; bonus: number; damage: string }>;
/** Things a character gathers over the levels, by SRD id (free text for the entries the catalog lacks). */
export const HERO_LISTS = ["feats", "styles", "options", "masteries", "cantrips", "spells", "book", "extraCantrips", "extraSpells", "arcanum", "metamagic", "invocations", "forms", "languages", "tools", "gear"] as const;
export type HeroList = (typeof HERO_LISTS)[number];
/** Written only by the server, from choices it has checked. */
export type Hero = Readonly<{
  subclass: string; species: string; lineage: string; background: string; size: string;
  lists: Readonly<Partial<Record<HeroList, readonly string[]>>>;
  /** Ordered class taken at each character level; absent for legacy single-class sheets. */
  classHistory?: readonly ClassId[];
  /** Class-specific choices, kept apart even where two classes learn the same spell. */
  classProgress?: Readonly<Partial<Record<ClassId, Readonly<{
    subclass: string; lists: Readonly<Partial<Record<HeroList, readonly string[]>>>;
  }>>>>;
}>;
/** Choice id to the option ids picked for it. */
export type Picks = Readonly<Record<string, readonly string[]>>;

export type Sheet = Readonly<{
  classId: ClassId | ""; level: number;
  abilities: Readonly<Record<AbilityId, number>>;
  saves: readonly AbilityId[];
  /** 1 = proficient, 2 = expertise. */
  skills: Readonly<Partial<Record<SkillId, 1 | 2>>>;
  attacks: readonly SheetAttack[];
  /** Absent in sheets typed by hand or saved before guided level-up existed. */
  hero?: Hero;
}>;

export const CHECK_KINDS = ["ability", "save", "skill", "initiative", "concentration", "attack", "damage", "critical"] as const;
export type CheckKind = (typeof CHECK_KINDS)[number];
/** key is an ability, a skill or an attack index, according to kind. */
export type Check = Readonly<{ kind: CheckKind; key: string }>;

export const emptySheet = (): Sheet => ({ classId: "", level: 1, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saves: [], skills: {}, attacks: [] });
export const abilityMod = (score: number) => Math.floor((score - 10) / 2);
const levelIn=(sheet:Sheet,id:ClassId)=>sheet.hero?.classHistory?.filter(c=>c===id).length??(sheet.classId===id?sheet.level:0);
const subclassIn=(sheet:Sheet,id:ClassId)=>sheet.hero?.classProgress?.[id]?.subclass??(sheet.classId===id?sheet.hero?.subclass:"");
const charismaCheckBonus=(sheet:Sheet)=>levelIn(sheet,"ranger")>=3&&subclassIn(sheet,"ranger")==="hb-s-ranger-fey-wanderer"?Math.max(1,abilityMod(sheet.abilities.wis)):0;
export const abilityCheckMod=(sheet:Sheet,ability:AbilityId)=>abilityMod(sheet.abilities[ability])+(ability==="cha"?charismaCheckBonus(sheet):0);
export const saveMod = (sheet: Sheet, ability: AbilityId) =>
  abilityMod(sheet.abilities[ability]) + (sheet.saves.includes(ability) ? proficiencyBonus(sheet.level) : 0)
  + (levelIn(sheet,"blood-hunter")>=10&&["str","dex","con"].includes(ability)?Math.max(1,abilityMod(sheet.abilities.int)):0);
export function skillMod(sheet: Sheet, skill: SkillId): number {
  const rank = sheet.skills[skill] ?? 0, bonus = proficiencyBonus(sheet.level);
  // Jack of All Trades: a bard of level 2+ adds half the bonus where not proficient.
  const half = !rank && (sheet.hero?.classHistory?.filter(id => id === "bard").length ?? (sheet.classId === "bard" ? sheet.level : 0)) >= 2 ? Math.floor(bonus / 2) : 0;
  const samurai=skill==="persuasion"&&levelIn(sheet,"fighter")>=7&&subclassIn(sheet,"fighter")==="hb-s-fighter-samurai"?abilityMod(sheet.abilities.wis):0;
  return abilityCheckMod(sheet,SKILLS[skill][1]) + rank * bonus + half + samurai;
}
export const attackMod = (sheet: Sheet, attack: SheetAttack) =>
  abilityMod(sheet.abilities[attack.ability]) + (attack.proficient ? proficiencyBonus(sheet.level) : 0) + attack.bonus;

/** The Alert feat adds the proficiency bonus. */
export const initiativeMod = (sheet: Sheet) =>
  abilityMod(sheet.abilities.dex) + (sheet.hero?.lists.feats?.includes("alert") ? proficiencyBonus(sheet.level) : 0)
  + (levelIn(sheet,"ranger")>=3&&subclassIn(sheet,"ranger")==="hb-s-ranger-gloom-stalker"?abilityMod(sheet.abilities.wis):0)
  + (levelIn(sheet,"wizard")>=3&&["hb-s-wizard-chronurgy","hb-s-wizard-war-magic"].includes(subclassIn(sheet,"wizard")??"")?abilityMod(sheet.abilities.int):0);

export const signed = (n: number) => (n < 0 ? "" : "+") + n;
const plus = (dice: string, n: number) => dice + (n ? signed(n) : "");

export function resolveCheck(sheet: Sheet, check: Check, penalty = 0):
  { expression: string; label: string; purpose: "skill" | "save" | "initiative" | "attack" | "damage" } | undefined {
  // The penalty (exhaustion) touches d20 tests only, never damage.
  const d20 = (mod: number) => plus("1d20", mod - penalty);
  const ability = ABILITY_IDS.find(a => a === check.key);
  if (check.kind === "ability") return ability && { expression: d20(abilityCheckMod(sheet,ability)), label: `Teste de ${ABILITY_NAMES[ability]}`, purpose: "skill" };
  if (check.kind === "save") return ability && { expression: d20(saveMod(sheet, ability)), label: `Resistência de ${ABILITY_NAMES[ability]}`, purpose: "save" };
  if (check.kind === "concentration") return check.key === "con" ? { expression: d20(saveMod(sheet, "con")), label: "Concentração", purpose: "save" } : undefined;
  if (check.kind === "skill") {
    const skill = SKILL_IDS.find(s => s === check.key);
    return skill && { expression: d20(skillMod(sheet, skill)), label: SKILLS[skill][0], purpose: "skill" };
  }
  if (check.kind === "initiative") return { expression: d20(initiativeMod(sheet)), label: "Iniciativa", purpose: "initiative" };
  const attack = /^\d$/.test(check.key) ? sheet.attacks[Number(check.key)] : undefined;
  if (!attack) return;
  if (check.kind === "attack") return { expression: d20(attackMod(sheet, attack)), label: `Ataque: ${attack.name}`, purpose: "attack" };
  const [count, die] = attack.damage.split("d").map(Number) as [number, number];
  const critical = check.kind === "critical";
  return {
    expression: plus(`${critical ? count * 2 : count}d${die}`, abilityMod(sheet.abilities[attack.ability]) + attack.bonus),
    label: `${critical ? "Dano crítico" : "Dano"}: ${attack.name}`, purpose: "damage",
  };
}

const record = (value: unknown, keys?: readonly string[]): Record<string, unknown> | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const data = value as Record<string, unknown>;
  if (keys && (Object.keys(data).length !== keys.length || !keys.every(k => Object.hasOwn(data, k)))) return;
  return data;
};
const int = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

/** Shape and size only; whether a choice is legal is decided by the progression rules. */
export function parsePicks(value: unknown): Picks | undefined {
  const data = record(value);
  if (!data) return;
  const entries = Object.entries(data);
  if (entries.length > 80) return;
  for (const [key, list] of entries) {
    if (!/^[a-z][a-zA-Z0-9:-]{0,79}$/.test(key) || !Array.isArray(list) || list.length > 60) return;
    if (!list.every(v => typeof v === "string" && v.length > 0 && v.length <= 60)) return;
  }
  return data as Picks;
}

/** Limit lists and reject malformed class keys before the domain validates eligibility. */
export function parseRestPreparationPicks(value: unknown): RestPreparationPicks | undefined {
  const d=record(value);
  if(!d||Object.keys(d).some(k=>k!=="prepared"&&k!=="wizardCantrips"&&k!=="artificerCantrips"&&k!=="druidForms"))return;
  const list=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=60&&v.every(s=>typeof s==="string"&&/^[a-z0-9-]{1,60}$/.test(s))&&new Set(v).size===v.length;
  let prepared:RestPreparationPicks["prepared"];
  if(d.prepared!==undefined){
    const lists=record(d.prepared);if(!lists)return;
    const allowed=Object.entries(lists);
    if(allowed.some(([id,values])=>!CLASS_IDS.includes(id as ClassId)||!list(values)))return;
    prepared=Object.fromEntries(allowed) as RestPreparationPicks["prepared"];
  }
  if(d.wizardCantrips!==undefined&&!list(d.wizardCantrips))return;
  if(d.artificerCantrips!==undefined&&!list(d.artificerCantrips))return;
  if(d.druidForms!==undefined&&!list(d.druidForms))return;
  return {...(d.druidForms!==undefined?{druidForms:d.druidForms as string[]}:{}),...(prepared?{prepared}:{}),...(d.wizardCantrips!==undefined?{wizardCantrips:d.wizardCantrips as string[]}: {}),...(d.artificerCantrips!==undefined?{artificerCantrips:d.artificerCantrips as string[]}: {})};
}
export const isPreparationTicket=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);

export const SCORE_METHODS = ["array", "points", "manual"] as const;
/** A new character: how the scores were made, the scores before the background's bonus, and the picks. */
export type Creation = Readonly<{ method: (typeof SCORE_METHODS)[number]; scores: Sheet["abilities"]; picks: Picks }>;
export function parseCreation(value: unknown): Creation | undefined {
  const data = record(value, ["method", "scores", "picks"]), scores = record(data?.scores, ABILITY_IDS), picks = parsePicks(data?.picks);
  const method = SCORE_METHODS.find(m => m === data?.method);
  // The rules check each method; these are only the bounds of three dice.
  if (!method || !scores || !picks || !ABILITY_IDS.every(a => int(scores[a], 3, 18))) return;
  return { method, scores: scores as Sheet["abilities"], picks };
}

/** A sheet typed by the player. It never carries `hero`: that part belongs to the server. */
export function parseSheet(value: unknown): Sheet | undefined {
  const data = record(value, ["classId", "level", "abilities", "saves", "skills", "attacks"]);
  if (!data) return;
  const classId = data.classId === "" ? "" : CLASS_IDS.find(c => c === data.classId);
  const scores = record(data.abilities, ABILITY_IDS), ranks = record(data.skills);
  if (classId === undefined || !int(data.level, 1, 20) || !scores || !ABILITY_IDS.every(a => int(scores[a], 1, 30))) return;
  if (!Array.isArray(data.saves) || data.saves.length > 6 || !data.saves.every(s => ABILITY_IDS.includes(s))) return;
  if (!ranks || !Object.entries(ranks).every(([k, v]) => (SKILL_IDS as string[]).includes(k) && (v === 1 || v === 2))) return;
  if (!Array.isArray(data.attacks) || data.attacks.length > MAX_ATTACKS) return;
  const attacks: SheetAttack[] = [];
  for (const raw of data.attacks) {
    const a = record(raw, ["name", "ability", "proficient", "bonus", "damage"]);
    const ability = ABILITY_IDS.find(id => id === a?.ability);
    const name = typeof a?.name === "string" ? a.name.replace(/[\u0000-\u001F\u007F]/g, "").trim() : "";
    if (!a || !ability || !name || name.length > 40 || typeof a.proficient !== "boolean" || !int(a.bonus, -5, 10)
      || typeof a.damage !== "string" || !/^([1-9]|1\d|20)d(4|6|8|10|12)$/.test(a.damage)) return;
    attacks.push({ name, ability, proficient: a.proficient, bonus: a.bonus, damage: a.damage });
  }
  return {
    classId, level: data.level, abilities: scores as Record<AbilityId, number>,
    saves: ABILITY_IDS.filter(a => (data.saves as unknown[]).includes(a)), skills: ranks as Sheet["skills"], attacks,
  };
}
