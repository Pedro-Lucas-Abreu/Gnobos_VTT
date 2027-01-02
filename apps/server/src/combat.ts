import { footprint, reach } from "../../../packages/world/src/hex.ts";
import { attacksPerAction, buildOf } from "../../../packages/rules/src/progression/derive.ts";
import { availableSlotPools, emptySlotPools, firstAvailableSlot, spendSlot } from "../../../packages/rules/src/spell-slots.ts";
import { castingSourcesFor, freeSpellGrants, resolveCastingSource, migrateFreeUseKey } from "../../../packages/rules/src/progression/casting-sources.ts";
import { featIsOwned, hasWarCaster } from "../../../packages/rules/src/progression/feat-mechanics.ts";
import { WEAPON_NAMES } from "../../../packages/rules/src/progression/gear-pt.ts";
import { CATALOG } from "../../../packages/rules/src/progression/catalog.ts";
import { attackEffects, togglesOf, heavyWeaponDamageBonus, usesRangedWeapon } from "../../../packages/rules/src/effects.ts";
import { ABILITY_NAMES, CONDITION_INFO, saveMod, DAMAGE_TYPE_NAMES, type AbilityId, type MapCast, type Sheet, type SpellAbility, type SpellEffect } from "@gnobos/protocol";
import { inBounds } from "@gnobos/world/terrain";
import { clearSpellAim, clearMultiTargetAim, multiTargetSpell, directional, mapSpellCells, sameCell, spellDamageDice, type MultiTargetSpell, type ConditionRule } from "../../../packages/rules/src/combat/map-spells.ts";
import { monsterMagicStats, npcMagic } from "./npc-magic.ts";
import { randomBytes } from "node:crypto";
import { type CombatImpact, type StrikeStyle, type Secret, attackMode, autoCritical, exhaustionPenalty, MAX_EXHAUSTION, failsDexSave, resistsAll, slowsDexSave, COMBAT_SPELLS, proficiencyBonus, spellDice, spellSlots, spellsFor, spellModifier, type Build, type CombatCondition, type CombatOp, type CombatSpell, type CombatViewV1, type Blast, type DeathToll, type DeathTrack, type DamageKind, type FighterViewV1, type Reaction, type StatBlock, type SlotChoice, type SlotPools, type SpellCastChoice } from "@gnobos/protocol";
import { lineOfSight } from "@gnobos/world/maps/lighting";
import { canWalk, type Cell, type Grid } from "@gnobos/world/terrain";
import {
  DAMAGE_TYPES, addCondition, active, applyDamage, createCombatant, dash, heal, nextTurn, replaceCombatant, spend, spendMovement,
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
  npcs: Npc[]; encounter: Encounter | null; log: Entry[]; used?: [string, number][]; slotSpent?: [string, SlotPools][]; builds?: [string, Build][]; secrets?: [string, Secret[]][];
  exhaustion?: [string, number][];
  /** Switched-on effects and uses spent since the last rest. */
  active?: [string, string[]][]; spent?: [string, number][];
  turnState?: TurnState; legendary?: [string, number][];
  spells?: ActiveMapSpell[];
  breathSpent?: string[];
  death?: [string, DeathTrack][]; debt?: [string, number][];
};
/** The last blow a fighter took, which a reaction may still soften. */
type Blow = { lost: number; total: number | null; critical: boolean; missile: boolean };
/** What lasts until a turn ends or begins. */
type TurnState = {
  /** Attacks left from an action already spent, and once-per-turn marks, for the active fighter. */
  turn: string; swings: number; surged: boolean; surgeLeft?:boolean; cast: boolean;
  savageUsed?: string[]; slotUsers?: string[]; shielded: string[]; blows: [string, Blow][]; broken?: [string, ActiveMapSpell[]][];
};
const freshTurn = (): TurnState => ({ turn: "", swings: 0, surged: false, surgeLeft:false, cast: false, savageUsed: [], slotUsers: [], shielded: [], blows: [] });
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
  impact?: (impact: CombatImpact, audience?: {gmOnly?: boolean; sequence?: number}) => void;
  /** Draws a spell for whoever can see both ends of it. */
  effect?: (spell: CombatSpell, caster: string, from: Cell, to: Cell) => void;
  mapEffect?: (effect: SpellEffect, originalCaster?: Cell, publicSequence?:number) => void;
};
type ActiveMapSpell = {
  caster: string;
  name: string;
  concentration: boolean;
  /** Hex and Hunter's Mark: whom the caster's attacks hurt more. */
  mark?: { target: string; type: DamageKind; ability?: AbilityId };
  expires: number;
  targets: string[];
  dc: number;
  save: SpellAbility;
  rule?: ConditionRule;
  ref?: string;
  persistentArea?: boolean;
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
  /** Level 1 spell slots spent since the last rest. */
  private used = new Map<string, number>();
  private slotSpent = new Map<string, SlotPools>();
  private names = new Map<string, string>();
  private builds = new Map<string, Build>();
  /** Per foe, what players are not told. */
  private secrets = new Map<string, Secret[]>();
  private tired = new Map<string, number>();
  private on = new Map<string, string[]>();
  private spent = new Map<string, number>();
  /** Legendary Resistances used by each foe. */
  private resisted = new Map<string, number>();
  /** Death saves of characters at 0 hit points, and who has already rolled this turn. */
  private death = new Map<string, DeathTrack>();
  private rolledDeath = "";
  /** Table rule: characters have negative hit points. This is how far below 0 each one is. */
  private debt = new Map<string, number>();
  private toll?: { n: number; kind: DeathToll };
  private state = freshTurn();
  private activeSpells: ActiveMapSpell[] = [];
  private breathSpent = new Set<string>();
  private host: CombatHost;

  constructor(host: CombatHost, saved?: CombatSnapshot) {
    this.host = host;
    if (!saved) return;
    this.stats = new Map(saved.stats); this.hp = new Map(saved.hp); this.conditions = new Map(saved.conditions);
    this.npcs = new Map(saved.npcs.map(n => [n.id, n])); this.encounter = saved.encounter; this.log = saved.log; this.slotSpent = new Map(saved.slotSpent ?? []);
    // Tables saved with leveled slot counts kept a list; only its level 1 count carries over.
    this.used = new Map((saved.used ?? []).map(([id, n]) => [id, Array.isArray(n) ? n[0] ?? 0 : n])); this.builds = new Map(saved.builds ?? []); this.secrets = new Map(saved.secrets ?? []); this.tired = new Map(saved.exhaustion ?? []); this.on = new Map(saved.active ?? []); this.spent = new Map();
    for(const [key,count] of saved.spent??[]){
      const sep=key.indexOf(":"),migrated=sep<0?key:key.slice(0,sep+1)+migrateFreeUseKey(key.slice(sep+1));
      this.spent.set(migrated,(this.spent.get(migrated)??0)+count);
    }
    this.state = saved.turnState ?? freshTurn(); this.resisted = new Map(saved.legendary ?? []);
    this.activeSpells = saved.spells ?? [];
    this.breathSpent = new Set(saved.breathSpent ?? []);
    this.death = new Map(saved.death ?? []); this.debt = new Map(saved.debt ?? []);
  }
  snapshot(): CombatSnapshot {
    return { death: [...this.death], debt: [...this.debt], stats: [...this.stats], hp: [...this.hp], conditions: [...this.conditions], npcs: [...this.npcs.values()], encounter: this.encounter, log: this.log, used: [...this.used], slotSpent: [...this.slotSpent], builds: [...this.builds], secrets: [...this.secrets], exhaustion: [...this.tired], active: [...this.on], spent: [...this.spent], turnState: this.state, legendary: [...this.resisted], spells: this.activeSpells, breathSpent: [...this.breathSpent] };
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
    if (fresh) { this.used.delete(id); this.slotSpent.delete(id); this.clearLimitedUses(id); }
  }
  hasStats(id: string) { return this.stats.has(id); }
  private drop(id: string) {
    this.removeSpells(spell => spell.caster === id);
    this.releaseTarget(id, () => true);
    this.breathSpent.delete(id);
    this.npcs.delete(id); this.stats.delete(id); this.hp.delete(id); this.conditions.delete(id); this.used.delete(id); this.slotSpent.delete(id); this.builds.delete(id); this.secrets.delete(id); this.tired.delete(id); this.on.delete(id); this.clearLimitedUses(id); this.resisted.delete(id); this.death.delete(id); this.debt.delete(id); this.unguard(id);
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
    this.beginTurn();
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
  step(memberId: string, destination?: Cell): boolean {
    if (!this.encounter) return true;
    if (this.activeSpells.some(s => s.targets.includes(memberId) && s.rule?.endsOnDamage)) return false;
    const from = this.position(memberId), grid = this.host.grid();
    if (from && destination && this.activeSpells.some(s => {
      if (!s.rule?.kinds.includes("frightened") || !s.targets.includes(memberId)) return false;
      const source = this.position(s.caster);
      return source && lineOfSight(grid,from,source) && reach(grid.hex,destination,source) < reach(grid.hex,from,source);
    })) return false;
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
    if (this.state.turn !== turn) this.state = { ...this.state, turn, swings: 0, surged: false, surgeLeft:false, cast: false, savageUsed: [], slotUsers: [] };
    return this.state;
  }
  private beginTurn() {
    const id = active(this.encounter!).id;
    this.unguard(id);
    if (this.hpOf(id) > 0 && this.breathSpent.has(id) && rollExpression("1d6").total >= 5) {
      this.breathSpent.delete(id);
      this.record(`${this.nameOf(id)} recuperou o sopro.`, this.hidden(id) ? null : undefined);
    }
  }
  private advance() {
    const id = active(this.encounter!).id, round = this.encounter!.round;
    this.removeSpells(s => s.caster === id && round >= s.expires);
    const target = this.position(id);
    if (target && this.hpOf(id) > 0) this.releaseTarget(id, s => {
      const repeat = s.rule?.repeat;
      if (!repeat) return false;
      const source = this.position(s.caster);
      if (repeat === "out-of-sight" && source && lineOfSight(this.host.grid(),target,source)) return false;
      const passed = this.passesSpellSave(id,s.save,s.dc);
      if (passed) this.record(`${this.nameOf(id)} se livrou de ${s.name}.`, this.hidden(id) || this.hidden(s.caster) || !this.open(id) ? null : undefined);
      return passed;
    });
    this.encounter = nextTurn(this.encounter!);
    this.beginTurn();
  }
  private attacksOf(id: string) {
    const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id), build = this.builds.get(id);
    const own = sheet?.classId ? attacksPerAction(sheet) : build ? attacksPerAction(build as unknown as Sheet) : 1;
    return Math.max(own, this.statsOf(id).attacks ?? 1);
  }
  private canAct(id: string) {
    const held = this.conditionsOf(id);
    return this.hpOf(id) > 0 && !held.some(k => ["incapacitated", "unconscious", "paralyzed", "stunned", "petrified"].includes(k));
  }
  /**
   * Damage after the target's defences, which are read at the moment of the blow.
   * Returns what got through.
   */
  private harm(id: string, type: DamageKind, amount: number, ignoreResistance = false, critical = false): number {
    const before = this.hpOf(id), { dealt, over } = this.hurt(id, type, amount, ignoreResistance);
    this.wound(id, over, before, critical);
    this.afterDamage(id, dealt);
    return dealt;
  }
  private hurt(id: string, type: DamageKind, amount: number, ignoreResistance: boolean): { dealt: number; over: number } {
    const stats = this.statsOf(id), held = this.conditionsOf(id);
    const resist = resistsAll(held) ? [...DAMAGE_TYPES] : [...new Set([...stats.resist ?? [], ...this.effects(id).resist])];
    let dealt = 0, over = 0;
    this.update(id, c => {
      const result = applyDamage({ ...c, resistance: ignoreResistance ? resist.filter(t => t !== type) : resist, immunity: [...stats.immune ?? []], vulnerability: [...stats.vulnerable ?? []] }, [{ type, amount }]);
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
      this.endConcentration(id);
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
  private clearLimitedUses(id: string) {
    for(const key of this.spent.keys())if(key.startsWith(id+":"))this.spent.delete(key);
    this.on.delete(id);
  }
  conditionsOf(id: string): readonly CombatCondition[] {
    const manual = this.conditions.get(id) ?? [];
    return [...new Set([...manual, ...this.activeSpells.flatMap(s => s.targets.includes(id) ? s.rule?.kinds ?? [] : [])])];
  }
  private freeSpells(id:string) {
    const sheet=this.npcs.has(id)?undefined:this.host.sheetOf?.(id);
    return sheet?freeSpellGrants(sheet).map(g=>{
      const remaining=Math.max(0,g.uses-(this.spent.get(this.usesKey(id,g.key))??0));
      return {key:g.key,spellId:g.spellId,label:g.label,recovery:g.recovery,available:g.recovery==="at-will"||remaining>0,...(g.recovery==="at-will"?{}:{remaining,maxUses:g.uses})};
    }):[];
  }
  private canUseFreeSpell(id:string,key:string,spellId:string) { return this.freeSpells(id).some(g=>g.key===key&&g.spellId===spellId&&g.available); }
  useFreeSpell(id:string,key:string,spellId:string):boolean {
    const grant=this.freeSpells(id).find(g=>g.key===key&&g.spellId===spellId&&g.available);
    if(!grant)return false;
    if(grant.recovery!=="at-will"){const spentKey=this.usesKey(id,key);this.spent.set(spentKey,(this.spent.get(spentKey)??0)+1);}
    return true;
  }

  private odds(actorId: string, targetId: string) {
    const from = this.position(actorId)!, adjacent = this.between(actorId, targetId, 1).distance <= 1;
    const held = this.conditionsOf(targetId);
    const attacker = this.conditionsOf(actorId).filter(k => k !== "frightened" || this.conditions.get(actorId)?.includes(k) ||
      this.activeSpells.some(s => s.targets.includes(actorId) && s.rule?.kinds.includes(k) &&
        this.position(s.caster) && lineOfSight(this.host.grid(),from,this.position(s.caster)!)));
    return { mode: attackMode(attacker, held, adjacent), adjacent, held };
  }
  /** Saying "with advantage" would give away a condition the master is hiding. */
  private open(...ids: string[]) { return ids.every(id => !this.secrets.get(id)?.includes("conditions")); }

  private combatant(id: string, initiative: number): Combatant {
    const stats = this.statsOf(id);
    let c = createCombatant({ id, name: this.nameOf(id).slice(0, 120), initiative, maxHp: stats.hpMax, hp: Math.min(stats.hpMax, this.hpOf(id)), speed: this.speedOf(id) });
    for (const kind of this.conditionsOf(id)) c = addCondition(c, { id: kind, kind, source: "mesa" });
    return c;
  }
  private start() {
    const ids = [...this.host.heroes().map(h => h.id), ...this.npcs.keys()];
    if (this.encounter || !ids.length) return false;
    const rolled = ids.map(id => {
      const total = Math.max(-100, Math.min(100, rollExpression("1d20", this.activeSpells.some(x => x.mark?.target === id && x.mark.ability === "dex") ? "disadvantage" : "normal").total + this.statsOf(id).initiative - this.penalty(id)));
      return { id, total };
    }).sort((a, b) => b.total - a.total);
    this.encounter = { schemaVersion: 1, round: 1, turn: 0, combatants: rolled.map(r => this.combatant(r.id, r.total)) };
    this.state = freshTurn();
    this.beginTurn();
    this.record("Combate iniciado.");
    this.skipIdle();
    return true;
  }
  private end() {
    if (!this.encounter) return false;
    for (const c of this.encounter.combatants) this.hp.set(c.id, c.hp);
    this.removeSpells(() => true);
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
  private usesBow(id: string) { const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id); return !!sheet && usesRangedWeapon(sheet); }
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
    // Healing does not bring back someone who died of exhaustion.
    if (this.exhaustion(id) >= MAX_EXHAUSTION) this.kill(id);
  }

  /** The extra die of Hex or Hunter's Mark on an attack that hits the marked creature. */
  private marked(actorId: string, targetId: string, critical: boolean): { dealt: number; note: string } {
    const held = this.activeSpells.find(x => x.caster === actorId && x.mark?.target === targetId);
    if (!held?.mark) return { dealt: 0, note: "" };
    const type = held.mark.type, rolled = rollExpression(`${critical ? 2 : 1}d6`).total;
    const dealt = this.harm(targetId, type, rolled);
    return { dealt, note: `, +${dealt} de ${held.name}${this.reduced(targetId, type, rolled, dealt)}` };
  }

  private kill(id: string) {
    this.hp.set(id, 0);
    this.endConcentration(id);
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

  private strikeStyle(id: string, distance: number, type: DamageKind): StrikeStyle {
    const name = !this.npcs.has(id) && this.host.sheetOf?.(id)?.attacks[0]?.name;
    const weapon = name ? CATALOG.weapons.find(w => WEAPON_NAMES[w.id] === name) : undefined;
    if (weapon?.ranged || distance > 2 ||
        (!weapon && this.statsOf(id).range > 2) ||
        (weapon?.properties.includes("thrown") && distance > 1)) return "projectile";
    if (type === "piercing") return "thrust";
    if (type === "bludgeoning" || name === "Ataque desarmado") return "blunt";
    return "slash";
  }

  private attack(actorId: string, targetId: string, reaction = false): string | undefined {
    const encounter = this.encounter;
    if (!encounter) return "Não há combate.";
    const from = this.position(actorId), to = this.position(targetId), stats = this.statsOf(actorId);
    // One message for unknown and unseen targets, so ids cannot be probed.
    if (actorId === targetId || !from || !to || (this.npcs.has(targetId) && this.hidden(targetId) && !this.npcs.has(actorId))) return "Alvo indisponível.";
    if (!this.between(actorId, targetId, stats.range).clear) return "Alvo fora de alcance.";
    if (this.cannotHarm(actorId,targetId)) return "Enfeitiçado não pode atacar quem o enfeitiçou.";
    const turn = this.now();
    if (!reaction && turn.swings > 0 && this.canAct(actorId)) turn.swings--;
    else {
      try { this.encounter = spend(encounter, actorId, reaction ? "reaction" : "action"); }
      catch { return reaction ? "Sem reação disponível." : "Você não pode atacar agora."; }
      if (!reaction) {turn.swings = this.attacksOf(actorId) - 1; if(turn.surgeLeft)turn.surgeLeft=false;}
    }
    const { mode, adjacent, held } = this.odds(actorId, targetId);
    const mine = this.effects(actorId);
    const die = rollExpression("1d20", mode).total, total = die + stats.attack + mine.attack - this.penalty(actorId);
    const hit = die === 20 || (die !== 1 && total >= this.acOf(targetId)), critical = hit && (die === 20 || autoCritical(held, adjacent));
    const type = mine.damageType ?? stats.damageType ?? "slashing";
    let outcome = "errou", dealt = 0;
    if (hit) {
      const [, count, rest] = /^(\d+)(d.*)$/.exec(stats.damage)!;
      const type = mine.damageType ?? stats.damageType ?? "slashing";
      const expression = `${Number(count) * (critical ? 2 : 1)}${rest}`;
      const roll = rollExpression(expression);
      const damageTotal = (r: typeof roll) => r.total + r.dice.reduce((sum, d) => sum + d.kept.reduce((more, i) => more + Math.max(0, mine.minDie - d.values[i]!), 0), 0);
      let damage = damageTotal(roll);
      if (mine.savageAttacker && !(turn.savageUsed ?? []).includes(actorId)) {
        damage = Math.max(damage, damageTotal(rollExpression(expression)));
        turn.savageUsed = [...turn.savageUsed ?? [], actorId];
      }
      const heavyBonus = this.npcs.has(actorId) ? 0 : heavyWeaponDamageBonus(this.host.sheetOf?.(actorId), !reaction && this.active() === actorId);
      const rolled = Math.max(0, damage + mine.damage + heavyBonus + (die === 20 ? mine.naturalTwentyDamage : 0));
      const effects = [...mine.offence, ...(heavyBonus ? ["Mestre de Armas Grandes"] : [])];
      const before = this.tally(targetId);
      const amount = this.harm(targetId, type, rolled, mine.ignoreResistance.includes(type), critical), extra = this.marked(actorId, targetId, critical);
      this.blow(targetId, { lost: before - this.tally(targetId), total, critical, missile: false });
      dealt = amount + extra.dealt;
      outcome = `${critical ? "acerto crítico" : "acertou"}, ${amount} de dano${effects.length ? ` (${effects.join(", ")})` : ""}${this.reduced(targetId, type, rolled, amount)}${extra.note}${this.hpOf(targetId) === 0 ? " e derrubou" : ""}`;
    }
    const a = this.nameOf(actorId), t = this.nameOf(targetId);
    const unseen = (id: string, name: string) => this.hidden(id) ? "Um inimigo oculto" : name;
    const verb = reaction ? "reagiu atacando" : "atacou";
    this.record(`${a} ${verb} ${t} (${total}${NOTE[mode]}): ${outcome}.`,
      this.hidden(actorId) && this.npcs.has(targetId) ? null : `${unseen(actorId, a)} ${verb} ${unseen(targetId, t)}${this.open(actorId, targetId) ? NOTE[mode] : ""}: ${outcome}.`);
    const distance = this.between(actorId, targetId, 1).distance;
    const style = this.strikeStyle(actorId, distance, type);
    this.host.impact?.({
      x: to.x, y: to.y, kind: hit ? "damage" : "miss", amount: dealt, critical,
      // A shot: a bow in hand, or a blow from further than any arm or polearm reaches.
      weapon: distance > 1 && (this.usesBow(actorId) || distance > 2) ? "arrow" : type === "piercing" || type === "bludgeoning" ? type : "slashing",
      strike: { from: { x: from.x, y: from.y }, style },
    });
  }

  private cast(actorId: string, spellId: string, targetId: string, reaction = false, choice:SpellCastChoice={}): string | undefined {
    const spell = COMBAT_SPELLS.find(s => s.id === spellId)!, encounter = this.encounter;
    if (!encounter) return "Não há combate.";
    const from = this.position(actorId), to = this.position(targetId), stats = this.statsOf(actorId);
    const healing = spell.kind === "heal", build = this.buildFor(actorId);
    const sheet=this.host.sheetOf?.(actorId);
    if (!spellsFor(build).includes(spell)) return "Essa magia não está disponível na sua classe ou preparada na sua ficha.";
    if (healing && this.death.get(targetId)?.dead) return "Cura comum não traz os mortos de volta.";
    if (!from || !to || (!healing && actorId === targetId) || (this.hidden(targetId) && !this.npcs.has(actorId))) return "Alvo indisponível.";
    if (!this.between(actorId, targetId, spell.range).clear) return "Alvo fora de alcance.";
    if (!healing && this.cannotHarm(actorId,targetId)) return "Enfeitiçado não pode atacar quem o enfeitiçou.";
    if(!spell.slot&&(choice.slot||choice.freeUse))return "Truques não gastam espaços ou usos gratuitos.";
    const free = spell.slot && !choice.slot ? choice.freeUse ?? (!choice.sourceId ? this.freeSpells(actorId).find(g=>g.spellId===spellId&&g.available)?.key : undefined) : undefined;
    const source=sheet?resolveCastingSource(sheet,spellId,choice.sourceId,free):undefined;
    if((choice.sourceId||free)&&!source)return "Origem de conjuração inválida para essa magia.";
    if(free&&!this.canUseFreeSpell(actorId,free,spellId))return "Uso gratuito indisponível.";
    const slot = spell.slot && !free ? choice.slot ?? this.chooseSlot(actorId, 1) : undefined;
    if (spell.slot && !free && (!slot || !this.canUseSlot(actorId,slot,1))) return "Sem espaços de magia compatíveis ou já foi gasto um neste turno.";
    // The selected class/feat owns the ability, not the client's numbers.
    const chosenBuild=build&&source?{...build,spellcasting:{...build.spellcasting,[spellId]:source.modifier}}:build;
    const magic = chosenBuild ? proficiencyBonus(chosenBuild.level) + spellModifier(spell, chosenBuild) : stats.attack;
    const dice = spellDice(spell, chosenBuild, slot?.level ?? 1);
    const turn = this.now(), acting = !reaction && !spell.bonus;
    // The additional Action Surge action cannot be a Magic action (2024).
    if (acting && turn.surged && (turn.surgeLeft??true) && active(encounter).resources.action<2) return "O Surto de Ação não permite conjurar com a ação adicional.";
    try { this.encounter = spend(encounter, actorId, reaction ? "reaction" : spell.bonus ? "bonus" : "action"); }
    catch { return reaction ? "Sem reação disponível." : "Você não pode conjurar agora."; }
    if (acting) turn.cast = true;
    const usedSlot=slot?this.useSlot(actorId,slot,1):undefined;
    if(free)this.useFreeSpell(actorId,free,spellId);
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
    if(free)outcome += " · conjuração sem espaço";
    if(usedSlot==="retained")outcome += " · espaço preservado pela Dádiva da Recordação de Magia";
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
  private buildFor(id: string): Build | undefined {
    const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id);
    return sheet?.hero ? buildOf(sheet) : this.builds.get(id);
  }
  availableSlots(id: string): SlotPools | undefined {
    const max = this.buildFor(id)?.slotPools;
    return max ? availableSlotPools(max, this.slotSpent.get(id) ?? emptySlotPools(), this.used.get(id) ?? 0) : undefined;
  }
  private slotsLeft(id: string) {
    const pools = this.availableSlots(id);
    return pools ? [...pools.normal, ...pools.pact].reduce((sum, n) => sum+n, 0) : Math.max(0, spellSlots(this.buildFor(id)) - (this.used.get(id) ?? 0));
  }
  private chooseSlot(id: string, min: number): SlotChoice | undefined {
    const pools = this.availableSlots(id);
    return pools ? firstAvailableSlot(pools, min) : min === 1 && this.slotsLeft(id) > 0 ? { pool:"normal", level:1 } : undefined;
  }
  private slotUsedThisTurn(id:string):boolean {
    return !!this.encounter && !!this.host.sheetOf?.(id)?.hero && !!this.now().slotUsers?.includes(id);
  }
  private canUseSlot(id:string,choice:SlotChoice,min:number):boolean {
    if(this.slotUsedThisTurn(id))return false;
    const pools=this.availableSlots(id);
    return pools?!!spendSlot(pools,this.slotSpent.get(id)??emptySlotPools(),choice,min):
      choice.pool==="normal"&&choice.level===1&&min<=1&&this.slotsLeft(id)>0;
  }
  /** Explicit selection is validated against the same ledger used by automatic combat. */
  useSlot(id: string, choice: SlotChoice, min: number): "spent"|"retained"|undefined {
    if(!this.canUseSlot(id,choice,min))return;
    const pools = this.availableSlots(id), sheet=this.host.sheetOf?.(id);
    if(sheet&&featIsOwned(sheet,"boon-of-spell-recall")&&choice.level<=4){
      const rolled=rollExpression("1d4").total;
      this.record(`${this.nameOf(id)}: Dádiva da Recordação de Magia (d4: ${rolled}, círculo ${choice.level}).`,this.hidden(id)?null:undefined);
      if(rolled===choice.level)return "retained";
    }
    if (!pools) this.used.set(id,(this.used.get(id)??0)+1);
    else this.slotSpent.set(id,spendSlot(pools,this.slotSpent.get(id)??emptySlotPools(),choice,min)!);
    if(this.encounter&&sheet?.hero)this.now().slotUsers=[...this.now().slotUsers??[],id];
    return "spent";
  }
  private canShield(id: string) { const build = this.buildFor(id); return build?.spellcasting ? Object.hasOwn(build.spellcasting, "shield") : ["sorcerer", "wizard"].includes(build?.classId ?? ""); }
  private canDodge(id: string) { const build = this.buildFor(id); return (build?.classLevels?.rogue ?? (build?.classId === "rogue" ? build.level : 0)) >= 5; }

  private react(command: Reaction): string | undefined {
    const id = command.id;
    if (!this.encounter?.combatants.some(c => c.id === id)) return "Reações só valem durante o combate.";
    if (command.kind === "attack") return this.attack(id, command.target, true);
    if (command.kind === "cast") return this.cast(id, command.spell, command.target, true,command);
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
    const shieldChoice:SpellCastChoice=command.kind==="shield"?command:{};
    const free=command.kind==="shield"&&!shieldChoice.slot?shieldChoice.freeUse??(!shieldChoice.sourceId?this.freeSpells(id).find(g=>g.spellId==="shield"&&g.available)?.key:undefined):undefined;
    if(command.kind==="shield"&&(shieldChoice.sourceId||free)){
      const sheet=this.host.sheetOf?.(id);
      if(!sheet||!resolveCastingSource(sheet,"shield",shieldChoice.sourceId,free))return "Origem de Escudo inválida.";
    }
    if(free&&!this.canUseFreeSpell(id,free,"shield"))return "Uso gratuito indisponível.";
    const chosenSlot = slot&&!free ? shieldChoice.slot??this.chooseSlot(id, 1) : undefined;
    if (slot&&!free&&(!chosenSlot||!this.canUseSlot(id,chosenSlot,1))) return "Sem espaços de magia compatíveis ou já foi gasto um neste turno.";
    const kept = this.encounter, hp = this.hp.get(id), owed = this.debt.get(id);
    if (back) this.update(id, c => heal(c, back));
    try { this.encounter = spend(this.encounter!, id, "reaction"); }
    catch {
      this.encounter = kept;
      if (hp === undefined) this.hp.delete(id); else this.hp.set(id, hp);
      if (owed !== undefined) this.debt.set(id, owed);
      return "Sem reação disponível.";
    }
    if (chosenSlot&&this.useSlot(id,chosenSlot,1)==="retained")done+=" · espaço preservado";
    if(free){this.useFreeSpell(id,free,"shield");done+=" · conjuração sem espaço";}
    if (command.kind === "shield") this.state.shielded = [...this.state.shielded, id];
    if (back) this.state.blows = this.state.blows.filter(([who]) => who !== id);
    const lost = command.kind === "shield" && back ? this.state.broken?.find(([who]) => who === id)?.[1] : undefined;
    // A blow that never landed cannot have broken concentration.
    if (lost && !this.activeSpells.some(s => s.caster === id && s.concentration)) {
      this.activeSpells = [...this.activeSpells, ...lost];
      for (const target of new Set(lost.flatMap(s => s.targets))) this.syncConditions(target);
      this.record(`${this.nameOf(id)} manteve a concentração em ${lost[0]!.name}.`, this.hidden(id) || !this.open(id) ? null : undefined);
    }
    const name = this.nameOf(id);
    this.record(`${name} ${done}.`, this.hidden(id) ? null : `${name} ${done}.`);
  }

  private saveBonus(id: string, ability: AbilityId) {
    const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id);
    if (sheet) return saveMod(sheet, ability);
    const stats = this.statsOf(id);
    // Without ability scores, the initiative bonus stands in for Dexterity.
    return stats.saves?.[ability] ?? (ability === "dex" ? stats.initiative : 0);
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
      case "cast": return mine ? this.cast(turn!, command.spell, command.target,false,command) : "Aguarde o seu turno.";
      case "death:save": return this.deathSave(actor, command.id);
      case "spell:resolve":
        return command.id === actor.id && !this.npcs.has(command.id) ? this.castOnMap(command) : "Origem de conjuração indisponível.";
      case "concentration:end":
        if (!actor.gm && command.id !== actor.id) return "Só o mestre pode encerrar a concentração de outra criatura.";
        return this.endConcentration(command.id) ? undefined : "Não há concentração ativa.";
      case "react": return actor.gm || command.id === actor.id ? this.react(command) : "Só o mestre faz isso por outra pessoa.";
      case "next":
        // Without the master, anyone may pass a foe's turn so the fight is not stuck.
        if (!mine && !(turn && this.npcs.has(turn) && this.host.masterAway?.())) return "Aguarde o seu turno.";
        this.advance(); this.skipIdle();
        return;
      case "dash":
        if (!mine) return "Aguarde o seu turno.";
        try { this.encounter = dash(this.encounter!, turn!); this.now().surgeLeft=false; } catch { return "Ação indisponível."; }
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
          marks.surged = true; marks.surgeLeft=true;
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
        const { saves, conditionImmune, creatureType, spellDc } = this.statsOf(id);
        const guarded = { ...command.stats, saves, conditionImmune, creatureType, spellDc };
        this.stats.set(id, actor.gm ? command.stats : Object.fromEntries(
          Object.entries(guarded).filter(([,value]) => value !== undefined),
        ) as StatBlock);
        // Class and level follow the sheet's rules: players only outside combat.
        const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id);
        if (sheet?.hero) { const derived = buildOf(sheet); if (derived) this.builds.set(id, derived); }
        else if (command.build) this.builds.set(id, command.build); else if (command.build === null) this.builds.delete(id);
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
      case "npc:cast":
        return this.npcs.has(command.id) ? this.castOnMap(command) : "Monstro indisponível para conjurar.";
      case "spell:bind": return this.bindCondition(command);
      case "spell:wake":
        if (!this.releaseTarget(command.id,s => !!s.rule?.endsOnDamage)) return "O alvo não está sob Padrão Hipnótico.";
        return;
      case "start": return this.start() ? undefined : "Não há quem lutar.";
      case "end": this.end(); return;
      case "short-rest":
        if (this.encounter) return "Encerre o combate antes de descansar.";
        // Pact Magic recharges independently, unlike ordinary Spellcasting.
        for (const id of new Set([...this.slotSpent.keys(), ...this.used.keys()])) {
          const max = this.buildFor(id)?.slotPools;
          if (!max) continue;
          const spent = this.slotSpent.get(id) ?? emptySlotPools();
          this.slotSpent.set(id, { ...spent, pact: [] });
          // Legacy pooled spending was assigned normal first.
          this.used.set(id, Math.min(this.used.get(id) ?? 0, max.normal.reduce((sum, n) => sum + n, 0)));
        }
        // Consistent with Pact slots, the campaign rest also covers saved members
        // who are temporarily disconnected.
        for(const id of new Set([...this.host.heroes().map(h=>h.id),...Array.from(this.spent.keys(),key=>key.split(":",1)[0]!) ]))
          for(const grant of this.freeSpells(id))if(grant.recovery==="short")this.spent.delete(this.usesKey(id,grant.key));
        this.record("Descanso curto: espaços de Pacto e Magias Assinatura recuperados. Outros recursos e Dados de Vida são resolvidos pelo mestre.");
        return;
      case "rest":
        if (this.encounter) return "Encerre o combate antes de descansar.";
        this.used.clear();
        this.slotSpent.clear();
        this.resisted.clear();
        this.breathSpent.clear();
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
          this.afterDamage(command.id,-command.delta);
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
        if (!command.on) this.releaseTarget(command.id, spell => !!spell.rule?.kinds.includes(command.kind));
        this.syncConditions(command.id);
        if (!this.canAct(command.id)) this.endConcentration(command.id);
      }
    }
  }
  /** Whether every cell a creature of this size would cover is open ground. */
  private free(anchor: Cell, size = 1, except?: string) {
    const grid = this.host.grid();
    return footprint(grid.hex, anchor, size).every(cell =>
      canWalk(grid, cell) && !this.standing(cell, except) && !this.host.heroes().some(h => h.x === cell.x && h.y === cell.y));
  }

  private creatureType(id:string) {
    const npc = this.npcs.get(id);
    return this.statsOf(id).creatureType ?? (npc ? monsterMagicStats(npc.art)?.creatureType : "humanoid");
  }

  private immuneConditions(id:string) {
    return this.statsOf(id).conditionImmune ?? monsterMagicStats(this.npcs.get(id)?.art)?.conditionImmune ?? [];
  }

  /** The GM determines eligibility for a bespoke effect, the server owns its save and lifetime. */
  private bindCondition(command: Extract<CombatOp,{op:"spell:bind"}>) {
    const {id, kind, save} = command;
    const source = this.activeSpells.find(s => s.concentration && s.ref === command.ref);
    if (!source || !this.encounter) return "Esta concentração já terminou.";
    if (!this.encounter.combatants.some(c=>c.id===id && c.hp>0)) return "Alvo indisponível.";
    if (this.immuneConditions(id).includes(kind)) return "O alvo é imune a essa condição.";
    if (this.activeSpells.some(s=>s.caster===source.caster && s.concentration && s.targets.includes(id) && s.rule?.kinds.includes(kind)))
      return "Esta condição já está vinculada à magia.";
    const passed = save && this.passesSpellSave(id,save,source.dc);
    const detail = passed ? "passou na resistência" : "recebeu a condição " + CONDITION_INFO[kind][0];
    this.record(`${this.nameOf(id)} ${detail} · ${source.name}.`, this.hidden(id) || this.hidden(source.caster) || !this.open(id) ? null : undefined);
    if (passed) return;
    this.activeSpells.push({...source, ref:undefined, targets:[id],
      rule:{kinds:[kind],turns:source.expires-this.encounter.round}});
    this.syncConditions(id);
    if (!this.canAct(id)) this.endConcentration(id);
  }

  private syncConditions(id: string) {
    const found = this.encounter?.combatants.find(c => c.id === id);
    if (!found) return;
    let next = { ...found, conditions: [] } as Combatant;
    for (const kind of this.conditionsOf(id)) next = addCondition(next, { id: kind, kind, source: "mesa" });
    this.encounter = replaceCombatant(this.encounter!, next);
  }

  private removeSpells(match: (spell: ActiveMapSpell) => boolean) {
    const changed = new Set<string>();
    this.activeSpells = this.activeSpells.filter(spell => {
      if (!match(spell)) return true;
      for (const id of spell.targets) changed.add(id);
      return false;
    });
    for (const id of changed) this.syncConditions(id);
  }

  private releaseTarget(id: string, match: (spell: ActiveMapSpell) => boolean): boolean {
    let removed = false;
    this.activeSpells = this.activeSpells.flatMap(spell => {
      if (!spell.targets.includes(id) || !match(spell)) return [spell];
      removed = true;
      const targets = spell.targets.filter(target => target !== id);
      return targets.length || spell.persistentArea ? [{...spell,targets}] : [];
    });
    if (removed) this.syncConditions(id);
    return removed;
  }

  private endConcentration(id: string): boolean {
    const held = this.activeSpells.find(s => s.caster === id && s.concentration);
    if (!held) return false;
    this.removeSpells(s => s.caster === id && s.concentration);
    this.record(`${this.nameOf(id)} encerrou a concentração em ${held.name}.`, this.hidden(id) || !this.open(id) ? null : undefined);
    return true;
  }

  private save(id: string, ability: SpellAbility, mode: "normal" | "advantage" | "disadvantage" = "normal") {
    const npc = this.npcs.get(id), sheet = !npc && this.host.sheetOf?.(id), stats = this.statsOf(id);
    const mod = sheet ? saveMod(sheet,ability)
      : stats.saves?.[ability] ?? monsterMagicStats(npc?.art)?.saves?.[ability] ?? (ability === "dex" ? stats.initiative : 0);
    return rollExpression("1d20",mode).total + mod - this.penalty(id);
  }

  private passesSpellSave(id: string, ability: SpellAbility, dc: number,
    mode: "normal" | "advantage" | "disadvantage" | "fail" = "normal") {
    const held = this.conditionsOf(id);
    if (mode !== "fail" && !((ability === "str" || ability === "dex") && failsDexSave(held))) {
      if (ability === "dex" && slowsDexSave(held)) mode = mode === "advantage" ? "normal" : "disadvantage";
      if (this.save(id,ability,mode) >= dc) return true;
    }
    const used = this.resisted.get(id) ?? 0;
    if (this.npcs.has(id) && used < (this.statsOf(id).legendary ?? 0)) {
      this.resisted.set(id, used + 1);
      this.record(`${this.nameOf(id)} usou Resistência Lendária.`, this.hidden(id) ? null : undefined);
      return true;
    }
    return false;
  }

  private afterDamage(id: string, dealt: number) {
    if (dealt <= 0) return;
    const held = this.activeSpells.filter(s => s.caster === id && s.concentration);
    this.judgeConcentration(id, dealt);
    // Kept until the turn passes, in case Shield turns the blow into a miss.
    if (held.length && !this.activeSpells.some(s => s.caster === id && s.concentration))
      this.state.broken = [...(this.state.broken ?? []).filter(([who]) => who !== id), [id, held]];
    this.releaseTarget(id, spell => !!spell.rule?.endsOnDamage ||
      !!spell.rule?.saveOnDamage && this.passesSpellSave(id,spell.save,spell.dc,spell.rule.saveOnDamage));
  }
  private judgeConcentration(id: string, dealt: number) {
    if (this.hpOf(id) === 0) this.endConcentration(id);
    else if (this.activeSpells.some(s => s.caster === id && s.concentration)) {
      const dc = Math.min(30, Math.max(10, Math.floor(dealt / 2)));
      const sheet = this.npcs.has(id) ? undefined : this.host.sheetOf?.(id);
      const mode = sheet && hasWarCaster(sheet) ? "advantage" : "normal";
      const total = this.save(id,"con",mode);
      const held = total >= dc;
      this.record(`${this.nameOf(id)} ${held?"manteve":"perdeu"} a concentração (${total} contra CD ${dc}).`, null);
      if (!held) this.endConcentration(id);
    }
  }

  private cannotHarm(actor: string, target: string) {
    return this.activeSpells.some(s => s.caster === target && s.targets.includes(actor) && s.rule?.kinds.includes("charmed"));
  }

  /** All targets are validated before the action and slot are spent. Each ray has
   * its own attack and damage roll; chain lightning uses one damage roll and
   * an independent saving throw per target. Selection is ordered and immutable
   * for the whole cast, so a target falling during the volley cannot invalidate it. */
  private resolveMultiTarget(
    id: string, origin: Cell, magic: NonNullable<ReturnType<typeof npcMagic>>,
    profile: MultiTargetSpell, targets: readonly {id:string; cell:Cell}[], level:number, dc:number, attackBonus:number,
  ) {
    const caster = this.nameOf(id), primary = targets[0]!.cell;
    const sharedDamage = profile.kind === "chain" ? rollExpression("10d8").total : 0;
    let publicSequence=0;
    for (let i=0;i<targets.length;i++) {
      const {id:targetId,cell:to} = targets[i]!;
      let dealt=0, critical=false, hit=false, result:string;
      if (profile.kind === "ray") {
        const {mode,adjacent,held} = this.odds(id,targetId);
        const die=rollExpression("1d20",mode).total, total=die+attackBonus-this.penalty(id);
        hit = die===20 || (die!==1 && total>=this.acOf(targetId));
        critical = hit && (die===20 || autoCritical(held,adjacent));
        if(hit) {
          const damage=rollExpression(critical?"4d6":"2d6").total, before=this.hpOf(targetId);
          dealt=this.harm(targetId,"fire",damage);
          this.blow(targetId,{lost:before-this.hpOf(targetId),total,critical,missile:false});
        }
        result = `em ${this.nameOf(targetId)} (${total}${NOTE[mode]}): ${hit ? `${critical ? "acerto crítico, " : ""}${dealt} de dano de Fogo` : "errou"}.`;
      } else {
        const passed=this.passesSpellSave(targetId,"dex",dc);
        const damage=passed?Math.floor(sharedDamage/2):sharedDamage;
        dealt=this.harm(targetId,"lightning",damage);
        hit=dealt>0;
        result = `em ${this.nameOf(targetId)}: ${passed?"passou":"falhou"} na resistência de Destreza; ${dealt} de dano Elétrico.`;
      }
      // Chain arcs always leave the primary, never the previous secondary.
      const from=profile.kind==="chain"&&i>0?primary:origin;
      const visible=this.host.seen(origin)&&this.host.seen(from)&&this.host.seen(to);
      const label=profile.kind==="ray"?"Raio":"Relâmpago";
      const secret=!visible||this.hidden(id)||this.hidden(targetId)||!this.open(id,targetId)||this.secrets.get(targetId)?.includes("health");
      this.record(`${label} ${i+1}/${targets.length} ${result}`,secret?null:`${label} ${result}`);
      // The GM receives all results. Players see only authorised segments, with no
      // ordinal gaps that would disclose an additional hidden target.
      const sequence=publicSequence;
      if(visible)publicSequence++;
      this.host.impact?.({x:to.x,y:to.y,kind:hit?"damage":"miss",amount:dealt,critical,sequence:i},
        {gmOnly:!visible||!!this.secrets.get(targetId)?.includes("health"),sequence});
      this.host.mapEffect?.({name:magic.name,level,color:magic.color,visual:profile.kind==="chain"?"beam":"projectile",
        x:to.x,y:to.y,from:{x:from.x,y:from.y},caster,sequence:i},origin,sequence);
    }
    this.record(`${caster} usou ${magic.name} (${targets.length} ${profile.kind==="ray"?"raios":"relâmpagos"}).`,this.hidden(id)?null:`${caster} usou ${magic.name}.`);
  }

  private castOnMap(command: MapCast): string | undefined {
    const npc = this.npcs.get(command.id);
    const id = command.id, origin = this.position(id);
    if (!origin || !this.canAct(id)) return "Conjurador indisponível.";
    const magic = npcMagic(command.spell, npc?.art);
    if (!magic) return "Magia ou habilidade indisponível para esse conjurador.";
    const grid = this.host.grid(), aim = {x:command.x,y:command.y};
    const key = command.spell.split(":",2)[1] ?? "";
    const baseMulti = multiTargetSpell(key,magic.level);
    const level = command.op === "spell:resolve" ? command.slot?.level ?? magic.level : command.castLevel ?? magic.level;
    const multi = command.automatic && baseMulti ? multiTargetSpell(key,level) : undefined;
    // Never silently interpret a malformed multi-target request as the old one-cell cast.
    if (baseMulti && command.automatic && (!multi || !command.targets)) return "Selecione todos os alvos da magia e confira o círculo.";
    if (!multi && (command.targets || command.op === "npc:cast" && command.castLevel !== undefined)) return "Seleção múltipla indisponível nesta magia.";
    if (baseMulti && multi && command.deafened !== undefined) return "Opção de condição inválida para esta magia.";
    if (!inBounds(grid,aim)) return "Alvo fora do mapa.";
    if (command.op === "spell:resolve" && (!this.encounter || (!command.automatic && !magic.concentration)))
      return "A resolução pela ficha exige combate e uma magia automática ou de concentração.";
    if (command.automatic && (!this.encounter || !magic.rule && !multi)) return "A resolução automática desta magia exige combate e uma regra revisada.";
    if (magic.breath && (!this.encounter || this.breathSpent.has(id))) return "O sopro está indisponível até recarregar em combate.";
    if (this.encounter && !magic.action) return "O tempo de conjuração desta magia exige resolução do mestre fora do turno.";
    const straight = directional(magic.area);
    if (straight && sameCell(origin,aim)) return "Escolha outra casa para indicar a direção.";
    // Don't reveal obstruction information about an unseen aim supplied by a player.
    if (!npc && !this.host.seen(aim)) return "Alvo indisponível.";
    if (!clearSpellAim(grid,origin,aim,magic.area,magic.range)) return "Alvo fora de alcance ou atrás de uma obstrução.";
    const cells = magic.area ? mapSpellCells(grid,origin,aim,magic.area) : undefined;
    const covered = new Set(cells?.map(cell => cell.y*grid.width + cell.x));
    if (cells && !cells.length) return "A área está bloqueada.";
    let selectedTargets:{id:string;cell:Cell}[]=[];
    if (multi) {
      const ids=command.targets!;
      if (!ids.length || ids.length>multi.count || multi.exact && ids.length!==multi.count || !multi.repeat && new Set(ids).size!==ids.length)
        return multi.kind==="ray" ? `Selecione exatamente ${multi.count} alvos para os raios (repetição permitida).`
          : `Selecione de 1 a ${multi.count} alvos diferentes para os relâmpagos.`;
      for (const targetId of ids) {
        const target=this.encounter!.combatants.find(c=>c.id===targetId), cell=this.position(targetId);
        if(!target || target.hp<=0 || !cell || !npc && (!this.host.seen(cell)||this.hidden(targetId)))
          return "Alvo indisponível.";
        const point={x:cell.x,y:cell.y};
        if(!selectedTargets.length && !sameCell(point,aim)) return "O primeiro alvo se moveu. Selecione novamente.";
        const primary=selectedTargets[0]?.cell;
        if(!clearMultiTargetAim(grid,origin,point,multi,primary)) return "Alvo fora de alcance ou atrás de uma obstrução.";
        if(this.cannotHarm(id,targetId)) return "Enfeitiçado não pode atacar quem o enfeitiçou.";
        selectedTargets.push({id:targetId,cell:point});
      }
    }
    const rule = command.automatic ? magic.rule : undefined;
    const targets = rule ? this.encounter!.combatants.filter(c => {
      const pos = this.position(c.id);
      return pos && c.hp > 0 && !(rule.excludeCaster && c.id === id) && (cells ? covered.has(pos.y*grid.width+pos.x) : sameCell(pos,aim) && (!!npc || !this.hidden(c.id)));
    }) : [];
    if (rule && !cells && targets.length !== 1) return "Aponte para a casa de um único alvo vivo.";
    if ((rule?.only === "humanoid" || rule?.only === "beast") && targets.some(c => this.creatureType(c.id) !== rule.only))
      return rule.only === "humanoid" ? "Escolha um humanoide identificado ou use a resolução manual."
        : "Escolha uma fera identificada ou use a resolução manual.";
    if (targets.some(c => this.cannotHarm(id,c.id))) return "Enfeitiçado não pode atacar quem o enfeitiçou.";

    const stats = this.statsOf(id);
    const publishedDc=magic.dc ?? stats.spellDc ?? monsterMagicStats(npc?.art)?.spellDc;
    let dc = publishedDc ?? Math.max(1, 8+stats.attack);
    let attackBonus=publishedDc === undefined ? stats.attack : publishedDc-8;
    let selectedSlot: SlotChoice | undefined;
    let freeUse: string | undefined;
    if (command.op === "spell:resolve") {
      const sheet = this.host.sheetOf?.(id);
      const source = sheet?.hero && resolveCastingSource(sheet,key,command.sourceId,command.freeUse);
      if (!source || !sheet) return "Prepare ou aprenda essa magia antes de conjurar.";
      if (magic.level === 0 && (command.slot || command.freeUse)) return "Truques não gastam espaços ou usos gratuitos.";
      if (magic.level > 0) {
        freeUse = command.freeUse;
        selectedSlot = command.slot;
        if (freeUse ? !this.canUseFreeSpell(id,freeUse,key) : !selectedSlot || (multi ? selectedSlot.level < magic.level : selectedSlot.level !== magic.level) ||
            source.slotAllowed === false || !this.canUseSlot(id,selectedSlot,magic.level)) return "Escolha um uso gratuito ou um espaço disponível do círculo da magia.";
      }
      const turn = this.now();
      if (magic.action === "action" && turn.surgeLeft && (this.encounter?.combatants.find(c => c.id === id)?.resources.action ?? 0) < 2)
        return "O Surto de Ação não permite conjurar com a ação adicional.";
      attackBonus=proficiencyBonus(sheet.level)+source.modifier;
      dc=8+attackBonus;
    }
    if (this.encounter && magic.action) {
      try { this.encounter = spend(this.encounter,id,magic.action); }
      catch { return "Sem recurso disponível para conjurar. Confira o turno e as condições do conjurador."; }
      if (magic.action === "action") this.now().cast = true;
    }
    if (selectedSlot) this.useSlot(id,selectedSlot,magic.level);
    if (freeUse) this.useFreeSpell(id,freeUse,key);
    if (magic.breath) this.breathSpent.add(id);
    if (multi) {
      this.resolveMultiTarget(id,origin,magic,multi,selectedTargets,level,dc,attackBonus);
      return;
    }
    if (magic.concentration) this.endConcentration(id);
    const afflicted: string[] = [];
    const condition = rule?.condition && magic.alternative && command.deafened
      ? { ...rule.condition, kinds: ["deafened"] as const } : rule?.condition;
    const dice = rule && spellDamageDice(rule,magic.level,npc ? 1 : this.host.sheetOf?.(id)?.level ?? 1);
    const damage = dice ? rollExpression(dice).total : 0;
    for (const target of targets) {
      const to = this.position(target.id)!;
      if (rule!.only === "sighted" && this.conditionsOf(target.id).includes("blinded")) continue;
      const type = this.creatureType(target.id);
      const mode = rule!.combatAdvantage ? "advantage" : key === "shatter" && type === "construct" ? "disadvantage"
        : key === "blight" && type === "plant" ? "fail" : "normal";
      const immune = this.immuneConditions(target.id);
      const blocked = condition && condition.kinds.some(k => immune.includes(k));
      const passed = !rule!.damage && blocked ? false : this.passesSpellSave(target.id,rule!.save,dc,mode);
      let dealt = 0;
      if (rule!.damage) {
        const amount = passed ? (rule!.damage.half ? Math.floor(damage/2) : 0) : damage;
        if (amount) dealt = this.harm(target.id,rule!.damage.type,amount);
        if (!this.hidden(id) && !this.hidden(target.id) && !this.secrets.get(target.id)?.includes("health"))
          this.host.impact?.({x:to.x,y:to.y,kind:dealt ? "damage" : "miss",amount:dealt,critical:false});
      }
      const applied = !passed && condition && !blocked && this.hpOf(target.id) > 0;
      if (applied) afflicted.push(target.id);
      const result = blocked && !rule!.damage ? "é imune à condição de" : passed ? "passou na resistência contra" : "falhou na resistência contra";
      const loss = rule!.damage ? ` e sofreu ${dealt} de dano` : "";
      const status = applied ? ` · ${condition.kinds.map(k => CONDITION_INFO[k][0]).join(", ")}` : "";
      const detail = `${this.nameOf(target.id)} ${result} ${magic.name}${loss}${status}.`;
      this.record(detail, this.hidden(id) || this.hidden(target.id) || !this.open(target.id) || this.secrets.get(target.id)?.includes("health") ? null : undefined);
    }
    const ongoing = afflicted.length || (magic.concentration && (!condition || key === "entangle"));
    const markType: DamageKind | undefined = key === "hex" ? "necrotic" : key === "hunters-mark" ? "force" : undefined;
    const prey = !npc && markType ? [...this.npcs.keys()].find(n => !this.hidden(n) && this.cellsOf(n).some(c => sameCell(c, aim))) : undefined;
    if (this.encounter && ongoing && (!magic.concentration || this.canAct(id))) {
      this.activeSpells = [...this.activeSpells, {caster:id,name:magic.name, concentration:magic.concentration,
        ...(prey && markType ? {mark:{target:prey,type:markType, ...(key === "hex" && command.op === "spell:resolve" && command.ability ? {ability:command.ability} : {})}} : {}),
        ...(key === "entangle" && rule ? {persistentArea:true} : {}),
        ...(!rule && magic.concentration ? {ref:randomBytes(8).toString("hex")} : {}),
        expires:this.encounter.round + (condition?.turns ?? magic.concentrationRounds ?? 10), targets:afflicted, save:rule?.save ?? "con", dc, rule:condition}];
      for (const target of afflicted) {
        this.syncConditions(target);
        if (!this.canAct(target)) this.endConcentration(target);
      }
    }
    const caster = this.nameOf(id);
    this.record(`${caster} usou ${magic.name}.`, this.hidden(id) ? null : undefined);
    this.host.mapEffect?.({name:magic.name,level:magic.level,color:magic.color,visual:magic.visual,
      x:aim.x,y:aim.y,from:{x:origin.x,y:origin.y},caster,...(straight ? {directional:true} : {}),...(cells ? {cells, shape:magic.area!.kind, ...(command.automatic ? {} : {manual:true as const})} : {})});
  }

  private marksOn(id: string, viewer: string, gm: boolean) {
    const marks = this.activeSpells.filter(x => x.mark?.target === id && (gm || x.caster === viewer)).map(x => `${x.name} de ${this.nameOf(x.caster)}${x.mark!.ability ? `: desvantagem em testes de ${ABILITY_NAMES[x.mark!.ability]}` : ""}`);
    return marks.length ? { marks } : {};
  }

  private togglesFor(id: string) {
    const sheet = this.host.sheetOf?.(id), found = sheet ? togglesOf(sheet) : [];
    return found.length ? { toggles: found.map(e => ({ id: e.id, name: e.name, on: !!this.on.get(id)?.includes(e.id) && this.hpOf(id) > 0, left: Math.max(0, e.uses - (this.spent.get(this.usesKey(id, e.id)) ?? 0)), ...(e.toggle?.instant ? { instant: true } : {}) })) } : {};
  }

  private combatCastingSources(id:string){
    const sheet=this.host.sheetOf?.(id);
    return sheet?.hero?Object.fromEntries([...COMBAT_SPELLS.map(s=>s.id),"shield"].map(spellId=>[spellId,castingSourcesFor(sheet,spellId)]).filter(([,sources])=>sources.length)):undefined;
  }
  private reactionOf(id: string) {
    const c = this.encounter!.combatants.find(x => x.id === id);
    return { ready: !!c?.resources.reaction, shield: this.canShield(id), dodge: this.canDodge(id), slots: this.slotsLeft(id), shielded: this.state.shielded.includes(id),freeShield:this.freeSpells(id).some(g=>g.spellId==="shield"&&g.available) };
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
        health, conditions: !gm && hides.includes("conditions") ? [] : this.conditionsOf(id),
        ...(gm || id === memberId ? {
          concentration: this.activeSpells.find(s => s.caster === id && s.concentration)?.name,
          ...(gm ? {concentrationRef:this.activeSpells.find(s=>s.caster === id && s.concentration && s.ref)?.ref} : {}),
          ...(gm && npc && npcMagic("dragon-breath", npc.art) ? {breathReady: !this.breathSpent.has(id)} : {}),
          ...(gm && this.activeSpells.some(s => s.targets.includes(id) && s.rule?.endsOnDamage) ? {canWake: true} : {}),
        } : {}),
        exhaustion: !gm && hides.includes("conditions") ? 0 : this.exhaustion(id),
        ...(gm && npc ? { hides } : {}),
        // Concentration is open among the party; a mark shows to its caster and the master.
        ...(npc ? this.marksOn(id, memberId, gm) : {}),
        ...(gm || !npc ? { hp: npc ? hp : this.tally(id), stats } : {}),
        ...(!npc && (gm || id === memberId) ? this.togglesFor(id) : {}),
        ...(this.encounter && (gm || id === memberId) ? { reaction: this.reactionOf(id),slotUsedThisTurn:this.slotUsedThisTurn(id) } : {}),
        ...(!npc&&(gm||id===memberId)?{freeSpells:this.freeSpells(id),castingSources:this.combatCastingSources(id)}:{}),
        ...((gm || id === memberId) && this.availableSlots(id) ? { slots: this.availableSlots(id) } : {}),
        ...(() => { const build = this.buildFor(id); if (!build) return {}; const { spellcasting, slotCount, slotPools, ...publicBuild } = build; return { build: gm || id === memberId ? build : publicBuild }; })(),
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
