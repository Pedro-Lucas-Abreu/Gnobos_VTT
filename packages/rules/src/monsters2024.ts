/** SRD 5.2 monsters for the master's bestiary. */
export type Monster={
  id:string;name:string;alias:string;challenge:number;
  stats:{hpMax:number;ac:number;attack:number;damage:string;initiative:number;speed:number;range:number};
  /** False when the table's single attack is a placeholder the master should check. */
  exactAttack:boolean;
  lines:string[];sections:[string,[string,string][]][];
};

let cached:Promise<Monster[]>|undefined;
/** Fetched as its own chunk the first time it is needed. */
export function loadMonsters2024():Promise<Monster[]>{
  return cached??=import("./data/srd-5.2-monsters.ts").then(module=>module.default as Monster[])
    .catch(error=>{cached=undefined;throw error;});
}
