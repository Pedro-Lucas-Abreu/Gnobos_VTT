/** SRD 5.2 feats and classes, read-only reference data. */
export type Trait={name:string;level:number;description:string};
export type Feat={id:string;name:string;type:"origin"|"general"|"fighting-style"|"epic-boon";requires:string;repeatable:boolean;description:string};
export type Subclass={name:string;summary:string;description:string;features:Trait[]};
export type LevelRow={level:number;proficiency:number;values:[string,string][]};
export type CharacterClass={id:string;name:string;hitDie:number;primary:string;saves:string[];proficiencies:string[];choices:string[];features:Trait[];levels:LevelRow[];subclasses:Subclass[]};
export type Options={feats:Feat[];classes:CharacterClass[]};

let cached:Promise<Options>|undefined;
/** Fetched as its own chunk the first time it is needed. */
export function loadOptions2024():Promise<Options>{
  return cached??=import("./data/srd-5.2-options.ts").then(module=>module.default as Options)
    .catch(error=>{cached=undefined;throw error;});
}
