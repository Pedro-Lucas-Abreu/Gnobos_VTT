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
  saveOnDamage?: "normal" | "advantage";
}>;
export type MapSpellRule = Readonly<{
  save: SpellAbility;
  damage?: { dice: string; type: DamageKind; half: boolean };
  condition?: ConditionRule;
  only?: "humanoid" | "sighted" | "beast";
  excludeCaster?: boolean;
  combatAdvantage?: boolean;
  manual?: string;
  area?: SpellArea;
}>;

const damage = (save: SpellAbility, dice: string, type: DamageKind, area: SpellArea): MapSpellRule =>
  ({ save, damage: { dice, type, half: true }, area });
const domination: MapSpellRule = {
  save:"wis", combatAdvantage:true, condition:{kinds:["charmed"],turns:10,saveOnDamage:"normal"},
  manual:"O teste inicial tem vantagem por combate. O mestre controla as ordens.",
};
const paralysis: ConditionRule = { kinds: ["paralyzed"], turns: 10, repeat: "end" };

/** Reviewed, immediate resolutions. Persistent zones and bespoke targeting stay with the table. */
const rules = new Map<string, MapSpellRule>([
  ["acid-splash", { save:"dex", damage:{dice:"1d6",type:"acid",half:false}, area:{kind:"sphere",feet:5} }],
  ["sacred-flame", { save:"dex", damage:{dice:"1d8",type:"radiant",half:false} }],
  ["entangle", { save:"str", area:{kind:"cube",feet:20}, excludeCaster:true,
    condition:{kinds:["restrained"],turns:10}, manual:"O mestre resolve terreno difícil e tentativas de escapar com Atletismo." }],
  ["hideous-laughter", { save:"wis", condition:{kinds:["prone","incapacitated"],turns:10,repeat:"end",saveOnDamage:"advantage"} }],
  ["inflict-wounds", { save:"con", damage:{dice:"2d10",type:"necrotic",half:true} }],
  ["shatter", { ...damage("con","3d8","thunder",{kind:"sphere",feet:10}), manual:"O mestre resolve o dano a objetos." }],
  ["blight", { save:"con", damage:{dice:"8d8",type:"necrotic",half:true} }],
  ["dominate-beast", { ...domination, only:"beast" }],
  ["dominate-person", { ...domination, only:"humanoid" }],
  ["dominate-monster", { ...domination, condition:{...domination.condition!,turns:600} }],
  ["circle-of-death", damage("con","8d8","necrotic",{kind:"sphere",feet:60})],
  ["disintegrate", { save:"dex", damage:{dice:"10d6+40",type:"force",half:false},
    manual:"O mestre resolve a desintegração a 0 PV e os efeitos em objetos." }],
  ["sunburst", { ...damage("con","12d6","radiant",{kind:"sphere",feet:60}),
    condition:{kinds:["blinded"],turns:10,repeat:"end"}, manual:"O mestre resolve a dissipação de escuridão." }],
  ["burning-hands", damage("dex", "3d6", "fire", { kind: "cone", feet: 15 })],
  ["cone-of-cold", damage("con", "8d8", "cold", { kind: "cone", feet: 60 })],
  ["fireball", damage("dex", "8d6", "fire", { kind: "sphere", feet: 20 })],
  ["lightning-bolt", damage("dex", "8d6", "lightning", { kind: "line", feet: 100, width: 5 })],
  ["color-spray", { save: "con", area: { kind: "cone", feet: 15 }, condition: { kinds: ["blinded"], turns: 1 } }],
  ["fear", { save: "wis", manual:"O mestre resolve os itens largados e a fuga pelo caminho seguro.", area: { kind: "cone", feet: 30 }, condition: { kinds: ["frightened"], turns: 10, repeat: "out-of-sight" } }],
  ["hold-person", { save: "wis", condition: paralysis, only: "humanoid" }],
  ["hold-monster", { save: "wis", condition: paralysis }],
  ["blindness-deafness", { save: "con", condition: { kinds: ["blinded"], turns: 10, repeat: "end" } }],
  ["hypnotic-pattern", { save: "wis", area: { kind: "cube", feet: 30 }, only: "sighted",
    condition: { kinds: ["charmed", "incapacitated"], turns: 10, endsOnDamage: true } }],
]);

export function spellAction(time:string) {
  if (/^(?:1 )?(?:reação|reaction)/i.test(time)) return "reaction";
  if (/^(?:1 )?(?:ação bônus|bonus action)/i.test(time)) return "bonus";
  if (/^(?:1 ação|1 action|action(?: \(|$))/i.test(time)) return "action";
}

export function spellDamageDice(rule: MapSpellRule, spellLevel: number, casterLevel: number): string | undefined {
  const dice = rule.damage?.dice;
  if (!dice || spellLevel !== 0 || !dice.startsWith("1d")) return dice;
  const count = casterLevel >= 17 ? 4 : casterLevel >= 11 ? 3 : casterLevel >= 5 ? 2 : 1;
  return count + dice.slice(1);
}

export const mapSpellRule = (key: string) => rules.get(key);

/** Multi-target spells have a different targeting model from area and single-save spells.
 *  Only these reviewed catalog keys use the ordered creature selection protocol. */
export type MultiTargetSpell = Readonly<{
  kind: "ray" | "chain"; count: number; range: number;
  exact: boolean; repeat: boolean; secondaryRange?: number;
}>;
export function multiTargetSpell(key: string, castLevel: number): MultiTargetSpell | undefined {
  if (!Number.isInteger(castLevel) || castLevel > 9) return;
  if (key === "scorching-ray" && castLevel >= 2)
    return {kind:"ray",count:3+castLevel-2,range:24,exact:true,repeat:true};
  if (key === "chain-lightning" && castLevel >= 6)
    return {kind:"chain",count:4+castLevel-6,range:30,exact:false,repeat:false,secondaryRange:6};
}

/** Geometry shared by preview and resolution. Secondary bolts leap from the primary,
 * not from each previously selected creature. A wall may obstruct either leg. */
export function clearMultiTargetAim(grid: Grid, origin: Cell, target: Cell, profile: MultiTargetSpell, primary?: Cell): boolean {
  if (profile.kind === "chain" && primary) return clearSpellAim(grid, primary, target, undefined, profile.secondaryRange);
  return clearSpellAim(grid, origin, target, undefined, profile.range);
}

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

export function clearSpellAim(grid:Grid, origin:Cell, aim:Cell, area?:SpellArea, range?:number): boolean {
  if (!inBounds(grid,origin) || !inBounds(grid,aim)) return false;
  if (directional(area)) return !sameCell(origin,aim);
  return (range === undefined || reach(grid.hex,origin,aim) <= range)
    && !blocksSight(grid,aim) && lineOfSight(grid,origin,aim);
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
