import {ARTIFICER_SPELL_IDS} from "./progression/artificer.ts";
import {validateSpell,type Spell} from "./spells.ts";

import {cleanSpellRange,componentText} from "./spell-components.ts";
import {localSpellAliases} from "./spell-pt.ts";

let cached:Promise<Spell[]>|undefined;
/** The local SRD 5.2 catalog, fetched as its own chunk the first time it is needed. */
export function loadSrd2024():Promise<Spell[]>{
  return cached??=import("./data/srd-5.2-spells.ts")
    .then(module=>module.default.map(value=>{
      const spell=validateSpell(value);
      return localSpellAliases({...spell,classes:spell.source.kind==="srd"&&ARTIFICER_SPELL_IDS.has(spell.source.recordKey)?[...new Set([...spell.classes,"artificer" as const])]:spell.classes,components:componentText(spell),range:cleanSpellRange(spell.range)});
    }))
    .catch(error=>{cached=undefined;throw error;});
}
