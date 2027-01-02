import type {Sheet} from "../../../protocol/src/index.ts";
import {classLevelOf,subclassOf} from "./class-levels.ts";
import {weaponType} from "../effects.ts";

/** Only a recognized weapon or explicitly identified unarmed strike qualifies.
 * A generic custom attack name can represent a spell, so avoid guessing. */
export function championCriticalThreshold(sheet:Sheet|undefined):number{
  if(!sheet||subclassOf(sheet,"fighter")!=="champion")return 20;
  const level=classLevelOf(sheet,"fighter"),attack=sheet.attacks[0];
  if(!weaponType(sheet)&&attack?.name.toLowerCase()!=="ataque desarmado"&&attack?.name.toLowerCase()!=="golpe desarmado")return 20;
  return level>=15?18:level>=3?19:20;
}
export function assassinFirstRoundAdvantage(sheet:Sheet|undefined,round:number,currentTurn:number,targetTurn:number):boolean{
  return !!sheet&&classLevelOf(sheet,"rogue")>=3&&subclassOf(sheet,"rogue")==="hb-s-rogue-assassin"&&round===1&&targetTurn>currentTurn;
}
