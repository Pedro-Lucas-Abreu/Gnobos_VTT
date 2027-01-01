/**
 * One pass over a character's choices. Each choice is applied as soon as it is read, so the next one
 * already knows what was taken. The browser uses it to draw the screen, the server to accept the result.
 */
import { SKILLS, type AbilityId, type ClassId, type Hero, type HeroList, type Picks, type Sheet, type SkillId } from "../../../protocol/src/index.ts";
import { ABILITY_IDS, ABILITY_NAMES, SKILL_IDS } from "../../../protocol/src/index.ts";
import { listOf, trainingOf } from "./derive.ts";
import { EMPTY_SUPPLEMENTAL, type SupplementalCatalog } from "./supplemental.ts";

export type Option = Readonly<{
  id: string; name: string; summary: string;
  /** Why it cannot be taken now. */
  locked?: string;
  /** How many times it may be picked in the same choice; one by default. */
  times?: number;
  group?: string;
}>;
export type Choice = Readonly<{
  id: string; title: string; hint: string; step: string; min: number; max: number;
  options: readonly Option[]; picked: readonly string[];
}>;
type Ask = { id: string; title: string; hint?: string; min?: number; max: number; options?: readonly Option[] };

export const NO_HERO: Hero = { subclass: "", species: "", lineage: "", background: "", size: "", lists: {} };

/**
 * How many entries a growing list is short of. Sheets typed by hand have no history, so the
 * player must pick what this level adds and may also fill in what came before.
 */
export function shortage(column: readonly (number | string)[], level: number, before: number, have: number) {
  const total = Number(column[level - 1]), added = total - (before ? Number(column[before - 1]) : 0);
  const max = Math.max(0, total - have);
  return { min: Math.min(added, max), max };
}

export class Run {
  sheet: Sheet;
  choices: Choice[] = [];
  /** What still has to be chosen, and what was chosen against the rules. */
  missing: string[] = [];
  refused: string[] = [];
  step = "";
  /** Notes one part of the pass leaves for a later one. */
  fresh = new Set<string>();
  private picks: Picks;
  private read = new Set<string>();

  private readonly context?: { totalLevel: number; classLevels: Readonly<Partial<Record<ClassId, number>>> };
  get totalLevel() { return this.context?.totalLevel ?? this.sheet.level; }
  get classLevels(): Readonly<Partial<Record<ClassId, number>>> {
    return this.context?.classLevels ?? (this.sheet.classId ? { [this.sheet.classId]: this.sheet.level } : {});
  }
  private readonly otherStyles: readonly string[];
  private readonly otherMasteries: readonly string[];
  private readonly entryTraining?: readonly string[];
  readonly otherSpellcasting: boolean;
  readonly supplemental: SupplementalCatalog;
  get training() { return this.entryTraining ?? trainingOf(this.sheet); }
  constructor(sheet: Sheet, picks: Picks, context?: {
    totalLevel: number; classLevels: Readonly<Partial<Record<ClassId, number>>>; otherStyles: readonly string[]; otherMasteries?: readonly string[]; otherSpellcasting?: boolean; training?: readonly string[]; supplemental?: SupplementalCatalog;
  }, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL) {
    this.supplemental = context?.supplemental ?? supplemental;
    this.sheet = { ...sheet, hero: sheet.hero ?? NO_HERO }; this.picks = picks;
    this.context = context;
    this.otherStyles = context?.otherStyles ?? [];
    this.otherMasteries = context?.otherMasteries ?? [];
    this.entryTraining = context?.training;
    this.otherSpellcasting = context?.otherSpellcasting ?? false;
  }

  /** Picks for choices that were never offered. */
  strays(): string[] { return Object.keys(this.picks).filter(id => !this.read.has(id) && this.picks[id]!.length > 0); }

  ask({ id, title, hint = "", max, min = max, options = [] }: Ask): string[] {
    // Asking for more than there is would block the character for good.
    const room = options.reduce((sum, o) => sum + (o.locked ? 0 : o.times ?? 1), 0);
    min = Math.min(min, room); max = Math.min(max, room);
    if (max <= 0 && !options.some(o => o.locked)) return [];
    this.read.add(id);
    const picked: string[] = [], known = new Map(options.map(o => [o.id, o]));
    for (const value of this.peek(id)) {
      const option = known.get(value);
      const times = picked.filter(p => p === value).length;
      const problem = picked.length >= max ? "opções demais" : !option ? "opção desconhecida" : option.locked ? `${option.name}: ${option.locked}` : times >= (option.times ?? 1) ? `${option.name} repetida` : "";
      if (problem) this.refused.push(`${title}: ${problem}.`); else picked.push(value);
    }
    if (picked.length < min) this.missing.push(title);
    this.choices.push({ id, title, hint, step: this.step, min, max, options, picked });
    return picked;
  }

  /** What was asked for, before any check. */
  peek(id: string): readonly string[] { return Object.hasOwn(this.picks, id) ? this.picks[id]! : []; }
  has(list: HeroList, id: string) { return listOf(this.sheet, list).includes(id) || list === "styles" && this.otherStyles.includes(id) || list === "masteries" && this.otherMasteries.includes(id); }
  hero(patch: Partial<Hero>) { this.sheet = { ...this.sheet, hero: { ...this.sheet.hero!, ...patch } }; }
  set(list: HeroList, ids: readonly string[]) { this.hero({ lists: { ...this.sheet.hero!.lists, [list]: ids } }); }
  add(list: HeroList, ids: readonly string[]) { if (ids.length) this.set(list, [...listOf(this.sheet, list), ...ids]); }
  /** Swaps one known entry for another; the second question only shows up after the first. */
  swap(list: HeroList, id: string, title: string, hint: string, name: (id: string) => Option, options: (out: string) => readonly Option[]) {
    const known = listOf(this.sheet, list);
    if (!known.length) return;
    const [out] = this.ask({ id: `${id}-out`, title, hint, min: 0, max: 1, options: known.map(name) });
    if (!out) return;
    // The entry being dropped is still known here, so it shows up locked in the new list.
    const [next] = this.ask({ id: `${id}-in`, title: `${title}: a nova`, max: 1, options: options(out) });
    if (next) this.set(list, listOf(this.sheet, list).map(entry => entry === out ? next : entry));
  }

  raise(ability: AbilityId, by: number, cap: number) {
    const now = this.sheet.abilities[ability];
    this.sheet = { ...this.sheet, abilities: { ...this.sheet.abilities, [ability]: Math.max(now, Math.min(cap, now + by)) } };
  }
  abilityOptions(from: readonly AbilityId[], cap: number, times: number): Option[] {
    return from.map(a => {
      const score = this.sheet.abilities[a], room = Math.min(times, cap - score);
      return { id: a, name: ABILITY_NAMES[a], summary: `Hoje ${score}`, ...(room > 0 ? { times: room } : { locked: `Já está no máximo (${cap})` }) };
    });
  }
  /** Sets proficiency (1) or expertise (2). */
  train(skills: readonly string[], rank: 1 | 2) {
    if (skills.length) this.sheet = { ...this.sheet, skills: { ...this.sheet.skills, ...Object.fromEntries(skills.map(s => [s, rank])) } };
  }
  skillOptions(from: readonly SkillId[] = SKILL_IDS): Option[] {
    return from.map(s => ({ id: s, name: SKILLS[s][0], summary: ABILITY_NAMES[SKILLS[s][1]], ...(this.sheet.skills[s] ? { locked: "Você já é proficiente" } : {}) }));
  }
  expertiseOptions(from: readonly SkillId[] = SKILL_IDS): Option[] {
    return from.map(s => {
      const rank = this.sheet.skills[s];
      return { id: s, name: SKILLS[s][0], summary: "Dobra a proficiência", ...(rank === 2 ? { locked: "Já tem especialização" } : rank ? {} : { locked: "Exige proficiência" }) };
    });
  }
  save(abilities: readonly AbilityId[]) { this.sheet = { ...this.sheet, saves: ABILITY_IDS.filter(a => this.sheet.saves.includes(a) || abilities.includes(a)) }; }
}
