import { ABILITY_NAMES, CLASS_NAMES, abilityMod, proficiencyBonus, type AbilityId, type ClassId, type Sheet } from "../../../protocol/src/index.ts";
import { castingAbilityForClass, spellCastingClasses, spellcastingAbilityFor, traitSpells } from "./derive.ts";
import { classLevelOf, classListOf } from "./class-levels.ts";
import { magicInitiateGrants, touchedFeatGrants } from "./feat-mechanics.ts";
import { SPELLS } from "./catalog.ts";

/** A known spell may come independently from different classes, species or feats. */
export type FreeGrant = Readonly<{ key:string; spellId:string; uses:number; recovery:"long"|"short"|"at-will"; label:string }>;
export type CastingSource = Readonly<{ id: string; label: string; ability: AbilityId; modifier: number; classId?: ClassId; freeUseKey?: string; freeGrant?:FreeGrant; slotAllowed?:boolean }>;
const free = (spellId:string,key:string,uses:number,recovery:FreeGrant["recovery"],label:string):FreeGrant=>({spellId,key,uses,recovery,label});
const grantFields = (grant:FreeGrant|undefined):Partial<CastingSource>=>grant?{freeUseKey:grant.key,freeGrant:grant}:{};

export function castingSourcesFor(sheet: Sheet, spellId: string): readonly CastingSource[] {
  const source = (id:string,label:string,ability:AbilityId,more:Partial<CastingSource>={}):CastingSource =>
    ({id,label:`${label} · ${ABILITY_NAMES[ability]}`,ability,modifier:abilityMod(sheet.abilities[ability]),...more});
  const found: CastingSource[] = [], spell=SPELLS.get(spellId), opts=sheet.hero?.lists.options??[];
  for(const id of spellCastingClasses(sheet,spellId)){
    const ability=castingAbilityForClass(sheet,id);
    if(!ability)continue;
    const level=classLevelOf(sheet,id);
    const grant=id==="warlock"&&spell&&spell.level>=6&&level>=spell.level*2-1&&classListOf(sheet,id,"arcanum").includes(spellId)?
      free(spellId,`arcanum:${spell.level}`,1,"long","Arcano Místico"):
      id==="wizard"&&spell&&level>=18&&[1,2].includes(spell.level)&&spell.action&&opts.includes(`mastered:${spellId}`)?
      free(spellId,`mastered:${spellId}`,0,"at-will","Maestria em Magias"):
      id==="wizard"&&spell?.level===3&&level>=20&&opts.includes(`signature:${spellId}`)?
      free(spellId,`signature:${spellId}`,1,"short","Magia Assinatura"):undefined;
    found.push(source(`class:${id}`,CLASS_NAMES[id],ability,{classId:id,...grantFields(grant),...(grant?.key.startsWith("arcanum:")?{slotAllowed:false}:{})}));
  }
  for(const grant of magicInitiateGrants(sheet).filter(g=>g.spellId===spellId))
    found.push(source(`feat:magic-initiate:${grant.list}`,`Iniciado em Magia (${CLASS_NAMES[grant.list]})`,grant.ability,
      grantFields(grant.freeUseKey?free(spellId,grant.freeUseKey,1,"long","Iniciado em Magia"):undefined)));
  for(const grant of touchedFeatGrants(sheet).filter(g=>g.spellId===spellId))
    found.push(source(grant.sourceId,grant.label,grant.ability,grantFields(free(spellId,grant.freeUseKey,1,"long",grant.label))));
  if(traitSpells(sheet).includes(spellId)){
    const picked=opts.find(o=>o.startsWith("species-casting:"))?.split(":")[1] as AbilityId|undefined;
    const ability=picked&&Object.hasOwn(ABILITY_NAMES,picked)?picked:(!found.length?spellcastingAbilityFor(sheet,spellId):undefined);
    const species=sheet.hero?.species,lineage=sheet.hero?.lineage;
    const grant=species==="gnome"&&lineage==="gnomish-lineage-forest-gnome"&&spellId==="speak-with-animals"?
      free(spellId,`species:${spellId}`,proficiencyBonus(sheet.level),"long","Linhagem de gnomo da floresta"):
      spell&&spell.level>=1&&(species==="elf"||species==="tiefling")?
      free(spellId,`species:${spellId}`,1,"long","Linhagem"):undefined;
    if(ability)found.push(source("species","Espécie",ability,grantFields(grant)));
  }
  return found;
}
export function resolveCastingSource(sheet: Sheet, spellId:string, sourceId?:string, freeUseKey?:string):CastingSource|undefined {
  const sources=castingSourcesFor(sheet,spellId);
  return freeUseKey?sources.find(s=>s.freeUseKey===freeUseKey&&(!sourceId||s.id===sourceId)):
    sourceId?sources.find(s=>s.id===sourceId):sources[0];
}
/** Only the server-derived sheet can grant a free use. Never trust a requested label/count. */
export function freeSpellGrants(sheet:Sheet):readonly FreeGrant[]{
  if(!sheet.hero)return [];
  const candidates=new Set([
    ...traitSpells(sheet),...magicInitiateGrants(sheet).map(g=>g.spellId),...touchedFeatGrants(sheet).map(g=>g.spellId),
    ...classListOf(sheet,"warlock","arcanum"),
    ...(sheet.hero.lists.options??[]).flatMap(o=>/^(mastered|signature):/.test(o)?[o.slice(o.indexOf(":")+1)]:[]),
  ]);
  return [...candidates].flatMap(spellId=>castingSourcesFor(sheet,spellId).flatMap(s=>s.freeGrant?[s.freeGrant]:[]));
}

/** Wizard ritual casting can use a ritual in the spellbook without preparing it.
 * The caller must independently check the ritual tag in the verified spell record. */
export function ritualCastingSources(sheet:Sheet,spellId:string):readonly CastingSource[]{
  const found=[...castingSourcesFor(sheet,spellId)];
  if(sheet.hero&&classListOf(sheet,"wizard","book").includes(spellId)&&!found.some(s=>s.id==="class:wizard")){
    found.push({id:"class:wizard",label:"Mago · Inteligência (grimório)",ability:"int",modifier:abilityMod(sheet.abilities.int),classId:"wizard",slotAllowed:false});
  }
  return found;
}

/** Previous snapshots keyed Mystic Arcanum by spell. Preserve the spent
 * use of that circle even when its known spell is later replaced. */
export function migrateFreeUseKey(key:string):string {
  if(!key.startsWith("arcanum:"))return key;
  const circle=SPELLS.get(key.slice("arcanum:".length))?.level;
  return circle!==undefined&&circle>=6&&circle<=9?`arcanum:${circle}`:key;
}
