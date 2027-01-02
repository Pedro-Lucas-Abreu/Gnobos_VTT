import { footprint, reach } from "../../../packages/world/src/hex.ts";
import { attacksPerAction, slotsOf } from "../../../packages/rules/src/progression/derive.ts";
import { attackEffects, togglesOf, usesRangedWeapon } from "../../../packages/rules/src/effects.ts";
import { ABILITY_IDS, ABILITY_NAMES, DAMAGE_TYPE_NAMES, saveMod, type AbilityId, type Blast, type Sheet } from "@gnobos/protocol";
import { randomBytes } from "node:crypto";
import { type CombatImpact, type Secret, attackMode, autoCritical, exhaustionPenalty, MAX_EXHAUSTION, failsDexSave, resistsAll, slowsDexSave, COMBAT_SPELLS, proficiencyBonus, spellDice, spellSlots, spellsFor, type Build, type CombatCondition, type CombatOp, type CombatSpell, type DeathToll, type DeathTrack, type CombatViewV1, type DamageKind, type FighterViewV1, type Reaction, type StatBlock } from "@gnobos/protocol";
import { lineOfSight } from "@gnobos/world/maps/lighting";
import { canWalk, type Cell, type Grid } from "@gnobos/world/terrain";
import {
  DAMAGE_TYPES, addCondition, active, applyDamage, createCombatant, dash, heal, nextTurn, removeCondition, replaceCombatant, spend, spendMovement,
  type Combatant, type Encounter,
} from "../../../packages/rules/src/combat/encounter.ts";
import { rollExpression } from "../../../packages/rules/src/dice/roller.ts";

export const DEFAULT_STATS: StatBlock = { hpMax: 12, ac: 12, attack: 3, damage: "1d8+1", initiative: 1, speed: 6, range: 1 };
const MAX_NPCS = 40, LOG = 30;

type Npc = { id: string; name: string; x: number; y: number; art?: string };
/** A line may name hidden foes, so players get their own wording, or nothing. */
type Entry = { gm: string; player: string | null };
export type CombatSnapshot = {
  stats: [string, StatBlock][]; hp: [string, number][]; conditions: [string, CombatCondition[]][];
  npcs: Npc[]; encounter: Encounter | null; log: Entry[]; used?: [string, number | number[]][]; builds?: [string, Build][]; secrets?: [string, Secret[]][];
  exhaustion?: [string, number][];
  /** Switched-on effects and uses spent since the last rest. */
  active?: [string, string[]][]; spent?: [string, number][];
  turnState?: TurnState; legendary?: [string, number][]; focus?: [string, Focus][]; death?: [string, DeathTrack][]; debt?: [string, number][];
};
/** The last blow a fighter took, which a reaction may still soften. */
type Blow = { lost: number; total: number | null; critical: boolean; missile: boolean };
/** The spell a character is concentrating on, and for Hex and Hunter's Mark, whom it marks. */
type Focus = { name: string; mark?: Mark; target?: string; ability?: AbilityId };
type Mark = "hex" | "hunters-mark";
const MARKS = { hex: { name: "Hex", type: "necrotic" }, "hunters-mark": { name: "Hunter's Mark", type: "force" } } as const;
/** 90 feet. */
const MARK_RANGE = 18;
export type BookSpell = { name: string; level: number; castingTime: string; concentration?: boolean; mark?: Mark; ability?: AbilityId };
/** What lasts until a turn ends or begins. */
type TurnState = {
  /** Attacks left from an action already spent, and once-per-turn marks, for the active fighter. */
  turn: string; swings: number; surged: boolean; cast: boolean;
  shielded: string[]; blows: [string, Blow][];
};
const freshTurn = (): TurnState => ({ turn: "", swings: 0, surged: false, cast: false, shielded: [], blows: [] });
/** Foes left waiting in a place the party walked out of. */
export type FoeStash = { npc: Npc; stats: StatBlock; hp: number; conditions: CombatCondition[]; secrets: Secret[]; exhaustion: number; legendary?: number }[];
/** A player character currently at the table. */
export type Hero = { id: string; name: string; x: number; y: number };
export type CombatHost = {
  /** A character's sheet, where automatic effects come from. */
  sheetOf?: (id: string) => Sheet | undefined;
  heroes: () => Hero[];
  grid: () => Grid;
  /** Whether the party can see a cell right now. */
  seen: (cell: Cell) => boolean;
  /** True when nobody is there to run the foes. */
  masterAway?: () => boolean;
  /** Animates a hit, miss or healing for whoever can see the target. */
  impact?: (impact: CombatImpact) => void;
  /** Draws a spell for whoever can see both ends of it. */
  effect?: (spell: CombatSpell, caster: string, from: Cell, to: Cell) => void;
};
type Actor = { id: string; gm: boolean; paused: boolean };
const NOTE = { normal: "", advantage: " com vantagem", disadvantage: " com desvantagem" } as const;

/** Server authority over foes, hit points, turns and attacks. */
export class Combat {
  private stats = new Map<string, StatBlock>();
  private hp = new Map<string, number>();
  private conditions = new Map<string, CombatCondition[]>();
  private npcs = new Map<string, Npc>();
  private encounter: Encounter | null = null;
  private log: Entry[] = [];
  /** Spell slots spent since the last rest, counted per slot level (index 0 is level 1). */
  private used = new Map<string, number[]>();
  private names = new Map<string, string>();
  private builds = new Map<string, Build>();
  /** Per foe, what players are not told. */
  private secrets = new Map<string, Secret[]>();
  private tired = new Map<string, number>();
  private on = new Map<string, string[]>();
  private spent = new Map<string, number>();
  /** Legendary Resistances used by each foe. */
  private resisted = new Map<string, number>();
  private focus = new Map<string, Focus>();
  /** Death saves of characters at 0 hit points, and who has already rolled this turn. */
  private death = new Map<string, DeathTrack>();
  private rolledDeath = "";
  /** Table rule: characters have negative hit points. This is how far below 0 each one is. */
  private debt = new Map<string, number>();
  private toll?: { n: number; kind: DeathToll };
  /** Concentration just lost to damage, which Shield or Uncanny Dodge may give back. */
  private broken = new Map<string, Focus>();
  private state = freshTurn();
  private host: CombatHost;

  constructor(host: CombatHost, saved?: CombatSnapshot) {
    this.host = host;
    if (!saved) return;
    this.stats = new Map(saved.stats); this.hp = new Map(saved.hp); this.conditions = new Map(saved.conditions);
    this.npcs = new Map(saved.npcs.map(n => [n.id, n])); this.encounter = saved.encounter; this.log = saved.log; // Tables saved before slots had levels kept one number, all of it level 1.
    this.used = new Map((saved.used ?? []).map(([id, n]) => [id, typeof n === "number" ? [n] : n])); this.builds = new Map(saved.builds ?? []); this.secrets = new Map(saved.secrets ?? []); this.tired = new Map(saved.exhaustion ?? []); this.on = new Map(saved.active ?? []); this.spent = new Map(saved.spent ?? []);
    this.state = saved.turnState ?? freshTurn(); this.resisted = new Map(saved.legendary ?? []); this.focus = new Map(saved.focus ?? []); this.death = new Map(saved.death ?? []); this.debt = new Map(saved.debt ?? []);
  }
  snapshot(): CombatSnapshot {
    return { debt: [...this.debt], death: [...this.death], focus: [...this.focus], stats: [...this.stats], hp: [...this.hp], conditions: [...this.conditions], npcs: [...this.npcs.values()], encounter: this.encounter, log: this.log, used: [...this.used], builds: [...this.builds], secrets: [...this.secrets], exhaustion: [...this.tired], active: [...this.on], spent: [...this.spent], turnState: this.state, legendary: [...this.resisted] };
  }
  /** A new map has no use for old foes; hit points and sheets stay. */
  resetMap() {
    this.end();
    for (const id of this.npcs.keys()) this.drop(id);
  }
  forget(memberId: string) { this.drop(memberId); }
  /** Ends the fight and takes this map's foes away, as they are. */
  takeFoes(): FoeStash {
    this.end();
    const foes = [...this.npcs.values()].map(npc => ({
      npc: { ...npc }, stats: this.statsOf(npc.id), hp: this.hpOf(npc.id), conditions: this.conditions.get(npc.id) ?? [],
      secrets: this.secrets.get(npc.id) ?? [], exhaustion: this.exhaustion(npc.id), legendary: this.resisted.get(npc.id) ?? 0,
    }));
    for (const { npc } of foes) this.drop(npc.id);
    return foes;
  }
  putFoes(foes: FoeStash) {
    for (const { npc, stats, hp, conditions, secrets, exhaustion, legendary } of foes) {
      if (legendary) this.resisted.set(npc.id, legendary);
      this.npcs.set(npc.id, npc);
      this.stats.set(npc.id, stats);
      this.hp.set(npc.id, hp);
      if (conditions.length) this.conditions.set(npc.id, conditions);
      if (secrets.length) this.secrets.set(npc.id, secrets);
      if (exhaustion) this.tired.set(npc.id, exhaustion);
    }
  }
  /**
   * Numbers from a sheet the server has just built. The wounded stay wounded: only someone
   * at full health, or a `fresh` character, gets the new maximum.
   */
  follow(id: string, build: Build | undefined, next: (stats: StatBlock) => StatBlock, fresh = false) {
    // Defences typed over a character survive a new set of numbers from the sheet.
    const before = this.statsOf(id), { resist, immune, vulnerable } = before;
    const after = { ...(resist ? { resist } : {}), ...(immune ? { immune } : {}), ...(vulnerable ? { vulnerable } : {}), ...next(before) }, current = this.hpOf(id);
    this.stats.set(id, after);
    this.hp.set(id, fresh || current >= before.hpMax ? after.hpMax : Math.min(current, after.hpMax));
    if (build) this.builds.set(id, build);
  }
  hasStats(id: string) { return this.stats.has(id); }
  private drop(id: string) {
    this.npcs.delete(id); this.stats.delete(id); this.hp.delete(id); this.conditions.delete(id); this.used.delete(id); this.builds.delete(id); this.secrets.delete(id); this.tired.delete(id); this.on.delete(id); this.spent.delete(id); this.resisted.delete(id); this.focus.delete(id); this.broken.delete(id); this.death.delete(id); this.debt.delete(id); this.unguard(id);
    if (!this.encounter) return;
    const at = this.encounter.combatants.findIndex(c => c.id === id);
    if (at < 0) return;
    const combatants = this.encounter.combatants.filter(c => c.id !== id);
    if (!combatants.length) { this.encounter = null; return; }
    const current = at === this.encounter.turn, wrapped = current && at === combatants.length;
    const turn = at < this.encounter.turn ? this.encounter.turn - 1 : this.encounter.turn % combatants.length;
    this.encounter = { ...this.encounter, combatants, turn, round: this.encounter.round + (wrapped ? 1 : 0) };
    if (!current) return;
    // Whoever inherits the turn starts it fresh.
    const next = active(this.encounter);
    this.encounter = replaceCombatant(this.encounter, { ...next, resources: { movement: next.speed, action: 1, bonus: 1, reaction: 1 } });
    this.unguard(this.active()!);
    this.skipIdle();
  }
  /** Fighters that are no longer at the table, after a restart, cannot come back. */
  prune(known: ReadonlySet<string>) {
    for (const c of this.encounter?.combatants ?? []) if (!this.npcs.has(c.id) && !known.has(c.id)) this.drop(c.id);
  }

  /** Whoever arrives during a fight joins at the end of the order. */
  join(id: string) {
    if (!this.encounter || this.encounter.combatants.some(c => c.id === id)) return;
    this.encounter = { ...this.encounter, combatants: [...this.encounter.combatants, this.combatant(id, -100)] };
  }
  get fighting() { return !!this.encounter; }
  /** Fallen foes can be walked over. */
  private cellsOf(id: string, at: Cell = this.position(id)!) { return footprint(this.host.grid().hex, at, this.npcs.has(id) ? this.statsOf(id).size : 1); }
  private standing(cell: Cell, except?: string) {
    return [...this.npcs.values()].find(n => n.id !== except && this.hpOf(n.id) > 0 && this.cellsOf(n.id).some(c => c.x === cell.x && c.y === cell.y));
  }
  private seenNpc(id: string) { return this.cellsOf(id).some(c => this.host.seen(c)); }
  /** The shortest distance between two creatures, and whether any cell of one sees any of the other within it. */
  private between(a: string, b: string, range: number) {
    const grid = this.host.grid(), pairs = this.cellsOf(a).flatMap(from => this.cellsOf(b).map(to => [from, to] as const));
    const distance = Math.min(...pairs.map(([from, to]) => reach(grid.hex, from, to)));
    return { distance, clear: pairs.some(([from, to]) => reach(grid.hex, from, to) <= range && lineOfSight(grid, from, to)) };
  }
  blocks(cell: Cell) { return !!this.standing(cell); }
  /** A foe the party cannot see, which a player has just walked into. */
  ambush(cell: Cell) { const foe = this.standing(cell); return !!foe && this.hidden(foe.id); }

  /** Charges one step to a player. False when the rules forbid it. */
  step(memberId: string): boolean {
    if (!this.encounter) return true;
    try { this.encounter = spendMovement(this.encounter, memberId, 1); return true; }
    catch { return false; }
  }

  exhaustion(id: string) { return this.tired.get(id) ?? 0; }
  private penalty(id: string) { return exhaustionPenalty(this.exhaustion(id)); }
  private speedOf(id: string) { return Math.max(0, this.statsOf(id).speed - this.exhaustion(id)); }
  private statsOf(id: string) { return this.stats.get(id) ?? DEFAULT_STATS; }
  private hpOf(id: string) { return this.encounter?.combatants.find(c => c.id === id)?.hp ?? this.hp.get(id) ?? this.statsOf(id).hpMax; }
  private nameOf(id: string) { return this.npcs.get(id)?.name ?? this.host.heroes().find(h => h.id === id)?.name ?? this.names.get(id) ?? "Aventureiro"; }
  private position(id: string): Cell | undefined { return this.npcs.get(id) ?? this.host.heroes().find(h => h.id === id); }
  private hidden(id: string) { const npc = this.npcs.get(id); return !!npc && !this.seenNpc(id); }
  private record(gm: string, player: string | null = gm) { this.log = [{ gm, player }, ...this.log].slice(0, LOG); }

  private effects(id: string) {
    return attackEffects(this.npcs.has(id) ? undefined : this.host.sheetOf?.(id), new Set(this.hpOf(id) > 0 ? this.on.get(id) : []));
  }
  private active() { return this.encounter ? active(this.encounter).id : undefined; }
  private acOf(id: string) { return this.statsOf(id).ac + (this.state.shielded.includes(id) ? 5 : 0); }
  private unguard(id: string) {
    this.state.shielded = this.state.shielded.filter(s => s !== id);
    this.state.blows = this.state.blows.filter(([who]) => who !== id);
  }
  /** The marks of the turn being played; a new turn starts with none. */
  private now(): TurnState {
    const turn = this.encounter ? `${this.encounter.round}:${active(this.encounter).id}` : "";
    if (this.state.turn !== turn) this.state = { ...this.state, turn, swings: 0, surged: false, cast: false };
    return this.state;
  }
  private advance() {
    this.encounter = nextTurn(this.encounter!);
    this.unguard(active(this.encounter).id);
  }
  private attacksOf(id: string) {
    const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id), build = this.builds.get(id);
    const own = sheet?.classId ? attacksPerAction(sheet) : build ? attacksPerAction(build as unknown as Sheet) : 1;
    return Math.max(own, this.statsOf(id).attacks ?? 1);
  }
  private canAct(id: string) {
    const held = this.conditions.get(id) ?? [];
    return this.hpOf(id) > 0 && !held.some(k => ["incapacitated", "unconscious", "paralyzed", "stunned", "petrified"].includes(k));
  }
  /**
   * Damage after the target's defences, which are read at the moment of the blow.
   * Returns what got through.
   */
  private harm(id: string, type: DamageKind, amount: number, critical = false): number {
    const before = this.hpOf(id), { dealt, over } = this.hurt(id, type, amount);
    this.wound(id, over, before, critical);
    return dealt;
  }
  private hurt(id: string, type: DamageKind, amount: number): { dealt: number; over: number } {
    const stats = this.statsOf(id), held = this.conditions.get(id) ?? [];
    const resist = resistsAll(held) ? [...DAMAGE_TYPES] : [...new Set([...stats.resist ?? [], ...this.effects(id).resist])];
    let dealt = 0, over = 0;
    this.update(id, c => {
      const result = applyDamage({ ...c, resistance: resist, immunity: [...stats.immune ?? []], vulnerability: [...stats.vulnerable ?? []] }, [{ type, amount }]);
      dealt = result.total;
      over = result.overflow;
      return { ...result.combatant, resistance: c.resistance, immunity: c.immunity, vulnerability: c.vulnerability };
    });
    return { dealt, over };
  }
  private reduced(id: string, type: DamageKind, rolled: number, dealt: number) {
    if (dealt === rolled) return "";
    if (dealt > rolled) return ", vulnerável";
    if (!dealt) return ", imune";
    const from = this.effects(id).resist.includes(type) ? this.effects(id).defence.join(", ") : "resistência";
    return `, reduzido por ${from}`;
  }
  private announce(kind: DeathToll) { this.toll = { n: (this.toll?.n ?? 0) + 1, kind }; }
  /**
   * Damage past 0 hit points goes negative; reaching minus the maximum kills.
   * A character already down also marks a failed death save.
   */
  private wound(id: string, over: number, before: number, critical: boolean) {
    if (this.npcs.has(id) || over <= 0) return;
    const debt = (this.debt.get(id) ?? 0) + over, fatal = debt >= this.statsOf(id).hpMax;
    this.debt.set(id, debt);
    const track = this.death.get(id) ?? { ok: 0, fail: 0 };
    if (track.dead || (before > 0 && !fatal)) return;
    this.mark(id, { ok: track.stable ? 0 : track.ok, fail: fatal ? 3 : track.fail + (critical ? 2 : 1) }, critical ? "critical-fail" : "fail");
  }
  /** Records where a character stands after a save or a blow, and says so. */
  private mark(id: string, track: DeathTrack, kind: DeathToll) {
    const name = this.nameOf(id);
    if (track.fail >= 3) {
      this.death.set(id, { ok: track.ok, fail: 3, dead: true });
      this.release(id);
      this.record(`${name} morreu.`);
      return this.announce("dead");
    }
    if (track.ok >= 3) {
      this.death.set(id, { ok: 3, fail: track.fail, stable: true });
      this.record(`${name} se estabilizou.`);
      // The natural 20 keeps its own fanfare even when it is what steadies them.
      return this.announce(kind === "nat20" ? "nat20" : "stable");
    }
    this.death.set(id, track);
    this.announce(kind);
  }
  private deathSave(actor: Actor, id: string): string | undefined {
    if (!actor.gm && id !== actor.id) return "Só o mestre faz isso por outra pessoa.";
    if (this.npcs.has(id) || !this.position(id) || this.hpOf(id) > 0) return "Só quem está com 0 PV faz teste de morte.";
    const track = this.death.get(id) ?? { ok: 0, fail: 0 };
    if (track.dead || track.stable) return track.dead ? "Esse personagem morreu." : "Esse personagem já está estável.";
    if (this.encounter) {
      const turn = `${this.encounter.round}:${id}`;
      if (!actor.gm && this.active() !== id) return "Aguarde o seu turno.";
      if (!actor.gm && this.rolledDeath === turn) return "Só um teste de morte por turno.";
      this.rolledDeath = turn;
    }
    const die = rollExpression("1d20").total, total = die - this.penalty(id), name = this.nameOf(id);
    if (die === 20) {
      // Table rule: a natural 20 is worth two successes; it does not put the character back up.
      this.record(`${name} tirou 20 natural no teste de morte: dois sucessos!`);
      return void this.mark(id, { ...track, ok: track.ok + 2 }, "nat20");
    }
    if (die === 1) {
      this.record(`${name}: falha crítica no teste de morte (duas falhas).`);
      return void this.mark(id, { ...track, fail: track.fail + 2 }, "critical-fail");
    }
    const passed = total >= 10;
    this.record(`${name}: teste de morte ${total}, ${passed ? "sucesso" : "falha"}.`);
    this.mark(id, passed ? { ...track, ok: track.ok + 1 } : { ...track, fail: track.fail + 1 }, passed ? "save" : "fail");
  }

  private usesKey(id: string, effect: string) { return `${id}:${effect}`; }

  private odds(actorId: string, targetId: string) {
    const adjacent = this.between(actorId, targetId, 1).distance <= 1;
    const held = this.conditions.get(targetId) ?? [];
    return { mode: attackMode(this.conditions.get(actorId) ?? [], held, adjacent), adjacent, held };
  }
  /** Saying "with advantage" would give away a condition the master is hiding. */
  private open(...ids: string[]) { return ids.every(id => !this.secrets.get(id)?.includes("conditions")); }

  private combatant(id: string, initiative: number): Combatant {
    const stats = this.statsOf(id);
    let c = createCombatant({ id, name: this.nameOf(id).slice(0, 120), initiative, maxHp: stats.hpMax, hp: Math.min(stats.hpMax, this.hpOf(id)), speed: this.speedOf(id) });
    for (const kind of this.conditions.get(id) ?? []) c = addCondition(c, { id: kind, kind, source: "mestre" });
    return c;
  }
  private start() {
    const ids = [...this.host.heroes().map(h => h.id), ...this.npcs.keys()];
    if (this.encounter || !ids.length) return false;
    const rolled = ids.map(id => {
      const hexed = [...this.focus.values()].some(f => f.target === id && f.ability === "dex");
      const total = Math.max(-100, Math.min(100, rollExpression("1d20", hexed ? "disadvantage" : "normal").total + this.statsOf(id).initiative - this.penalty(id)));
      return { id, total };
    }).sort((a, b) => b.total - a.total);
    this.encounter = { schemaVersion: 1, round: 1, turn: 0, combatants: rolled.map(r => this.combatant(r.id, r.total)) };
    this.record("Combate iniciado.");
    this.skipIdle();
    return true;
  }
  private end() {
    if (!this.encounter) return false;
    for (const c of this.encounter.combatants) this.hp.set(c.id, c.hp);
    this.encounter = null;
    this.record("Combate encerrado.");
    return true;
  }
  /** Fallen foes and players who left do not take turns. */
  skipIdle() {
    const present = new Set(this.host.heroes().map(h => h.id));
    for (let i = 0; this.encounter && i < this.encounter.combatants.length; i++) {
      const c = active(this.encounter);
      if (this.npcs.has(c.id) ? c.hp > 0 : present.has(c.id)) return;
      this.advance();
    }
  }
  /** Hit points counting what is below zero. */
  private tally(id: string) { return this.hpOf(id) - (this.debt.get(id) ?? 0); }
  private update(id: string, change: (c: Combatant) => Combatant) {
    // Read before the fight's copy is replaced below.
    const before = this.hpOf(id);
    const found = this.encounter?.combatants.find(c => c.id === id);
    // Healing pays off the hit points below zero before anyone stands up.
    const owed = before === 0 ? this.debt.get(id) ?? 0 : 0;
    const paid = (c: Combatant) => { const next = change(c); return owed && next.hp > 0 ? { ...next, hp: Math.max(0, next.hp - owed) } : next; };
    const base = found ?? this.combatant(id, 0), healed = change(base).hp;
    if (owed && healed > 0) { if (healed < owed) this.debt.set(id, owed - healed); else this.debt.delete(id); }
    if (found) this.encounter = replaceCombatant(this.encounter!, paid(found));
    const after = paid(base);
    this.hp.set(id, after.hp);
    // Back on their feet, by whatever means, the slate is wiped.
    if (after.hp > 0) { this.death.delete(id); this.debt.delete(id); }
    if (after.hp < before) this.strain(id, before - after.hp);
    // Healing does not bring back someone who died of exhaustion.
    if (this.exhaustion(id) >= MAX_EXHAUSTION) this.kill(id);
  }

  /** Damage asks a Constitution save of whoever is concentrating. */
  private strain(id: string, lost: number) {
    const focus = this.focus.get(id);
    if (!focus) return;
    const dc = Math.min(30, Math.max(10, Math.floor(lost / 2)));
    const war = !!this.host.sheetOf?.(id)?.hero?.lists.feats?.includes("war-caster");
    const kept = this.canAct(id) && rollExpression("1d20", war ? "advantage" : "normal").total + this.saveBonus(id, "con") - this.penalty(id) >= dc;
    if (kept) return;
    this.broken.set(id, focus);
    this.release(id);
  }
  private release(id: string, dropped = false) {
    const focus = this.focus.get(id);
    if (!focus) return;
    this.focus.delete(id);
    const line = `${this.nameOf(id)} ${dropped ? "largou" : "perdeu"} a concentração em ${focus.name}.`;
    this.record(line, this.npcs.has(id) && (this.hidden(id) || this.secrets.get(id)?.includes("conditions")) ? null : line);
  }
  /** The extra die of Hex or Hunter's Mark on an attack that hits the marked creature. */
  private marked(actorId: string, targetId: string, critical: boolean): { dealt: number; note: string } {
    const focus = this.focus.get(actorId);
    if (!focus?.mark || focus.target !== targetId) return { dealt: 0, note: "" };
    const { name, type } = MARKS[focus.mark], rolled = rollExpression(`${critical ? 2 : 1}d6`).total;
    const dealt = this.harm(targetId, type, rolled);
    return { dealt, note: `, +${dealt} de ${name}${this.reduced(targetId, type, rolled, dealt)}` };
  }

  private kill(id: string) {
    this.release(id);
    this.hp.set(id, 0);
    const found = this.encounter?.combatants.find(c => c.id === id);
    if (found) this.encounter = replaceCombatant(this.encounter!, { ...found, hp: 0 });
  }
  private tire(id: string, level: number) {
    const before = this.speedOf(id);
    if (level) this.tired.set(id, level); else this.tired.delete(id);
    const found = this.encounter?.combatants.find(c => c.id === id);
    if (found) {
      // What was already walked this turn stays walked.
      const speed = this.speedOf(id), movement = Math.max(0, found.resources.movement + speed - before);
      this.encounter = replaceCombatant(this.encounter!, { ...found, speed, resources: { ...found.resources, movement } });
    }
    if (level >= MAX_EXHAUSTION) this.kill(id);
  }

  private attack(actorId: string, targetId: string, reaction = false): string | undefined {
    const encounter = this.encounter;
    if (!encounter) return "Não há combate.";
    const from = this.position(actorId), to = this.position(targetId), stats = this.statsOf(actorId);
    // One message for unknown and unseen targets, so ids cannot be probed.
    if (actorId === targetId || !from || !to || (this.npcs.has(targetId) && this.hidden(targetId) && !this.npcs.has(actorId))) return "Alvo indisponível.";
    if (!this.between(actorId, targetId, stats.range).clear) return "Alvo fora de alcance.";
    const turn = this.now();
    if (!reaction && turn.swings > 0 && this.canAct(actorId)) turn.swings--;
    else {
      try { this.encounter = spend(encounter, actorId, reaction ? "reaction" : "action"); }
      catch { return reaction ? "Sem reação disponível." : "Você não pode atacar agora."; }
      if (!reaction) turn.swings = this.attacksOf(actorId) - 1;
    }
    const { mode, adjacent, held } = this.odds(actorId, targetId);
    const mine = this.effects(actorId);
    const die = rollExpression("1d20", mode).total, total = die + stats.attack + mine.attack - this.penalty(actorId);
    const hit = die === 20 || (die !== 1 && total >= this.acOf(targetId)), critical = hit && (die === 20 || autoCritical(held, adjacent));
    let outcome = "errou", dealt = 0;
    if (hit) {
      const [, count, rest] = /^(\d+)(d.*)$/.exec(stats.damage)!;
      const roll = rollExpression(`${Number(count) * (critical ? 2 : 1)}${rest}`);
      const raised = roll.dice.reduce((sum, d) => sum + d.kept.reduce((more, i) => more + Math.max(0, mine.minDie - d.values[i]!), 0), 0);
      const rolled = Math.max(0, roll.total + raised + mine.damage);
      const type = mine.damageType ?? stats.damageType ?? "slashing", before = this.tally(targetId);
      const amount = this.harm(targetId, type, rolled, critical), extra = this.marked(actorId, targetId, critical);
      this.blow(targetId, { lost: before - this.tally(targetId), total, critical, missile: false });
      dealt = amount + extra.dealt;
      outcome = `${critical ? "acerto crítico" : "acertou"}, ${amount} de dano${mine.offence.length ? ` (${mine.offence.join(", ")})` : ""}${this.reduced(targetId, type, rolled, amount)}${extra.note}${this.hpOf(targetId) === 0 ? " e derrubou" : ""}`;
    }
    const a = this.nameOf(actorId), t = this.nameOf(targetId);
    const unseen = (id: string, name: string) => this.hidden(id) ? "Um inimigo oculto" : name;
    const verb = reaction ? "reagiu atacando" : "atacou";
    this.record(`${a} ${verb} ${t} (${total}${NOTE[mode]}): ${outcome}.`,
      this.hidden(actorId) && this.npcs.has(targetId) ? null : `${unseen(actorId, a)} ${verb} ${unseen(targetId, t)}${this.open(actorId, targetId) ? NOTE[mode] : ""}: ${outcome}.`);
    // A shot: a bow in hand, or a blow from further than any arm or polearm reaches.
    const sheet = this.npcs.has(actorId) ? undefined : this.host.sheetOf?.(actorId);
    const shot = !adjacent && (sheet && usesRangedWeapon(sheet) || !this.between(actorId, targetId, 2).clear);
    const type = mine.damageType ?? stats.damageType ?? "slashing";
    const strike = shot ? "arrow" : type === "piercing" || type === "bludgeoning" ? type : "slashing";
    this.host.impact?.({ x: to.x, y: to.y, kind: hit ? "damage" : "miss", amount: dealt, critical, strike });
  }

  private cast(actorId: string, spellId: string, targetId: string, reaction = false): string | undefined {
    const spell = COMBAT_SPELLS.find(s => s.id === spellId)!, encounter = this.encounter;
    if (!encounter) return "Não há combate.";
    const from = this.position(actorId), to = this.position(targetId), stats = this.statsOf(actorId);
    const healing = spell.kind === "heal", build = this.builds.get(actorId);
    if (!spellsFor(build).includes(spell)) return "A sua classe não tem essa magia.";
    // With a class chosen, spells use its numbers instead of the weapon attack bonus.
    if (healing && this.death.get(targetId)?.dead) return "Cura comum não traz os mortos de volta.";
    const magic = build ? proficiencyBonus(build.level) + build.casting : stats.attack, dice = spellDice(spell, build);
    if (!from || !to || (!healing && actorId === targetId) || (this.hidden(targetId) && !this.npcs.has(actorId))) return "Alvo indisponível.";
    if (!this.between(actorId, targetId, spell.range).clear) return "Alvo fora de alcance.";
    if (spell.slot && !this.slotFor(actorId, 1)) return "Sem espaços de magia. O mestre pode conceder um descanso.";
    const turn = this.now(), acting = !reaction && !spell.bonus;
    // Action Surge gives an action, but not a second spell with it.
    if (acting && turn.surged && turn.cast) return "O Surto de Ação não permite outra magia de ação.";
    try { this.encounter = spend(encounter, actorId, reaction ? "reaction" : spell.bonus ? "bonus" : "action"); }
    catch { return reaction ? "Sem reação disponível." : "Você não pode conjurar agora."; }
    if (acting) turn.cast = true;
    if (spell.slot) this.useSlot(actorId, 1);
    let outcome: string, impact: Omit<CombatImpact, "x" | "y">;
    if (healing) {
      const amount = Math.max(0, rollExpression(dice).total);
      this.update(targetId, c => heal(c, amount));
      outcome = `recuperou ${amount} PV`;
      impact = { kind: "heal", amount, critical: false };
    } else {
      let hit = true, critical = false, total: number | null = null, legendary = false;
      const { mode, adjacent, held } = this.odds(actorId, targetId);
      if (spell.kind === "attack") {
        const die = rollExpression("1d20", mode).total;
        hit = die === 20 || (die !== 1 && die + magic - this.penalty(actorId) >= this.acOf(targetId));
        total = die + magic - this.penalty(actorId);
        critical = hit && (die === 20 || autoCritical(held, adjacent));
      } else if (spell.kind === "save") {
        // The initiative bonus stands in for the Dexterity saving throw.
        hit = failsDexSave(held) || rollExpression("1d20", slowsDexSave(held) ? "disadvantage" : "normal").total + this.statsOf(targetId).initiative - this.penalty(targetId) < 8 + magic;
      }
      const left = this.npcs.has(targetId) ? (this.statsOf(targetId).legendary ?? 0) - (this.resisted.get(targetId) ?? 0) : 0;
      if (spell.kind === "save" && hit && left > 0) {
        this.resisted.set(targetId, (this.resisted.get(targetId) ?? 0) + 1);
        hit = false; legendary = true;
      }
      outcome = legendary ? "usou Resistência Lendária" : spell.kind === "save" ? "resistiu" : "errou";
      impact = { kind: "miss", amount: 0, critical: false };
      if (hit) {
        const [, count, rest] = /^(\d+)(d.*)$/.exec(dice)!;
        const rolled = rollExpression(`${Number(count) * (critical ? 2 : 1)}${rest}`).total;
        const type = "type" in spell ? spell.type : "force", before = this.tally(targetId);
        // Shield stops magic missiles altogether.
        const blocked = spell.id === "magic-missile" && this.state.shielded.includes(targetId);
        const amount = blocked ? 0 : this.harm(targetId, type, rolled, critical);
        // Only spells with an attack roll carry the mark.
        const extra = spell.kind === "attack" ? this.marked(actorId, targetId, critical) : { dealt: 0, note: "" };
        this.blow(targetId, { lost: before - this.tally(targetId), total, critical, missile: spell.id === "magic-missile" });
        outcome = `${amount} de dano${blocked ? ", barrado pelo Escudo" : this.reduced(targetId, type, rolled, amount)}${extra.note}${this.hpOf(targetId) === 0 ? " e derrubou" : ""}`;
        impact = { kind: "damage", amount: amount + extra.dealt, critical };
      }
    }
    const a = this.nameOf(actorId), t = this.nameOf(targetId);
    const unseen = (id: string, name: string) => this.hidden(id) ? "Um inimigo oculto" : name;
    this.record(`${a} conjurou ${spell.name} em ${t}: ${outcome}.`,
      this.hidden(actorId) && this.npcs.has(targetId) ? null : `${unseen(actorId, a)} conjurou ${spell.name} em ${unseen(targetId, t)}: ${outcome}.`);
    this.host.effect?.(spell, unseen(actorId, a), from, to);
    this.host.impact?.({ x: to.x, y: to.y, ...impact });
  }

  private blow(id: string, blow: Blow) {
    this.state.blows = [...this.state.blows.filter(([who]) => who !== id), [id, blow]];
  }
  /** Slots per level from the sheet; without a class there is one shared pool that serves any level. */
  private pools(id: string): { slots: readonly number[]; shared: boolean } {
    const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id);
    return sheet?.classId ? { slots: slotsOf(sheet), shared: false } : { slots: [spellSlots(this.builds.get(id))], shared: true };
  }
  /** The lowest free slot that can hold a spell of this level, as a slot level. */
  private slotFor(id: string, level: number): number | undefined {
    const { slots, shared } = this.pools(id), used = this.used.get(id) ?? [];
    const at = slots.findIndex((count, i) => (shared || i >= level - 1) && (used[i] ?? 0) < count);
    return at < 0 ? undefined : at + 1;
  }
  private useSlot(id: string, level: number): number | undefined {
    const slot = this.slotFor(id, level);
    if (!slot) return;
    const used = [...this.used.get(id) ?? []];
    for (let i = 0; i < slot; i++) used[i] ??= 0;
    used[slot - 1]!++;
    this.used.set(id, used);
    return slot;
  }
  private slotsLeft(id: string) {
    const used = this.used.get(id) ?? [];
    return this.pools(id).slots.reduce((sum, count, i) => sum + Math.max(0, count - (used[i] ?? 0)), 0);
  }
  /**
   * What a player pays to cast from the grimoire: the action, bonus action or reaction of its
   * casting time while fighting, and a slot when it is not a cantrip.
   */
  pay(actor: Actor, spell: BookSpell, wanted?: number, at?: Cell): { refused: string } | { spent: string; slot?: number } {
    const id = actor.id, time = spell.castingTime.toLowerCase();
    const cost = /^(1 )?rea/.test(time) ? "reaction" : /bonus|bônus/.test(time) ? "bonus" : "action";
    const fighting = !!this.encounter?.combatants.some(c => c.id === id);
    if (actor.paused) return { refused: "A mesa está pausada." };
    for (const hero of this.host.heroes()) this.names.set(hero.id, hero.name);
    let target: string | undefined, level = spell.level;
    if (spell.mark) {
      const foe = at && this.standing(at), from = this.position(id);
      // One answer for an empty square and a hidden foe, so marking cannot probe the dark.
      if (!foe || this.hidden(foe.id) || !from) return { refused: "Toque em um inimigo para marcar." };
      if (!this.between(id, foe.id, MARK_RANGE).clear) return { refused: "Alvo fora de alcance." };
      target = foe.id;
      const old = this.focus.get(id);
      // Moving the mark from a fallen creature costs the bonus action, but no new slot.
      if (old?.mark === spell.mark && old.target && (!this.npcs.has(old.target) || this.hpOf(old.target) === 0)) level = 0;
    }
    // The chosen slot, or the lowest free one that holds the spell.
    const slot = !level ? undefined : wanted === undefined ? this.slotFor(id, level)
      : wanted >= level && this.slotFor(id, wanted) === (this.pools(id).shared ? 1 : wanted) ? wanted : undefined;
    if (level && !slot) return { refused: wanted === undefined ? `Sem espaço de magia de nível ${spell.level} ou maior.` : `Sem espaço de magia de nível ${wanted}.` };
    const spent: string[] = [];
    if (fighting) {
      if (/minut|hour|hora/.test(time)) return { refused: "Essa magia leva tempo demais para conjurar em combate." };
      if (!this.canAct(id)) return { refused: "Você não pode conjurar agora." };
      if (cost !== "reaction" && this.active() !== id) return { refused: "Aguarde o seu turno." };
      const turn = cost === "action" ? this.now() : undefined;
      if (turn?.surged && turn.cast) return { refused: "O Surto de Ação não permite outra magia de ação." };
      try { this.encounter = spend(this.encounter!, id, cost); }
      catch { return { refused: { action: "Sem ação disponível.", bonus: "Sem ação bônus disponível.", reaction: "Sem reação disponível." }[cost] }; }
      if (turn) turn.cast = true;
      spent.push({ action: "a ação", bonus: "a ação bônus", reaction: "a reação" }[cost]);
    }
    if (slot) {
      // A shared pool has no levels of its own: the slot is whatever level was asked for.
      const taken = this.useSlot(id, this.pools(id).shared ? 1 : slot);
      spent.push(`um espaço de nível ${this.pools(id).shared ? slot : taken}`);
    }
    const text = spent.join(" e ");
    if (spell.concentration) {
      if (this.focus.get(id)?.name !== spell.name) this.release(id);
      this.broken.delete(id);
      this.focus.set(id, { name: spell.name, ...(spell.mark ? { mark: spell.mark, target: target! } : {}), ...(spell.mark === "hex" && spell.ability ? { ability: spell.ability } : {}) });
    }
    if (text && fighting) {
      this.record(`${this.nameOf(id)} gastou ${text} (${spell.name}).`);
    }
    return { spent: text, ...(slot ? { slot } : {}) };
  }
  private canShield(id: string) { return ["sorcerer", "wizard"].includes(this.builds.get(id)?.classId ?? ""); }
  private canDodge(id: string) { const build = this.builds.get(id); return build?.classId === "rogue" && build.level >= 5; }

  private react(command: Reaction): string | undefined {
    const id = command.id;
    if (!this.encounter?.combatants.some(c => c.id === id)) return "Reações só valem durante o combate.";
    if (command.kind === "attack") return this.attack(id, command.target, true);
    if (command.kind === "cast") return this.cast(id, command.spell, command.target, true);
    const blow = this.state.blows.find(([who]) => who === id)?.[1];
    // A blow that is taken back is undone before asking whether its target can still act.
    let back = 0, slot = false, done: string;
    if (command.kind === "shield") {
      if (!this.canShield(id)) return "A sua classe não tem Escudo.";
      if (this.state.shielded.includes(id)) return "O Escudo já está erguido.";
      const stops = blow && (blow.missile || blow.total !== null && !blow.critical && blow.total < this.statsOf(id).ac + 5);
      if (stops) back = blow.lost;
      slot = true;
      done = `ergueu o Escudo (+5 na CA)${stops ? " e anulou o último golpe" : ""}`;
    } else if (command.kind === "dodge") {
      if (!this.canDodge(id)) return "Só ladinos a partir do nível 5 têm Esquiva Sobrenatural.";
      if (!blow || !blow.lost || blow.total === null) return "Não há ataque para esquivar.";
      back = Math.ceil(blow.lost / 2);
      done = "usou Esquiva Sobrenatural e levou metade do dano";
    } else {
      slot = command.slot;
      done = `usou a reação: ${command.text}`;
    }
    if (slot && !this.slotsLeft(id)) return "Sem espaços de magia. O mestre pode conceder um descanso.";
    const kept = this.encounter, hp = this.hp.get(id), owed = this.debt.get(id);
    if (back) this.update(id, c => heal(c, back));
    try { this.encounter = spend(this.encounter!, id, "reaction"); }
    catch {
      this.encounter = kept;
      if (hp === undefined) this.hp.delete(id); else this.hp.set(id, hp);
      if (owed !== undefined) this.debt.set(id, owed);
      return "Sem reação disponível.";
    }
    if (slot) this.useSlot(id, 1);
    if (command.kind === "shield") this.state.shielded = [...this.state.shielded, id];
    if (back) this.state.blows = this.state.blows.filter(([who]) => who !== id);
    const lostFocus = this.broken.get(id);
    // A blow that never landed cannot have broken concentration.
    if (command.kind === "shield" && back && lostFocus && !this.focus.has(id)) this.focus.set(id, lostFocus);
    const name = this.nameOf(id);
    this.record(`${name} ${done}.`, this.hidden(id) ? null : `${name} ${done}.`);
  }

  private saveBonus(id: string, ability: AbilityId) {
    const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id);
    if (sheet) return saveMod(sheet, ability);
    const stats = this.statsOf(id);
    // Without ability scores, the initiative bonus stands in for Dexterity.
    return stats.saves?.[ABILITY_IDS.indexOf(ability)] ?? (ability === "dex" ? stats.initiative : 0);
  }

  private blast(command: Blast): string | undefined {
    const targets = command.targets.filter(t => this.position(t.id));
    if (!targets.length) return "Alvo indisponível.";
    const rolled = Math.max(0, rollExpression(command.dice).total), { save, type } = command;
    const full: string[] = [], seen: string[] = [];
    for (const { id, outcome } of targets) {
      const held = this.conditions.get(id) ?? [];
      let passed = false, legendary = false;
      if (save) {
        const auto = (save === "str" || save === "dex") && failsDexSave(held);
        passed = outcome === "save" || outcome === "roll" && !auto
          && rollExpression("1d20", save === "dex" && slowsDexSave(held) ? "disadvantage" : "normal").total + this.saveBonus(id, save) - this.penalty(id) >= command.dc;
        const left = this.npcs.has(id) ? (this.statsOf(id).legendary ?? 0) - (this.resisted.get(id) ?? 0) : 0;
        if (!passed && outcome === "roll" && left > 0) {
          this.resisted.set(id, (this.resisted.get(id) ?? 0) + 1);
          passed = legendary = true;
        }
      }
      // Evasion: rogues and monks from level 7 take nothing or half on Dexterity saves.
      const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id);
      const evasion = save === "dex" && command.half && !!sheet && ["rogue", "monk"].includes(sheet.classId) && sheet.level >= 7 && this.canAct(id);
      const half = Math.floor(rolled / 2);
      const taken = evasion ? (passed ? 0 : half) : passed ? (command.half ? half : 0) : rolled;
      const before = this.hpOf(id), stood = this.tally(id), dealt = taken ? this.harm(id, type, taken) : 0;
      if (taken) this.blow(id, { lost: stood - this.tally(id), total: null, critical: false, missile: false });
      const result = `${this.nameOf(id)} ${dealt}${save ? ` (${legendary ? "Resistência Lendária" : passed ? "passou" : "falhou"}${evasion ? ", Evasão" : ""}${taken ? this.reduced(id, type, taken, dealt) : ""})` : taken ? this.reduced(id, type, taken, dealt) : ""}${before && !this.hpOf(id) ? " e caiu" : ""}`;
      full.push(result);
      if (!this.hidden(id)) seen.push(result);
      const at = this.position(id)!;
      this.host.impact?.({ x: at.x, y: at.y, kind: dealt ? "damage" : "miss", amount: dealt, critical: false });
    }
    const head = `${command.name}: ${rolled} de dano de ${DAMAGE_TYPE_NAMES[type].toLowerCase()}`;
    this.record(`${head}${save ? `, CD ${command.dc} ${ABILITY_NAMES[save]}` : ""} — ${full.join("; ")}.`,
      seen.length ? `${head} — ${seen.join("; ")}.` : null);
  }

  /** Applies a command already parsed. Returns a message when it is refused. */
  apply(actor: Actor, command: CombatOp): string | undefined {
    for (const hero of this.host.heroes()) this.names.set(hero.id, hero.name);
    const turn = this.encounter ? active(this.encounter).id : undefined;
    // On a foe's turn the master acts for it; on a player's, only that player or the master.
    const mine = turn !== undefined && (turn === actor.id || actor.gm);
    if (!actor.gm && actor.paused) return "A mesa está pausada.";
    switch (command.op) {
      case "attack": return mine ? this.attack(turn!, command.target) : "Aguarde o seu turno.";
      case "cast": return mine ? this.cast(turn!, command.spell, command.target) : "Aguarde o seu turno.";
      case "death:save": return this.deathSave(actor, command.id);
      case "focus": {
        if (!actor.gm && (command.id !== actor.id || command.name)) return "Só o mestre faz isso por outra pessoa.";
        if (!this.position(command.id)) return "Alvo indisponível.";
        if (!command.name) { this.release(command.id, true); return; }
        if (!this.canAct(command.id)) return "Quem está caído ou incapacitado não se concentra.";
        this.release(command.id, true);
        this.focus.set(command.id, { name: command.name });
        return;
      }
      case "react": return actor.gm || command.id === actor.id ? this.react(command) : "Só o mestre faz isso por outra pessoa.";
      case "next":
        // Without the master, anyone may pass a foe's turn so the fight is not stuck.
        if (!mine && !(turn && this.npcs.has(turn) && this.host.masterAway?.())) return "Aguarde o seu turno.";
        this.advance(); this.skipIdle();
        return;
      case "dash":
        if (!mine) return "Aguarde o seu turno.";
        try { this.encounter = dash(this.encounter!, turn!); } catch { return "Ação indisponível."; }
        return;
      case "effect": {
        const id = command.id;
        if (!actor.gm && id !== actor.id) return "Só o mestre faz isso por outra pessoa.";
        const sheet = this.npcs.has(id) || !this.position(id) ? undefined : this.host.sheetOf?.(id);
        const effect = sheet && togglesOf(sheet).find(e => e.id === command.effect);
        if (!effect) return "Este personagem não tem essa habilidade.";
        const others = (this.on.get(id) ?? []).filter(e => e !== effect.id);
        if (!command.on) { this.on.set(id, others); return; }
        if (this.on.get(id)?.includes(effect.id)) return;
        const key = this.usesKey(id, effect.id), used = this.spent.get(key) ?? 0;
        if (this.hpOf(id) === 0) return "Caído não pode fazer isso.";
        if (used >= effect.uses) return "Sem usos. O mestre pode conceder um descanso.";
        if (effect.toggle?.instant) {
          if (this.active() !== id) return this.encounter ? "Aguarde o seu turno." : "Só em combate.";
          const marks = this.now();
          if (marks.surged) return "Só uma vez por turno.";
          if (!this.canAct(id)) return "Você não pode agir agora.";
          const c = active(this.encounter!);
          this.encounter = replaceCombatant(this.encounter!, { ...c, resources: { ...c.resources, action: c.resources.action + 1 } });
          marks.surged = true;
          this.spent.set(key, used + 1);
          this.record(`${this.nameOf(id)}: ${effect.name}.`);
          return;
        }
        if (this.encounter) {
          if (!actor.gm && active(this.encounter).id !== id) return "Aguarde o seu turno.";
          if (active(this.encounter).id === id) {
            try { this.encounter = spend(this.encounter, id, "bonus"); } catch { return "Sem ação bônus neste turno."; }
          }
        }
        this.spent.set(key, used + 1);
        this.on.set(id, [...others, effect.id]);
        this.record(`${this.nameOf(id)}: ${effect.name}.`);
        return;
      }
      case "stats": {
        const id = command.id ?? actor.id;
        if (!actor.gm && (id !== actor.id || this.encounter)) return "A ficha só muda fora do combate.";
        if (!this.npcs.has(id) && !this.host.heroes().some(h => h.id === id)) return "Personagem indisponível.";
        const current = this.hpOf(id), full = current >= this.statsOf(id).hpMax;
        // Lowering and raising the maximum must not work as free healing.
        if (!actor.gm && !full && command.stats.hpMax !== this.statsOf(id).hpMax) return "Só o mestre muda os PV máximos de quem está ferido.";
        this.stats.set(id, command.stats);
        // Class and level follow the sheet's rules: players only outside combat.
        if (command.build) this.builds.set(id, command.build); else if (command.build === null) this.builds.delete(id);
        const hp = full ? command.stats.hpMax : Math.min(current, command.stats.hpMax);
        this.hp.set(id, hp);
        const found = this.encounter?.combatants.find(c => c.id === id);
        if (found) this.encounter = replaceCombatant(this.encounter!, { ...found, maxHp: command.stats.hpMax, hp, speed: this.speedOf(id) });
        return;
      }
    }
    if (!actor.gm) return "Só o mestre pode fazer isso.";
    switch (command.op) {
      case "death:stabilize": {
        const track = this.death.get(command.id);
        if (this.npcs.has(command.id) || !this.position(command.id) || this.hpOf(command.id) > 0 || track?.dead) return "Não há quem estabilizar.";
        return void this.mark(command.id, { ok: 3, fail: track?.fail ?? 0 }, "stable");
      }
      case "start": return this.start() ? undefined : "Não há quem lutar.";
      case "end": this.end(); return;
      case "rest":
        if (this.encounter) return "Encerre o combate antes de descansar.";
        this.used.clear();
        this.focus.clear();
        this.broken.clear();
        this.resisted.clear();
        this.on.clear();
        this.spent.clear();
        for (const id of [...this.hp.keys()]) if (!this.npcs.has(id) && this.exhaustion(id) < MAX_EXHAUSTION && !this.death.get(id)?.dead) { this.hp.delete(id); this.death.delete(id); this.debt.delete(id); }
        // A long rest takes away one level of exhaustion, but does not raise the dead.
        for (const [id, level] of [...this.tired]) if (!this.npcs.has(id) && level < MAX_EXHAUSTION) this.tire(id, level - 1);
        this.record("O grupo descansou.");
        return;
      case "blast": return this.blast(command);
      case "npc:add": {
        if (this.npcs.size >= MAX_NPCS) return "Limite de inimigos.";
        if (!this.free(command, command.stats.size))
          return (command.stats.size ?? 1) > 1 ? "Sem espaço: esta criatura ocupa várias casas. Escolha o canto superior esquerdo de uma área livre." : "Casa ocupada ou bloqueada.";
        // Random, so players cannot count the foes they have not seen.
        const id = `npc-${randomBytes(4).toString("hex")}`;
        this.npcs.set(id, { id, name: command.name, x: command.x, y: command.y, ...(command.art ? { art: command.art } : {}) });
        this.stats.set(id, command.stats);
        this.join(id);
        return;
      }
      case "npc:move": {
        const npc = this.npcs.get(command.id);
        if (!npc || !this.free(command, this.statsOf(npc.id).size, npc.id)) return "Casa ocupada ou bloqueada.";
        npc.x = command.x; npc.y = command.y;
        return;
      }
      case "npc:remove":
        if (this.npcs.has(command.id)) this.drop(command.id);
        return;
      case "reveal": {
        if (!this.npcs.has(command.id)) return "Alvo indisponível.";
        const others = (this.secrets.get(command.id) ?? []).filter(k => k !== command.what);
        this.secrets.set(command.id, command.on ? others : [...others, command.what]);
        return;
      }
      case "hp":
        if (!this.position(command.id)) return "Alvo indisponível.";
        // With a type, the target's defences apply; without one, the master's number is final.
        // The master's healing is the one thing that brings a character back from the dead.
        if (command.delta > 0 && this.death.get(command.id)?.dead) { this.death.delete(command.id); this.debt.delete(command.id); }
        if (command.delta >= 0) this.update(command.id, c => heal(c, command.delta));
        else if (command.type) this.harm(command.id, command.type, -command.delta);
        else {
          const before = this.hpOf(command.id);
          let over = 0;
          this.update(command.id, c => {
            const result = applyDamage({ ...c, resistance: [], immunity: [], vulnerability: [] }, [{ type: "force", amount: -command.delta }]);
            over = result.overflow;
            return result.combatant;
          });
          this.wound(command.id, over, before, false);
        }
        return;
      case "exhaustion":
        if (!this.position(command.id)) return "Alvo indisponível.";
        this.tire(command.id, command.level);
        return;
      case "condition": {
        if (!this.position(command.id)) return "Alvo indisponível.";
        const others = (this.conditions.get(command.id) ?? []).filter(k => k !== command.kind);
        this.conditions.set(command.id, command.on ? [...others, command.kind] : others);
        const found = this.encounter?.combatants.find(c => c.id === command.id);
        if (found) {
          const cleared = removeCondition(found, command.kind);
          this.encounter = replaceCombatant(this.encounter!, command.on ? addCondition(cleared, { id: command.kind, kind: command.kind, source: "mestre" }) : cleared);
        }
        if (!this.canAct(command.id)) this.release(command.id);
      }
    }
  }
  /** Whether every cell a creature of this size would cover is open ground. */
  private free(anchor: Cell, size = 1, except?: string) {
    const grid = this.host.grid();
    return footprint(grid.hex, anchor, size).every(cell =>
      canWalk(grid, cell) && !this.standing(cell, except) && !this.host.heroes().some(h => h.x === cell.x && h.y === cell.y));
  }

  private togglesFor(id: string) {
    const sheet = this.host.sheetOf?.(id), found = sheet ? togglesOf(sheet) : [];
    return found.length ? { toggles: found.map(e => ({ id: e.id, name: e.name, on: !!this.on.get(id)?.includes(e.id) && this.hpOf(id) > 0, left: Math.max(0, e.uses - (this.spent.get(this.usesKey(id, e.id)) ?? 0)), ...(e.toggle?.instant ? { instant: true } : {}) })) } : {};
  }

  private marksOn(id: string, viewer: string, gm: boolean) {
    const marks = [...this.focus].filter(([who, f]) => f.target === id && (gm || who === viewer)).map(([who, f]) => `${f.name} de ${this.nameOf(who)}${f.ability ? `: desvantagem em testes de ${ABILITY_NAMES[f.ability]}` : ""}`);
    return marks.length ? { marks } : {};
  }

  private reactionOf(id: string) {
    const c = this.encounter!.combatants.find(x => x.id === id);
    return { ready: !!c?.resources.reaction, shield: this.canShield(id), dodge: this.canDodge(id), slots: this.slotsLeft(id), shielded: this.state.shielded.includes(id) };
  }

  viewFor(memberId: string, gm: boolean): CombatViewV1 {
    const heroes = this.host.heroes();
    const ids = [...heroes.map(h => h.id), ...[...this.npcs.keys()].filter(id => gm || !this.hidden(id))];
    const fighters = ids.map((id): FighterViewV1 => {
      const npc = this.npcs.get(id), at = this.position(id)!, hp = this.hpOf(id), stats = this.statsOf(id);
      const hides = npc ? this.secrets.get(id) ?? [] : [];
      // A fallen foe shows on the map either way.
      const health = hp === 0 ? "down" : !gm && hides.includes("health") ? "unknown" : hp * 2 <= stats.hpMax ? "bloodied" : hp < stats.hpMax ? "hurt" : "ok";
      return {
        id, name: this.nameOf(id), kind: npc ? "npc" : "player", x: at.x, y: at.y, ...(npc?.art ? { art: npc.art } : {}), ...(npc && (stats.size ?? 1) > 1 ? { size: stats.size } : {}),
        ...(!npc && hp === 0 ? { death: this.death.get(id) ?? { ok: 0, fail: 0 } } : {}),
        health, conditions: !gm && hides.includes("conditions") ? [] : this.conditions.get(id) ?? [],
        exhaustion: !gm && hides.includes("conditions") ? 0 : this.exhaustion(id),
        ...(gm && npc ? { hides } : {}),
        // Concentration is open among the party; a mark shows to its caster and the master.
        ...(this.focus.has(id) && (gm || !npc || !hides.includes("conditions")) ? { focus: this.focus.get(id)!.name } : {}),
        ...(npc ? this.marksOn(id, memberId, gm) : {}),
        ...(gm || !npc ? { hp: npc ? hp : this.tally(id), stats } : {}),
        ...(!npc && (gm || id === memberId) ? this.togglesFor(id) : {}),
        ...(this.encounter && (gm || id === memberId) ? { reaction: this.reactionOf(id) } : {}), ...(this.builds.has(id) ? { build: this.builds.get(id)! } : {}),
      };
    });
    const turn = this.encounter ? active(this.encounter) : undefined;
    return {
      active: !!this.encounter, round: this.encounter?.round ?? 0, you: memberId,
      turn: turn && ids.includes(turn.id) ? turn.id : null,
      order: this.encounter?.combatants.map(c => c.id).filter(id => ids.includes(id)) ?? [],
      fighters,
      resources: turn && (gm || turn.id === memberId) ? {
        movement: turn.resources.movement, action: turn.resources.action, bonus: turn.resources.bonus, slots: this.slotsLeft(turn.id), reaction: turn.resources.reaction, attacks: this.now().swings,
      } : null,
      log: this.log.flatMap(e => (gm ? e.gm : e.player) ?? []),
      ...(this.toll ? { toll: this.toll } : {}),
    };
  }
}
