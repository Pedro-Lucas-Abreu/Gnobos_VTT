import {spellCells,type FighterViewV1,type SpellArea} from "@gnobos/protocol";
import {footprint} from "../../../../packages/world/src/hex.ts";
import {reachedCells} from "../../../../packages/world/src/maps/lighting.ts";
import type {Grid} from "@gnobos/world/terrain";

type Point={x:number;y:number};
/** The squares an area spell reaches: walls cut off what lies behind them. */
export function areaOn(grid:Grid,area:SpellArea,from:Point,to:Point){
  // A sphere and a thrown cube burst at the target; everything else starts at the caster.
  const origin=area.shape==="sphere"||area.shape==="cube"?to:from;
  return reachedCells(grid,origin,spellCells(area,from,to,grid.hex));
}
/** Who has at least one square inside. */
export function caughtIn(grid:Grid,cells:readonly Point[],fighters:readonly FighterViewV1[]){
  const inside=new Set(cells.map(c=>`${c.x},${c.y}`));
  return fighters.filter(f=>footprint(grid.hex,f,f.size??1).some(c=>inside.has(`${c.x},${c.y}`)));
}
