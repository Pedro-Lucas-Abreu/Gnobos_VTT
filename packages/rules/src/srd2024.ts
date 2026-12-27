import {validateSpell,type Spell} from "./spells.ts";

let cached:Promise<Spell[]>|undefined;
/** The local SRD 5.2 catalog, fetched as its own chunk the first time it is needed. */
export function loadSrd2024():Promise<Spell[]>{
  return cached??=import("./data/srd-5.2-spells.ts")
    .then(module=>module.default.map(validateSpell))
    .catch(error=>{cached=undefined;throw error;});
}
