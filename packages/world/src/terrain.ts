import { neighbors } from "./hex.ts";
// Neutral terrain model. The UI and server must share these coordinates.
export const OPEN = 0 as const;
export const BLOCK_MOVE = 1 as const;
export const BLOCK_SIGHT = 2 as const;
export const WALL = 3 as const;
export type Terrain = 0 | 1 | 2 | 3;
export type Cell = Readonly<{ x: number; y: number }>;
export type Grid = Readonly<{ width: number; height: number; cells: readonly Terrain[]; /** Pointy-topped hexagons instead of squares. */ hex?: true }>;

const MAX_CELLS = 1_000_000;
function safeDimension(n: number): boolean {
  return Number.isSafeInteger(n) && n > 0;
}
function validTerrain(value: number): value is Terrain {
  return Number.isInteger(value) && value >= OPEN && value <= WALL;
}
export function makeGrid(width: number, height: number, initial: Terrain = OPEN): Grid {
  if (!safeDimension(width) || !safeDimension(height) || width * height > MAX_CELLS || !validTerrain(initial)) {
    throw new RangeError("Invalid grid size or terrain");
  }
  return { width, height, cells: Array<Terrain>(width * height).fill(initial) };
}
export function inBounds(grid: Grid, cell: Cell): boolean {
  return Number.isInteger(cell.x) && Number.isInteger(cell.y) &&
    cell.x >= 0 && cell.y >= 0 && cell.x < grid.width && cell.y < grid.height;
}
function cellIndex(grid: Grid, cell: Cell): number {
  return cell.y * grid.width + cell.x;
}
export function terrainAt(grid: Grid, cell: Cell): Terrain | undefined {
  return inBounds(grid, cell) ? grid.cells[cellIndex(grid, cell)] : undefined;
}
export function canWalk(grid: Grid, cell: Cell): boolean {
  const terrain = terrainAt(grid, cell);
  return terrain !== undefined && (terrain & BLOCK_MOVE) === 0;
}
export function blocksSight(grid: Grid, cell: Cell): boolean {
  const terrain = terrainAt(grid, cell);
  return terrain === undefined || (terrain & BLOCK_SIGHT) !== 0;
}
// Paint changes only requested mask bits, preserving the independent layer.
export function paint(grid: Grid, cells: Iterable<Cell>, value: Terrain, mask: Terrain = WALL): Grid {
  if (!validTerrain(value) || !validTerrain(mask)) throw new RangeError("Invalid terrain mask");
  let next: Terrain[] | undefined;
  for (const cell of cells) {
    if (!inBounds(grid, cell)) continue;
    const i = cellIndex(grid, cell);
    const old = (next ?? grid.cells)[i]!;
    const updated = ((old & ~mask) | (value & mask)) as Terrain;
    if (updated !== old) {
      next ??= [...grid.cells];
      next[i] = updated;
    }
  }
  return next ? { ...grid, cells: next } : grid;
}
// Inclusive, clipped cell rectangle; reverse dragging is supported.
export function paintRect(grid: Grid, a: Cell, b: Cell, value: Terrain, mask: Terrain = WALL): Grid {
  if (![a.x, a.y, b.x, b.y].every(Number.isSafeInteger)) throw new RangeError("Invalid rectangle");
  function* rectangle(): Iterable<Cell> {
    for (let y = Math.max(0, Math.min(a.y, b.y)); y <= Math.min(grid.height - 1, Math.max(a.y, b.y)); y++) {
      for (let x = Math.max(0, Math.min(a.x, b.x)); x <= Math.min(grid.width - 1, Math.max(a.x, b.x)); x++) yield { x, y };
    }
  }
  return paint(grid, rectangle(), value, mask);
}
// Fill over touching cells based on the selected layer; unrelated bits are untouched.
export function fillRegion(grid: Grid, start: Cell, value: Terrain, mask: Terrain = WALL): Grid {
  if (!validTerrain(value) || !validTerrain(mask)) throw new RangeError("Invalid terrain mask");
  const old = terrainAt(grid, start);
  if (old === undefined || (old & mask) === (value & mask)) return grid;
  const next = [...grid.cells];
  const queue: number[] = [];
  const target = old & mask;
  function visit(x: number, y: number): void {
    if (!inBounds(grid, { x, y })) return;
    const i = y * grid.width + x;
    const current = next[i]!;
    if ((current & mask) !== target) return;
    next[i] = ((current & ~mask) | (value & mask)) as Terrain;
    queue.push(i);
  }
  visit(start.x, start.y);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const i = queue[cursor]!;
    const x = i % grid.width;
    const y = Math.floor(i / grid.width);
    for (const n of neighbors(grid.hex, { x, y })) visit(n.x, n.y);
  }
  return { ...grid, cells: next };
}
