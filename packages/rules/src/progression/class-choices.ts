/** Choices that only one class or subclass asks for. Levels and lists follow the SRD 5.2.1 feature texts. */
import { ABILITY_IDS, type ClassId, type SkillId } from "../../../protocol/src/index.ts";
import { BEASTS, CATALOG, SPELLS } from "./catalog.ts";
import { shortage, type Option, type Run } from "./choices.ts";
import { listOf, topSlot } from "./derive.ts";
import { featOption, featOptions } from "./feats.ts";
import { OPTIONS } from "./features-pt.ts";
import { LANGUAGE_NAMES } from "./gear-pt.ts";
import { spellOptions } from "./spells.ts";

/** Lists the project's data source does not include, so they cannot be offered as cards. */
const UNLISTED = "A base do SRD usada pelo projeto não traz esta lista. Confira com o mestre e anote os nomes; pode ficar para depois.";
const METAMAGIC = Array.from({ length: 20 }, (_, i) => i < 1 ? 0 : i < 9 ? 2 : i < 16 ? 4 : 6);
const FORMS = Array.from({ length: 20 }, (_, i) => i < 1 ? 0 : i < 3 ? 4 : i < 7 ? 6 : 8);
const STUDY: SkillId[] = ["arcana", "history", "investigation", "medicine", "nature", "religion"];
const optionCard = (id: string): Option => ({ id, name: OPTIONS[id]![0], summary: OPTIONS[id]![1] });

export function classChoices(run: Run, before: number) {
  const { classId, level } = run.sheet, table = CATALOG.classes[classId as ClassId], subclass = run.sheet.hero!.subclass;
  const now = (at: number) => before < at && at <= level;
  /** One pick out of a named group, kept for good. */
  const pickOne = (at: number, group: string, title: string, hint = "") => {
    if (level < at || listOf(run.sheet, "options").some(o => o.startsWith(`${group}:`))) return;
    const picked = run.ask({ id: group, title, hint, min: now(at) ? 1 : 0, max: 1, options: Object.keys(OPTIONS).filter(o => o.startsWith(`${group}:`)).map(optionCard) });
    run.add("options", picked);
    return picked[0];
  };
  const expertise = (at: number, count: number, only?: readonly SkillId[]) => {
    if (now(at)) run.train(run.ask({ id: `expertise-${classId}-${at}`, title: "Especialização", hint: "Dobre a proficiência em perícias que você já domina.", max: count, options: run.expertiseOptions(only) }), 2);
  };
  const languages = (at: number, count: number) => {
    if (now(at)) run.add("languages", run.ask({ id: `languages-${classId}`, title: "Idiomas", max: count,
      options: Object.entries(LANGUAGE_NAMES).map(([id, name]) => ({ id, name, summary: "", ...(run.has("languages", id) ? { locked: "Você já fala" } : {}) })) }));
  };
  const style = (wanted: number, extra?: string) => {
    if (level < 2 && classId !== "fighter") return;
    const missing = wanted - listOf(run.sheet, "styles").length, due = classId === "fighter" || now(2);
    const picked = run.ask({ id: `style-${classId}`, title: "Estilo de luta", hint: before ? "" : "Defesa é a recomendação do SRD para começar.", min: due ? missing : 0, max: missing,
      options: [...featOptions(run, "fighting-style"), ...(extra ? [optionCard(extra)] : [])] });
    run.add("styles", picked);
    if (extra && picked.includes(extra)) run.fresh.add("bonus-cantrips");
  };
  /** Free text, for lists the catalog lacks. */
  const written = (list: "metamagic" | "invocations", title: string, column: readonly (number | string)[]) => {
    const have = listOf(run.sheet, list);
    if (before && have.length) {
      const [out] = run.ask({ id: `${list}-out`, title: `${title}: trocar`, hint: "Opcional, a cada nível. A escolhida sai e abre uma vaga.", min: 0, max: 1, options: have.map(id => ({ id, name: id, summary: "" })) });
      if (out) run.set(list, have.filter(id => id !== out));
    }
    const { max } = shortage(column, level, before, listOf(run.sheet, list).length);
    run.add(list, run.ask({ id: list, title, hint: UNLISTED, min: 0, max, text: true }));
  };

  switch (classId) {
    case "barbarian":
      if (now(3)) run.train(run.ask({ id: "primal-knowledge", title: "Conhecimento Primitivo: perícia", max: 1, options: run.skillOptions(table.skills.from) }), 1);
      if (now(20)) { run.raise("str", 4, 25); run.raise("con", 4, 25); }
      break;
    case "bard": {
      if (now(3) && subclass === "college-of-lore") run.train(run.ask({ id: "lore-skills", title: "Colégio do Conhecimento: perícias", max: 3, options: run.skillOptions() }), 1);
      expertise(2, 2); expertise(9, 2);
      const discoveries = () => spellOptions(run, s => s.classes.some(c => ["cleric", "druid", "wizard"].includes(c)), topSlot(run.sheet));
      const extra = [...listOf(run.sheet, "extraCantrips"), ...listOf(run.sheet, "extraSpells")];
      if (before >= 6 && subclass === "college-of-lore" && extra.length) {
        const [out] = run.ask({ id: "discovery-out", title: "Descobertas Mágicas: trocar uma", hint: "Opcional, a cada nível.", min: 0, max: 1, options: extra.map(id => ({ id, name: SPELLS.get(id)!.name, summary: "" })) });
        const [next] = out ? run.ask({ id: "discovery-in", title: "Descobertas Mágicas: a nova", max: 1, options: discoveries() }) : [];
        if (out && next) for (const list of ["extraCantrips", "extraSpells"] as const)
          run.set(list, [...listOf(run.sheet, list).filter(id => id !== out), ...(!!SPELLS.get(next)!.level === (list === "extraSpells") ? [next] : [])]);
      }
      if (now(6) && subclass === "college-of-lore") {
        const found = run.ask({ id: "discoveries", title: "Descobertas Mágicas", hint: "De clérigo, druida ou mago. Ficam sempre preparadas.", max: 2, options: discoveries() });
        run.add("extraCantrips", found.filter(id => !SPELLS.get(id)!.level)); run.add("extraSpells", found.filter(id => SPELLS.get(id)!.level));
      }
      break;
    }
    case "cleric":
      if (pickOne(1, "divine-order", "Ordem Divina") === "divine-order:thaumaturge") run.fresh.add("bonus-cantrips");
      pickOne(7, "blessed-strikes", "Golpes Abençoados");
      break;
    case "druid": {
      if (pickOne(1, "primal-order", "Ordem Primitiva") === "primal-order:magician") run.fresh.add("bonus-cantrips");
      pickOne(7, "elemental-fury", "Fúria Elemental");
      const { min, max } = shortage(FORMS, level, before, listOf(run.sheet, "forms").length), cr = level >= 8 ? 1 : level >= 4 ? 0.5 : 0.25;
      run.add("forms", run.ask({ id: "forms", title: "Formas de Forma Selvagem", hint: "Rato, cavalo de montaria, aranha e lobo são as sugestões do SRD. Uma pode mudar a cada descanso longo.", min, max,
        options: max ? [...BEASTS.values()].sort((a, b) => a.cr - b.cr).map(b => ({ id: b.id, name: b.name, summary: b.fly ? "Voa" : "", group: `ND ${b.cr === 0.125 ? "1/8" : b.cr === 0.25 ? "1/4" : b.cr === 0.5 ? "1/2" : b.cr}`,
          ...(run.has("forms", b.id) ? { locked: "Você já conhece" } : b.cr > cr ? { locked: b.cr > 1 ? "Forte demais para Forma Selvagem" : `Exige nível ${b.cr > 0.5 ? 8 : 4}` } : b.fly && level < 8 ? { locked: "Formas que voam exigem nível 8" } : {}) })) : [] }));
      break;
    }
    case "fighter":
      if (before) run.swap("styles", "style", "Trocar estilo de luta", "Opcional, a cada nível de guerreiro.", id => ({ ...featOption(run, CATALOG.feats.find(f => f.id === id)!), locked: undefined }), () => featOptions(run, "fighting-style"));
      style(1 + Number(subclass === "champion" && level >= 7));
      break;
    case "monk":
      if (now(14)) run.save(ABILITY_IDS);
      if (now(20)) { run.raise("dex", 4, 25); run.raise("wis", 4, 25); }
      break;
    case "paladin": style(1, "blessed-warrior"); break;
    case "ranger":
      style(1, "druidic-warrior"); expertise(2, 1); languages(2, 2); expertise(9, 2);
      if (subclass === "hunter") { pickOne(3, "hunters-prey", "Presa do Caçador", "Pode ser trocada em qualquer descanso."); pickOne(7, "defensive-tactics", "Táticas Defensivas", "Pode ser trocada em qualquer descanso."); }
      break;
    case "rogue":
      expertise(1, 2); expertise(6, 2); languages(1, 1);
      if (now(15)) run.save(["wis", "cha"]);
      break;
    case "sorcerer":
      written("metamagic", "Metamagia", METAMAGIC);
      if (subclass === "draconic-sorcery") pickOne(6, "elemental-affinity", "Afinidade Elemental");
      break;
    case "warlock": {
      written("invocations", "Invocações Místicas", table.resources.eldritch_invocations!);
      const arcanum = (spell: number) => spellOptions(run, s => s.level === spell && s.classes.includes("warlock"));
      if (before) run.swap("arcanum", "arcanum", "Trocar um Arcano Místico", "Opcional, por outra magia do mesmo nível.", id => ({ id, name: SPELLS.get(id)!.name, summary: `Nível ${SPELLS.get(id)!.level}` }), out => arcanum(SPELLS.get(out)!.level));
      for (const [at, spell] of [[11, 6], [13, 7], [15, 8], [17, 9]] as const) {
        if (level < at || listOf(run.sheet, "arcanum").some(id => SPELLS.get(id)!.level === spell)) continue;
        run.add("arcanum", run.ask({ id: `arcanum-${spell}`, title: `Arcano Místico de nível ${spell}`, min: now(at) ? 1 : 0, max: 1, options: arcanum(spell) }));
      }
      break;
    }
    case "wizard": expertise(2, 1, STUDY); break;
  }
}
