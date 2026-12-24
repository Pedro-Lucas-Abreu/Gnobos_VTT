import { makeGrid, paint, WALL, type Cell, type Grid } from "./terrain.ts";

// Original demonstration layout. The source is shared, but the server alone
// approves movement. Future maps will arrive as authorized data.
export const TILE = 32;
export const layout = [
  "##########################",
  "#...........##...........#",
  "#...........##...........#",
  "#........................#",
  "#...........##...........#",
  "#...........##...........#",
  "######..##########..######",
  "#........................#",
  "#........................#",
  "#..####..######..####....#",
  "#..#............#........#",
  "#..#............#........#",
  "#..#............#........#",
  "#..######..######....##..#",
  "#........................#",
  "#........................#",
  "##########################",
] as const;

export function demoTerrain(): Grid {
  const grid = makeGrid(layout[0].length, layout.length);
  const walls: Cell[] = [];
  layout.forEach((row, y) => [...row].forEach((tile, x) => {
    if (tile === "#") walls.push({ x, y });
  }));
  return paint(grid, walls, WALL);
}

export const spawnCells: readonly Cell[] = [
  { x: 3, y: 14 }, { x: 4, y: 14 }, { x: 5, y: 14 }, { x: 6, y: 14 },
  { x: 7, y: 14 }, { x: 8, y: 14 }, { x: 9, y: 14 }, { x: 10, y: 14 }
];
