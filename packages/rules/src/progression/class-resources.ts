/** Class-local capacities and conversion table. Mutable state belongs to the server. */
import type { Sheet, CombatMetamagic, CombatSpell } from "../../../protocol/src/index.ts";
import { abilityMod, proficiencyBonus } from "../../../protocol/src/index.ts";
import { WEAPON_NAMES } from "./gear-pt.ts";
import { ARMOR, CATALOG } from "./catalog.ts";
import { psionicDice, zealotHealingDice } from "./reviewed-martials.ts";
import { classLevelOf, subclassOf, classListOf } from "./class-levels.ts";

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

/** Only reviewed single-target combat resolutions; other metamagics remain manual. */
export const METAMAGIC_COST:Record<CombatMetamagic,number>={"distant-spell":1,"quickened-spell":2,"heightened-spell":2,"seeking-spell":1};
export function knownCombatMetamagic(sheet:Sheet|undefined):CombatMetamagic[]{
  if(!sheet||classLevelOf(sheet,"sorcerer")<2)return [];
  return (Object.keys(METAMAGIC_COST) as CombatMetamagic[]).filter(id=>classListOf(sheet,"sorcerer","metamagic").includes(id));
}
export function metamagicApplies(id:CombatMetamagic,spell:CombatSpell,reaction=false):boolean{
  if(id==="quickened-spell")return !reaction&&!spell.bonus;
  if(id==="heightened-spell")return spell.kind==="save";
  if(id==="seeking-spell")return spell.kind==="attack";
  return true;
}

export function monkWeapon(sheet:Sheet|undefined):boolean{
  if(!sheet||classLevelOf(sheet,"monk")<1)return false;
  const weapon=CATALOG.weapons.find(w=>WEAPON_NAMES[w.id]===sheet.attacks[0]?.name);
  return !!weapon&&!weapon.ranged&&(!weapon.martial||weapon.properties.includes("light"));
}
