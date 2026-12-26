export const COMBAT = "combat:command" as const;
export const COMBAT_VIEW = "combat:view" as const;
export const COMBAT_CONDITIONS = ["prone", "poisoned", "restrained", "stunned"] as const;
export type CombatCondition = (typeof COMBAT_CONDITIONS)[number];

export const SPELL_SLOTS = 2;
/**
 * Reviewed single-target spells (SRD 5.1, CC BY 4.0). The server owns every number:
 * a client only names the spell and the target. Range is in cells.
 */
export const COMBAT_SPELLS = [
  { id: "fire-bolt", name: "Raio de Fogo", kind: "attack", dice: "1d10", range: 24, slot: false, bonus: false, visual: "projectile", color: "#ff8c3b" },
  { id: "ray-of-frost", name: "Raio de Gelo", kind: "attack", dice: "1d8", range: 12, slot: false, bonus: false, visual: "beam", color: "#8fd8ff" },
  { id: "sacred-flame", name: "Chama Sagrada", kind: "save", dice: "1d8", range: 12, slot: false, bonus: false, visual: "burst", color: "#ffe9a3" },
  { id: "magic-missile", name: "Mísseis Mágicos", kind: "auto", dice: "3d4+3", range: 24, slot: true, bonus: false, visual: "projectile", color: "#c79bff" },
  { id: "guiding-bolt", name: "Raio Guiador", kind: "attack", dice: "4d6", range: 24, slot: true, bonus: false, visual: "beam", color: "#fff1b8" },
  { id: "cure-wounds", name: "Curar Ferimentos", kind: "heal", dice: "1d8+3", range: 1, slot: true, bonus: false, visual: "circle", color: "#8ee6a0" },
  { id: "healing-word", name: "Palavra Curativa", kind: "heal", dice: "1d4+3", range: 12, slot: true, bonus: true, visual: "circle", color: "#8ee6a0" },
] as const;
export type CombatSpell = (typeof COMBAT_SPELLS)[number];

export type StatBlock = Readonly<{
  hpMax: number; ac: number; attack: number; damage: string;
  initiative: number; speed: number; range: number;
}>;
export type CombatOp =
  | { op: "stats"; stats: StatBlock; id?: string }
  | { op: "npc:add"; name: string; x: number; y: number; stats: StatBlock }
  | { op: "npc:move"; id: string; x: number; y: number }
  | { op: "npc:remove"; id: string }
  | { op: "attack"; target: string }
  | { op: "cast"; spell: CombatSpell["id"]; target: string }
  | { op: "rest" }
  | { op: "hp"; id: string; delta: number }
  | { op: "condition"; id: string; kind: CombatCondition; on: boolean }
  | { op: "start" } | { op: "end" } | { op: "next" } | { op: "dash" };

export type FighterViewV1 = Readonly<{
  id: string; name: string; kind: "player" | "npc"; x: number; y: number;
  health: "ok" | "hurt" | "down"; conditions: readonly CombatCondition[];
  /** Exact numbers: the master sees all, players see only the party's. */
  hp?: number; stats?: StatBlock;
}>;
export type CombatViewV1 = Readonly<{
  active: boolean; round: number;
  /** Null outside combat, or when the turn belongs to someone this session cannot see. */
  turn: string | null;
  you: string;
  order: readonly string[];
  fighters: readonly FighterViewV1[];
  /** Movement, action and dash left, for the fighter this session may control now. */
  resources: Readonly<{ movement: number; action: number; bonus: number; slots: number }> | null;
  log: readonly string[];
}>;

const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const ident = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
const exact = (o: Record<string, unknown>, keys: readonly string[]) => Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));

export function parseStats(value: unknown): StatBlock | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const s = value as Record<string, unknown>;
  if (!exact(s, ["hpMax", "ac", "attack", "damage", "initiative", "speed", "range"])) return;
  if (!int(s.hpMax, 1, 999) || !int(s.ac, 0, 40) || !int(s.attack, -20, 30) || !int(s.initiative, -20, 20) || !int(s.speed, 0, 24) || !int(s.range, 1, 30)) return;
  // One dice group and an optional bonus, such as 1d8+3.
  if (typeof s.damage !== "string" || !/^([1-9]|1\d|20)d(4|6|8|10|12|20)([+-]\d{1,2})?$/.test(s.damage)) return;
  return { hpMax: s.hpMax, ac: s.ac, attack: s.attack, damage: s.damage, initiative: s.initiative, speed: s.speed, range: s.range } as StatBlock;
}

export function parseCombatOp(payload: unknown): CombatOp | undefined {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return;
  const o = payload as Record<string, unknown>, op = o.op;
  if (op === "start" || op === "end" || op === "next" || op === "dash" || op === "rest") return exact(o, ["op"]) ? { op } : undefined;
  if (op === "cast") {
    const spell = COMBAT_SPELLS.find(s => s.id === o.spell);
    return exact(o, ["op", "spell", "target"]) && spell && ident(o.target) ? { op, spell: spell.id, target: o.target } : undefined;
  }
  if (op === "attack") return exact(o, ["op", "target"]) && ident(o.target) ? { op, target: o.target } : undefined;
  if (op === "npc:remove") return exact(o, ["op", "id"]) && ident(o.id) ? { op, id: o.id } : undefined;
  if (op === "npc:move") return exact(o, ["op", "id", "x", "y"]) && ident(o.id) && int(o.x, 0, 65535) && int(o.y, 0, 65535) ? { op, id: o.id, x: o.x as number, y: o.y as number } : undefined;
  if (op === "hp") return exact(o, ["op", "id", "delta"]) && ident(o.id) && int(o.delta, -999, 999) ? { op, id: o.id, delta: o.delta as number } : undefined;
  if (op === "condition") {
    return exact(o, ["op", "id", "kind", "on"]) && ident(o.id) && typeof o.on === "boolean" && COMBAT_CONDITIONS.includes(o.kind as CombatCondition)
      ? { op, id: o.id, kind: o.kind as CombatCondition, on: o.on } : undefined;
  }
  const stats = parseStats(o.stats);
  if (!stats) return;
  if (op === "stats") {
    if (exact(o, ["op", "stats"])) return { op, stats };
    return exact(o, ["op", "stats", "id"]) && ident(o.id) ? { op, stats, id: o.id } : undefined;
  }
  if (op === "npc:add") {
    const name = typeof o.name === "string" ? o.name.trim() : "";
    return exact(o, ["op", "name", "x", "y", "stats"]) && name && name.length <= 24 && int(o.x, 0, 65535) && int(o.y, 0, 65535)
      ? { op, name, x: o.x as number, y: o.y as number, stats } : undefined;
  }
}
