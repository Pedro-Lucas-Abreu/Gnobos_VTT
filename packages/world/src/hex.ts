// Geometry for both grid shapes. Hex grids are pointy-topped, with odd rows shifted half a cell
// to the right. Positions are in cell units: one unit is the width of a cell.
type Cell = Readonly<{ x: number; y: number }>;
export const HEX_ROW = Math.sqrt(3) / 2, HEX_RADIUS = 1 / Math.sqrt(3);
type Hex = boolean | undefined;

export function center(hex: Hex, { x, y }: Cell) {
  return hex ? { x: x + 0.5 + (y & 1) / 2, y: y * HEX_ROW + HEX_RADIUS } : { x: x + 0.5, y: y + 0.5 };
}
export function cellAt(hex: Hex, x: number, y: number): Cell {
  if (!hex) return { x: Math.floor(x), y: Math.floor(y) };
  const row = Math.round((y - HEX_RADIUS) / HEX_ROW);
  let best: Cell = { x: 0, y: 0 }, distance = Infinity;
  for (let cy = row - 1; cy <= row + 1; cy++) {
    const cx = Math.round(x - 0.5 - (cy & 1) / 2), at = center(true, { x: cx, y: cy }), d = (at.x - x) ** 2 + (at.y - y) ** 2;
    if (d < distance) { best = { x: cx, y: cy }; distance = d; }
  }
  return best;
}
export function corners(hex: Hex, cell: Cell) {
  const { x, y } = center(hex, cell);
  const offsets = hex
    ? [[0, -HEX_RADIUS], [0.5, -HEX_RADIUS / 2], [0.5, HEX_RADIUS / 2], [0, HEX_RADIUS], [-0.5, HEX_RADIUS / 2], [-0.5, -HEX_RADIUS / 2]]
    : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  return offsets.map(([dx, dy]) => ({ x: x + dx!, y: y + dy! }));
}
export function gridSize(hex: Hex, width: number, height: number) {
  return hex ? { width: width + 0.5, height: (height - 1) * HEX_ROW + 2 * HEX_RADIUS } : { width, height };
}
export function neighbors(hex: Hex, { x, y }: Cell): Cell[] {
  if (!hex) return [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }];
  const shift = y & 1;
  return [{ x: x + 1, y }, { x: x - 1, y }, { x: x + shift, y: y + 1 }, { x: x + shift - 1, y: y + 1 }, { x: x + shift, y: y - 1 }, { x: x + shift - 1, y: y - 1 }];
}
const axial = ({ x, y }: Cell) => ({ q: x - (y - (y & 1)) / 2, r: y });
function hexDistance(a: Cell, b: Cell) {
  const from = axial(a), to = axial(b), q = to.q - from.q, r = to.r - from.r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}
/** Steps to walk from one cell to another on open ground. */
export const steps = (hex: Hex, a: Cell, b: Cell) => hex ? hexDistance(a, b) : Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** Range for attacks and spells: on squares a diagonal counts as one. */
export const reach = (hex: Hex, a: Cell, b: Cell) => hex ? hexDistance(a, b) : Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Cells within that range, not clipped to any grid. */
export function* disk(hex: Hex, at: Cell, radius: number): Iterable<Cell> {
  for (let y = at.y - radius; y <= at.y + radius; y++) for (let x = at.x - radius - 1; x <= at.x + radius + 1; x++) {
    if (reach(hex, at, { x, y }) <= radius) yield { x, y };
  }
}
/**
 * The cells a creature stands on. On squares `size` is the side of the block and `at` its
 * top left corner; on hexes it is a triangle of three around `at` and its east side, or a
 * hexagon of radius 1 or 2 centred on `at`.
 */
export function footprint(hex: Hex, at: Cell, size = 1): Cell[] {
  if (size <= 1) return [{ x: at.x, y: at.y }];
  if (!hex) return Array.from({ length: size * size }, (_, i) => ({ x: at.x + i % size, y: at.y + Math.floor(i / size) }));
  if (size === 2) return [{ x: at.x, y: at.y }, { x: at.x + 1, y: at.y }, { x: at.x + (at.y & 1), y: at.y + 1 }];
  return [...disk(true, at, size - 2)];
}
/** Where a creature's picture goes: the middle of its cells. */
export function middle(hex: Hex, at: Cell, size = 1) {
  const all = footprint(hex, at, size).map(cell => center(hex, cell));
  return { x: all.reduce((sum, p) => sum + p.x, 0) / all.length, y: all.reduce((sum, p) => sum + p.y, 0) / all.length };
}
/** Straight run of hexes. `side` picks which cell wins when the line follows an edge. */
export function hexLine(a: Cell, b: Cell, side = 1): Cell[] {
  const n = hexDistance(a, b), from = axial(a), to = axial(b), cells: Cell[] = [];
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0;
    const q = from.q + (to.q - from.q) * t + side * 1e-6, r = from.r + (to.r - from.r) * t + side * 2e-6, s = -q - r;
    let rq = Math.round(q), rr = Math.round(r);
    const rs = Math.round(s), dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    cells.push({ x: rq + (rr - (rr & 1)) / 2, y: rr });
  }
  return cells;
}
/** Pixel box of one cell's art in a map image. */
export function tileRect(hex: Hex, size: number, originX: number, originY: number, cell: Cell) {
  if (!hex) return { left: originX + cell.x * size, top: originY + cell.y * size, width: size, height: size };
  const at = center(true, cell), height = Math.ceil(size * 2 * HEX_RADIUS);
  return { left: Math.round(originX + at.x * size - size / 2), top: Math.round(originY + at.y * size - height / 2), width: size, height };
}
