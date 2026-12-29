import { center, reach } from "../../world/src/hex.ts";
// Ruler, spell areas and ping: pointing at the map. They change nothing in the game.
export const MARK = "map:mark", MARK_SHOWN = "map:shown";
export const MARK_KINDS = ["ping", "ruler", "sphere", "cone", "cube", "line"] as const;
export type MarkKind = (typeof MARK_KINDS)[number];
type Point = Readonly<{ x: number; y: number }>;
export type Mark = Readonly<{ kind: MarkKind; from: Point; to: Point }>;
/** by is the session, so a new mark replaces that person's previous one. */
export type ShownMark = Mark & { by: string; name: string };

/** Diagonals count as one square, the default in the 2024 rules. */
export const squares = (from: Point, to: Point, hex?: boolean) => reach(hex, from, to);
export const distanceText = (n: number) => `${n} ${n === 1 ? "casa" : "casas"} · ${String(n * 1.5).replace(".", ",")} m`;

/** Cells covered by an area that starts at from and reaches towards to. */
export function areaCells({ kind, from, to }: Mark, hex?: boolean): Point[] {
  const size = squares(from, to, hex), cells: Point[] = [];
  if (!size || kind === "ping" || kind === "ruler") return cells;
  const start = center(hex, from), end = center(hex, to);
  const tx = end.x - start.x, ty = end.y - start.y, length = Math.hypot(tx, ty), ux = tx / length, uy = ty / length;
  for (let y = from.y - 2 * size; y <= from.y + 2 * size; y++) for (let x = from.x - size - 1; x <= from.x + size + 1; x++) {
    const at = center(hex, { x, y }), dx = at.x - start.x, dy = at.y - start.y;
    const along = dx * ux + dy * uy, aside = Math.abs(dx * uy - dy * ux), near = reach(hex, from, { x, y }) <= size;
    const inside = kind === "sphere" ? (hex ? near : Math.hypot(dx, dy) <= size + 0.25)
      // A cone is as wide as it is far from its origin.
      : kind === "cone" ? along > 0 && along <= length + 0.25 && aside <= along / 2 + 0.25
      : kind === "line" ? along > 0 && along <= length + 0.25 && aside <= 0.5
      : near && dx * Math.sign(tx || 1) >= -0.01 && dy * Math.sign(ty || 1) >= -0.01;
    if (inside && x >= 0 && y >= 0) cells.push({ x, y });
  }
  return cells;
}
