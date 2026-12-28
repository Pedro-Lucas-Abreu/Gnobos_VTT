/** Readable lines for what a character has gathered. */
import type { HeroList, Sheet } from "../../../protocol/src/index.ts";
import { ABILITY_NAMES, type AbilityId } from "../../../protocol/src/index.ts";
import { BEASTS, SPELLS } from "./catalog.ts";
import { alwaysPrepared, listOf } from "./derive.ts";
import { FEATS, OPTIONS } from "./features-pt.ts";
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
  if (kind === "magic-initiate") return `Iniciado em Magia: lista de ${CASTERS[value]}`;
  if (kind.startsWith("magic-initiate-")) return `Magias de ${CASTERS[kind.slice(15)]} usam ${ABILITY_NAMES[value as AbilityId]}`;
  if (kind === "mastered") return `Maestria: ${SPELLS.get(value)?.name}`;
  if (kind === "signature") return `Assinatura: ${SPELLS.get(value)?.name}`;
  return id;
}
export function entryName(list: HeroList, id: string): string {
  if (list === "feats" || list === "styles") return FEATS[id]?.[0] ?? OPTIONS[id]?.[0] ?? id;
  if (list === "options") return optionName(id);
  if (list === "masteries") return WEAPON_NAMES[id] ?? id;
  if (list === "forms") return BEASTS.get(id)?.name ?? id;
  if (list === "languages") return LANGUAGE_NAMES[id] ?? id;
  if (list === "tools") return TOOL_NAMES[id] ?? id;
  if (list === "gear") { const [item, count] = id.split(" x") as [string, string?]; return (count ? `${count}× ` : "") + (ITEM_NAMES[item] ?? item); }
  return SPELLS.get(id)?.name ?? id;
}
export function heroLines(sheet: Sheet): [label: string, entries: string[]][] {
  const lines = (Object.keys(LISTS) as HeroList[]).map((list): [string, string[]] => [LISTS[list], listOf(sheet, list).map(id => entryName(list, id))]);
  lines.push(["Sempre preparadas", alwaysPrepared(sheet).map(id => SPELLS.get(id)?.name ?? id)]);
  return lines.filter(([, entries]) => entries.length);
}
