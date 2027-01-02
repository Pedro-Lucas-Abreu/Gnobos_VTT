import { CLASS_NAMES, type ClassId, type HeroList, type Sheet } from "../../../../../../packages/protocol/src/index.ts";
import { classLevelsOf, classListOf } from "../../../../../../packages/rules/src/progression/class-levels.ts";
import { alwaysPreparedForClass, traitSpells } from "../../../../../../packages/rules/src/progression/derive.ts";
import { magicInitiateGrants, touchedFeatGrants } from "../../../../../../packages/rules/src/progression/feat-mechanics.ts";

export type PersonalOrigin = Readonly<{
  classId?: ClassId;
  origin: string;
  status: "cantrip"|"prepared"|"book"|"always"|"arcanum"|"granted";
}>;
const LABELS: Record<PersonalOrigin["status"],string> = {
  cantrip:"Truque", prepared:"Preparada", book:"No grimório · não preparada", always:"Sempre preparada",
  arcanum:"Arcano místico", granted:"Concedida",
};
export const personalStatus = (entry:PersonalOrigin) => `${entry.origin}: ${LABELS[entry.status]}`;
export const isReady = (entries:readonly PersonalOrigin[])=>entries.some(e=>e.status!=="book");

/** All spell sources in one place. A multiclass spell can belong to more than one
 * class, and being written in the wizard's book does NOT make it prepared. */
export function personalSpells(sheet?:Sheet|null):ReadOnlyPersonal {
  const found = new Map<string, PersonalOrigin[]>();
  if (!sheet?.hero) return found;
  const add = (id:string,entry:PersonalOrigin) => {
    const previous=found.get(id)??[];
    if(!previous.some(e=>e.origin===entry.origin&&e.status===entry.status&&e.classId===entry.classId))found.set(id,[...previous,entry]);
  };
  for (const id of Object.keys(classLevelsOf(sheet)) as ClassId[]) {
    const origin=CLASS_NAMES[id], always=alwaysPreparedForClass(sheet,id);
    const kinds=[["cantrips","cantrip"],["spells","prepared"],["arcanum","arcanum"]] as const;
    const ready=new Set([...always,...kinds.flatMap(([list])=>classListOf(sheet,id,list))]);
    for(const [list,status] of kinds)
      for(const spellId of classListOf(sheet,id,list)) if(!always.includes(spellId))add(spellId,{classId:id,origin,status});
    for(const spellId of always)add(spellId,{classId:id,origin,status:"always"});
    for(const spellId of classListOf(sheet,id,"book"))if(!ready.has(spellId))add(spellId,{classId:id,origin,status:"book"});
  }
  for (const spellId of traitSpells(sheet)) add(spellId,{origin:"Espécie",status:"granted"});
  const grants=magicInitiateGrants(sheet);
  for(const grant of grants)add(grant.spellId,{origin:`Iniciado em Magia (${CLASS_NAMES[grant.list]})`,status:"granted"});
  const touched=touchedFeatGrants(sheet);
  for(const grant of touched)add(grant.spellId,{origin:grant.label,status:"always"});
  const explicit=new Set([...grants.map(g=>g.spellId),...touched.map(g=>g.spellId),...traitSpells(sheet)]);
  const extra=(["extraCantrips","extraSpells"] as const satisfies readonly HeroList[]).flatMap(id=>sheet.hero?.lists[id]??[]);
  for(const spellId of extra)if(!explicit.has(spellId)&&!found.has(spellId))add(spellId,{origin:"Escolha adicional",status:"granted"});
  return found;
}
export type ReadOnlyPersonal = ReadonlyMap<string,readonly PersonalOrigin[]>;
