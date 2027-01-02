import { BLAST_DICE } from "./marks.ts";
import { ABILITY_IDS, type AbilityId } from "./sheet.ts";
export const COMBAT = "combat:command" as const;
export const COMBAT_VIEW = "combat:view" as const;
/** What just happened on a cell, only for animation. Sent to those who can see the cell. */
export const COMBAT_IMPACT = "combat:impact" as const;
export type CombatImpact = Readonly<{ x: number; y: number; kind: "damage" | "heal" | "miss"; amount: number; critical: boolean;
  /** How a weapon attack sounds: by the damage it does up close, or a shot from afar. */
  strike?: "slashing" | "piercing" | "bludgeoning" | "arrow" }>;
import { COMBAT_CONDITIONS, MAX_EXHAUSTION, type CombatCondition } from "./conditions.ts";

/** Slots for a character without a chosen class. */
export const SPELL_SLOTS = 2;
export const CLASS_IDS = ["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"] as const;
export type ClassId = (typeof CLASS_IDS)[number];
/** Class, level and spellcasting modifier chosen by the player. */
export type Build = Readonly<{ classId: ClassId; level: number; casting: number }>;
/**
 * Reviewed single-target spells (SRD 5.1, CC BY 4.0). The server owns every number:
 * a client only names the spell and the target. Range is in cells.
 */
export const COMBAT_SPELLS = [
  { id: "fire-bolt", classes: ["sorcerer","wizard"], name: "Raio de Fogo", kind: "attack", dice: "1d10", range: 24, slot: false, bonus: false, visual: "projectile", color: "#ff8c3b", type: "fire" },
  { id: "ray-of-frost", classes: ["sorcerer","wizard"], name: "Raio de Gelo", kind: "attack", dice: "1d8", range: 12, slot: false, bonus: false, visual: "beam", color: "#8fd8ff", type: "cold" },
  { id: "sacred-flame", classes: ["cleric"], name: "Chama Sagrada", kind: "save", dice: "1d8", range: 12, slot: false, bonus: false, visual: "burst", color: "#ffe9a3", type: "radiant" },
  { id: "magic-missile", classes: ["sorcerer","wizard"], name: "Mísseis Mágicos", kind: "auto", dice: "3d4+3", range: 24, slot: true, bonus: false, visual: "projectile", color: "#c79bff", type: "force" },
  { id: "guiding-bolt", classes: ["cleric"], name: "Raio Guiador", kind: "attack", dice: "4d6", range: 24, slot: true, bonus: false, visual: "beam", color: "#fff1b8", type: "radiant" },
  { id: "cure-wounds", classes: ["bard","cleric","druid","paladin","ranger"], name: "Curar Ferimentos", kind: "heal", dice: "2d8+3", range: 1, slot: true, bonus: false, visual: "circle", color: "#8ee6a0" },
  { id: "healing-word", classes: ["bard","cleric","druid"], name: "Palavra Curativa", kind: "heal", dice: "2d4+3", range: 12, slot: true, bonus: true, visual: "circle", color: "#8ee6a0" },
] as const;
export type CombatSpell = (typeof COMBAT_SPELLS)[number];

export const proficiencyBonus = (level: number) => 2 + Math.floor((level - 1) / 4);
export const spellsFor = (build: Build | undefined): readonly CombatSpell[] =>
  build ? COMBAT_SPELLS.filter(s => (s.classes as readonly string[]).includes(build.classId)) : COMBAT_SPELLS;
/** Uses of the level 1+ spells above between rests (one shared pool, not one per slot level). */
export function spellSlots(build: Build | undefined): number {
  if (!build) return SPELL_SLOTS;
  const { classId, level } = build;
  if (["bard", "cleric", "druid", "sorcerer", "wizard"].includes(classId)) return Math.min(4, level + 1);
  if (classId === "paladin" || classId === "ranger") return level >= 5 ? 4 : level >= 3 ? 3 : 2;
  return 0;
}
/** Cantrips grow at levels 5, 11 and 17; healing adds the spellcasting modifier. */
export function spellDice(spell: CombatSpell, build: Build | undefined): string {
  if (!build) return spell.dice;
  const [, count, die] = /^(\d+)d(\d+)/.exec(spell.dice)!;
  if (spell.kind === "heal") return `${count}d${die}${build.casting ? (build.casting > 0 ? "+" : "") + build.casting : ""}`;
  if (spell.slot) return spell.dice;
  return `${1 + Number(build.level >= 5) + Number(build.level >= 11) + Number(build.level >= 17)}d${die}`;
}

export const DAMAGE_TYPE_NAMES = {
  acid: "Ácido", bludgeoning: "Concussão", cold: "Frio", fire: "Fogo", force: "Energético", lightning: "Elétrico", necrotic: "Necrótico",
  piercing: "Perfurante", poison: "Veneno", psychic: "Psíquico", radiant: "Radiante", slashing: "Cortante", thunder: "Trovejante",
} as const;
export type DamageKind = keyof typeof DAMAGE_TYPE_NAMES;
export const DAMAGE_KINDS = Object.keys(DAMAGE_TYPE_NAMES) as DamageKind[];
const isKind = (v: unknown): v is DamageKind => DAMAGE_KINDS.includes(v as DamageKind);

export type StatBlock = Readonly<{
  hpMax: number; ac: number; attack: number; damage: string;
  initiative: number; speed: number; range: number;
  /** Type of the weapon damage, when it is not taken from the character's weapon. */
  damageType?: DamageKind;
  resist?: readonly DamageKind[]; immune?: readonly DamageKind[]; vulnerable?: readonly DamageKind[];
  /** Attacks per action (a monster's Multiattack). */
  attacks?: number;
  /** Failed saving throws that can be turned into successes between rests. */
  legendary?: number;
  /** Cells across: 2 for Large, 3 for Huge, 4 for Gargantuan. */
  size?: number;
  /** A foe's saving throw bonuses, in the order STR, DEX, CON, INT, WIS, CHA. */
  saves?: readonly number[];
}>;
export type CombatOp =
  | { op: "stats"; stats: StatBlock; id?: string; build?: Build | null }
  | { op: "npc:add"; name: string; x: number; y: number; stats: StatBlock; art?: string }
  | { op: "npc:move"; id: string; x: number; y: number }
  | { op: "npc:remove"; id: string }
  | { op: "attack"; target: string }
  | { op: "cast"; spell: CombatSpell["id"]; target: string }
  | { op: "rest" }
  | { op: "hp"; id: string; delta: number; type?: DamageKind }
  | Reaction
  | Blast
  /** A character rolls their death save, or the master steadies them. */
  | { op: "death:save"; id: string }
  | { op: "death:stabilize"; id: string }
  /** Concentration set or, with an empty name, dropped. Players may only drop their own. */
  | { op: "focus"; id: string; name: string }
  | { op: "exhaustion"; id: string; level: number }
  | { op: "effect"; id: string; effect: string; on: boolean }
  | { op: "condition"; id: string; kind: CombatCondition; on: boolean }
  | { op: "reveal"; id: string; what: Secret; on: boolean }
  | { op: "start" } | { op: "end" } | { op: "next" } | { op: "dash" };

/** One area effect on everyone caught in it: one damage roll, one saving throw each. */
export type Blast = {
  op: "blast"; name: string; dice: string; type: DamageKind; save: AbilityId | null; dc: number; half: boolean;
  /** "fail" and "save" are the master's call; "roll" leaves it to the die. */
  targets: readonly { id: string; outcome: "roll" | "fail" | "save" }[];
};

/** Something done with the reaction, on anyone's turn. */
export type Reaction = { op: "react"; id: string } & (
  | { kind: "shield" }
  | { kind: "dodge" }
  | { kind: "attack"; target: string }
  | { kind: "cast"; spell: CombatSpell["id"]; target: string }
  /** Anything the table has no button for; `slot` also spends a spell slot. */
  | { kind: "other"; text: string; slot: boolean });

/** What the master may keep from players about a foe. Exact hit points are never theirs. */
export const SECRETS = ["health", "conditions"] as const;
export type Secret = (typeof SECRETS)[number];

export type FighterViewV1 = Readonly<{
  id: string; name: string; kind: "player" | "npc"; x: number; y: number;
  /** A foe's picture from the bestiary, by monster id. */
  art?: string;
  /** Cells across, when more than one; `x` and `y` are the footprint's anchor. */
  size?: number;
  /** "bloodied" is half the hit points or less; "unknown" when the master hides it. */
  health: "ok" | "hurt" | "bloodied" | "down" | "unknown"; conditions: readonly CombatCondition[];
  /** Levels of exhaustion, hidden along with the conditions. */
  exhaustion: number;
  /** Death saving throws of a character at 0 hit points. */
  death?: DeathTrack;
  /** The spell a character is concentrating on. */
  focus?: string;
  /** Hex and Hunter's Mark on a foe; for the master and whoever cast them. */
  marks?: readonly string[];
  /** Present for the master only. */
  hides?: readonly Secret[];
  /** Exact numbers: the master sees all, players see only the party's. */
  hp?: number; stats?: StatBlock; build?: Build;
  /** Abilities to switch on, sent to the master and to the character's own player. */
  toggles?: readonly { id: string; name: string; on: boolean; left: number; instant?: boolean }[];
  /** What can be done with the reaction right now; for the master and the character's own player. */
  reaction?: Readonly<{ ready: boolean; shield: boolean; dodge: boolean; slots: number; shielded: boolean }>;
}>;
/** What just happened to a character at 0 hit points, so every screen can sound it. */
export type DeathToll = "save" | "fail" | "critical-fail" | "revive" | "stable" | "dead";
export type DeathTrack = Readonly<{ ok: number; fail: number; stable?: boolean; dead?: boolean }>;

export type CombatViewV1 = Readonly<{
  active: boolean; round: number;
  /** Null outside combat, or when the turn belongs to someone this session cannot see. */
  turn: string | null;
  you: string;
  order: readonly string[];
  fighters: readonly FighterViewV1[];
  /** Movement, action and dash left, for the fighter this session may control now. */
  resources: Readonly<{ movement: number; action: number; bonus: number; slots: number; reaction: number; attacks: number }> | null;
  log: readonly string[];
  /** The latest death-save event; `n` grows with each one. */
  toll?: Readonly<{ n: number; kind: DeathToll }>;
}>;

const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const ident = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
const exact = (o: Record<string, unknown>, keys: readonly string[]) => Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));

export function parseStats(value: unknown): StatBlock | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const s = value as Record<string, unknown>;
  const optional = ["damageType", "resist", "immune", "vulnerable", "attacks", "legendary", "size", "saves"].filter(k => s[k] !== undefined);
  if (!exact(s, ["hpMax", "ac", "attack", "damage", "initiative", "speed", "range", ...optional])) return;
  if (!int(s.hpMax, 1, 999) || !int(s.ac, 0, 40) || !int(s.attack, -20, 30) || !int(s.initiative, -20, 20) || !int(s.speed, 0, 24) || !int(s.range, 1, 30)) return;
  // One dice group and an optional bonus, such as 1d8+3.
  if (typeof s.damage !== "string" || !/^([1-9]|1\d|20)d(4|6|8|10|12|20)([+-]\d{1,2})?$/.test(s.damage)) return;
  const list = (v: unknown) => v === undefined || Array.isArray(v) && v.every(isKind) && new Set(v).size === v.length;
  if (s.damageType !== undefined && !isKind(s.damageType) || !list(s.resist) || !list(s.immune) || !list(s.vulnerable)) return;
  if (s.size !== undefined && !int(s.size, 1, 4)) return;
  if (s.saves !== undefined && !(Array.isArray(s.saves) && s.saves.length === 6 && s.saves.every(n => int(n, -20, 30)))) return;
  if (s.attacks !== undefined && !int(s.attacks, 1, 9) || s.legendary !== undefined && !int(s.legendary, 0, 9)) return;
  return Object.fromEntries(["hpMax", "ac", "attack", "damage", "initiative", "speed", "range", ...optional].map(k => [k, s[k]])) as unknown as StatBlock;
}

function parseBuild(value: unknown): Build | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const b = value as Record<string, unknown>;
  if (!exact(b, ["classId", "level", "casting"]) || !CLASS_IDS.includes(b.classId as ClassId) || !int(b.level, 1, 20) || !int(b.casting, -5, 10)) return;
  return { classId: b.classId as ClassId, level: b.level as number, casting: b.casting as number };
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
  if (op === "hp") {
    const typed = o.type !== undefined;
    return exact(o, ["op", "id", "delta", ...(typed ? ["type"] : [])]) && ident(o.id) && int(o.delta, -999, 999) && (!typed || isKind(o.type))
      ? { op, id: o.id, delta: o.delta as number, ...(typed ? { type: o.type as DamageKind } : {}) } : undefined;
  }
  if (op === "blast") {
    const save = o.save === null ? null : ABILITY_IDS.find(a => a === o.save);
    const name = typeof o.name === "string" ? o.name.replace(/[\u0000-\u001F\u007F]/g, "").trim() : "";
    if (!exact(o, ["op", "name", "dice", "type", "save", "dc", "half", "targets"]) || !name || name.length > 60 || save === undefined
      || typeof o.dice !== "string" || !BLAST_DICE.test(o.dice) || !isKind(o.type) || !int(o.dc, 1, 40) || typeof o.half !== "boolean"
      || !Array.isArray(o.targets) || !o.targets.length || o.targets.length > 48) return;
    const targets: Blast["targets"][number][] = [];
    for (const raw of o.targets) {
      const t = raw as Record<string, unknown> | null;
      const outcome = (["roll", "fail", "save"] as const).find(k => k === t?.outcome);
      if (!t || typeof t !== "object" || !exact(t, ["id", "outcome"]) || !ident(t.id) || !outcome || targets.some(x => x.id === t.id)) return;
      targets.push({ id: t.id, outcome });
    }
    return { op, name, dice: o.dice, type: o.type, save, dc: o.dc as number, half: o.half, targets };
  }
  if (op === "death:save" || op === "death:stabilize") return exact(o, ["op", "id"]) && ident(o.id) ? { op, id: o.id } : undefined;
  if (op === "focus") {
    const name = typeof o.name === "string" ? o.name.replace(/[\u0000-\u001F\u007F]/g, "").trim() : undefined;
    return exact(o, ["op", "id", "name"]) && ident(o.id) && name !== undefined && name.length <= 60 ? { op, id: o.id, name } : undefined;
  }
  if (op === "react") {
    const { id, kind } = o;
    if (!ident(id)) return;
    if (kind === "shield" || kind === "dodge") return exact(o, ["op", "id", "kind"]) ? { op, id, kind } : undefined;
    if (kind === "attack") return exact(o, ["op", "id", "kind", "target"]) && ident(o.target) ? { op, id, kind, target: o.target } : undefined;
    if (kind === "cast") {
      const spell = COMBAT_SPELLS.find(s => s.id === o.spell);
      return exact(o, ["op", "id", "kind", "spell", "target"]) && spell && ident(o.target) ? { op, id, kind, spell: spell.id, target: o.target } : undefined;
    }
    const text = typeof o.text === "string" ? o.text.trim() : "";
    return kind === "other" && exact(o, ["op", "id", "kind", "text", "slot"]) && text && text.length <= 60 && typeof o.slot === "boolean" ? { op, id, kind, text, slot: o.slot } : undefined;
  }
  if (op === "reveal") {
    return exact(o, ["op", "id", "what", "on"]) && ident(o.id) && typeof o.on === "boolean" && SECRETS.includes(o.what as Secret)
      ? { op, id: o.id, what: o.what as Secret, on: o.on } : undefined;
  }
  if (op === "effect") return exact(o, ["op", "id", "effect", "on"]) && ident(o.id) && typeof o.effect === "string" && o.effect.length <= 40 && typeof o.on === "boolean" ? { op, id: o.id, effect: o.effect, on: o.on } : undefined;
  if (op === "exhaustion") return exact(o, ["op", "id", "level"]) && ident(o.id) && int(o.level, 0, MAX_EXHAUSTION) ? { op, id: o.id, level: o.level as number } : undefined;
  if (op === "condition") {
    return exact(o, ["op", "id", "kind", "on"]) && ident(o.id) && typeof o.on === "boolean" && COMBAT_CONDITIONS.includes(o.kind as CombatCondition)
      ? { op, id: o.id, kind: o.kind as CombatCondition, on: o.on } : undefined;
  }
  const stats = parseStats(o.stats);
  if (!stats) return;
  if (op === "stats") {
    const keys = ["op", "stats", ...["id", "build"].filter(k => o[k] !== undefined)];
    if (!exact(o, keys) || (o.id !== undefined && !ident(o.id))) return;
    const build = o.build === undefined || o.build === null ? o.build : parseBuild(o.build);
    if (o.build && !build) return;
    return { op, stats, ...(o.id !== undefined ? { id: o.id as string } : {}), ...(build !== undefined ? { build } : {}) };
  }
  if (op === "npc:add") {
    const name = typeof o.name === "string" ? o.name.trim() : "";
    const art = o.art;
    if (art !== undefined && !(typeof art === "string" && /^[a-z0-9-]{1,60}$/.test(art))) return;
    return exact(o, ["op", "name", "x", "y", "stats", ...(art === undefined ? [] : ["art"])]) && name && name.length <= 24 && int(o.x, 0, 65535) && int(o.y, 0, 65535)
      ? { op, name, x: o.x as number, y: o.y as number, stats, ...(art === undefined ? {} : { art }) } : undefined;
  }
}
