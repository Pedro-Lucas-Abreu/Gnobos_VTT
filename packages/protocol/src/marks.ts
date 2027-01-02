import { DAMAGE_KINDS, DAMAGE_TYPE_NAMES, type DamageKind } from "./combat.ts";
import { ABILITY_IDS, type AbilityId } from "./sheet.ts";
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
export function areaCells({ kind, from, to }: Mark, hex?: boolean, fixed?: number): Point[] {
  const size = fixed ?? squares(from, to, hex), cells: Point[] = [];
  if (!size || kind === "ping" || kind === "ruler") return cells;
  const start = center(hex, from), end = center(hex, to);
  const tx = end.x - start.x, ty = end.y - start.y, length = Math.hypot(tx, ty), ux = length ? tx / length : 1, uy = length ? ty / length : 0, far = fixed ?? length;
  for (let y = from.y - 2 * size; y <= from.y + 2 * size; y++) for (let x = from.x - size - 1; x <= from.x + size + 1; x++) {
    const at = center(hex, { x, y }), dx = at.x - start.x, dy = at.y - start.y;
    const along = dx * ux + dy * uy, aside = Math.abs(dx * uy - dy * ux), near = reach(hex, from, { x, y }) <= size;
    const inside = kind === "sphere" ? (hex ? near : Math.hypot(dx, dy) <= size + 0.25)
      // A cone is as wide as it is far from its origin.
      : kind === "cone" ? along > 0 && along <= far + 0.25 && aside <= along / 2 + 0.25
      : kind === "line" ? along > 0 && along <= far + 0.25 && aside <= 0.5
      : near && dx * Math.sign(tx || 1) >= -0.01 && dy * Math.sign(ty || 1) >= -0.01;
    if (inside && x >= 0 && y >= 0) cells.push({ x, y });
  }
  return cells;
}

export const AREA_SHAPES = ["sphere", "emanation", "cone", "line", "cube", "wave"] as const;
/** A spell's area in squares. `wave` is a cube that starts at the caster, `emanation` surrounds them. */
export type SpellArea = { shape: (typeof AREA_SHAPES)[number]; size: number };

/** Cells a spell covers when cast by someone at `from` and aimed at `to`. */
export function spellCells({ shape, size }: SpellArea, from: Point, to: Point, hex?: boolean): Point[] {
  const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
  const aim = same(from, to) ? { x: from.x + 1, y: from.y } : to;
  if (shape === "cone" || shape === "line") return areaCells({ kind: shape, from, to: aim }, hex, size);
  if (shape === "emanation") return areaCells({ kind: "sphere", from, to: aim }, hex, size).filter(c => !same(c, from));
  if (shape === "sphere") return areaCells({ kind: "sphere", from: to, to: aim }, hex, size);
  // Cubes: centred on the target, or (a wave) laid against the caster on the side aimed at.
  const dx = aim.x - from.x, dy = aim.y - from.y, sideways = Math.abs(dx) >= Math.abs(dy), half = Math.floor((size - 1) / 2);
  const left = shape === "cube" ? to.x - half : sideways ? (dx > 0 ? from.x + 1 : from.x - size) : from.x - half;
  const top = shape === "cube" ? to.y - half : sideways ? from.y - half : (dy > 0 ? from.y + 1 : from.y - size);
  const cells: Point[] = [];
  for (let y = top; y < top + size; y++) for (let x = left; x < left + size; x++) if (x >= 0 && y >= 0) cells.push({ x, y });
  return cells;
}

/**
 * Reads the area out of a spell's data or text, in English or Portuguese.
 * `self` says the spell starts at the caster.
 */
export function spellArea(text: string, self: boolean): SpellArea | undefined {
  // A sentence about the light a spell gives off does not say where it hits.
  const t = text.toLowerCase().split(/(?<=\.)\s+/).filter(sentence => !/(bright|dim) light/.test(sentence)).join(" ");
  const found = (shape: SpellArea["shape"], feet: number): SpellArea | undefined => {
    const size = Math.max(1, Math.min(40, Math.round(feet / 5)));
    return feet > 0 ? { shape, size } : undefined;
  };
  const english: [RegExp, SpellArea["shape"]][] = [
    [/(\d+)-foot[- ]cone/, "cone"], [/(\d+)-foot-long[^.]*?\bline\b/, "line"], [/(\d+)-foot[- ]emanation/, "emanation"],
    [/(\d+)-foot[- ]cube/, self ? "wave" : "cube"], [/(\d+)-foot[- ]radius/, self ? "emanation" : "sphere"],
  ];
  for (const [pattern, shape] of english) { const m = pattern.exec(t); if (m) return found(shape, Number(m[1])); }
  const portuguese: [string, SpellArea["shape"]][] = [["cone", "cone"], ["linha", "line"], ["cubo", self ? "wave" : "cube"], ["esfera|raio", self ? "emanation" : "sphere"]];
  for (const [word, shape] of portuguese) {
    const m = new RegExp(`\\b(?:${word})\\b[^.\\d]{0,20}?(\\d+(?:[.,]\\d+)?) ?m(?:etros)?\\b`).exec(t);
    // 1,5 m is one square of 5 feet.
    if (m) return found(shape, Number(m[1]!.replace(",", ".")) / 1.5 * 5);
  }
}

/** What an area spell does to whoever is caught in it. */
export type SpellHit = { dice: string; type: DamageKind; save: AbilityId | null; half: boolean };
export const BLAST_DICE = /^([1-9]|[1-5]\d|6[0-4])d(4|6|8|10|12|20)([+-]\d{1,3})?$/;

/** Reads the damage of a spell, such as "8d6 Fire" or "2d6 fogo". */
export function spellHit(resolution: { kind: string; ability?: string | null; damage: string }, text: string): SpellHit | undefined {
  const damage = resolution.damage.toLowerCase();
  const dice = /\d{1,2}d\d{1,2}(?:\s*[+-]\s*\d{1,3})?/.exec(damage)?.[0].replace(/\s/g, "");
  if (!dice || !BLAST_DICE.test(dice)) return;
  const type = DAMAGE_KINDS.find(k => damage.includes(k) || damage.includes(DAMAGE_TYPE_NAMES[k].toLowerCase())) ?? "force";
  const save = resolution.kind === "save" ? ABILITY_IDS.find(a => resolution.ability?.startsWith(a)) ?? "dex" : null;
  return { dice, type, save, half: /half as much|half damage|metade/i.test(text) };
}

/**
 * Dice of a spell cast with a higher slot, read from wording such as "The damage increases by 1d6
 * for each spell slot level above 3" or "O dano aumenta em 1d6 por nível de espaço acima do 3º".
 * Dice of another size cannot be added to the roll, so the base dice come back unchanged.
 */
export function upcastDice(dice: string, upcast: string, level: number, slot: number): string {
  const t = upcast.toLowerCase();
  const extra = /(?:damage|healing|dano|cura)[^.]*?(?:increases? by|aumentam? em)\s+(\d{1,2})d(\d{1,3})/.exec(t);
  const per = /(?:each|every)( two)?\s+(?:spell )?(?:slot )?level|(?:por|para cada|a cada)( dois)?\s+(?:n[ií]ve(?:l|is)|c[ií]rculos?)/.exec(t);
  const base = /^(\d{1,2})d(\d{1,3})(.*)$/.exec(dice);
  if (!extra || !per || !base || base[2] !== extra[2]) return dice;
  const steps = Math.floor(Math.max(0, slot - level) / (per[1] || per[2] ? 2 : 1));
  return `${Math.min(64, Number(base[1]) + steps * Number(extra[1]))}d${base[2]}${base[3]}`;
}
