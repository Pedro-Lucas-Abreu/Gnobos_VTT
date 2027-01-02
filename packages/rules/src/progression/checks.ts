/** Contextual modifiers apply only to the check they actually affect. */
import type { CheckKind, Sheet } from "../../../protocol/src/index.ts";
import type { Advantage } from "../dice/roller.ts";
import { hasWarCaster } from "./feat-mechanics.ts";

/** One source of advantage and one source of disadvantage cancel; they never stack.
 * Ordinary Constitution saving throws are not concentration checks. */
export function sheetCheckAdvantage(sheet: Sheet, kind: CheckKind, requested: unknown): Advantage {
  if (requested !== "normal" && requested !== "advantage" && requested !== "disadvantage") throw Error("Modo de rolagem inválido.");
  if (kind === "concentration" && hasWarCaster(sheet)) return requested === "disadvantage" ? "normal" : "advantage";
  return requested;
}
