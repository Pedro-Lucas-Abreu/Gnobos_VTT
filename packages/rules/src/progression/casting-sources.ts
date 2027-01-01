import { ABILITY_NAMES, CASTING_ABILITY, CLASS_NAMES, abilityMod, type AbilityId, type ClassId, type Sheet } from "../../../protocol/src/index.ts";
import { spellCastingClasses, spellcastingAbilityFor, traitSpells } from "./derive.ts";
import { magicInitiateGrants } from "./feat-mechanics.ts";

/** A known spell may be gained independently from different classes or feats. */
export type CastingSource = Readonly<{ id: string; label: string; ability: AbilityId; modifier: number; classId?: ClassId; freeUseKey?: string }>;

export function castingSourcesFor(sheet: Sheet, spellId: string): readonly CastingSource[] {
  const source = (id:string,label:string,ability:AbilityId,more:Partial<CastingSource>={}):CastingSource =>
    ({id,label:`${label} · ${ABILITY_NAMES[ability]}`,ability,modifier:abilityMod(sheet.abilities[ability]),...more});
  const found: CastingSource[] = [];
  for(const id of spellCastingClasses(sheet,spellId)){
    const ability=CASTING_ABILITY[id];if(ability)found.push(source(`class:${id}`,CLASS_NAMES[id],ability,{classId:id}));
  }
  for(const grant of magicInitiateGrants(sheet).filter(g=>g.spellId===spellId))
    found.push(source(`feat:magic-initiate:${grant.list}`,`Iniciado em Magia (${CLASS_NAMES[grant.list]})`,grant.ability,grant.freeUseKey?{freeUseKey:grant.freeUseKey}:{}));
  if(traitSpells(sheet).includes(spellId)){
    const picked=sheet.hero?.lists.options?.find(o=>o.startsWith("species-casting:"))?.split(":")[1] as AbilityId|undefined;
    const ability=picked&&Object.hasOwn(ABILITY_NAMES,picked)?picked:(!found.length?spellcastingAbilityFor(sheet,spellId):undefined);
    if(ability)found.push(source("species","Espécie",ability));
  }
  return found;
}
export function resolveCastingSource(sheet: Sheet, spellId:string, sourceId?:string, freeUseKey?:string):CastingSource|undefined {
  const sources=castingSourcesFor(sheet,spellId);
  return freeUseKey?sources.find(s=>s.freeUseKey===freeUseKey&&(!sourceId||s.id===sourceId)):
    sourceId?sources.find(s=>s.id===sourceId):sources[0];
}
