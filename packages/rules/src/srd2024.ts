import type { Spell } from "./spells.ts";

/** Keep the complete text in its own chunk until the first request. */
export async function loadSrd2024(): Promise<Spell[]> {
  return (await import("./spell-catalog-2024.ts")).srdSpells;
}

export async function loadSpellCatalog2024(): Promise<Spell[]> {
  return (await import("./spell-catalog-2024.ts")).catalogSpells;
}
