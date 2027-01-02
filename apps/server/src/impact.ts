import type { CombatImpact } from "@gnobos/protocol";
import type { Cell } from "@gnobos/world/terrain";

export function playerImpact(impact: CombatImpact, sees: (cell: Cell) => boolean): CombatImpact | undefined {
  if (!sees(impact)) return;
  if (!impact.strike || sees(impact.strike.from)) return impact;
  // Even the weapon style can identify an attacker in fog. Keep only the visible impact.
  const { strike: _hidden, ...visible } = impact;
  return visible;
}
