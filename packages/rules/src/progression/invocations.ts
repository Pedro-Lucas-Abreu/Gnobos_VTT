/** Eldritch Invocations. Stored as "id", or "id:target" for the ones that apply to a cantrip or feat. */
import { SPELLS, spellNamePt } from "./catalog.ts";
import { shortage, type Option, type Run } from "./choices.ts";
import { classOf, listOf } from "./derive.ts";
import { featOptions, takeFeat } from "./feats.ts";
import { FEATS } from "./features-pt.ts";
import { EMPTY_SUPPLEMENTAL, supplementalFeatName, type SupplementalCatalog } from "./supplemental.ts";
import { INVOCATIONS, TARGETS } from "./options-pt.ts";

const base = (entry: string) => entry.split(":")[0]!;
export function invocationName(entry: string, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): string {
  const target = entry.split(":")[1], name = INVOCATIONS[base(entry)]?.text[0] ?? entry;
  return target ? `${name} (${(SPELLS.has(target) ? spellNamePt(target) : FEATS[target]?.[0] ?? supplementalFeatName(target, supplemental) ?? target)})` : name;
}

export function invocationChoices(run: Run, before: number) {
  const { level } = run.sheet, column = classOf(run.sheet)!.resources.eldritch_invocations!, have = listOf(run.sheet, "invocations");
  if (before && have.length) {
    const [out] = run.ask({ id: "invocations-out", title: "Trocar uma invocação", hint: "Opcional, a cada nível. A escolhida sai e abre uma vaga.", min: 0, max: 1, options: have.map((id): Option => {
      const heir = have.find(other => INVOCATIONS[base(other)]?.needs === base(id));
      const locked = heir ? `${invocationName(heir, run.supplemental)} depende dela` : base(id) === "lessons-of-the-first-ones" ? "O talento já faz parte da ficha" : "";
      return { id, name: invocationName(id, run.supplemental), summary: "", ...(locked ? { locked } : {}) };
    }) });
    if (out) run.set("invocations", have.filter(id => id !== out));
  }
  const now = listOf(run.sheet, "invocations"), { max } = shortage(column, level, before, now.length);
  // A swap leaves a place that has to be filled, on top of what the level adds.
  const min = Math.min(max, shortage(column, level, before, 0).min + have.length - now.length);
  const cantrips = (kind: keyof typeof TARGETS) => TARGETS[kind].filter(id => run.has("cantrips", id));
  // A pact and what builds on it can be learned together.
  const owned = (id: string) => now.includes(id) || run.peek("invocations").includes(id);
  const picked = run.ask({ id: "invocations", title: "Invocações Místicas", hint: "Poderes do pacto que ficam com você.", min, max, options: max ? Object.entries(INVOCATIONS).map(([id, { text, level: at, needs, target }]): Option => {
    const locked = level < at ? `Exige nível ${at}` : needs && !owned(needs) ? `Exige ${INVOCATIONS[needs]!.text[0]}`
      : !target && now.includes(id) ? "Você já tem esta invocação"
      : target && target !== "feat" && !cantrips(target).some(c => !now.includes(`${id}:${c}`)) ? "Exige um truque de bruxo compatível" : "";
    return { id, name: text[0], summary: text[1], ...(locked ? { locked } : {}) };
  }) : [] });
  for (const id of picked) {
    const { text, target } = INVOCATIONS[id]!;
    if (!target) { run.add("invocations", [id]); continue; }
    if (target === "feat") {
      const [feat] = run.ask({ id: "lessons-feat", title: `${text[0]}: talento`, max: 1, options: featOptions(run, "origin") });
      if (feat) { run.add("invocations", [`${id}:${feat}`]); takeFeat(run, feat, `lessons-${feat}`); }
      continue;
    }
    const [cantrip] = run.ask({ id: `invocation-${id}`, title: `${text[0]}: truque`, max: 1,
      options: cantrips(target).map(c => ({ id: c, name: spellNamePt(c), summary: "", ...(now.includes(`${id}:${c}`) ? { locked: "Já escolhido" } : {}) })) });
    if (cantrip) run.add("invocations", [`${id}:${cantrip}`]);
  }
}
