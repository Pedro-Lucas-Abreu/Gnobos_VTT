/** SRD 5.2 level tables, species, backgrounds and gear. Shared by the server and the guided screens. */
import type { AbilityId, ClassId, SkillId } from "../../../protocol/src/index.ts";
import data from "../data/srd-5.2-progression.ts";
import { SUBCLASSES } from "./features-pt.ts";
import { SUPPLEMENTAL_SPELLS } from "../data/supplemental-spells.ts";
import { withArtificer } from "../spell-lists.ts";
import { spellPt } from "../spell-pt.ts";

/** Twenty entries, one per level. */
type Column<T> = readonly T[];
type Entry = readonly [id: string, level: number];
/** Item id and how many; "gp" is money, "any-…" is left to the player. */
export type Package = readonly (readonly [id: string, count: number])[];
/** Stable id is a lineage, not a publication: use the same id on revised versions. */
export type SubclassRef = Readonly<{
  id: string; name: string; summary?: string; edition?: number; source?: string; partialCasting?: boolean;
  always: Readonly<Record<string, readonly string[]>>; features: readonly Entry[];
}>;
export type ClassTable = Readonly<{
  hitDie: number; skills: { count: number; from: readonly SkillId[] }; training: readonly string[];
  cantrips: Column<number>; prepared: Column<number>; slots: Column<readonly number[]>;
  resources: Readonly<Record<string, Column<number | string>>>;
  features: readonly Entry[]; featLevels: readonly number[];
  /** The legacy single-subclass table; leave it readable for existing sheets. */
  subclass: SubclassRef;
  /** Curated, licensed alternatives may extend or revise this table. */
  subclasses?: readonly SubclassRef[];
  packages: readonly Package[];
}>;
export type SpellRef = Readonly<{ id: string; name: string; namePt?: string; level: number; school: string; classes: readonly string[]; action: boolean }>;
export type FeatRef = Readonly<{ id: string; name: string; type: "origin" | "general" | "fighting-style" | "epic-boon"; level: number; feature: string; repeatable: boolean }>;
export type WeaponRef = Readonly<{ id: string; name: string; dice: string; martial: boolean; ranged: boolean; range: number; properties: readonly string[]; mastery: string }>;
export type ArmorRef = Readonly<{ id: string; name: string; base: number; dex: number; kind: "light" | "medium" | "heavy" | "shield" }>;
export type TraitRef = Readonly<{ id: string; name: string; level: number; description: string }>;
export type LineageRef = Readonly<{ id: string; name: string; traits: readonly TraitRef[] }>;
export type SpeciesRef = Readonly<{ id: string; name: string; speed: number; sizes: readonly string[]; traits: readonly TraitRef[]; lineages: readonly LineageRef[] }>;
export type BackgroundRef = Readonly<{ id: string; name: string; abilities: readonly AbilityId[]; feat: string; note: string; skills: readonly SkillId[]; tools: readonly string[]; packages: readonly Package[] }>;
export type BeastRef = Readonly<{ id: string; name: string; cr: number; fly: boolean }>;

/** Separately reviewed rule procedures, not copied book descriptions. */
export const REVIEWED_FEATS: readonly FeatRef[] = [
  {id:"tough",name:"Tough",type:"origin",level:1,feature:"",repeatable:false},
  {id:"resilient",name:"Resilient",type:"general",level:4,feature:"",repeatable:false},
  {id:"skill-expert",name:"Skill Expert",type:"general",level:4,feature:"",repeatable:false},
  {id:"speedy",name:"Speedy",type:"general",level:4,feature:"",repeatable:false},
  {id:"boon-of-skill",name:"Boon of Skill",type:"epic-boon",level:19,feature:"",repeatable:false},
  {id:"dueling",name:"Dueling",type:"fighting-style",level:1,feature:"Fighting Style",repeatable:false},
  {id:"hb-f-thrown-weapon-fighting",name:"Thrown Weapon Fighting",type:"fighting-style",level:1,feature:"Fighting Style",repeatable:false},
  {id:"hb-f-heavily-armored",name:"Heavily Armored",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-lightly-armored",name:"Lightly Armored",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-moderately-armored",name:"Moderately Armored",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-medium-armor-master",name:"Medium Armor Master",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-martial-weapon-training",name:"Martial Weapon Training",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-heavy-armor-master",name:"Heavy Armor Master",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-boon-of-fortitude",name:"Boon of Fortitude",type:"epic-boon",level:19,feature:"",repeatable:false},
  {id:"hb-f-boon-of-speed",name:"Boon of Speed",type:"epic-boon",level:19,feature:"",repeatable:false},
  // These reviewed records keep their existing table-reference lineage IDs.
  {id:"hb-f-war-caster",name:"War Caster",type:"general",level:4,feature:"Spellcasting or Pact Magic",repeatable:false},
  {id:"hb-f-fey-touched",name:"Fey-Touched",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-shadow-touched",name:"Shadow-Touched",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-great-weapon-master",name:"Great Weapon Master",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-observant",name:"Observant",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-keen-mind",name:"Keen Mind",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-athlete",name:"Athlete",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-actor",name:"Actor",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-durable",name:"Durable",type:"general",level:4,feature:"",repeatable:false},
  {id:"hb-f-mage-slayer",name:"Mage Slayer",type:"general",level:4,feature:"",repeatable:false},
];
const SRD_CATALOG = data as Readonly<{
  classes: Readonly<Record<ClassId, ClassTable>>;
  spells: readonly SpellRef[]; feats: readonly FeatRef[]; weapons: readonly WeaponRef[]; armor: readonly ArmorRef[];
  species: readonly SpeciesRef[]; backgrounds: readonly BackgroundRef[]; beasts: readonly BeastRef[];
}>;
/** These two reviewed lineages retain their existing supplemental IDs. Only their
 * class spellcasting procedure is implemented; other features remain manual. */
export const REVIEWED_CASTING_SUBCLASSES = {
  fighter: {id:"hb-s-fighter-eldritch-knight",name:"Cavaleiro Arcano (Eldritch Knight)",edition:2024,source:"PHB 2024 · regras de conjuração revisadas",partialCasting:true,
    summary:"Conjuração parcial com Inteligência, magias da lista de mago e espaços próprios por nível. As demais características da subclasse dependem da mesa.",always:{},features:[]},
  rogue: {id:"hb-s-rogue-arcane-trickster",name:"Trapaceiro Arcano (Arcane Trickster)",edition:2024,source:"PHB 2024 · regras de conjuração revisadas",partialCasting:true,
    summary:"Conjuração parcial com Inteligência, magias da lista de mago e Mãos Mágicas como truque fixo. As demais características da subclasse dependem da mesa.",always:{},features:[]},
} as const satisfies Partial<Record<ClassId,SubclassRef>>;
export const reviewedCastingSubclass = (classId: ClassId, subclass: string): SubclassRef | undefined => {
  if(classId!=="fighter"&&classId!=="rogue")return;
  const row=REVIEWED_CASTING_SUBCLASSES[classId];
  return row.id===subclass?row:undefined;
};
const spellRefs: SpellRef[] = [
  ...SRD_CATALOG.spells.map(spell => ({...spell, classes: withArtificer(spell.id, spell.classes)})),
  ...SUPPLEMENTAL_SPELLS.map(({id, name, namePt, level, school, classes, castingTime}) =>
    ({id, name, namePt, level, school, classes, action: castingTime === "1 ação"})),
];
export const CATALOG = {
  ...SRD_CATALOG,
  spells: spellRefs.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "en")),
  feats: [...SRD_CATALOG.feats, ...REVIEWED_FEATS],
};
const index = <T extends { id: string }>(items: readonly T[]): ReadonlyMap<string, T> => new Map(items.map(item => [item.id, item]));
export const SPELLS = index(CATALOG.spells), FEAT_REFS = index(CATALOG.feats), WEAPONS = index(CATALOG.weapons), ARMOR = index(CATALOG.armor);
/** Progression stores stable SRD spell IDs, not the localized display names. */
export function spellNamePt(id: string): string {
  const spell = SPELLS.get(id);
  if (spell?.namePt) return spell.namePt;
  return spell ? spellPt({ source: { kind: "srd", document: "srd-2024", recordKey: spell.id, provider: "local-snapshot" }, name: spell.name, aliases: [] }).name : id;
}
export const SPECIES = index(CATALOG.species), BACKGROUNDS = index(CATALOG.backgrounds), BEASTS = index(CATALOG.beasts);

/**
 * Newest publication wins for the same stable lineage id. Do not infer lineage from
 * display names: renamed editions must explicitly share an id. Keep the first
 * (curated baseline) on an edition tie to avoid silently overriding trusted content.
 */
export function newestSubclasses(entries: readonly SubclassRef[]): SubclassRef[] {
  const byId = new Map<string, SubclassRef>();
  for (const entry of entries) {
    const previous = byId.get(entry.id);
    if (!previous || (entry.edition ?? 2024) > (previous.edition ?? 2024)) byId.set(entry.id, entry);
  }
  return [...byId.values()];
}
export function subclassesFor(classId: ClassId, table: ClassTable = CATALOG.classes[classId]): readonly SubclassRef[] {
  return newestSubclasses([table.subclass, ...(table.subclasses ?? []), ...(classId==="fighter"||classId==="rogue"?[REVIEWED_CASTING_SUBCLASSES[classId]]:[])]);
}
export function subclassFor(classId: ClassId, id?: string): SubclassRef | undefined {
  return subclassesFor(classId).find(s => s.id === id);
}
export function subclassText(subclass: SubclassRef): readonly [string, string] {
  return subclass.summary !== undefined ? [subclass.name, subclass.summary]
    : SUBCLASSES[subclass.id] ?? [subclass.name, "Consulte as regras da subclasse."];
}
