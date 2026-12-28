// Ruler, spell areas and ping: pointing at the map. They change nothing in the game.
export const MARK = "map:mark", MARK_SHOWN = "map:shown";
export const MARK_KINDS = ["ping", "ruler", "sphere", "cone", "cube", "line"] as const;
export type MarkKind = (typeof MARK_KINDS)[number];
type Point = Readonly<{ x: number; y: number }>;
export type Mark = Readonly<{ kind: MarkKind; from: Point; to: Point }>;
/** by is the session, so a new mark replaces that person's previous one. */
export type ShownMark = Mark & { by: string; name: string };

/** Diagonals count as one square, the default in the 2024 rules. */
export const squares = (from: Point, to: Point) => Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
export const distanceText = (n: number) => `${n} ${n === 1 ? "casa" : "casas"} · ${String(n * 1.5).replace(".", ",")} m`;

/** Cells covered by an area that starts at from and reaches towards to. */
export function areaCells({ kind, from, to }: Mark): Point[] {
  const size = squares(from, to), cells: Point[] = [];
  if (!size || kind === "ping" || kind === "ruler") return cells;
  const length = Math.hypot(to.x - from.x, to.y - from.y), ux = (to.x - from.x) / length, uy = (to.y - from.y) / length;
  for (let y = from.y - size; y <= from.y + size; y++) for (let x = from.x - size; x <= from.x + size; x++) {
    const dx = x - from.x, dy = y - from.y, along = dx * ux + dy * uy, aside = Math.abs(dx * uy - dy * ux);
    const inside = kind === "sphere" ? Math.hypot(dx, dy) <= size + 0.25
      // A cone is as wide as it is far from its origin.
      : kind === "cone" ? along > 0 && along <= length + 0.25 && aside <= along / 2 + 0.25
      : kind === "line" ? along > 0 && along <= length + 0.25 && aside <= 0.5
      : dx * Math.sign(to.x - from.x || 1) >= 0 && dy * Math.sign(to.y - from.y || 1) >= 0;
    if (inside && x >= 0 && y >= 0) cells.push({ x, y });
  }
  return cells;
}
