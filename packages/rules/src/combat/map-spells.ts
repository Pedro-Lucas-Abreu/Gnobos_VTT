import type { CombatCondition, DamageKind, SpellAbility } from "../../../protocol/src/index.ts";
import { center, reach } from "../../../world/src/hex.ts";
import { lineOfSight } from "../../../world/src/maps/lighting.ts";
import { blocksSight, inBounds, type Cell, type Grid } from "../../../world/src/terrain.ts";
import type { Spell } from "../spells.ts";

export type SpellArea = Readonly<{ kind: "cone" | "line" | "sphere" | "cube"; feet: number; width?: number }>;
export type ConditionRule = Readonly<{
  kinds: readonly CombatCondition[];
  turns: number;
  repeat?: "end" | "out-of-sight";
  endsOnDamage?: boolean;
}>;
export type MapSpellRule = Readonly<{
  save: SpellAbility;
  damage?: { dice: string; type: DamageKind; half: boolean };
  condition?: ConditionRule;
  only?: "humanoid" | "sighted";
  area?: SpellArea;
}>;

const damage = (save: SpellAbility, dice: string, type: DamageKind, area: SpellArea): MapSpellRule =>
  ({ save, damage: { dice, type, half: true }, area });
const paralysis: ConditionRule = { kinds: ["paralyzed"], turns: 10, repeat: "end" };

/** Reviewed, immediate resolutions. Persistent zones and bespoke targeting stay with the table. */
const rules = new Map<string, MapSpellRule>([
  ["burning-hands", damage("dex", "3d6", "fire", { kind: "cone", feet: 15 })],
  ["cone-of-cold", damage("con", "8d8", "cold", { kind: "cone", feet: 60 })],
  ["fireball", damage("dex", "8d6", "fire", { kind: "sphere", feet: 20 })],
  ["lightning-bolt", damage("dex", "8d6", "lightning", { kind: "line", feet: 100, width: 5 })],
  ["color-spray", { save: "con", area: { kind: "cone", feet: 15 }, condition: { kinds: ["blinded"], turns: 1 } }],
  ["fear", { save: "wis", area: { kind: "cone", feet: 30 }, condition: { kinds: ["frightened"], turns: 10, repeat: "out-of-sight" } }],
  ["hold-person", { save: "wis", condition: paralysis, only: "humanoid" }],
  ["hold-monster", { save: "wis", condition: paralysis }],
  ["blindness-deafness", { save: "con", condition: { kinds: ["blinded"], turns: 10, repeat: "end" } }],
  ["hypnotic-pattern", { save: "wis", area: { kind: "cube", feet: 30 }, only: "sighted",
    condition: { kinds: ["charmed", "incapacitated"], turns: 10, endsOnDamage: true } }],
]);

export const mapSpellRule = (key: string) => rules.get(key);
export const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
export const directional = (area?: SpellArea) => area?.kind === "cone" || area?.kind === "line";

export function spellArea(spell: Pick<Spell,"range"|"area">, key: string): SpellArea | undefined {
  const reviewed = mapSpellRule(key)?.area;
  if (reviewed) return reviewed;
  const size = /^(\d+)-foot(?:-(radius|long))? (Cone|Sphere|Cube|Line)$/i.exec(spell.area);
  if (!size) return;
  const kind = size[3]!.toLowerCase() as SpellArea["kind"];
  // A Touch spell may describe an area created later by its recipient (e.g. Dragon's Breath).
  if ((kind === "cone" || kind === "line") !== /^self$/i.test(spell.range)) return;
  if (Number(size[1]) > 120) return;
  return {kind, feet: Number(size[1]), ...(kind === "line" ? {width:5} : {})};
}

export function spellReach(range: string): number | undefined {
  if (/^self$/i.test(range)) return 0;
  if (/^touch$/i.test(range)) return 1;
  const feet = /^(\d+)\s+(?:feet|foot|ft\.?)$/i.exec(range);
  return feet ? Number(feet[1]) / 5 : undefined;
}

/** Same footprint in preview and on the server. The click sets the bearing for cones and lines. */
export function mapSpellCells(grid: Grid, from: Cell, aim: Cell, area: SpellArea): Cell[] {
  if (!inBounds(grid, from) || !inBounds(grid, aim)) return [];
  const oriented = directional(area);
  if (oriented && sameCell(from, aim)) return [];
  const origin = oriented ? from : aim, size = area.feet / 5;
  const start = center(grid.hex, origin), direction = center(grid.hex, aim);
  const ax = direction.x - start.x, ay = direction.y - start.y;
  const norm = Math.hypot(ax, ay) || 1, ux = ax / norm, uy = ay / norm;
  const cells: Cell[] = [];
  const bound = Math.ceil(size * 1.4 + (area.width ?? 0) / 5);
  for (let y = Math.max(0, origin.y-bound); y < Math.min(grid.height, origin.y+bound+1); y++) {
    for (let x = Math.max(0, origin.x-bound); x < Math.min(grid.width, origin.x+bound+1); x++) {
      const cell = {x,y};
      const at = center(grid.hex, cell), dx = at.x-start.x, dy = at.y-start.y;
      const length = dx*ux + dy*uy, side = Math.abs(dy*ux-dx*uy);
      let inside: boolean;
      if (area.kind === "cone") inside = length > 0 && length <= size + 1e-8 && side <= length/2 + 1e-8;
      else if (area.kind === "line") inside = length > 0 && length <= size + 1e-8 && side <= (area.width ?? 5)/10 + 1e-8;
      else if (area.kind === "sphere") inside = grid.hex ? reach(true,origin,cell) <= size : Math.hypot(dx,dy) <= size + 1e-8;
      else inside = dx >= -Math.floor((size-1)/2) && dx <= Math.floor(size/2) && y-origin.y >= -Math.floor((size-1)/2) && y-origin.y <= Math.floor(size/2);
      if (inside && !blocksSight(grid, cell) && lineOfSight(grid,origin,cell)) cells.push(cell);
    }
  }
  return cells;
}
