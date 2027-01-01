/** Ordered level history. The first entry is the character's original class. */
export type ClassLevels = readonly string[];
export type AbilityScores = Readonly<Record<string, number>>;
export type Prerequisite = Readonly<Record<string, number>>;
/** Any alternative may be met, but each ability within it is required. */
export type ClassEntryRule = Readonly<{ alternatives: readonly Prerequisite[] }>;
export type ClassEntryRules = Readonly<Record<string, ClassEntryRule>>;
export const STANDARD_LEVEL_CAP = 20;

export const classLevel = (history: ClassLevels, classId: string): number =>
  history.reduce((level, id) => level + Number(id === classId), 0);

export const levelsByClass = (history: ClassLevels): Readonly<Record<string, number>> =>
  Object.fromEntries([...new Set(history)].map(id => [id, classLevel(history, id)]));

function qualifies(rule: ClassEntryRule, abilities: AbilityScores): boolean {
  return rule.alternatives.length === 0 || rule.alternatives.some(alternative =>
    Object.entries(alternative).every(([ability, minimum]) =>
      Number.isFinite(abilities[ability]) && abilities[ability]! >= minimum));
}

export function validateHistory(history: ClassLevels, rules: ClassEntryRules, cap = STANDARD_LEVEL_CAP): void {
  if (!Number.isSafeInteger(cap) || cap < 1 || history.length > cap) throw new Error("Histórico de níveis inválido.");
  if (history.some(id => !Object.hasOwn(rules, id))) throw new Error("Classe desconhecida no histórico.");
}

/** Convert a pre-multiclass sheet without changing its total level. */
export function migrateSingleClass(classId: string, level: number, rules: ClassEntryRules): ClassLevels {
  if (!Number.isSafeInteger(level) || level < 1 || level > STANDARD_LEVEL_CAP)
    throw new Error("Nível anterior inválido.");
  const history = Array.from({ length: level }, () => classId);
  validateHistory(history, rules);
  return history;
}

export function classAdvanceBlock(
  history: ClassLevels, classId: string, abilities: AbilityScores, rules: ClassEntryRules,
  cap = STANDARD_LEVEL_CAP,
): string | undefined {
  validateHistory(history, rules, cap);
  if (history.length >= cap) return "Você já está no nível máximo.";
  if (!Object.hasOwn(rules, classId)) return "Classe não disponível.";
  // Starting a character or advancing a class already entered is not entering a new class.
  if (!history.length || history.includes(classId)) return;
  const required = [...new Set([...history, classId])];
  for (const id of required) {
    if (!qualifies(rules[id]!, abilities)) return `Pré-requisito de multiclasse não atendido: ${id}.`;
  }
}

export function availableClassAdvances(
  history: ClassLevels, abilities: AbilityScores, rules: ClassEntryRules, cap = STANDARD_LEVEL_CAP,
) {
  return Object.keys(rules).map(id => ({
    id, currentLevel: classLevel(history, id),
    nextLevel: classLevel(history, id) + 1,
    blocked: classAdvanceBlock(history, id, abilities, rules, cap),
  }));
}

/** The server supplies the stored history, authoritative scores and configured class rules. */
export function advanceClass(
  history: ClassLevels, classId: string, expectedTotal: number, abilities: AbilityScores,
  rules: ClassEntryRules, cap = STANDARD_LEVEL_CAP,
) {
  if (history.length !== expectedTotal) return { ok: false as const, error: "A ficha já mudou. Atualize a prévia." };
  const blocked = classAdvanceBlock(history, classId, abilities, rules, cap);
  if (blocked) return { ok: false as const, error: blocked };
  const next = [...history, classId];
  return { ok: true as const, history: next, totalLevel: next.length,
    classLevel: classLevel(next, classId), firstClass: next[0]!,
    enteredNewClass: !history.includes(classId), levels: levelsByClass(next) };
}
