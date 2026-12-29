/** Level-up for a stored sheet: what comes with the level, what must be chosen, and the resulting sheet. */
import type { ClassId, Picks, Sheet } from "../../../protocol/src/index.ts";
import { CATALOG, WEAPONS, type ClassTable, type WeaponRef } from "./catalog.ts";
import { Run, shortage, type Choice, type Option } from "./choices.ts";
import { classChoices } from "./class-choices.ts";
import { compare, listOf, type Change } from "./derive.ts";
import { speciesTraits } from "./display.ts";
import { featOptions, takeFeat } from "./feats.ts";
import { FEATURES, SUBCLASSES } from "./features-pt.ts";
import { MASTERY_NAMES, WEAPON_NAMES } from "./gear-pt.ts";
import { invocationChoices } from "./invocations.ts";
import { spellChoices } from "./spells.ts";

export const MAX_LEVEL = 20;

export type Gain = Readonly<{ id: string; name: string; summary: string; choice: boolean }>;
export type Plan = Readonly<{
  sheet: Sheet; level: number; gains: readonly Gain[]; choices: readonly Choice[]; changes: readonly Change[];
  /** Empty when the plan can be confirmed. */
  missing: readonly string[]; refused: readonly string[];
}>;

export const usesWeapon = (training: readonly string[], w: WeaponRef) => training.includes(w.martial ? "martial-weapons" : "simple-weapons") || training.includes(`${w.id}s`);
export function masteryOptions(run: Run, table: ClassTable): Option[] {
  const melee = run.sheet.classId === "barbarian";
  return [...WEAPONS.values()].filter(w => usesWeapon(table.training, w) && !(melee && w.ranged)).map(w => ({
    id: w.id, name: WEAPON_NAMES[w.id]!, summary: `${MASTERY_NAMES[w.mastery]} · ${w.dice}`, group: w.martial ? "Marciais" : "Simples",
    ...(run.has("masteries", w.id) ? { locked: "Você já domina esta arma" } : {}),
  }));
}

/** Runs everything the class gives between `from` and the sheet's level. `from` is 0 for a new character. */
export function advance(run: Run, from: number) {
  const classId = run.sheet.classId as ClassId, table = CATALOG.classes[classId], { level } = run.sheet;
  run.step = "class";
  if (level >= 3 && !run.sheet.hero!.subclass) {
    const [name, summary] = SUBCLASSES[table.subclass.id]!;
    const [picked] = run.ask({ id: `subclass-${classId}`, title: "Subclasse", hint: "O SRD 5.2 traz uma subclasse por classe.", max: 1, options: [{ id: table.subclass.id, name, summary }] });
    if (picked) run.hero({ subclass: picked });
  }
  classChoices(run, from);
  if (table.resources.weapon_mastery) {
    const { min, max } = shortage(table.resources.weapon_mastery, level, from, listOf(run.sheet, "masteries").length);
    run.add("masteries", run.ask({ id: `masteries-${classId}`, title: "Maestria com armas", hint: "Você pode trocar uma delas a cada descanso longo.", min, max, options: max ? masteryOptions(run, table) : [] }));
  }
  if (table.featLevels.includes(level) || level === 19) {
    run.step = "feat";
    const [feat] = run.ask({ id: "feat", title: level === 19 ? "Dádiva épica ou talento" : "Aumento de atributo ou talento", max: 1, options: featOptions(run) });
    if (feat) takeFeat(run, feat, `feat-${feat}`);
  }
  spellChoices(run, from);
  if (classId === "warlock") { run.step = "class"; invocationChoices(run, from); }
}

/** Names of everything a class gives at a level. */
export function gainsAt(classId: ClassId, level: number, subclass: string): Gain[] {
  const table = CATALOG.classes[classId];
  const own = table.features.filter(([id, at]) => at === level && !/-(subclass|ability-score-improvement|epic-boon)$/.test(id));
  const extra = !subclass || subclass === table.subclass.id ? table.subclass.features.filter(([, at]) => at === level) : [];
  const gains: Gain[] = [...own, ...extra].map(([id]) => ({ id, name: FEATURES[id]![0], summary: FEATURES[id]![1], choice: false }));
  if (level === 3) gains.unshift({ id: "subclass", name: "Subclasse", summary: "O caminho que define seu estilo daqui em diante.", choice: true });
  if (table.featLevels.includes(level)) gains.push({ id: "feat", name: "Aumento de atributo ou talento", summary: "+2 em atributos, ou um talento cujos requisitos você cumpra.", choice: true });
  if (level === 19) gains.push({ id: "boon", name: "Dádiva épica", summary: "Um talento épico, ou outro cujos requisitos você cumpra.", choice: true });
  return gains;
}

/** Why the sheet cannot level up here, or nothing. */
export function levelUpBlock(sheet: Sheet): string | undefined {
  if (!sheet.classId) return "Escolha uma classe na ficha antes de subir de nível.";
  if (sheet.level >= MAX_LEVEL) return "Você já está no nível máximo.";
}

export function planLevelUp(sheet: Sheet, picks: Picks): Plan {
  const blocked = levelUpBlock(sheet);
  if (blocked) throw new Error(blocked);
  const level = sheet.level + 1, run = new Run({ ...sheet, level }, picks);
  advance(run, sheet.level);
  return {
    sheet: run.sheet, level, gains: [...gainsAt(sheet.classId as ClassId, level, run.sheet.hero!.subclass), ...speciesTraits(run.sheet, level).map(([id, name, summary]) => ({ id, name, summary, choice: false }))], choices: run.choices, changes: compare(sheet, run.sheet),
    missing: run.missing, refused: [...run.refused, ...run.strays().map(() => "Há uma escolha que não pertence a este nível.")],
  };
}

/** The server's version: a finished sheet or the reason there is none. */
export function applyLevelUp(sheet: Sheet, picks: Picks): { sheet: Sheet } | { error: string } {
  const blocked = levelUpBlock(sheet);
  if (blocked) return { error: blocked };
  const plan = planLevelUp(sheet, picks);
  if (plan.refused.length) return { error: plan.refused[0]! };
  if (plan.missing.length) return { error: `Falta escolher: ${plan.missing.join(", ")}.` };
  return { sheet: plan.sheet };
}
