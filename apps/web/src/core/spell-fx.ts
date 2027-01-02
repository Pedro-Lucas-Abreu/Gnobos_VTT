// Spell animations, drawn with plain shapes so they need no image files.
import { spellSound } from "./spell-sound.ts";

/** The part of Phaser's Graphics used here. */
export type Brush = {
  fillStyle(color: number, alpha?: number): unknown; lineStyle(width: number, color: number, alpha?: number): unknown;
  fillCircle(x: number, y: number, radius: number): unknown; strokeCircle(x: number, y: number, radius: number): unknown;
  lineBetween(x1: number, y1: number, x2: number, y2: number): unknown;
  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): unknown;
};
type Point = { x: number; y: number };
type Element = ReturnType<typeof spellSound>;

export const SPELL_MS = 1400;
/** The moment of the hit, matching the delay before damage numbers appear. */
const HIT = 350 / SPELL_MS;

/** A repeatable number from 0 to 1, so a particle keeps its course from frame to frame. */
const noise = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const mix = (from: Point, to: Point, t: number) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
const polar = (at: Point, angle: number, distance: number) => ({ x: at.x + Math.cos(angle) * distance, y: at.y + Math.sin(angle) * distance });
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (t: number) => 1 - (1 - t) ** 3;

function glow(g: Brush, at: Point, radius: number, color: number, alpha: number) {
  g.fillStyle(color, alpha * .18); g.fillCircle(at.x, at.y, radius * 2.2);
  g.fillStyle(color, alpha * .45); g.fillCircle(at.x, at.y, radius * 1.4);
  g.fillStyle(color, alpha); g.fillCircle(at.x, at.y, radius);
}
function diamond(g: Brush, at: Point, angle: number, long: number, wide: number, color: number, alpha: number) {
  const a = polar(at, angle, long), b = polar(at, angle + Math.PI, long), c = polar(at, angle + Math.PI / 2, wide), d = polar(at, angle - Math.PI / 2, wide);
  g.fillStyle(color, alpha); g.fillTriangle(a.x, a.y, c.x, c.y, d.x, d.y); g.fillTriangle(b.x, b.y, c.x, c.y, d.x, d.y);
}
function ring(g: Brush, at: Point, radius: number, width: number, color: number, alpha: number) {
  if (alpha <= 0) return;
  g.lineStyle(width, color, alpha); g.strokeCircle(at.x, at.y, radius);
}
/** A jagged line whose kinks change a few times a second. */
function bolt(g: Brush, from: Point, to: Point, seed: number, width: number, color: number, alpha: number) {
  const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy) || 1, steps = Math.max(3, Math.round(length / 22));
  let last = from;
  for (let i = 1; i <= steps; i++) {
    const off = i === steps ? 0 : (noise(seed, i) - .5) * 22, on = mix(from, to, i / steps);
    const next = { x: on.x - dy / length * off, y: on.y + dx / length * off };
    g.lineStyle(width * 3, color, alpha * .25); g.lineBetween(last.x, last.y, next.x, next.y);
    g.lineStyle(width, 0xffffff, alpha); g.lineBetween(last.x, last.y, next.x, next.y);
    last = next;
  }
}

/** What travels from the caster to the target; `p` goes from 0 to 1 until the hit. */
function travel(g: Brush, element: Element, shape: string, from: Point, to: Point, p: number, seed: number, color: number) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  if (element === "thunder") {
    // Ripples of pressure rolling forward, each a widening arc.
    for (let i = 0; i < 4; i++) {
      const q = clamp(p * 1.35 - i * .14);
      if (!q || q >= 1) continue;
      const centre = mix(from, to, q), reach = 9 + q * 13;
      let last = polar(centre, angle - 1.1, reach);
      for (let step = 1; step <= 8; step++) {
        const next = polar(centre, angle - 1.1 + step * .275, reach);
        g.lineStyle(4 - i * .7, i % 2 ? 0xffffff : color, 1 - i * .18); g.lineBetween(last.x, last.y, next.x, next.y);
        last = next;
      }
    }
    return;
  }
  if (element === "psychic") {
    // Two thoughts twisting around each other on the way.
    for (const side of [-1, 1]) for (let tail = 0; tail < 14; tail++) {
      const q = p - tail * .035;
      if (q < 0) break;
      const on = mix(from, to, q), sway = Math.sin(q * Math.PI * 4) * 16 * side;
      glow(g, { x: on.x - Math.sin(angle) * sway, y: on.y + Math.cos(angle) * sway }, 4.5 - tail * .28, side > 0 ? color : 0x9a5cff, 1 - tail / 15);
    }
    return;
  }
  if (element === "lightning") { bolt(g, from, mix(from, to, clamp(p * 1.5)), seed + Math.floor(p * 8), 2, color, 1); return; }
  if (element === "force") {
    // Three darts on their own curves, one after the other.
    for (let dart = 0; dart < 3; dart++) {
      const q = clamp((p - dart * .12) / .76), bend = (dart - 1) * 46;
      if (!q) continue;
      for (let tail = 0; tail < 7; tail++) {
        const r = clamp(q - tail * .045), on = mix(from, to, r), lift = Math.sin(r * Math.PI) * bend;
        glow(g, { x: on.x - Math.sin(angle) * lift, y: on.y + Math.cos(angle) * lift }, 4 - tail * .45, color, 1 - tail * .13);
      }
    }
    return;
  }
  if (shape === "beam") {
    const head = mix(from, to, clamp(p * 1.3));
    for (const [width, tone, alpha] of [[12, color, .25], [6, color, .7], [2, 0xffffff, 1]] as const) { g.lineStyle(width, tone, alpha); g.lineBetween(from.x, from.y, head.x, head.y); }
    for (let i = 0; i < 14; i++) {
      const on = mix(from, head, noise(seed, i)), side = (noise(seed + 1, i) - .5) * 18;
      diamond(g, { x: on.x - Math.sin(angle) * side, y: on.y + Math.cos(angle) * side }, angle, element === "cold" ? 7 : 3, element === "cold" ? 2 : 3, element === "cold" ? 0xeaffff : color, .9);
    }
    return;
  }
  // A thrown orb; acid flies in an arc.
  const arc = (r: number) => { const on = mix(from, to, r); return element === "acid" ? { x: on.x, y: on.y - Math.sin(r * Math.PI) * 34 } : on; };
  for (let i = 1; i < 16; i++) {
    const r = p - i * .03;
    if (r < 0) break;
    const on = arc(r), spread = i * .9;
    glow(g, { x: on.x + (noise(seed, i) - .5) * spread, y: on.y + (noise(seed + 2, i) - .5) * spread }, Math.max(1, 6 - i * .4), i > 7 && element === "fire" ? 0xc2331a : color, 1 - i / 17);
  }
  glow(g, arc(p), 8, color, 1);
  glow(g, arc(p), 3.5, element === "fire" ? 0xfff0b0 : 0xffffff, 1);
}

/** What happens where it lands; `p` goes from 0 at the hit to 1. */
function burst(g: Brush, element: Element, at: Point, p: number, seed: number, color: number) {
  const fade = 1 - p, out = ease(p);
  const particles = (count: number, draw: (i: number, angle: number, far: number, point: Point) => void, reach = 44, rise = 0) => {
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2 + noise(seed, i) * .9, far = reach * (.35 + noise(seed + 3, i) * .65) * out;
      const point = polar(at, angle, far);
      draw(i, angle, far, { x: point.x, y: point.y - rise * p * noise(seed + 5, i) });
    }
  };
  if (p < .25) glow(g, at, 10 + p * 60, element === "fire" ? 0xffd27a : 0xffffff, (1 - p * 4) * .9);
  switch (element) {
    case "fire":
      glow(g, at, 14 * fade + 4, 0xff5a1f, fade * .8);
      ring(g, at, 8 + out * 36, 4 * fade + 1, color, fade);
      particles(26, (i, _a, _f, q) => glow(g, q, (2 + noise(seed + 7, i) * 4) * fade, [0xffd04a, 0xff8c3b, 0xe0401c][i % 3]!, fade), 46, 38);
      break;
    case "cold":
      ring(g, at, 6 + out * 30, 2, color, fade);
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3 + .2, tip = polar(at, angle, 30 * clamp(p * 4));
        g.lineStyle(3, 0xeaffff, fade); g.lineBetween(at.x, at.y, tip.x, tip.y);
        for (const side of [-1, 1]) { const mid = polar(at, angle, 18 * clamp(p * 4)), end = polar(mid, angle + side * .8, 9); g.lineStyle(2, color, fade); g.lineBetween(mid.x, mid.y, end.x, end.y); }
      }
      particles(12, (_i, angle, _f, q) => diamond(g, q, angle, 7 * fade + 2, 2.5 * fade, 0xbfefff, fade), 42);
      break;
    case "lightning":
      for (let i = 0; i < 5; i++) bolt(g, at, polar(at, i * 1.26 + noise(seed, i), 20 + out * 22), seed + i + Math.floor(p * 14), 1.4, color, fade);
      ring(g, at, 6 + out * 24, 2, color, fade * fade);
      break;
    case "radiant": {
      const width = 22 * Math.sin(clamp(p * 1.4) * Math.PI);
      for (const [scale, alpha] of [[1, .22], [.55, .45], [.2, .9]] as const) {
        const half = width * scale / 2;
        g.fillStyle(color, alpha * fade); g.fillTriangle(at.x - half, at.y - 120, at.x + half, at.y - 120, at.x + half, at.y + 8); g.fillTriangle(at.x - half, at.y - 120, at.x + half, at.y + 8, at.x - half, at.y + 8);
      }
      ring(g, at, 8 + out * 28, 3, color, fade);
      particles(10, (_i, _a, _f, q) => diamond(g, q, -Math.PI / 2, 6 * fade, 2 * fade, 0xffffff, fade), 30, 30);
      break;
    }
    case "necrotic":
      for (let i = 0; i < 18; i++) {
        const angle = i * .7 + p * 5, far = (38 - (i % 5) * 4) * fade + 3;
        glow(g, polar(at, angle, far), 4 * fade + 1, i % 3 ? color : 0x5a2f7a, fade);
      }
      ring(g, at, 34 * fade, 2, 0x5a2f7a, fade);
      break;
    case "acid":
      glow(g, { x: at.x, y: at.y + 8 }, 10 + out * 8, 0x4f9e2f, fade * .6);
      particles(16, (i, _a, _f, q) => glow(g, { x: q.x, y: q.y + p * p * 22 }, (2 + noise(seed + 7, i) * 3) * fade + .5, color, fade), 34);
      for (let i = 0; i < 6; i++) ring(g, { x: at.x + (noise(seed, i) - .5) * 34, y: at.y + 10 - p * 18 * noise(seed + 1, i) }, 2 + noise(seed + 2, i) * 4, 1.5, color, fade);
      break;
    case "thunder":
      // Shock rings one after another and cracks in the ground.
      for (let i = 0; i < 4; i++) { const q = clamp(p * 1.5 - i * .17); if (q > 0) ring(g, at, 4 + ease(q) * 46, 6 * (1 - q) + 1, i % 2 ? 0xffffff : color, 1 - q); }
      for (let i = 0; i < 7; i++) bolt(g, polar(at, i * .9, 5), polar(at, i * .9 + noise(seed, i) * .5, 14 + out * 26), seed + i, 1.6 * fade + .4, color, fade * fade);
      particles(14, (_i, angle, _f, q) => diamond(g, q, angle, 4 * fade + 1, 2 * fade, 0xc9d0ff, fade), 50, 10);
      break;
    case "poison":
      // A murky cloud that swells, churns and drifts up.
      for (let i = 0; i < 16; i++) {
        const angle = noise(seed, i) * Math.PI * 2 + p * (i % 2 ? 1.6 : -1.6), far = (6 + noise(seed + 1, i) * 22) * (.4 + out * .8);
        const on = polar(at, angle, far);
        glow(g, { x: on.x, y: on.y - p * 20 * noise(seed + 2, i) }, 4 + noise(seed + 3, i) * 6 * (.5 + out), [color, 0x4c8f3a, 0x7a4fa0][i % 3]!, fade * .42);
      }
      for (let i = 0; i < 8; i++) { const q = (p * 1.7 + noise(seed + 4, i)) % 1; ring(g, { x: at.x + (noise(seed + 5, i) - .5) * 38, y: at.y + 12 - q * 36 }, 1.5 + q * 3, 1.5, 0xc4f5a6, fade * (1 - q)); }
      break;
    case "psychic": {
      // Wavering halos closing in on the mind, then a pulse from inside it.
      const head = { x: at.x, y: at.y - 8 };
      for (let i = 0; i < 3; i++) {
        const radius = (34 - i * 8) * (1 - clamp(p * 1.6)) + 8 + i * 4;
        let last = polar(head, p * 6, radius);
        for (let step = 1; step <= 20; step++) {
          const angle = p * 6 + step * Math.PI / 10, next = polar(head, angle, radius + Math.sin(angle * 5 + p * 30 + i) * 3);
          g.lineStyle(2, i === 1 ? 0x9a5cff : color, fade); g.lineBetween(last.x, last.y, next.x, next.y);
          last = next;
        }
      }
      if (p > .45) ring(g, head, (p - .45) * 70, 3 * fade + 1, 0xffffff, fade * 1.6);
      for (let i = 0; i < 6; i++) { const angle = i * Math.PI / 3 - p * 7; diamond(g, polar(head, angle, 18 + out * 10), angle + Math.PI / 2, 6 * fade, 2 * fade, 0xffd3ee, fade); }
      break;
    }
    case "heal":
      ring(g, { x: at.x, y: at.y + 10 - out * 26 }, 18, 2, color, fade);
      ring(g, { x: at.x, y: at.y + 10 - ease(clamp(p * 1.6 - .5)) * 26 }, 14, 2, color, fade);
      for (let i = 0; i < 9; i++) {
        const q = clamp(p * 1.5 - noise(seed, i) * .5), x = at.x + (noise(seed + 1, i) - .5) * 34, y = at.y + 14 - q * 44, size = 4 * Math.sin(q * Math.PI);
        g.lineStyle(2, i % 2 ? color : 0xffffff, fade + .2); g.lineBetween(x - size, y, x + size, y); g.lineBetween(x, y - size, x, y + size);
      }
      break;
    default:
      ring(g, at, 6 + out * 34, 3, color, fade);
      particles(16, (_i, _a, _f, q) => glow(g, q, 3.5 * fade, color, fade), 40);
  }
}

/** `walled` means something cut part of the shape off, so no ring is drawn across it. */
export type Area = { shape: string; cells: readonly Point[]; walled?: boolean };

/**
 * An area spell sweeps outwards from its origin, and every square it covers flares as the front
 * reaches it. `p` is 0 when the sweep starts.
 */
function blast(g: Brush, element: Element, area: Area, origin: Point, p: number, seed: number, color: number) {
  const far = Math.max(1, ...area.cells.map(c => Math.hypot(c.x - origin.x, c.y - origin.y)));
  const front = ease(clamp(p * 2.6)) * far, fade = clamp((1 - p) * 1.8);
  area.cells.forEach((cell, i) => {
    const distance = Math.hypot(cell.x - origin.x, cell.y - origin.y);
    if (distance > front + 16) return;
    const own = seed + i * 13, flare = clamp(1 - (front - distance) / 90);
    g.fillStyle(color, (.2 + flare * .25) * fade);
    g.fillTriangle(cell.x - 16, cell.y - 16, cell.x + 16, cell.y - 16, cell.x + 16, cell.y + 16);
    g.fillTriangle(cell.x - 16, cell.y - 16, cell.x + 16, cell.y + 16, cell.x - 16, cell.y + 16);
    for (let k = 0; k < 3; k++) {
      const x = cell.x + (noise(own, k) - .5) * 30, y = cell.y + (noise(own + 1, k) - .5) * 30, q = (p * 2 + noise(own + 2, k)) % 1, a = fade * (1 - q);
      if (element === "fire") glow(g, { x, y: y - q * 22 }, (2 + noise(own + 3, k) * 5) * (1 - q), [0xffd04a, 0xff8c3b, 0xe0401c][k]!, fade);
      else if (element === "cold") diamond(g, { x: x + q * (cell.x - origin.x) / far * 14, y: y + q * (cell.y - origin.y) / far * 14 }, Math.atan2(cell.y - origin.y, cell.x - origin.x), 7 * (1 - q) + 2, 2, 0xcff4ff, fade);
      else if (element === "lightning") bolt(g, { x, y }, { x: cell.x + (noise(own + 4, k) - .5) * 30, y: cell.y + (noise(own + 5, k) - .5) * 30 }, own + k + Math.floor(p * 16), 1, color, fade * flare);
      else if (element === "thunder") ring(g, { x: cell.x, y: cell.y }, 3 + flare * 11, 2.5, k % 2 ? 0xffffff : color, flare * fade * .7);
      else if (element === "poison") glow(g, { x: x + Math.sin(q * 6 + k) * 5, y: y - q * 14 }, 3 + noise(own + 3, k) * 6, [color, 0x4c8f3a, 0x7a4fa0][k]!, a * .45);
      else if (element === "psychic") diamond(g, { x: x + Math.sin(p * 20 + own) * 4, y: y - q * 10 }, p * 12 + k, 5 * (1 - q) + 1, 1.5, k % 2 ? 0x9a5cff : color, a);
      else glow(g, { x, y: y - q * 12 }, 1.5 + noise(own + 3, k) * 3, color, a);
    }
  });
  if (area.shape === "line") {
    const end = area.cells.reduce((a, b) => Math.hypot(b.x - origin.x, b.y - origin.y) > Math.hypot(a.x - origin.x, a.y - origin.y) ? b : a, origin);
    const head = mix(origin, end, clamp(p * 2.6));
    if (element === "lightning") for (let i = 0; i < 2; i++) bolt(g, origin, head, seed + i + Math.floor(p * 18), 3 - i, color, fade);
    else { g.lineStyle(12 * fade, color, fade * .6); g.lineBetween(origin.x, origin.y, head.x, head.y); }
  } else if (!area.walled && (area.shape === "sphere" || area.shape === "emanation")) ring(g, origin, front + 14, 5 * fade + 1, color, clamp(1 - p * 2.2));
}

/** One frame of a spell, `t` from 0 to 1 over SPELL_MS. */
export function drawSpell(g: Brush, effect: { color: string; visual: string }, from: Point, to: Point, t: number, seed: number, area?: Area) {
  // An area is always worth showing, even for a spell drawn with no effect of its own.
  if (t < 0 || t >= 1 || effect.visual === "none" && !area) return;
  const color = Number.parseInt(effect.color.slice(1), 16), element = spellSound(effect);
  const flies = effect.visual === "projectile" || effect.visual === "beam";
  if (area?.cells.length) {
    // A sphere or a thrown cube flies to its point first; everything else starts at the caster.
    const thrown = area.shape === "sphere" || area.shape === "cube", origin = thrown ? to : from;
    if (t < HIT) {
      ring(g, from, 20 - t / HIT * 8, 2, color, t / HIT);
      if (thrown) travel(g, element, "projectile", from, to, t / HIT, seed, color);
      else glow(g, from, 3 + t / HIT * 9, color, t / HIT);
      return;
    }
    const p = (t - HIT) / (1 - HIT);
    blast(g, element, area, origin, p, seed, color);
    if (thrown && p < .6) burst(g, element, to, p / .6, seed, color);
    return;
  }
  if (t < HIT) {
    // The caster gathers the magic while it flies, or while it forms on the spot.
    const p = t / HIT, angle = p * 4;
    ring(g, from, 20 - p * 8, 2, color, p * .9);
    for (let i = 0; i < 6; i++) glow(g, polar(from, angle + i * Math.PI / 3, 24 * (1 - p) + 6), 2, color, .9);
    if (flies) travel(g, element, effect.visual, from, to, p, seed, color);
    else { ring(g, to, 34 * (1 - p) + 6, 2, color, p); glow(g, to, 2 + p * 5, color, p * .8); }
    return;
  }
  const p = (t - HIT) / (1 - HIT);
  // A beam lingers for an instant after it lands.
  if (effect.visual === "beam" && element !== "lightning" && element !== "force" && p < .25) {
    g.lineStyle(8 * (1 - p * 4), color, 1 - p * 4); g.lineBetween(from.x, from.y, to.x, to.y);
  }
  burst(g, element, to, p, seed, color);
}
