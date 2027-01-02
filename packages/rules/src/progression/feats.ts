import { ABILITY_IDS, ABILITY_NAMES, CASTING_ABILITY, type AbilityId } from "../../../protocol/src/index.ts";
import { CATALOG, FEAT_REFS, SPELLS, type FeatRef } from "./catalog.ts";
import type { Option, Run } from "./choices.ts";
import { FEATS } from "./features-pt.ts";
import { TOOL_NAMES } from "./gear-pt.ts";
import { spellOption } from "./spells.ts";

const LISTS = [["cleric", "Clérigo"], ["druid", "Druida"], ["wizard", "Mago"]] as const;
const TYPE_NAMES: Record<FeatRef["type"], string> = { origin: "Origem", general: "Gerais", "fighting-style": "Estilo de luta", "epic-boon": "Dádivas épicas" };
const hasFightingStyle = (run: Run) => {
  const { classId, level } = run.sheet;
  return classId === "fighter" || (classId === "paladin" || classId === "ranger") && level >= 2;
};

export function featOption(run: Run, feat: FeatRef): Option {
  const [name, summary] = FEATS[feat.id]!, { classId, level, abilities } = run.sheet;
  const owned = run.has("feats", feat.id) || run.has("styles", feat.id);
  const locked = owned && !feat.repeatable ? "Você já tem este talento"
    : level < feat.level ? `Exige nível ${feat.level}`
    : feat.feature === "Fighting Style" && !hasFightingStyle(run) ? "Exige o traço Estilo de Luta"
    : feat.feature === "Spellcasting" && !(classId && CASTING_ABILITY[classId]) ? "Exige o traço Conjuração"
    : feat.id === "grappler" && abilities.str < 13 && abilities.dex < 13 ? "Exige Força ou Destreza 13"
    : feat.id === "magic-initiate" && LISTS.every(([id]) => run.has("options", `magic-initiate:${id}`)) ? "Você já escolheu as três listas" : "";
  return { id: feat.id, name, summary, group: TYPE_NAMES[feat.type], ...(locked ? { locked } : {}) };
}
export const featOptions = (run: Run, type?: FeatRef["type"]): Option[] =>
  CATALOG.feats.filter(f => !type || f.type === type).map(f => featOption(run, f));

/** Adds a feat and asks for everything it lets the player choose. */
export function takeFeat(run: Run, id: string, prefix: string, only?: string) {
  run.add("feats", [id]);
  const feat = FEAT_REFS.get(id)!, name = FEATS[id]![0];
  const raise = (from: readonly AbilityId[], cap: number, points: number) => {
    const picked = run.ask({ id: `${prefix}-abilities`, title: `${name}: atributos`, hint: points === 2 ? "Dois pontos: os dois no mesmo atributo ou um em cada." : "Um ponto.",
      max: points, options: run.abilityOptions(from, cap, points) });
    for (const a of picked) run.raise(a as AbilityId, 1, cap);
  };
  if (id === "ability-score-improvement") raise(ABILITY_IDS, 20, 2);
  if (id === "grappler") raise(["str", "dex"], 20, 1);
  if (feat.type === "epic-boon") raise(ABILITY_IDS, 30, 1);
  if (id === "skilled") {
    const picked = run.ask({ id: `${prefix}-proficiencies`, title: `${name}: proficiências`, hint: "Perícias ou ferramentas.", max: 3, options: [
      ...run.skillOptions().map(o => ({ ...o, group: "Perícias" })),
      ...Object.entries(TOOL_NAMES).map(([tool, label]) => ({ id: `tool:${tool}`, name: label, summary: "", group: "Ferramentas", ...(run.has("tools", tool) ? { locked: "Você já é proficiente" } : {}) })),
    ] });
    run.train(picked.filter(p => !p.startsWith("tool:")), 1);
    run.add("tools", picked.filter(p => p.startsWith("tool:")).map(p => p.slice(5)));
  }
  if (id === "magic-initiate") {
    const [list] = run.ask({ id: `${prefix}-list`, title: `${name}: lista de magias`, max: 1, options: LISTS.map(([cls, label]) => ({
      id: cls, name: label, summary: "Truques e magia desta lista",
      ...(run.has("options", `magic-initiate:${cls}`) ? { locked: "Lista já escolhida" } : only && only !== cls ? { locked: "Seu antecedente define a lista" } : {}) })) });
    if (!list) return;
    run.add("options", [`magic-initiate:${list}`]);
    const [ability] = run.ask({ id: `${prefix}-casting`, title: `${name}: atributo de conjuração`, max: 1,
      options: (["int", "wis", "cha"] as const).map(a => ({ id: a, name: ABILITY_NAMES[a], summary: `Hoje ${run.sheet.abilities[a]}` })) });
    if (ability) run.add("options", [`magic-initiate-${list}:${ability}`]);
    const from = (level: number) => [...SPELLS.values()].filter(s => s.level === level && s.classes.includes(list)).map(s => spellOption(run, s));
    run.add("extraCantrips", run.ask({ id: `${prefix}-cantrips-${list}`, title: `${name}: truques`, max: 2, options: from(0) }));
    run.add("extraSpells", run.ask({ id: `${prefix}-spell-${list}`, title: `${name}: magia de nível 1`, hint: "Sempre preparada, e grátis uma vez por descanso longo.", max: 1, options: from(1) }));
  }
}

