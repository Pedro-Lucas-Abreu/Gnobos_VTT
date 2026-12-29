/** SRD 5.2 level tables, species, backgrounds and gear. Shared by the server and the guided screens. */
import type { AbilityId, ClassId, SkillId } from "../../../protocol/src/index.ts";
import data from "../data/srd-5.2-progression.ts";

/** Twenty entries, one per level. */
type Column<T> = readonly T[];
type Entry = readonly [id: string, level: number];
/** Item id and how many; "gp" is money, "any-…" is left to the player. */
export type Package = readonly (readonly [id: string, count: number])[];
export type ClassTable = Readonly<{
  hitDie: number; skills: { count: number; from: readonly SkillId[] }; training: readonly string[];
  cantrips: Column<number>; prepared: Column<number>; slots: Column<readonly number[]>;
  resources: Readonly<Record<string, Column<number | string>>>;
  features: readonly Entry[]; featLevels: readonly number[];
  subclass: { id: string; name: string; always: Readonly<Record<string, readonly string[]>>; features: readonly Entry[] };
  packages: readonly Package[];
}>;
export type SpellRef = Readonly<{ id: string; name: string; level: number; school: string; classes: readonly string[]; action: boolean }>;
export type FeatRef = Readonly<{ id: string; name: string; type: "origin" | "general" | "fighting-style" | "epic-boon"; level: number; feature: string; repeatable: boolean }>;
export type WeaponRef = Readonly<{ id: string; name: string; dice: string; martial: boolean; ranged: boolean; range: number; properties: readonly string[]; mastery: string }>;
export type ArmorRef = Readonly<{ id: string; name: string; base: number; dex: number; kind: "light" | "medium" | "heavy" | "shield" }>;
export type TraitRef = Readonly<{ id: string; name: string; level: number; description: string }>;
export type LineageRef = Readonly<{ id: string; name: string; traits: readonly TraitRef[] }>;
export type SpeciesRef = Readonly<{ id: string; name: string; speed: number; sizes: readonly string[]; traits: readonly TraitRef[]; lineages: readonly LineageRef[] }>;
export type BackgroundRef = Readonly<{ id: string; name: string; abilities: readonly AbilityId[]; feat: string; note: string; skills: readonly SkillId[]; tools: readonly string[]; packages: readonly Package[] }>;
export type BeastRef = Readonly<{ id: string; name: string; cr: number; fly: boolean }>;

export const CATALOG = data as Readonly<{
  classes: Readonly<Record<ClassId, ClassTable>>;
  spells: readonly SpellRef[]; feats: readonly FeatRef[]; weapons: readonly WeaponRef[]; armor: readonly ArmorRef[];
  species: readonly SpeciesRef[]; backgrounds: readonly BackgroundRef[]; beasts: readonly BeastRef[];
}>;
const index = <T extends { id: string }>(items: readonly T[]): ReadonlyMap<string, T> => new Map(items.map(item => [item.id, item]));
export const SPELLS = index(CATALOG.spells), FEAT_REFS = index(CATALOG.feats), WEAPONS = index(CATALOG.weapons), ARMOR = index(CATALOG.armor);
export const SPECIES = index(CATALOG.species), BACKGROUNDS = index(CATALOG.backgrounds), BEASTS = index(CATALOG.beasts);
