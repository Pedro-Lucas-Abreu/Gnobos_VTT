// SRD 5.2 conditions and what combat does with them on its own. Exhaustion has levels and is kept apart.
export const CONDITION_INFO = {
  blinded: ["Cego", "Ataca com desvantagem; é atacado com vantagem."],
  charmed: ["Enfeitiçado", "Não pode atacar quem o enfeitiçou (o mestre controla)."],
  deafened: ["Surdo", "Falha em testes que dependem de ouvir."],
  frightened: ["Amedrontado", "Ataca com desvantagem enquanto vê a fonte do medo e não se aproxima dela."],
  grappled: ["Agarrado", "Não se move; ataca com desvantagem quem não o agarrou."],
  incapacitated: ["Incapacitado", "Sem ação, ação bônus ou reação."],
  invisible: ["Invisível", "Ataca com vantagem; é atacado com desvantagem."],
  paralyzed: ["Paralisado", "Não age nem se move; é atacado com vantagem e todo acerto adjacente é crítico."],
  petrified: ["Petrificado", "Não age nem se move; é atacado com vantagem e sofre metade do dano."],
  poisoned: ["Envenenado", "Ataques e testes com desvantagem."],
  prone: ["Caído", "Ataca com desvantagem; adjacentes têm vantagem contra ele, os distantes, desvantagem."],
  restrained: ["Imobilizado", "Não se move; ataca com desvantagem e é atacado com vantagem."],
  stunned: ["Atordoado", "Não age; é atacado com vantagem e falha resistências de Força e Destreza."],
  unconscious: ["Inconsciente", "Não age nem se move, está caído; acerto adjacente é crítico."],
} as const satisfies Record<string, readonly [string, string]>;
export type CombatCondition = keyof typeof CONDITION_INFO;
export const COMBAT_CONDITIONS = Object.keys(CONDITION_INFO) as CombatCondition[];

type Held = readonly CombatCondition[];
const any = (held: Held, ...kinds: CombatCondition[]) => kinds.some(k => held.includes(k));

/** Advantage and disadvantage cancel out, however many sources each has. */
export function attackMode(attacker: Held, target: Held, adjacent: boolean, extraAdvantage = false, extraDisadvantage = false): "normal" | "advantage" | "disadvantage" {
  // Being unconscious includes being prone.
  const prone = any(target, "prone", "unconscious");
  const up = extraAdvantage || any(attacker, "invisible") || any(target, "blinded", "paralyzed", "petrified", "restrained", "stunned", "unconscious") || (prone && adjacent);
  const down = extraDisadvantage || any(attacker, "blinded", "frightened", "grappled", "poisoned", "prone", "restrained") || any(target, "invisible") || (prone && !adjacent);
  return up === down ? "normal" : up ? "advantage" : "disadvantage";
}
export const autoCritical = (target: Held, adjacent: boolean) => adjacent && any(target, "paralyzed", "unconscious");
export const failsDexSave = (target: Held) => any(target, "paralyzed", "petrified", "stunned", "unconscious");
export const slowsDexSave = (target: Held) => any(target, "restrained");
export const resistsAll = (target: Held) => any(target, "petrified");

/** SRD 5.2 exhaustion: each level takes 2 off every d20 test and 5 ft (one cell) off speed; six is death. */
export const MAX_EXHAUSTION = 6;
export const exhaustionPenalty = (level: number) => 2 * level;
export const exhaustionText = (level: number) =>
  level >= MAX_EXHAUSTION ? "Morto de exaustão." : `−${exhaustionPenalty(level)} em testes, ataques, resistências e iniciativa; deslocamento −${level} ${level === 1 ? "casa" : "casas"}.`;
