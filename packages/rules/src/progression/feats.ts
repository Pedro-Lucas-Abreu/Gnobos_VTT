import { ABILITY_IDS, ABILITY_NAMES, SKILL_IDS, SKILLS, type AbilityId, type ClassId } from "../../../protocol/src/index.ts";
import { CATALOG, FEAT_REFS, SPELLS, type FeatRef } from "./catalog.ts";
import type { Option, Run } from "./choices.ts";
import { FEATS } from "./features-pt.ts";
import { TOOL_NAMES } from "./gear-pt.ts";
import { spellOption } from "./spells.ts";
import { castingProgressionForClass, listOf } from "./derive.ts";
import { ATTRIBUTE_FEAT_RULES, BOON_ABILITY_PREFIX, GREAT_WEAPON_MASTER_FEAT, KEEN_MIND_FEAT, OBSERVANT_FEAT, SKILL_FEAT_RULES, MENTAL_ABILITIES, TOUCHED_RULES, WAR_CASTER_FEAT, featAutomation, isAttributeFeat, isSkillFeat, isTouchedFeat, reviewedFeatAbilityRecord, reviewedFeatSkillRecord, touchedFeatGrants, touchedFeatSpellRecord, touchedSpellEligible } from "./feat-mechanics.ts";
export { featAutomation } from "./feat-mechanics.ts";
import { isManualFeat, manualFeatText, supplementalFeatName, type ManualFeat } from "./supplemental.ts";

const LISTS = [["cleric", "Clérigo"], ["druid", "Druida"], ["wizard", "Mago"]] as const;
const TYPE_NAMES: Record<FeatRef["type"], string> = { origin: "Origem", general: "Gerais", "fighting-style": "Estilo de luta", "epic-boon": "Dádivas épicas" };
type FeatRequirement = Readonly<{ abilities?: readonly AbilityId[]; score?: number; message?: string }>;
const TRAINING_REQUIREMENTS: Readonly<Record<string, readonly [string, string]>> = {
  "hb-f-heavy-armor-master": ["heavy-armor", "armadura pesada"],
  "hb-f-heavily-armored": ["medium-armor", "armadura média"],
  "hb-f-medium-armor-master": ["medium-armor", "armadura média"],
  "hb-f-moderately-armored": ["light-armor", "armadura leve"],
};
const REQUIREMENTS: Readonly<Record<string, FeatRequirement>> = {
  grappler: { abilities: ["str", "dex"], score: 13, message: "Exige Força ou Destreza 13" },
  [GREAT_WEAPON_MASTER_FEAT]:{abilities:["str"],score:13,message:"Exige Força 13"},
  [OBSERVANT_FEAT]:{abilities:["int","wis"],score:13,message:"Exige Inteligência ou Sabedoria 13"},
  [KEEN_MIND_FEAT]:{abilities:["int"],score:13,message:"Exige Inteligência 13"},
  "hb-f-athlete":{abilities:["str","dex"],score:13,message:"Exige Força ou Destreza 13"},
  "hb-f-actor":{abilities:["cha"],score:13,message:"Exige Carisma 13"},
  speedy: {abilities:["dex","con"],score:13,message:"Exige Destreza ou Constituição 13"},
};
const hasFeature = (run: Run, suffix: string) => {
  const classId = run.sheet.classId as ClassId | "";
  const levels = run.classLevels ?? (classId ? { [classId]: run.sheet.level } : {});
  if(suffix==="spellcasting"&&(run.otherSpellcasting||(classId&&castingProgressionForClass(run.sheet,classId)?.factor==="third")))return true;
  return Object.entries(levels).some(([id, level]) =>
    typeof level === "number" && CATALOG.classes[id as ClassId]?.features.some(([feature, from]) => feature.endsWith(`-${suffix}`) && from <= level));
};

export function featOption(run: Run, feat: FeatRef | ManualFeat): Option {
  if ("manual" in feat) {
    const locked = run.has("feats", feat.id) || run.has("styles", feat.id) ? "Você já tem este talento"
      : run.totalLevel < feat.level ? `Exige nível ${feat.level}`
      : feat.type === "fighting-style" && !hasFeature(run, "fighting-style") ? "Exige o traço Estilo de Luta" : "";
    return { id: feat.id, name: feat.name, summary: manualFeatText(feat), group: TYPE_NAMES[feat.type], ...(locked ? { locked } : {}) };
  }
  const [name, summary] = FEATS[feat.id] ?? [feat.name, ""], { abilities } = run.sheet;
  const level = run.totalLevel ?? run.sheet.level, requirement = REQUIREMENTS[feat.id];
  const owned = run.has("feats", feat.id) || run.has("styles", feat.id)
    || feat.id === "dueling" && (run.has("feats", "hb-f-dueling") || run.has("styles", "hb-f-dueling"));
  const training = TRAINING_REQUIREMENTS[feat.id];
  const locked = owned && !feat.repeatable ? "Você já tem este talento"
    : level < feat.level ? `Exige nível ${feat.level}`
    : feat.feature === "Fighting Style" && !hasFeature(run, "fighting-style") ? "Exige o traço Estilo de Luta"
    : training && !run.training.includes(training[0]) ? `Exige treinamento com ${training[1]}`
    : feat.feature === "Spellcasting" && !hasFeature(run, "spellcasting") ? "Exige o traço Conjuração"
    : feat.feature === "Spellcasting or Pact Magic" && !hasFeature(run,"spellcasting") && !hasFeature(run,"pact-magic") ? "Exige Conjuração ou Magia de Pacto"
    : requirement?.abilities && !requirement.abilities.some(a => abilities[a] >= requirement.score!) ? requirement.message!
    : feat.id === "magic-initiate" && LISTS.every(([id]) => run.has("options", `magic-initiate:${id}`)) ? "Você já escolheu as três listas" : "";
  const auto = featAutomation(feat.id);
  return { id: feat.id, name, summary: `${summary} ${auto.label}: ${auto.detail}`.trim(), group: TYPE_NAMES[feat.type], ...(locked ? { locked } : {}) };
}
export const featOptions = (run: Run, type?: FeatRef["type"]): Option[] =>
  [...CATALOG.feats, ...run.supplemental.feats.filter(f=>!f.referenceOnly)].filter(f => !type || f.type === type).map(f => featOption(run, f));
/** Previously chosen styles remain readable and may be changed if their manual record was removed. */
export function existingFeatOption(run: Run, id: string): Option {
  const found = FEAT_REFS.get(id === "hb-f-dueling" ? "dueling" : id) ?? run.supplemental.feats.find(f => f.id === id);
  return found ? { ...featOption(run, found), id, locked: undefined }
    : { id, name: supplementalFeatName(id, run.supplemental) ?? id, summary: "Registro anterior; confira as regras com o mestre." };
}
/** A class ASI or an epic boon may choose any qualifying feat. Retain locked entries for comparison. */
export const featOptionsForLevel = (run: Run, epic = false): Option[] =>
  featOptions(run).sort((a, b) => epic ? Number(b.group === TYPE_NAMES["epic-boon"]) - Number(a.group === TYPE_NAMES["epic-boon"]) : 0);

/** Adds a feat and asks for everything it lets the player choose. */
export function takeFeat(run: Run, id: string, prefix: string, only?: string) {
  // A table option is an explicit manual record, never a grant of stock mechanics.
  if (isManualFeat(id)) {
    if (run.supplemental.feats.some(f => f.id === id&&!f.referenceOnly)) run.add("feats", [id]);
    return;
  }
  const feat = FEAT_REFS.get(id);
  if (!feat) return;
  run.add("feats", [id]);
  const name = FEATS[id]![0];
  const raise = (from: readonly AbilityId[], cap: number, points: number) => {
    const picked = run.ask({ id: `${prefix}-abilities`, title: `${name}: atributos`, hint: points === 2 ? "Dois pontos: os dois no mesmo atributo ou um em cada." : "Um ponto.",
      max: points, options: run.abilityOptions(from, cap, points) });
    for (const a of picked) run.raise(a as AbilityId, 1, cap);
    return picked;
  };
  if (id === "ability-score-improvement") raise(ABILITY_IDS, 20, 2);
  if (id === "grappler") raise(["str", "dex"], 20, 1);
  if(id==="speedy")raise(["dex","con"],20,1);
  if(id==="resilient"){
    const [ability]=run.ask({id:`${prefix}-abilities`,title:"Resiliente: resistência",max:1,options:ABILITY_IDS.map(a=>({id:a,name:ABILITY_NAMES[a],summary:`Hoje ${run.sheet.abilities[a]}`,...(run.sheet.saves.includes(a)?{locked:"Já é proficiente nesta resistência"}:{})}))});
    if(ability){run.raise(ability as AbilityId,1,20);run.save([ability as AbilityId]);}
  }
  if(id==="skill-expert"){
    raise(ABILITY_IDS,20,1);
    run.train(run.ask({id:`${prefix}-skill`,title:"Especialista: proficiência",max:1,options:run.skillOptions()}),1);
    run.train(run.ask({id:`${prefix}-expertise`,title:"Especialista: especialização",max:1,options:run.expertiseOptions()}),2);
  }
  if(id===GREAT_WEAPON_MASTER_FEAT){
    run.raise("str",1,20);run.add("options",[reviewedFeatAbilityRecord(id,"str")]);
    return;
  }
  if(isAttributeFeat(id)){
    const rule=ATTRIBUTE_FEAT_RULES[id], [picked]=rule.abilities.length===1?rule.abilities:run.ask({id:`${prefix}-abilities`,title:`${name}: atributos`,max:1,
      options:rule.abilities.map(a=>({id:a,name:ABILITY_NAMES[a],summary:run.sheet.abilities[a]>=20?`Hoje ${run.sheet.abilities[a]} · sem aumento acima do limite`:`Hoje ${run.sheet.abilities[a]} · +1`}))});
    const ability=rule.abilities.find(a=>a===picked);
    if(!ability)return;
    run.raise(ability,1,20);run.add("options",[reviewedFeatAbilityRecord(id,ability)]);
    return;
  }
  if(isSkillFeat(id)){
    const rule=SKILL_FEAT_RULES[id], [picked]=rule.abilities.length===1?rule.abilities:run.ask({id:`${prefix}-abilities`,title:`${name}: atributos`,max:1,
      options:rule.abilities.map(a=>({id:a,name:ABILITY_NAMES[a],summary:run.sheet.abilities[a]>=20?`Hoje ${run.sheet.abilities[a]} · sem aumento acima do limite`:`Hoje ${run.sheet.abilities[a]} · +1`}))});
    const ability=rule.abilities.find(a=>a===picked);
    if(!ability)return;
    run.raise(ability,1,20);run.add("options",[reviewedFeatAbilityRecord(id,ability)]);
    const [pickedSkill]=run.ask({id:`${prefix}-skill`,title:`${name}: perícia`,max:1,options:rule.skills.map(skill=>({
      id:skill,name:SKILLS[skill][0],summary:run.sheet.skills[skill]===2?"Já tem especialização; mantém o valor":run.sheet.skills[skill]===1?"Ganha especialização":"Ganha proficiência",
    }))});
    const skill=rule.skills.find(s=>s===pickedSkill);
    if(skill){
      run.train([skill],run.sheet.skills[skill]?2:1);
      run.add("options",[reviewedFeatSkillRecord(id,skill)]);
    }
    return;
  }
  if(id===WAR_CASTER_FEAT||isTouchedFeat(id)){
    const [picked]=run.ask({id:`${prefix}-abilities`,title:`${name}: atributos`,hint:"Escolha Inteligência, Sabedoria ou Carisma (+1 até 20).",max:1,
      options:MENTAL_ABILITIES.map(a=>({id:a,name:ABILITY_NAMES[a],summary:run.sheet.abilities[a]>=20?`Hoje ${run.sheet.abilities[a]} · sem aumento acima do limite`:`Hoje ${run.sheet.abilities[a]} · +1`}))});
    const ability=MENTAL_ABILITIES.find(a=>a===picked);
    if(!ability)return;
    run.raise(ability,1,20);run.add("options",[reviewedFeatAbilityRecord(id,ability)]);
    if(isTouchedFeat(id)){
      const rule=TOUCHED_RULES[id];
      const [chosen]=run.ask({id:`${prefix}-spell`,title:`${name}: magia de nível 1`,hint:`Sempre preparada. ${rule.fixed==="misty-step"?"Passo Nebuloso":"Invisibilidade"} também é concedida automaticamente; cada magia tem uso gratuito independente por descanso longo.`,max:1,
        options:[...SPELLS.values()].filter(spell=>touchedSpellEligible(id,spell)).map(spell=>spellOption(run,spell,1,new Set()))});
      if(!chosen)return;
      run.add("options",[touchedFeatSpellRecord(id,chosen)]);
      run.add("extraSpells",[rule.fixed,chosen].filter(spell=>!run.has("extraSpells",spell)));
    }
    return;
  }
  if (feat.type === "epic-boon") {
    const [ability] = raise(id==="boon-of-spell-recall"?MENTAL_ABILITIES:ABILITY_IDS, 30, 1);
    if (id === "boon-of-irresistible-offense" && ability) run.add("options", [BOON_ABILITY_PREFIX + ability]);
  }
  if(id==="boon-of-skill"){
    run.train(SKILL_IDS.filter(skill=>!run.sheet.skills[skill]),1);
    run.train(run.ask({id:`${prefix}-expertise`,title:"Dádiva da Perícia: especialização",max:1,options:run.expertiseOptions()}),2);
  }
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
    const from = (level: number) => [...SPELLS.values()].filter(s => s.level === level && s.classes.includes(list)).map(s => spellOption(run, s, 9, new Set()));
    const cantrips = run.ask({ id: `${prefix}-cantrips-${list}`, title: `${name}: truques`, max: 2, options: from(0) });
    const spells = run.ask({ id: `${prefix}-spell-${list}`, title: `${name}: magia de nível 1`, hint: "Sempre preparada, e grátis uma vez por descanso longo.", max: 1, options: from(1) });
    const legacy = [...cantrips.filter(s => run.has("extraCantrips", s)), ...spells.filter(s => run.has("extraSpells", s))]
      .filter(s => !touchedFeatGrants(run.sheet).some(g=>g.spellId===s) && !listOf(run.sheet, "options").some(o => (o.startsWith("magic-initiate-cantrip:") || o.startsWith("magic-initiate-spell:") || o.startsWith("lore-discovery:") || o.startsWith("legacy-extra:")) && o.endsWith(`:${s}`)));
    run.add("options", legacy.map(s => `legacy-extra:${s}`));
    run.add("extraCantrips", cantrips.filter(s => !run.has("extraCantrips", s)));
    run.add("extraSpells", spells.filter(s => !run.has("extraSpells", s)));
    run.add("options", [...cantrips.map(s => `magic-initiate-cantrip:${list}:${s}`), ...spells.map(s => `magic-initiate-spell:${list}:${s}`)]);
  }
}


/**
 * Feat spells remember their own list and spellcasting ability. Do not infer the
 * source for a legacy sheet: a spare spell could come from a class feature instead.
 */
export function magicInitiateSwap(run: Run) {
  const records = listOf(run.sheet, "options").filter(o => /^magic-initiate-(cantrip|spell):[^:]+:[^:]+$/.test(o));
  if (!records.length) return;
  const [out] = run.ask({ id: "magic-initiate-swap-out", title: "Iniciado em Magia: trocar uma magia", hint: "Opcional, ao ganhar um nível. A nova magia deve ser da mesma lista e nível.", min: 0, max: 1,
    options: records.flatMap(record => {
      const [, list, id] = record.split(":"), spell = SPELLS.get(id!);
      return spell ? [{ ...spellOption(run, spell, 9, new Set()), id: record, summary: LISTS.find(([key]) => key === list)?.[1] ?? "" }] : [];
    }) });
  if (!out) return;
  const [kind, list, id] = out.split(":"), old = SPELLS.get(id!);
  if (!old) return;
  const prefix = `${kind}:${list}:`;
  const owned = new Set(records.filter(record => record.startsWith(prefix)).map(record => record.slice(prefix.length)));
  const [next] = run.ask({ id: "magic-initiate-swap-in", title: "Iniciado em Magia: a nova magia", max: 1,
    options: [...SPELLS.values()].filter(s => s.level === old.level && s.classes.includes(list!)).map(s => spellOption(run, s, 9, owned)) });
  if (!next) return;
  const listName = old.level ? "extraSpells" : "extraCantrips";
  const previous = listOf(run.sheet, listName);
  // Keep an old spell when another feat list or class feature also grants it.
  const keep = touchedFeatGrants(run.sheet).some(g=>g.spellId===id) || records.some(record => record !== out && record.endsWith(`:${id}`))
    || listOf(run.sheet, "options").some(record => record === `lore-discovery:${id}` || record === `legacy-extra:${id}`);
  run.set(listName, [...new Set([...previous.filter(s => keep || s !== id), next])]);
  run.set("options", listOf(run.sheet, "options").map(record => record === out ? prefix + next : record));
}
