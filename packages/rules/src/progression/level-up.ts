/** Level-up for a stored sheet: what comes with the level, what must be chosen, and the resulting sheet. */
import { CLASS_IDS, CLASS_NAMES, type ClassId, type Picks, type Sheet } from "../../../protocol/src/index.ts";
import { CATALOG, WEAPONS, reviewedCastingSubclass, subclassFor, subclassesFor, subclassText, type ClassTable } from "./catalog.ts";
import { Run, shortage, type Choice, type Option } from "./choices.ts";
import { classChoices } from "./class-choices.ts";
import { castingProgressionForClass, compare, listOf, trainingOf, usesWeapon, type Change } from "./derive.ts";
import { speciesTraits } from "./display.ts";
import { featOptionsForLevel, magicInitiateSwap, takeFeat } from "./feats.ts";
import { FEATURES } from "./features-pt.ts";
import { EMPTY_SUPPLEMENTAL, isManualSubclass, manualSubclassText, supplementalSubclassName, type SupplementalCatalog } from "./supplemental.ts";
import { INSTRUMENTS, TOOL_NAMES, MASTERY_NAMES, WEAPON_NAMES } from "./gear-pt.ts";
import { invocationChoices } from "./invocations.ts";
import { spellChoices } from "./spells.ts";

import { classLevelOf, classLevelsOf, classListOf, classProjection, mergeClassAdvance, multiclassBlock, validClassHistory } from "./class-levels.ts";

export const MAX_LEVEL = 20;

export type Gain = Readonly<{ id: string; name: string; summary: string; choice: boolean }>;
export type Plan = Readonly<{
  sheet: Sheet; level: number; classId: ClassId; classLevel: number; gains: readonly Gain[]; choices: readonly Choice[]; changes: readonly Change[];
  /** Empty when the plan can be confirmed. */
  missing: readonly string[]; refused: readonly string[];
}>;

export { usesWeapon } from "./derive.ts";
export function masteryOptions(run: Run, table: ClassTable): Option[] {
  const melee = run.sheet.classId === "barbarian";
  return [...WEAPONS.values()].filter(w => usesWeapon(run.training, w) && !(melee && w.ranged)).map(w => ({
    id: w.id, name: WEAPON_NAMES[w.id]!, summary: `${MASTERY_NAMES[w.mastery]} · ${w.dice}`, group: w.martial ? "Marciais" : "Simples",
    ...(run.has("masteries", w.id) ? { locked: "Você já domina esta arma" } : {}),
  }));
}

/** Runs everything the class gives between `from` and the sheet's level. `from` is 0 for a new character. */
export function advance(run: Run, from: number) {
  const classId = run.sheet.classId as ClassId, table = CATALOG.classes[classId], { level } = run.sheet;
  run.step = "class";
  if (level >= 3 && !run.sheet.hero!.subclass) {
    const [picked] = run.ask({ id: `subclass-${classId}`, title: "Subclasse", hint: "Escolha uma das subclasses disponíveis.", max: 1,
      options: [...subclassesFor(classId).map(s => { const [name, summary] = subclassText(s); return { id: s.id, name, summary }; }),
        ...run.supplemental.subclasses.filter(s => s.classId === classId).map(s => ({ id: s.id, name: s.name, summary: manualSubclassText(s), group: "Da mesa · aplicação manual" }))] });
    if (picked) run.hero({ subclass: picked });
  }
  classChoices(run, from);
  if (table.resources.weapon_mastery) {
    const { min, max } = shortage(table.resources.weapon_mastery, level, from, listOf(run.sheet, "masteries").length);
    run.add("masteries", run.ask({ id: `masteries-${classId}`, title: "Maestria com armas", hint: "Você pode trocar uma delas a cada descanso longo.", min, max, options: max ? masteryOptions(run, table) : [] }));
  }
  const epic=level===19&&classId!=="blood-hunter";
  if (table.featLevels.includes(level) || epic) {
    run.step = "feat";
    const [feat] = run.ask({ id: "feat", title: epic ? "Dádiva épica ou talento" : "Aumento de atributo ou talento", max: 1, options: featOptionsForLevel(run, epic).filter(o=>classId!=="blood-hunter"||o.group!=="Dádivas épicas") });
    if (feat) takeFeat(run, feat, `feat-${feat}`);
  }
  spellChoices(run, from);
  if (classId === "warlock") { run.step = "class"; invocationChoices(run, from); }
}

/** Names of everything a class gives at a level. */
export function gainsAt(classId: ClassId, level: number, subclass: string, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): Gain[] {
  const table = CATALOG.classes[classId];
  const own = table.features.filter(([id, at]) => at === level && !/-(subclass|ability-score-improvement|epic-boon)$/.test(id));
  const reviewed=reviewedCastingSubclass(classId,subclass);
  const chosen=subclassFor(classId,subclass);
  const extra = subclassFor(classId, subclass || table.subclass.id)?.features.filter(([, at]) => at === level) ?? [];
  const gains: Gain[] = [...own, ...extra].map(([id]) => ({ id, name: FEATURES[id]?.[0] ?? id, summary: FEATURES[id]?.[1] ?? "", choice: false }));
  if (isManualSubclass(subclass) && (level === 3 || table.subclass.features.some(([, at]) => at === level))) gains.push({
    id: "manual-subclass", name: chosen?subclassText(chosen)[0]:supplementalSubclassName(subclass, supplemental) ?? "Subclasse da mesa",
    summary: reviewed?"A conjuração da subclasse é implementada. Confira com o mestre os demais benefícios deste nível.":chosen?"Confira os efeitos situacionais deste nível com o mestre; apenas os procedimentos indicados como automáticos são aplicados.":"Confira com o mestre os benefícios da subclasse neste nível. Nenhuma característica suplementar é aplicada automaticamente.", choice: false,
  });
  if (reviewed&&level===3) gains.push({id:"subclass-spellcasting",name:"Conjuração da subclasse",summary:"Inteligência · lista de mago, sem grimório · espaços por nível da classe.",choice:true});
  if (level === 3) gains.unshift({ id: "subclass", name: "Subclasse", summary: "O caminho que define seu estilo daqui em diante.", choice: true });
  if (table.featLevels.includes(level)) gains.push({ id: "feat", name: "Aumento de atributo ou talento", summary: "+2 em atributos, ou um talento cujos requisitos você cumpra.", choice: true });
  if (level === 19 && classId!=="blood-hunter") gains.push({ id: "boon", name: "Dádiva épica", summary: "Um talento épico, ou outro cujos requisitos você cumpra.", choice: true });
  return gains;
}

/** Why the sheet cannot level up here, or nothing. */
export function levelUpBlock(sheet: Sheet, targetClass?: ClassId): string | undefined {
  if (!sheet.classId) return "Escolha uma classe na ficha antes de subir de nível.";
  if (sheet.level >= MAX_LEVEL) return "Você já está no nível máximo.";
  if (!validClassHistory(sheet)) return "O histórico de classes não corresponde ao nível do personagem.";
  const id = targetClass ?? sheet.classId;
  if (!CLASS_IDS.includes(id)) return "Classe inválida.";
  return multiclassBlock(sheet, id);
}

export function availableLevelUpClasses(sheet: Sheet): {id: ClassId; name: string; currentLevel: number; nextLevel: number; blocked?: string}[] {
  return CLASS_IDS.map(id => {
    const currentLevel = classLevelOf(sheet, id), blocked = levelUpBlock(sheet, id);
    return {id, name: CLASS_NAMES[id], currentLevel, nextLevel: currentLevel + 1, ...(blocked ? { blocked } : {})};
  });
}

/** Only the limited proficiency package of a newly added class, never its starting gear or saves. */
function entryChoices(run: Run, id: ClassId) {
  run.step = "skills";
  if (["artificer", "bard", "ranger", "rogue"].includes(id)) run.train(run.ask({
    id: `multiclass-skill-${id}`, title: "Multiclasse: perícia", max: 1,
    options: run.skillOptions(CATALOG.classes[id].skills.from)
  }), 1);
  if (id === "bard") run.add("tools", run.ask({ id: "multiclass-instrument-bard", title: "Multiclasse: instrumento musical", max: 1,
    options: INSTRUMENTS.map(tool => ({ id: tool, name: TOOL_NAMES[tool] ?? tool, summary: "", ...(run.has("tools", tool) ? { locked: "Você já é proficiente" } : {}) }))
  }));
  if(id==="artificer"&&!run.has("tools","tinkers-tools"))run.add("tools",["tinkers-tools"]);
  if(id==="blood-hunter"&&!run.has("tools","alchemists-supplies"))run.add("tools",["alchemists-supplies"]);
  if (id === "rogue" && !run.has("tools", "thieves-tools")) run.add("tools", ["thieves-tools"]);
}

export function planLevelUp(sheet: Sheet, picks: Picks, targetClass?: ClassId, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): Plan {
  const blocked = levelUpBlock(sheet, targetClass);
  if (blocked) throw new Error(blocked);
  const classId = (targetClass ?? sheet.classId) as ClassId, from = classLevelOf(sheet, classId), classLevel = from + 1, level = sheet.level + 1;
  const levels = { ...classLevelsOf(sheet), [classId]: classLevel };
  const projected = classProjection(sheet, classId);
  const run = new Run(projected, picks, {
    totalLevel: level, classLevels: levels,
    otherStyles: Object.keys(levels).filter(id => id !== classId).flatMap(id => classListOf(sheet, id as ClassId, "styles")),
    otherMasteries: Object.keys(levels).filter(id => id !== classId).flatMap(id => classListOf(sheet, id as ClassId, "masteries")),
    otherSpellcasting: Object.keys(levels).some(id=>id!==classId&&castingProgressionForClass(sheet,id as ClassId)?.factor==="third"),
    training: trainingOf(sheet, classId), supplemental,
  });
  run.step = "feat"; magicInitiateSwap(run);
  if (!from) entryChoices(run, classId);
  advance(run, from);
  let result = mergeClassAdvance(sheet, run.sheet, classId);
  const beforeTraining = trainingOf(sheet), afterTraining = trainingOf(result);
  // Update an existing, recognized weapon only when this advancement actually grants proficiency.
  result = { ...result, attacks: result.attacks.map(attack => {
    const weapon = [...WEAPONS.values()].find(w => WEAPON_NAMES[w.id] === attack.name);
    return weapon && !attack.proficient && !usesWeapon(beforeTraining, weapon) && usesWeapon(afterTraining, weapon) ? { ...attack, proficient: true } : attack;
  }) };
  const newTraining = !from ? afterTraining.filter(id => !beforeTraining.includes(id)) : [];
  const trainingNames: Record<string,string> = { "martial-weapons": "armas marciais", "light-armor": "armaduras leves", "medium-armor": "armaduras médias", "heavy-armor": "armaduras pesadas", shields: "escudos" };
  const trainingGain: Gain[] = newTraining.length ? [{ id: "multiclass-training", name: "Treinamento da nova classe", summary: newTraining.map(id => trainingNames[id] ?? id).join(", "), choice: false }] : [];
  return {
    sheet: result, level, classId, classLevel,
    gains: [...trainingGain, ...gainsAt(classId, classLevel, run.sheet.hero!.subclass, supplemental), ...speciesTraits(result, level).map(([id, name, summary]) => ({ id, name, summary, choice: false }))],
    choices: run.choices, changes: compare(sheet, result),
    missing: run.missing, refused: [...run.refused, ...run.strays().map(() => "Há uma escolha que não pertence a este nível.")],
  };
}

/** The server's version: a finished sheet or the reason there is none. */
export function applyLevelUp(sheet: Sheet, picks: Picks, targetClass?: ClassId, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): { sheet: Sheet } | { error: string } {
  const blocked = levelUpBlock(sheet, targetClass);
  if (blocked) return { error: blocked };
  const plan = planLevelUp(sheet, picks, targetClass, supplemental);
  if (plan.refused.length) return { error: plan.refused[0]! };
  if (plan.missing.length) return { error: `Falta escolher: ${plan.missing.join(", ")}.` };
  return { sheet: plan.sheet };
}
