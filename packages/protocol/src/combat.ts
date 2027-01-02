export const COMBAT = "combat:command" as const;
export const COMBAT_VIEW = "combat:view" as const;
/** What just happened on a cell, only for animation. Sent to those who can see the cell. */
export const COMBAT_IMPACT = "combat:impact" as const;
export type CombatImpact = Readonly<{ x: number; y: number; kind: "damage" | "heal" | "miss"; amount: number; critical: boolean }>;
import { COMBAT_CONDITIONS, MAX_EXHAUSTION, type CombatCondition } from "./conditions.ts";

/** Slots for a character without a chosen class. */
export const SPELL_SLOTS = 2;
export const CLASS_IDS = ["artificer", "barbarian", "bard", "blood-hunter", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"] as const;
export type ClassId = (typeof CLASS_IDS)[number];
/** Class, level and spellcasting modifier chosen by the player. */
export type SlotPools = Readonly<{ normal: readonly number[]; pact: readonly number[] }>;
export type SlotChoice = Readonly<{ pool: "normal" | "pact"; level: number }>;
export const COMBAT_METAMAGIC = ["distant-spell","quickened-spell","heightened-spell","seeking-spell"] as const;
export type CombatMetamagic = (typeof COMBAT_METAMAGIC)[number];
export type SpellCastChoice = Readonly<{ metamagic?: CombatMetamagic; sourceId?: string; slot?: SlotChoice; freeUse?: string }>;
export type CastingSourceView = Readonly<{ id: string; label: string; modifier: number; freeUseKey?: string }>;
export type FreeSpellView = Readonly<{ key: string; spellId: string; available: boolean; label?: string; remaining?: number; maxUses?: number; recovery?: "long" | "short" | "at-will" }>;
export type Build = Readonly<{ classId: ClassId; level: number; casting: number; spellcasting?: Partial<Record<string, number>>; slotCount?: number; slotPools?: SlotPools; classLevels?: Partial<Record<ClassId, number>> }>;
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
  build ? COMBAT_SPELLS.filter(s => build.spellcasting ? Object.hasOwn(build.spellcasting, s.id) : (s.classes as readonly string[]).includes(build.classId)) : COMBAT_SPELLS;
export const spellModifier = (spell: CombatSpell, build: Build): number => build.spellcasting?.[spell.id] ?? build.casting;
/** Uses of the level 1+ spells above between rests (one shared pool, not one per slot level). */
export function spellSlots(build: Build | undefined): number {
  if (!build) return SPELL_SLOTS;
  if (build.slotCount !== undefined) return build.slotCount;
  const { classId, level } = build;
  if (["bard", "cleric", "druid", "sorcerer", "wizard"].includes(classId)) return Math.min(4, level + 1);
  if (classId === "paladin" || classId === "ranger" || classId === "artificer") return level >= 5 ? 4 : level >= 3 ? 3 : 2;
  return 0;
}
/** Cantrips grow at levels 5, 11 and 17; healing adds the spellcasting modifier. */
export function spellDice(spell: CombatSpell, build: Build | undefined, slotLevel = 1): string {
  if (!build) return spell.dice;
  const [, count, die] = /^(\d+)d(\d+)/.exec(spell.dice)!;
  const casting = spellModifier(spell, build);
  if (spell.kind === "heal") return `${Number(count) + 2 * Math.max(0, slotLevel - 1)}d${die}${casting ? (casting > 0 ? "+" : "") + casting : ""}`;
  if (spell.id === "magic-missile") return `${3 + Math.max(0, slotLevel - 1)}d4+${3 + Math.max(0, slotLevel - 1)}`;
  if (spell.id === "guiding-bolt") return `${4 + Math.max(0, slotLevel - 1)}d6`;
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
  legendary?: number; conSave?: number;
}>;
export type ClassResourceOp = { op:"class-resource"; id:string } & (
  | { kind:"lay-heal"; target:string; amount:number }
  | { kind:"lay-poison"; target:string }
  | { kind:"focus-spend"|"sorcery-spend"; amount:number }
  | { kind:"monk-dash"|"monk-wind"|"monk-flurry"|"monk-patient"|"monk-metabolism" }
  | { kind:"monk-strike"|"monk-attack"|"monk-bonus"|"monk-stun"; target:string }
  | { kind:"sorcery-innate" }
  | { kind:"sorcery-create"; level:number }
  | { kind:"sorcery-convert"; slot:SlotChoice }
  | { kind:"psi-fighter-die"|"psi-rogue-die"; roll:boolean }
  | { kind:"psi-strike"; target:string }
  | { kind:"zealot-heal"; amount:number });
export type ClassResourceView = Readonly<{ id:"lay-on-hands"|"focus"|"sorcery"|"psi-fighter"|"psi-rogue"|"zealot-healing"; left:number; max:number; die?:number }>;
export type CombatOp =
  | ClassResourceOp
  | { op: "stats"; stats: StatBlock; id?: string; build?: Build | null }
  | { op: "npc:add"; name: string; x: number; y: number; stats: StatBlock; art?: string }
  | { op: "npc:move"; id: string; x: number; y: number }
  | { op: "npc:remove"; id: string }
  | { op: "attack"; target: string }
  | ({ op: "cast"; spell: CombatSpell["id"]; target: string } & SpellCastChoice)
  | { op: "rest" } | { op: "short-rest" }
  | { op: "hp"; id: string; delta: number; type?: DamageKind }
  | Reaction
  | { op: "exhaustion"; id: string; level: number }
  | { op: "effect"; id: string; effect: string; on: boolean }
  | { op: "condition"; id: string; kind: CombatCondition; on: boolean }
  | { op: "reveal"; id: string; what: Secret; on: boolean }
  | { op: "start" } | { op: "end" } | { op: "next" } | { op: "dash" };

/** Something done with the reaction, on anyone's turn. */
export type Reaction = { op: "react"; id: string } & (
  | ({ kind: "shield" } & SpellCastChoice)
  | { kind: "dodge" }
  | { kind: "deflect" }
  | { kind: "parry"; free?:boolean }
  | { kind: "attack"; target: string }
  | ({ kind: "cast"; spell: CombatSpell["id"]; target: string } & SpellCastChoice)
  /** Anything the table has no button for; `slot` also spends a spell slot. */
  | { kind: "other"; text: string; slot: boolean });

/** What the master may keep from players about a foe. Exact hit points are never theirs. */
export const SECRETS = ["health", "conditions"] as const;
export type Secret = (typeof SECRETS)[number];

export type FighterViewV1 = Readonly<{
  id: string; name: string; kind: "player" | "npc"; x: number; y: number;
  /** A foe's picture from the bestiary, by monster id. */
  art?: string;
  /** "bloodied" is half the hit points or less; "unknown" when the master hides it. */
  health: "ok" | "hurt" | "bloodied" | "down" | "unknown"; conditions: readonly CombatCondition[];
  /** Levels of exhaustion, hidden along with the conditions. */
  exhaustion: number;
  /** Present for the master only. */
  hides?: readonly Secret[];
  /** Exact numbers: the master sees all, players see only the party's. */
  hp?: number; stats?: StatBlock; build?: Build; slots?: SlotPools; castingSources?: Readonly<Record<string,readonly CastingSourceView[]>>; freeSpells?: readonly FreeSpellView[]; slotUsedThisTurn?: boolean;
  classResources?: readonly ClassResourceView[];
  monkStrikes?: number; monkMetabolism?: boolean; monkAttack?:boolean; monkStunTarget?:string; innateSorcery?:{left:number; active:boolean; canActivate:boolean}; metamagic?:readonly CombatMetamagic[]; psiStrikeTarget?:string;
  /** Abilities to switch on, sent to the master and to the character's own player. */
  toggles?: readonly { id: string; name: string; on: boolean; left: number; instant?: boolean; mode?: "heal" | "manual-die"; die?: number }[];
  /** What can be done with the reaction right now; for the master and the character's own player. */
  reaction?: Readonly<{ ready: boolean; shield: boolean; dodge: boolean; slots: number; shielded: boolean; freeShield?: boolean; parry?:boolean; parryFree?:boolean; deflect?:boolean }>;
}>;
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
}>;

const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const ident = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
const exact = (o: Record<string, unknown>, keys: readonly string[]) => Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));

export function parseStats(value: unknown): StatBlock | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const s = value as Record<string, unknown>;
  const optional = ["damageType", "resist", "immune", "vulnerable", "attacks", "legendary", "conSave"].filter(k => s[k] !== undefined);
  if (!exact(s, ["hpMax", "ac", "attack", "damage", "initiative", "speed", "range", ...optional])) return;
  if (!int(s.hpMax, 1, 999) || !int(s.ac, 0, 40) || !int(s.attack, -20, 30) || !int(s.initiative, -20, 20) || !int(s.speed, 0, 24) || !int(s.range, 1, 30)) return;
  // One dice group and an optional bonus, such as 1d8+3.
  if (typeof s.damage !== "string" || !/^([1-9]|1\d|20)d(4|6|8|10|12|20)([+-]\d{1,2})?$/.test(s.damage)) return;
  const list = (v: unknown) => v === undefined || Array.isArray(v) && v.every(isKind) && new Set(v).size === v.length;
  if (s.damageType !== undefined && !isKind(s.damageType) || !list(s.resist) || !list(s.immune) || !list(s.vulnerable)) return;
  if(s.conSave!==undefined&&!int(s.conSave,-20,30))return;
  if (s.attacks !== undefined && !int(s.attacks, 1, 9) || s.legendary !== undefined && !int(s.legendary, 0, 9)) return;
  return Object.fromEntries(["hpMax", "ac", "attack", "damage", "initiative", "speed", "range", ...optional].map(k => [k, s[k]])) as unknown as StatBlock;
}

function parseBuild(value: unknown): Build | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const b = value as Record<string, unknown>;
  if (!exact(b, ["classId", "level", "casting"]) || !CLASS_IDS.includes(b.classId as ClassId) || !int(b.level, 1, 20) || !int(b.casting, -5, 10)) return;
  return { classId: b.classId as ClassId, level: b.level as number, casting: b.casting as number };
}

export function parseCastChoice(o:Record<string,unknown>):SpellCastChoice|undefined{
  const token=(v:unknown):v is string=>typeof v==="string"&&/^[a-z0-9:-]{1,64}$/.test(v);
  if(o.sourceId!==undefined&&!token(o.sourceId)||o.freeUse!==undefined&&!token(o.freeUse)||o.slot!==undefined&&o.freeUse!==undefined)return;
  const metamagic=COMBAT_METAMAGIC.find(m=>m===o.metamagic);
  if(o.metamagic!==undefined&&!metamagic)return;
  let slot:SlotChoice|undefined;
  if(o.slot!==undefined){
    if(!o.slot||typeof o.slot!=="object"||Array.isArray(o.slot))return;
    const d=o.slot as Record<string,unknown>;
    if(!exact(d,["pool","level"])||!(d.pool==="normal"||d.pool==="pact")||!int(d.level,1,9))return;
    slot={pool:d.pool,level:d.level as number};
  }
  return {...(metamagic?{metamagic}:{}),...(typeof o.sourceId==="string"?{sourceId:o.sourceId}:{}),...(typeof o.freeUse==="string"?{freeUse:o.freeUse}:{}),...(slot?{slot}:{})};
}
const castKeys=(o:Record<string,unknown>)=>["sourceId","freeUse","slot","metamagic"].filter(k=>o[k]!==undefined);

export function parseCombatOp(payload: unknown): CombatOp | undefined {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return;
  const o = payload as Record<string, unknown>, op = o.op;
  if (op === "start" || op === "end" || op === "next" || op === "dash" || op === "rest" || op === "short-rest") return exact(o, ["op"]) ? { op } : undefined;
  if (op === "class-resource") {
    const {id,kind}=o;
    if(!ident(id))return;
    if(kind==="lay-heal"&&exact(o,["op","id","kind","target","amount"])&&ident(o.target)&&int(o.amount,1,100))return {op,id,kind,target:o.target,amount:o.amount as number};
    if((kind==="lay-poison"||kind==="monk-strike"||kind==="monk-attack"||kind==="monk-bonus"||kind==="monk-stun")&&exact(o,["op","id","kind","target"])&&ident(o.target))return {op,id,kind,target:o.target};
    if((kind==="focus-spend"||kind==="sorcery-spend")&&exact(o,["op","id","kind","amount"])&&int(o.amount,1,20))return {op,id,kind,amount:o.amount as number};
    if((kind==="monk-dash"||kind==="monk-wind"||kind==="monk-flurry"||kind==="monk-patient"||kind==="monk-metabolism"||kind==="sorcery-innate")&&exact(o,["op","id","kind"]))return {op,id,kind};
    if(kind==="sorcery-create"&&exact(o,["op","id","kind","level"])&&int(o.level,1,5))return {op,id,kind,level:o.level as number};
    if(kind==="sorcery-convert"&&exact(o,["op","id","kind","slot"])){const parsed=parseCastChoice(o);if(parsed?.slot)return {op,id,kind,slot:parsed.slot};}
    if((kind==="psi-fighter-die"||kind==="psi-rogue-die")&&exact(o,["op","id","kind","roll"])&&typeof o.roll==="boolean")return {op,id,kind,roll:o.roll};
    if(kind==="psi-strike"&&exact(o,["op","id","kind","target"])&&ident(o.target))return {op,id,kind,target:o.target};
    if(kind==="zealot-heal"&&exact(o,["op","id","kind","amount"])&&int(o.amount,1,7))return {op,id,kind,amount:o.amount as number};
    return;
  }
  if (op === "cast") {
    const spell = COMBAT_SPELLS.find(s => s.id === o.spell);
    const cast=parseCastChoice(o);
    return exact(o, ["op", "spell", "target",...castKeys(o)]) && cast && spell && ident(o.target) ? { op, spell: spell.id, target: o.target,...cast } : undefined;
  }
  if (op === "attack") return exact(o, ["op", "target"]) && ident(o.target) ? { op, target: o.target } : undefined;
  if (op === "npc:remove") return exact(o, ["op", "id"]) && ident(o.id) ? { op, id: o.id } : undefined;
  if (op === "npc:move") return exact(o, ["op", "id", "x", "y"]) && ident(o.id) && int(o.x, 0, 65535) && int(o.y, 0, 65535) ? { op, id: o.id, x: o.x as number, y: o.y as number } : undefined;
  if (op === "hp") {
    const typed = o.type !== undefined;
    return exact(o, ["op", "id", "delta", ...(typed ? ["type"] : [])]) && ident(o.id) && int(o.delta, -999, 999) && (!typed || isKind(o.type))
      ? { op, id: o.id, delta: o.delta as number, ...(typed ? { type: o.type as DamageKind } : {}) } : undefined;
  }
  if (op === "react") {
    const { id, kind } = o;
    if (!ident(id)) return;
    if(kind==="dodge"||kind==="deflect")return exact(o,["op","id","kind"])?{op,id,kind}:undefined;
    if(kind==="parry"){const free=o.free;return exact(o,["op","id","kind",...(free!==undefined?["free"]:[])])&&(free===undefined||typeof free==="boolean")?{op,id,kind,...(typeof free==="boolean"?{free}:{})}:undefined;}
    if(kind==="shield"){const cast=parseCastChoice(o);return cast&&!cast.metamagic&&exact(o,["op","id","kind",...castKeys(o)])?{op,id,kind,...cast}:undefined;}
    if (kind === "attack") return exact(o, ["op", "id", "kind", "target"]) && ident(o.target) ? { op, id, kind, target: o.target } : undefined;
    if (kind === "cast") {
      const spell = COMBAT_SPELLS.find(s => s.id === o.spell);
      const cast=parseCastChoice(o);
      return exact(o, ["op", "id", "kind", "spell", "target",...castKeys(o)]) && cast && spell && ident(o.target) ? { op,id,kind,spell:spell.id,target:o.target,...cast } : undefined;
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
