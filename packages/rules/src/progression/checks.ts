/** Contextual modifiers apply only to the check they actually affect. */
import type { CheckKind, Sheet } from "../../../protocol/src/index.ts";
import type { Advantage } from "../dice/roller.ts";
import {classLevelOf,subclassOf} from "./class-levels.ts";
import { hasWarCaster } from "./feat-mechanics.ts";

/** One source of advantage and one source of disadvantage cancel; they never stack.
 * Ordinary Constitution saving throws are not concentration checks. */
export function sheetCheckAdvantage(sheet: Sheet, kind: CheckKind, requested: unknown, key?:string): Advantage {
  if (requested !== "normal" && requested !== "advantage" && requested !== "disadvantage") throw Error("Modo de rolagem inválido.");
  const champion=classLevelOf(sheet,"fighter")>=3&&subclassOf(sheet,"fighter")==="champion";
  const assassin=classLevelOf(sheet,"rogue")>=3&&subclassOf(sheet,"rogue")==="hb-s-rogue-assassin";
  const scout=classLevelOf(sheet,"rogue")>=13&&subclassOf(sheet,"rogue")==="hb-s-rogue-scout";
  if ((kind==="initiative"&&(champion||assassin||scout))||(kind==="skill"&&key==="athletics"&&champion)||(kind === "concentration" && hasWarCaster(sheet))) return requested === "disadvantage" ? "normal" : "advantage";
  return requested;
}


/** Silver Tongue and Reliable Talent apply to the kept d20, not the modifier. */
export function sheetCheckFloor(sheet:Sheet,kind:CheckKind,key:string):number{
  if(kind!=="skill")return 1;
  const eloquence=classLevelOf(sheet,"bard")>=3&&subclassOf(sheet,"bard")==="hb-s-bard-eloquence"&&["persuasion","deception"].includes(key);
  const reliable=classLevelOf(sheet,"rogue")>=7&&Object.hasOwn(sheet.skills,key)&&!!sheet.skills[key as keyof Sheet["skills"]];
  return eloquence||reliable?10:1;
}
