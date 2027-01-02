/** Character levels are global; class levels determine class features and the spells learned. */
import { ABILITY_NAMES, CLASS_IDS, CLASS_NAMES, type AbilityId, type ClassId, type Hero, type HeroList, type Sheet } from "../../../protocol/src/index.ts";
import { NO_HERO } from "./choices.ts";

export const CLASS_LISTS = ["styles", "masteries", "cantrips", "spells", "book", "arcanum", "metamagic", "invocations", "forms"] as const satisfies readonly HeroList[];
const scoped = new Set<HeroList>(CLASS_LISTS);

export function classHistoryOf(sheet: Sheet): readonly ClassId[] {
  return sheet.hero?.classHistory ?? (sheet.classId ? Array<ClassId>(sheet.level).fill(sheet.classId) : []);
}
export function validClassHistory(sheet: Sheet): boolean {
  const history = classHistoryOf(sheet);
  return !!sheet.classId && history.length === sheet.level && history[0] === sheet.classId && history.every(id => CLASS_IDS.includes(id))
    && (!sheet.hero?.classHistory || history.every(id => !!sheet.hero?.classProgress?.[id]));
}
export function classLevelsOf(sheet: Sheet): Partial<Record<ClassId, number>> {
  const levels: Partial<Record<ClassId, number>> = {};
  for (const id of classHistoryOf(sheet)) levels[id] = (levels[id] ?? 0) + 1;
  return levels;
}
export const classLevelOf = (sheet: Sheet, id: ClassId): number => classLevelsOf(sheet)[id] ?? 0;
export function subclassOf(sheet: Sheet, id: ClassId): string {
  return sheet.hero?.classProgress?.[id]?.subclass ?? (id === sheet.classId ? sheet.hero?.subclass ?? "" : "");
}
export function classListOf(sheet: Sheet, id: ClassId, list: HeroList): readonly string[] {
  if (!classLevelOf(sheet, id)) return [];
  if (!scoped.has(list)) return sheet.hero?.lists[list] ?? [];
  return sheet.hero?.classProgress?.[id]?.lists[list] ?? (id === sheet.classId && !sheet.hero?.classProgress ? sheet.hero?.lists[list] ?? [] : []);
}
const onlyClassLists = (lists: Hero["lists"]): Hero["lists"] =>
  Object.fromEntries(Object.entries(lists).filter(([key]) => scoped.has(key as HeroList)));
const onlySharedLists = (lists: Hero["lists"]): Hero["lists"] =>
  Object.fromEntries(Object.entries(lists).filter(([key]) => !scoped.has(key as HeroList)));

export function classProjection(sheet: Sheet, id: ClassId): Sheet {
  const hero = sheet.hero ?? NO_HERO;
  const { classHistory: _history, classProgress: _progress, ...shared } = hero;
  return { ...sheet, classId: id, level: classLevelOf(sheet, id) + 1,
    hero: { ...shared, subclass: subclassOf(sheet, id), lists: {
      ...onlySharedLists(hero.lists),
      ...Object.fromEntries(CLASS_LISTS.map(key => [key, classListOf(sheet, id, key)])),
    } } };
}

/** Rejoin the advanced class with the original class/character identity and the remaining class choices. */
export function mergeClassAdvance(before: Sheet, advanced: Sheet, id: ClassId): Sheet {
  const original = before.classId as ClassId, hero = advanced.hero!;
  // Leave single-class legacy/migrated sheets in their original, compact representation.
  if (!before.hero?.classHistory && original === id) return advanced;
  const history = [...classHistoryOf(before), id];
  const progress: Partial<Record<ClassId, NonNullable<Hero["classProgress"]>[ClassId]>> = {
    ...(before.hero?.classProgress ?? { [original]: { subclass: before.hero?.subclass ?? "", lists: onlyClassLists(before.hero?.lists ?? {}) } }),
    [id]: { subclass: hero.subclass, lists: onlyClassLists(hero.lists) },
  };
  const aggregate = Object.fromEntries(CLASS_LISTS.map(key => [key, [...new Set(Object.values(progress).flatMap(p => p?.lists[key] ?? []))]]));
  return { ...advanced, classId: original, level: before.level + 1,
    hero: { ...hero, subclass: progress[original]?.subclass ?? "", classHistory: history, classProgress: progress,
      lists: { ...onlySharedLists(hero.lists), ...aggregate } } };
}

/** The requirements apply to the new class and all the character's current classes. */
const REQUIREMENTS: Record<ClassId, readonly (readonly AbilityId[])[]> = {
  artificer: [["int"]], "blood-hunter": [["str","dex"],["int"]],
  barbarian: [["str"]], bard: [["cha"]], cleric: [["wis"]], druid: [["wis"]], fighter: [["str", "dex"]],
  monk: [["dex"], ["wis"]], paladin: [["str"], ["cha"]], ranger: [["dex"], ["wis"]], rogue: [["dex"]],
  sorcerer: [["cha"]], warlock: [["cha"]], wizard: [["int"]],
};
export function multiclassBlock(sheet: Sheet, id: ClassId): string | undefined {
  if (classLevelOf(sheet, id)) return;
  for (const cls of [...Object.keys(classLevelsOf(sheet)) as ClassId[], id]) {
    const miss = REQUIREMENTS[cls].filter(group => !group.some(a => sheet.abilities[a] >= 13));
    if (miss.length) return `${CLASS_NAMES[cls]} exige ${miss.map(group => group.map(a => ABILITY_NAMES[a]).join(" ou ") + " 13").join(" e ")} para multiclasse.`;
  }
}
