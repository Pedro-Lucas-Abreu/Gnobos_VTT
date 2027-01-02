/** Readable lines for what a character has gathered. */
import type { ClassId, HeroList, Sheet } from "../../../protocol/src/index.ts";
import { ABILITY_NAMES, CLASS_NAMES, SKILLS, type AbilityId, type SkillId } from "../../../protocol/src/index.ts";
import { BEASTS, SPELLS, spellNamePt, type TraitRef } from "./catalog.ts";
import { alwaysPrepared, classLevelsOf, listOf, traitsOf } from "./derive.ts";
import { FEATS, OPTIONS } from "./features-pt.ts";
import { EMPTY_SUPPLEMENTAL, supplementalFeatName, type SupplementalCatalog } from "./supplemental.ts";
import { BLOOD_HUNTER_CURSES, BLOOD_HUNTER_RITES, BLOOD_HUNTER_PATRONS, BLOOD_HUNTER_MUTAGENS } from "./blood-hunter.ts";
import {BATTLE_MASTER_MANEUVERS} from "./reviewed-martials.ts";
import { invocationName } from "./invocations.ts";
import { BACKGROUND_NAMES, LINEAGE_TEXT, SPECIES_TEXT, TRAIT_TEXT } from "./origins-pt.ts";
import { METAMAGIC } from "./options-pt.ts";
import { ITEM_NAMES, LANGUAGE_NAMES, TOOL_NAMES, WEAPON_NAMES } from "./gear-pt.ts";

const LISTS: Readonly<Record<HeroList, string>> = {
  feats: "Talentos", styles: "Estilos de luta", options: "Escolhas de classe", masteries: "Maestrias", cantrips: "Truques", spells: "Magias preparadas", book: "Grimório",
  extraCantrips: "Truques extras", extraSpells: "Magias extras", arcanum: "Arcano Místico", metamagic: "Metamagia", invocations: "Invocações", forms: "Formas selvagens",
  languages: "Idiomas", tools: "Ferramentas", gear: "Equipamento",
};
const CASTERS: Readonly<Record<string, string>> = { cleric: "clérigo", druid: "druida", wizard: "mago" };
function optionName(id: string): string {
  const found = OPTIONS[id];
  if (found) return found[0];
  const [kind, value] = id.split(":") as [string, string];
  if(kind==="bm-maneuver")return BATTLE_MASTER_MANEUVERS.find(m=>m.id===value)?.name??id;
  if (kind === "bh-curse") return "Maldição de Sangue: " + (BLOOD_HUNTER_CURSES.find(([k])=>k===value)?.[1] ?? value);
  if (kind === "bh-rite") return BLOOD_HUNTER_RITES.find(r=>r.id===value)?.name ?? id;
  if (kind === "bh-patron") return "Patrono: " + (BLOOD_HUNTER_PATRONS.find(([k])=>k===value)?.[1] ?? value);
  if (kind === "bh-mutagen") return "Mutágeno: " + (BLOOD_HUNTER_MUTAGENS.find(r=>r.id===value)?.name ?? value);
  if(kind==="reviewed"){
    const [,featId,key,choice]=id.split(":"), name=FEATS[featId!]?.[0]??featId;
    if(key==="ability")return `${name}: ${ABILITY_NAMES[choice as AbilityId]??choice}`;
    if(key==="skill")return `${name}: ${SKILLS[choice as SkillId]?.[0]??choice}`;
    if(key==="spell")return `${name}: ${spellNamePt(choice!)}`;
  }
  if (kind === "magic-initiate") return `Iniciado em Magia: lista de ${CASTERS[value]}`;
  if (kind === "magic-initiate-spell" || kind === "magic-initiate-cantrip") return `Iniciado em Magia: ${spellNamePt(id.split(":")[2]!)}`;
  if (kind.startsWith("magic-initiate-")) return `Magias de ${CASTERS[kind.slice(15)]} usam ${ABILITY_NAMES[value as AbilityId]}`;
  if (kind === "species-casting") return `Magias da espécie usam ${ABILITY_NAMES[value as AbilityId]}`;
  if (kind === "legacy-extra") return `Magia extra anterior: ${spellNamePt(value)}`;
  if (kind === "lore-discovery") return `Descoberta Mágica: ${spellNamePt(value)}`;
  if (kind === "mastered") return `Maestria: ${spellNamePt(value)}`;
  if (kind === "signature") return `Assinatura: ${spellNamePt(value)}`;
  return id;
}
export function entryName(list: HeroList, id: string, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): string {
  if (list === "styles" && id==="bard-style:dueling")return "Duelo (Colégio das Espadas, manual)";
  if (list === "styles" && id==="bh-style:dueling")return "Duelo (2022, manual)";
  if (list === "styles" && id==="bh-style:great-weapon-fighting")return "Combate com Armas Grandes (2022, manual)";
  if (list === "feats" || list === "styles") return FEATS[id]?.[0] ?? OPTIONS[id]?.[0] ?? supplementalFeatName(id, supplemental) ?? id;
  if (list === "options") return optionName(id);
  if (list === "masteries") return WEAPON_NAMES[id] ?? id;
  if (list === "metamagic") return METAMAGIC[id]?.[0] ?? id;
  if (list === "invocations") return invocationName(id, supplemental);
  if (list === "forms") return BEASTS.get(id)?.name ?? id;
  if (list === "languages") return LANGUAGE_NAMES[id] ?? id;
  if (list === "tools") return TOOL_NAMES[id] ?? id;
  if (list === "gear") { const [item, count] = id.split(" x") as [string, string?]; return (count ? `${count}× ` : "") + (ITEM_NAMES[item] ?? TOOL_NAMES[item] ?? item); }
  return spellNamePt(id);
}
/** A species trait as a name and a line; nothing for the ones the lineage already tells. */
export function traitText({ id }: TraitRef): readonly [string, string] | undefined {
  if (id.startsWith("lineage-spell-")) { const spell = SPELLS.get(id.slice(14))!; return [spellNamePt(spell.id), spell.level ? "Magia da linhagem: sempre preparada, e grátis uma vez por descanso longo." : "Truque da linhagem."]; }
  return TRAIT_TEXT[id];
}
export const speciesTraits = (sheet: Sheet, level?: number): [id: string, name: string, summary: string][] =>
  traitsOf(sheet).filter(t => !level || t.level === level).flatMap(t => { const text = traitText(t); return text ? [[t.id, ...text] as [string, string, string]] : []; });

export function originLine(sheet: Sheet): string {
  const { hero } = sheet;
  if (!hero) return "";
  const species = SPECIES_TEXT[hero.species]?.[0], lineage = LINEAGE_TEXT[hero.lineage]?.[0];
  return [species && lineage ? `${species} (${lineage})` : species, Object.entries(classLevelsOf(sheet)).map(([id, level]) => `${CLASS_NAMES[id as ClassId]} ${level}`).join(" / "), BACKGROUND_NAMES[hero.background]].filter(Boolean).join(" · ");
}
export function heroLines(sheet: Sheet, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): [label: string, entries: string[]][] {
  const lines = (Object.keys(LISTS) as HeroList[]).map((list): [string, string[]] => [LISTS[list], listOf(sheet, list).map(id => entryName(list, id, supplemental))]);
  lines.push(["Sempre preparadas", alwaysPrepared(sheet).map(spellNamePt)]);
  return lines.filter(([, entries]) => entries.length);
}
/** Entries that came in or went out between two sheets. */
export function listChanges(before: Sheet, after: Sheet, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): { label: string; added: string[]; removed: string[] }[] {
  const from = new Map(heroLines(before, supplemental)), to = new Map(heroLines(after, supplemental));
  const traits = (sheet: Sheet) => speciesTraits(sheet).map(([, name]) => name);
  from.set("Traços da espécie", traits(before)); to.set("Traços da espécie", traits(after));
  return [...new Set([...from.keys(), ...to.keys()])].flatMap(label => {
    const old = from.get(label) ?? [], now = to.get(label) ?? [];
    const added = now.filter(e => !old.includes(e)), removed = old.filter(e => !now.includes(e));
    return added.length || removed.length ? [{ label, added, removed }] : [];
  });
}
