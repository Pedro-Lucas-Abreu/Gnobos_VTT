/** Class-local capacities and conversion table. Mutable state belongs to the server. */
import type { Sheet } from "../../../protocol/src/index.ts";
import { abilityMod, proficiencyBonus } from "../../../protocol/src/index.ts";
import { ARMOR, CATALOG } from "./catalog.ts";
import { psionicDice, zealotHealingDice } from "./reviewed-martials.ts";
import { classLevelOf, subclassOf } from "./class-levels.ts";

export const RESOURCE_KEYS = ["lay-on-hands", "focus", "sorcery", "psi-fighter", "psi-rogue", "zealot-healing"] as const;
export type ResourceKey = typeof RESOURCE_KEYS[number];
export function classResourceMax(sheet:Sheet|undefined, key:ResourceKey):number {
  if (!sheet) return 0;
  if(key==="lay-on-hands")return 5*classLevelOf(sheet,"paladin");
  if(key==="psi-fighter")return subclassOf(sheet,"fighter")==="hb-s-fighter-psi-warrior"?psionicDice(classLevelOf(sheet,"fighter")).count:0;
  if(key==="psi-rogue")return subclassOf(sheet,"rogue")==="hb-s-rogue-soulknife"?psionicDice(classLevelOf(sheet,"rogue")).count:0;
  if(key==="zealot-healing")return subclassOf(sheet,"barbarian")==="hb-s-barbarian-zealot"?zealotHealingDice(classLevelOf(sheet,"barbarian")):0;
  const level=classLevelOf(sheet,key==="focus"?"monk":"sorcerer");
  return level>=2?level:0;
}
export function sorcerySlotCost(sorcererLevel:number, circle:number):number|undefined {
  if(!Number.isInteger(circle)||circle<1||circle>5||sorcererLevel<[2,3,5,7,9][circle-1]!)return;
  return [2,3,5,6,7][circle-1];
}
export function monkMartialDie(sheet:Sheet):number {return Number(CATALOG.classes.monk.resources.martial_arts_die![classLevelOf(sheet,"monk")-1]??6);}
export function monkUnarmed(sheet:Sheet):{attack:number;damage:string}|undefined {
  const level=classLevelOf(sheet,"monk");
  if(!level)return;
  if(sheet.hero?.lists.gear?.some(id=>ARMOR.has(id)))return;
  const mod=Math.max(abilityMod(sheet.abilities.str),abilityMod(sheet.abilities.dex));
  return {attack:mod+proficiencyBonus(sheet.level),damage:`1d${monkMartialDie(sheet)}${mod>=0?"+":""}${mod}`};
}

export function classResourceDie(sheet:Sheet|undefined,key:ResourceKey):number|undefined {
  if(!sheet||!classResourceMax(sheet,key))return;
  if(key==="psi-fighter"||key==="psi-rogue")return psionicDice(classLevelOf(sheet,key==="psi-fighter"?"fighter":"rogue")).faces;
  if(key==="zealot-healing")return 12;
}
