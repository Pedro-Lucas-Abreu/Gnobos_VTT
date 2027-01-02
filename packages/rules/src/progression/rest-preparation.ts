/** Long-rest choices (SRD 5.2.1). This module changes selections, not rest resources or timing. */
import { CLASS_NAMES, parseRestPreparationPicks, type ClassId, type Sheet } from "../../../protocol/src/index.ts";
import { CATALOG, SPELLS, spellNamePt, type SpellRef } from "./catalog.ts";
import { classLevelOf, classLevelsOf, classListOf, validClassHistory, subclassOf } from "./class-levels.ts";
import type { Option } from "./choices.ts";
import { alwaysPreparedForClass, classSlotsOf } from "./derive.ts";
import {wildShapeOptions} from "./wild-shape.ts";
import { SCHOOL_NAMES } from "./gear-pt.ts";

const FULL = ["artificer", "cleric", "druid", "wizard"] as const;
const ONE = ["paladin", "ranger"] as const;
const SUPPORTED = [...FULL, ...ONE] as const;
type RestClassId = (typeof SUPPORTED)[number];
export type { RestPreparationPicks } from "../../../protocol/src/index.ts";
export type RestPreparationClass = Readonly<{
  classId: RestClassId;
  classLevel: number;
  mode: "all" | "one";
  /** Prepared-spell capacity from the individual class. Always-prepared spells are not included. */
  limit: number;
  current: readonly string[];
  options: readonly Option[];
  alwaysPrepared: readonly Option[];
  forms?: Readonly<{current:readonly string[];options:readonly Option[];limit:number}>;
  cantrips?: Readonly<{ current: readonly string[]; options: readonly Option[]; limit: number }>;
}>;
export type RestPreparationPlan = Readonly<{
  classes: readonly RestPreparationClass[];
  sheet: Sheet;
  error?: string;
}>;

const option = (spell: SpellRef): Option => ({
  id: spell.id, name: spellNamePt(spell.id), summary: SCHOOL_NAMES[spell.school] ?? spell.school,
  group: spell.level ? `Nível ${spell.level}` : "Truques",
});
const options = (filter: (spell: SpellRef) => boolean): Option[] => CATALOG.spells.filter(filter)
  .sort((a,b) => a.level-b.level || spellNamePt(a.id).localeCompare(spellNamePt(b.id), "pt-BR")).map(option);
const alwaysOption = (id: string): Option => {
  const spell = SPELLS.get(id);
  return { ...(spell ? option(spell) : { id, name:id, summary:"" }), locked:"Sempre preparada; não ocupa uma escolha" };
};

function preparationClasses(sheet: Sheet): RestPreparationClass[] {
  if (!sheet.hero || !validClassHistory(sheet)) return [];
  return SUPPORTED.flatMap((classId): RestPreparationClass[] => {
    const classLevel = classLevelOf(sheet, classId);
    if (!classLevel) return [];
    const table = CATALOG.classes[classId], always = new Set(alwaysPreparedForClass(sheet, classId));
    const top = classSlotsOf(sheet, classId).reduce((highest, count, index) => count ? index+1 : highest, 0);
    const book = classId === "wizard" ? new Set(classListOf(sheet, classId, "book")) : undefined;
    const current = classListOf(sheet, classId, "spells");
    return [{
      classId, classLevel, mode:(FULL as readonly string[]).includes(classId)?"all":"one", limit:table.prepared[classLevel-1] ?? 0,
      current, alwaysPrepared:[...always].map(alwaysOption),
      options:options(spell => spell.level > 0 && spell.level <= top && spell.classes.includes(classId) && !always.has(spell.id) && (!book || book.has(spell.id))),
      ...(classId==="druid"&&classLevel>=2?{forms:{current:classListOf(sheet,classId,"forms"),limit:classLevel>=8?8:classLevel>=4?6:4,options:wildShapeOptions(classLevel,subclassOf(sheet,classId)).filter(o=>!o.locked)}}:{}),
      ...((classId === "wizard" || classId === "artificer") ? { cantrips:{
        current:classListOf(sheet, classId, "cantrips"), limit:table.cantrips[classLevel-1] ?? 0,
        options:options(spell => !spell.level && spell.classes.includes(classId) && !always.has(spell.id)),
      }} : {}),
    }];
  });
}

function checkSelection({current,options,limit}: Pick<RestPreparationClass,"current"|"options"|"limit">, next: readonly string[], mode: "all" | "one", label: string): string | undefined {
  const picked = new Set(next), valid = new Set(options.map(item => item.id));
  if (next.length > limit || (mode === "all" && next.length !== limit)) return `${label}: escolha ${limit} ${label.includes("truque") ? "truques" : "magias"}.`;
  if (next.some(id => !valid.has(id))) return `${label}: há uma magia que não pertence à lista, ao grimório ou ao círculo permitido da classe, ou já está sempre preparada.`;
  if (mode === "one") {
    if (current.length !== next.length || current.filter(id => !picked.has(id)).length > 1 || next.filter(id => !current.includes(id)).length > 1)
      return `${label}: só é permitido trocar uma escolha por outra a cada descanso longo.`;
  }
}

type Replacement = Readonly<Partial<Record<"spells"|"cantrips"|"forms",readonly string[]>>>;
function replaceLists(sheet: Sheet, updates: ReadonlyMap<ClassId,Replacement>): Sheet {
  const hero=sheet.hero;
  if (!hero || !updates.size) return sheet;
  if (!hero.classHistory && !hero.classProgress) return { ...sheet, hero:{ ...hero, lists:{ ...hero.lists,...updates.get(sheet.classId as ClassId) } } };
  // Rebuild only the changed aggregate keys from independent class lists. A spell also
  // prepared by another class remains owned by that other class after replacement.
  const progress={...hero.classProgress};
  for(const [classId,lists] of updates) {
    const prior=progress[classId]!;
    progress[classId]={...prior,lists:{...prior.lists,...lists}};
  }
  const aggregate={...hero.lists};
  for(const key of ["spells","cantrips","forms"] as const) if([...updates.values()].some(update=>Object.hasOwn(update,key))) {
    aggregate[key]=[...new Set(Object.keys(classLevelsOf(sheet)).flatMap(id=>progress[id as ClassId]?.lists[key]??[]))];
  }
  return {...sheet,hero:{...hero,classProgress:progress,lists:aggregate}};
}

/** A full list is only for classes that can re-prepare it. The others may exchange
 * exactly one choice; omission always means retain existing selections. */
export function planRestPreparation(sheet: Sheet, rawPicks: unknown = {}): RestPreparationPlan {
  const classes=preparationClasses(sheet), failure=(error:string):RestPreparationPlan=>({classes,sheet,error});
  const picks=parseRestPreparationPicks(rawPicks);
  if(!picks) return failure("Escolhas de preparação inválidas.");
  const entries=Object.entries(picks.prepared??{});
  if(!entries.length && picks.wizardCantrips===undefined && picks.artificerCantrips===undefined && picks.druidForms===undefined) return {classes,sheet};
  if(!sheet.hero) return failure("A ficha ainda não tem escolhas de classe registradas.");
  if(!validClassHistory(sheet)) return failure("O histórico de classes não corresponde ao nível do personagem.");
  if(sheet.hero.classProgress && Object.keys(classLevelsOf(sheet)).some(id=>!sheet.hero!.classProgress![id as ClassId]))
    return failure("As escolhas de classe estão incompletas; confira a ficha com o mestre.");
  const updates=new Map<ClassId,Replacement>();
  for(const [classId,next] of entries) {
    const plan=classes.find(c=>c.classId===classId);
    if(!plan) return failure("Esta classe não pode trocar magias neste descanso.");
    const label=CLASS_NAMES[plan.classId], error=checkSelection(plan,next,plan.mode,label);
    if(error) return failure(error);
    updates.set(plan.classId,{spells:[...next]});
  }
  if(picks.wizardCantrips!==undefined) {
    const cantrips=classes.find(c=>c.classId==="wizard")?.cantrips;
    if(!cantrips) return failure("Só magos podem trocar um truque de classe neste descanso.");
    const error=checkSelection(cantrips,picks.wizardCantrips,"one","Mago · truques");
    if(error) return failure(error);
    updates.set("wizard",{...updates.get("wizard"),cantrips:[...picks.wizardCantrips]});
  }
  if(picks.artificerCantrips!==undefined) {
    const cantrips=classes.find(c=>c.classId==="artificer")?.cantrips;
    if(!cantrips) return failure("Só artífices podem trocar um truque do Artífice neste descanso.");
    const error=checkSelection(cantrips,picks.artificerCantrips,"one","Artífice · truques");
    if(error) return failure(error);
    updates.set("artificer",{...updates.get("artificer"),cantrips:[...picks.artificerCantrips]});
  }
  if(picks.druidForms!==undefined){
    const forms=classes.find(c=>c.classId==="druid")?.forms;
    if(!forms)return failure("Só druidas com Forma Selvagem podem trocar uma forma.");
    const next=picks.druidForms;
    if(next.length!==forms.current.length||next.length>forms.limit||forms.current.filter(id=>!next.includes(id)).length>1||next.filter(id=>!forms.current.includes(id)).length>1)return failure("Forma Selvagem: só uma troca por descanso longo.");
    if(next.some(id=>!forms.options.some(o=>o.id===id)))return failure("Forma Selvagem: criatura fora dos limites de ND ou voo do nível de druida.");
    updates.set("druid",{...updates.get("druid"),forms:[...next]});
  }
  return {classes,sheet:replaceLists(sheet,updates)};
}

/** Authoritative pure result for the server, which must validate and apply the rest once. */
export function applyRestPreparation(sheet: Sheet, picks: unknown): {sheet: Sheet} | {error: string} {
  const plan=planRestPreparation(sheet,picks);
  return plan.error ? {error:plan.error} : {sheet:plan.sheet};
}
