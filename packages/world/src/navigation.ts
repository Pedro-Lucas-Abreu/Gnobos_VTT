import { neighbors } from "./hex.ts";
import { canWalk, type Cell, type Grid } from "./terrain.ts";

export function findPath(grid: Grid, start: Cell, goal: Cell): Cell[] | undefined {
  if (!canWalk(grid, start) || !canWalk(grid, goal)) return;
  const key = (p: Cell) => p.y * grid.width + p.x;
  const first = key(start), last = key(goal);
  const parent = new Map<number, number>([[first, first]]);
  const queue = [first];
  const at = (i: number): Cell => ({ x: i % grid.width, y: Math.floor(i / grid.width) });
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i]!;
    if (current === last) {
      const path: Cell[] = [];
      for (let node = last; node !== first; node = parent.get(node)!) path.push(at(node));
      return path.reverse();
    }
    const { x, y } = at(current);
    for (const next of neighbors(grid.hex, {x,y})) {
      if (!canWalk(grid, next) || parent.has(key(next))) continue;
      parent.set(key(next), current); queue.push(key(next));
    }
  }
}
