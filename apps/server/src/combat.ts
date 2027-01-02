import { reach } from "../../../packages/world/src/hex.ts";
import {championCriticalThreshold,assassinFirstRoundAdvantage} from "../../../packages/rules/src/progression/subclass-combat.ts";
import {sheetCheckAdvantage} from "../../../packages/rules/src/progression/checks.ts";
import { classResourceMax, classResourceDie, monkMartialDie, monkUnarmed, RESOURCE_KEYS, sorcerySlotCost, knownCombatMetamagic, monkWeapon, METAMAGIC_COST, metamagicApplies, type ResourceKey } from "../../../packages/rules/src/progression/class-resources.ts";
import { superiorityDice } from "../../../packages/rules/src/progression/reviewed-martials.ts";
import { classLevelOf, subclassOf } from "../../../packages/rules/src/progression/class-levels.ts";
import { attacksPerAction, buildOf } from "../../../packages/rules/src/progression/derive.ts";
import { availableSlotPools, emptySlotPools, firstAvailableSlot, spendSlot } from "../../../packages/rules/src/spell-slots.ts";
import { castingSourcesFor, freeSpellGrants, resolveCastingSource, migrateFreeUseKey } from "../../../packages/rules/src/progression/casting-sources.ts";
import { featIsOwned } from "../../../packages/rules/src/progression/feat-mechanics.ts";
import { attackEffects, togglesOf, heavyWeaponDamageBonus, EFFECTS } from "../../../packages/rules/src/effects.ts";
import type { Sheet } from "@gnobos/protocol";
import { randomBytes } from "node:crypto";
import { type CombatImpact, type Secret, abilityMod, saveMod, attackMode, autoCritical, exhaustionPenalty, MAX_EXHAUSTION, failsDexSave, resistsAll, slowsDexSave, COMBAT_SPELLS, proficiencyBonus, spellDice, spellSlots, spellsFor, spellModifier, type Build, type CombatCondition, type CombatOp, type ClassResourceOp, type CombatSpell, type CombatViewV1, type DamageKind, type FighterViewV1, type Reaction, type StatBlock, type SlotChoice, type SlotPools, type SpellCastChoice } from "@gnobos/protocol";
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
  npcs: Npc[]; encounter: Encounter | null; log: Entry[]; used?: [string, number][]; slotSpent?: [string, SlotPools][]; builds?: [string, Build][]; secrets?: [string, Secret[]][];
  exhaustion?: [string, number][];
  /** Switched-on effects and uses spent since the last rest. */
  active?: [string, string[]][]; spent?: [string, number][];
  turnState?: TurnState; legendary?: [string, number][];
};
/** The last blow a fighter took, which a reaction may still soften. */
type Blow = { lost: number; total: number | null; critical: boolean; missile: boolean; melee?:boolean; damageType?:DamageKind; dealt?:number; tempBefore?:number };
/** What lasts until a turn ends or begins. */
type TurnState = {
  /** Attacks left from an action already spent, and once-per-turn marks, for the active fighter. */
  monkHit?:string; monkStunUsed?:boolean;
  monkEffects?:{source:string;target:string;stunned:boolean;advantage:boolean}[]; innate?:[string,number][];
  turn: string; swings: number; surged: boolean; surgeLeft?:boolean; cast: boolean;
  savageUsed?: string[]; slotUsers?: string[]; leveledUsers?:string[]; quickenedUsers?:string[]; monkSwings?:number; dodging?:string[]; psiStrikeTarget?:string; psiStruck?:boolean; relentlessUsed?:string[]; shielded: string[]; blows: [string, Blow][];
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
  private state = freshTurn();
  private host: CombatHost;

  constructor(host: CombatHost, saved?: CombatSnapshot) {
    this.host = host;
    if (!saved) return;
    this.stats = new Map(saved.stats); this.hp = new Map(saved.hp); this.conditions = new Map(saved.conditions);
    this.npcs = new Map(saved.npcs.map(n => [n.id, n])); this.encounter = saved.encounter; this.log = saved.log; this.used = new Map(saved.used ?? []); this.slotSpent = new Map(saved.slotSpent ?? []); this.builds = new Map(saved.builds ?? []); this.secrets = new Map(saved.secrets ?? []); this.tired = new Map(saved.exhaustion ?? []); this.on = new Map(saved.active ?? []); this.spent = new Map();
    for(const [key,count] of saved.spent??[]){
      const sep=key.indexOf(":"),migrated=sep<0?key:key.slice(0,sep+1)+migrateFreeUseKey(key.slice(sep+1));
      this.spent.set(migrated,(this.spent.get(migrated)??0)+count);
    }
    this.state = saved.turnState ?? freshTurn(); this.resisted = new Map(saved.legendary ?? []);
  }
  snapshot(): CombatSnapshot {
    return { stats: [...this.stats], hp: [...this.hp], conditions: [...this.conditions], npcs: [...this.npcs.values()], encounter: this.encounter, log: this.log, used: [...this.used], slotSpent: [...this.slotSpent], builds: [...this.builds], secrets: [...this.secrets], exhaustion: [...this.tired], active: [...this.on], spent: [...this.spent], turnState: this.state, legendary: [...this.resisted] };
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
    this.expireMonkEffects(id);this.state.monkEffects=this.state.monkEffects?.filter(e=>e.target!==id);
    this.npcs.delete(id); this.stats.delete(id); this.hp.delete(id); this.conditions.delete(id); this.used.delete(id); this.slotSpent.delete(id); this.builds.delete(id); this.secrets.delete(id); this.tired.delete(id); this.on.delete(id); this.clearLimitedUses(id); this.resisted.delete(id); this.unguard(id);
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
  private standing(cell: Cell) { return [...this.npcs.values()].find(n => n.x === cell.x && n.y === cell.y && this.hpOf(n.id) > 0); }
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
  private speedOf(id: string) { const speed=Math.max(0,this.statsOf(id).speed-this.exhaustion(id)); return this.encounter&&this.state.monkEffects?.some(e=>e.target===id&&!e.stunned)?Math.floor(speed/2):speed; }
  private statsOf(id: string) { return this.stats.get(id) ?? DEFAULT_STATS; }
  private hpOf(id: string) { return this.encounter?.combatants.find(c => c.id === id)?.hp ?? this.hp.get(id) ?? this.statsOf(id).hpMax; }
  private nameOf(id: string) { return this.npcs.get(id)?.name ?? this.host.heroes().find(h => h.id === id)?.name ?? this.names.get(id) ?? "Aventureiro"; }
  private position(id: string): Cell | undefined { return this.npcs.get(id) ?? this.host.heroes().find(h => h.id === id); }
  private hidden(id: string) { const npc = this.npcs.get(id); return !!npc && !this.host.seen(npc); }
  private record(gm: string, player: string | null = gm) { this.log = [{ gm, player }, ...this.log].slice(0, LOG); }

  private effects(id: string) {
    return attackEffects(this.npcs.has(id) ? undefined : this.host.sheetOf?.(id), new Set(this.hpOf(id) > 0 ? this.on.get(id) : []));
  }
  private active() { return this.encounter ? active(this.encounter).id : undefined; }
  private acOf(id: string) { return this.statsOf(id).ac + (this.state.shielded.includes(id) ? 5 : 0); }
  private unguard(id: string) {
    this.state.shielded = this.state.shielded.filter(s => s !== id);
    this.state.dodging = this.state.dodging?.filter(s => s !== id);
    this.state.blows = this.state.blows.filter(([who]) => who !== id);
  }
  /** The marks of the turn being played; a new turn starts with none. */
  private now(): TurnState {
    const turn = this.encounter ? `${this.encounter.round}:${active(this.encounter).id}` : "";
    if (this.state.turn !== turn) this.state = { ...this.state, turn, swings: 0, surged: false, surgeLeft:false, cast: false, savageUsed: [], slotUsers: [], leveledUsers:[], quickenedUsers:[], monkSwings:0, monkHit:undefined, monkStunUsed:false, psiStrikeTarget:undefined, psiStruck:false, relentlessUsed:[] };
    return this.state;
  }
  /** Start-of-turn regeneration, never triggered by viewing or reconnecting. */
  private beginTurn() {
    const id = this.active();
    if (!id || this.npcs.has(id) || !this.host.heroes().some(h=>h.id===id)) return;
    const sheet = this.host.sheetOf?.(id), hp = this.hpOf(id);
    if (!sheet || subclassOf(sheet,"fighter") !== "champion" || classLevelOf(sheet,"fighter") < 18 ||
        hp <= 0 || hp > this.statsOf(id).hpMax / 2) return;
    const amount = Math.max(0, 5 + abilityMod(sheet.abilities.con));
    this.update(id, c=>heal(c,amount));
    const gained = this.hpOf(id)-hp;
    if (gained) this.record(`${this.nameOf(id)}: Sobrevivente recuperou ${gained} PV.`);
  }
  private advance() {
    this.encounter = nextTurn(this.encounter!);
    this.unguard(active(this.encounter).id);
    this.expireMonkEffects(active(this.encounter).id);
    this.state.innate=this.state.innate?.filter(([who,round])=>who!==this.active()||round>this.encounter!.round);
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
  private harm(id: string, type: DamageKind, amount: number, ignoreResistance = false): number {
    const stats = this.statsOf(id), held = this.conditions.get(id) ?? [];
    const effects=this.effects(id);
    const resist = resistsAll(held) ? [...DAMAGE_TYPES] : [...new Set([...stats.resist ?? [], ...effects.resist])];
    let dealt = 0;
    this.update(id, c => {
      const result = applyDamage({ ...c, resistance: ignoreResistance ? resist.filter(t => t !== type) : resist, immunity: [...new Set([...stats.immune??[],...effects.immune])], vulnerability: [...stats.vulnerable ?? []] }, [{ type, amount }]);
      dealt = result.total;
      return { ...result.combatant, resistance: c.resistance, immunity: c.immunity, vulnerability: c.vulnerability };
    });
    return dealt;
  }
  private reduced(id: string, type: DamageKind, rolled: number, dealt: number) {
    if (dealt === rolled) return "";
    if (dealt > rolled) return ", vulnerável";
    if (!dealt) return ", imune";
    const from = this.effects(id).resist.includes(type) ? this.effects(id).defence.join(", ") : "resistência";
    return `, reduzido por ${from}`;
  }
  private usesKey(id: string, effect: string) { return `${id}:${effect}`; }
  private clearLimitedUses(id: string) {
    for(const key of this.spent.keys())if(key.startsWith(id+":"))this.spent.delete(key);
    this.on.delete(id);
  }
  conditionsOf(id:string):readonly CombatCondition[] {
    const base=this.conditions.get(id)??[];
    return this.encounter&&this.state.monkEffects?.some(e=>e.target===id&&e.stunned)?[...new Set<CombatCondition>([...base,"stunned"])]:base;
  }
  private refreshMonkSpeed(id:string){
    const c=this.encounter?.combatants.find(c=>c.id===id);if(!c)return;
    const speed=this.speedOf(id);
    // Never grant extra movement in the middle of a turn that has already begun.
    this.encounter=replaceCombatant(this.encounter!,{...c,speed,resources:{...c.resources,movement:Math.max(0,c.resources.movement+Math.min(0,speed-c.speed))}});
  }
  private expireMonkEffects(source:string){
    const expired=this.state.monkEffects?.filter(e=>e.source===source)??[];
    this.state.monkEffects=this.state.monkEffects?.filter(e=>e.source!==source);
    for(const e of expired){
      if(!this.encounter?.combatants.some(c=>c.id===e.target))continue;
      this.update(e.target,c=>removeCondition(c,`monk-stun-${source}`));
      this.refreshMonkSpeed(e.target);
    }
  }
  private innateActive(id:string){return !!this.encounter&&!!this.state.innate?.some(([who,round])=>who===id&&round>=this.encounter!.round);}
  private innateLeft(id:string){return Math.max(0,2-(this.spent.get(this.usesKey(id,"innate-sorcery"))??0));}
  private innateAvailable(id:string){
    const sheet=this.host.sheetOf?.(id),level=sheet?classLevelOf(sheet,"sorcerer"):0;
    return level>=1&&!this.innateActive(id)&&(this.innateLeft(id)>0||level>=7&&this.resourceLeft(id,"sorcery")>=2);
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

  private dodgeActive(id:string):boolean {
    return !!this.state.dodging?.includes(id)&&this.canAct(id)&&this.speedOf(id)>0
      && !this.conditionsOf(id).some(c=>c==="grappled"||c==="restrained");
  }
  private odds(actorId: string, targetId: string, spellAdvantage=false, consume=true) {
    const from = this.position(actorId)!, to = this.position(targetId)!;
    const adjacent = reach(this.host.grid().hex, from, to) <= 1;
    const held = this.conditionsOf(targetId);
    const encounter=this.encounter;
    const ambush=!!encounter&&assassinFirstRoundAdvantage(this.npcs.has(actorId)?undefined:this.host.sheetOf?.(actorId),encounter.round,encounter.turn,encounter.combatants.findIndex(c=>c.id===targetId));
    const dodge=this.dodgeActive(targetId)&&!held.includes("blinded")&&!this.conditionsOf(actorId).includes("invisible");
    const vulnerability=consume&&!!this.state.monkEffects?.some(e=>e.target===targetId&&e.advantage);
    if(vulnerability)this.state.monkEffects=this.state.monkEffects?.map(e=>e.target===targetId?{...e,advantage:false}:e);
    return { mode: attackMode(this.conditionsOf(actorId), held, adjacent,ambush||spellAdvantage||vulnerability,dodge), adjacent, held };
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
      const sheet=this.npcs.has(id)?undefined:this.host.sheetOf?.(id);
      const mode=sheet?sheetCheckAdvantage(sheet,"initiative","normal"):"normal";
      const total = Math.max(-100, Math.min(100, rollExpression("1d20",mode).total + this.statsOf(id).initiative - this.penalty(id)));
      return { id, total };
    }).sort((a, b) => b.total - a.total);
    this.state=freshTurn();
    for(const id of ids){
      const sheet=this.host.sheetOf?.(id);
      if(sheet&&classLevelOf(sheet,"monk")>=15&&this.resourceLeft(id,"focus")<4)
        this.spendClassResource(id,"focus",this.resourceLeft(id,"focus")-4);
    }
    this.encounter = { schemaVersion: 1, round: 1, turn: 0, combatants: rolled.map(r => this.combatant(r.id, r.total)) };
    this.record("Combate iniciado.");
    this.beginTurn();
    this.skipIdle();
    return true;
  }
  private end() {
    if (!this.encounter) return false;
    for (const c of this.encounter.combatants) this.hp.set(c.id, c.hp);
    this.encounter = null;
    this.state=freshTurn();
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
  private update(id: string, change: (c: Combatant) => Combatant) {
    const found = this.encounter?.combatants.find(c => c.id === id);
    if (found) this.encounter = replaceCombatant(this.encounter!, change(found));
    const after = change(found ?? this.combatant(id, 0));
    this.hp.set(id, after.hp);
    // Healing does not bring back someone who died of exhaustion.
    if (this.exhaustion(id) >= MAX_EXHAUSTION) this.kill(id);
  }

  private kill(id: string) {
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

  private attack(actorId: string, targetId: string, reaction = false, monkStrike = false, monkAction=false,monkBonus=false): string | undefined {
    const encounter = this.encounter;
    if (!encounter) return "Não há combate.";
    const from = this.position(actorId), to = this.position(targetId), baseStats = this.statsOf(actorId);
    const unarmed = monkStrike||monkAction||monkBonus ? this.host.sheetOf?.(actorId) && monkUnarmed(this.host.sheetOf!(actorId)!) : undefined;
    if((monkStrike||monkAction||monkBonus)&&!unarmed)return "Artes Marciais indisponíveis.";
    const stats = unarmed ? {...baseStats,...unarmed,range:1,damageType:"bludgeoning" as const} : baseStats;
    // One message for unknown and unseen targets, so ids cannot be probed.
    if (actorId === targetId || !from || !to || (this.npcs.has(targetId) && this.hidden(targetId) && !this.npcs.has(actorId))) return "Alvo indisponível.";
    if (reach(this.host.grid().hex, from, to) > stats.range || !lineOfSight(this.host.grid(), from, to)) return "Alvo fora de alcance.";
    const turn = this.now();
    if (monkStrike) {
      if(this.active()!==actorId||!this.canAct(actorId)||!(turn.monkSwings??0))return "Sem ataques desarmados disponíveis.";
      turn.monkSwings!--;
    } else if(monkBonus){
      try{this.encounter=spend(encounter,actorId,"bonus");}catch{return "Ação bônus indisponível.";}
    } else if (!reaction && turn.swings > 0 && this.canAct(actorId)) turn.swings--;
    else {
      try { this.encounter = spend(encounter, actorId, reaction ? "reaction" : "action"); }
      catch { return reaction ? "Sem reação disponível." : "Você não pode atacar agora."; }
      if (!reaction) {turn.swings = this.attacksOf(actorId) - 1; if(turn.surgeLeft)turn.surgeLeft=false;}
    }
    const { mode, adjacent, held } = this.odds(actorId, targetId);
    const mine = monkStrike||monkAction||monkBonus ? attackEffects(undefined) : this.effects(actorId);
    const die = rollExpression("1d20", mode).total, total = die + stats.attack + mine.attack - this.penalty(actorId);
    const threshold=championCriticalThreshold(this.npcs.has(actorId)?undefined:this.host.sheetOf?.(actorId));
    const hit = die >= threshold || (die !== 1 && total >= this.acOf(targetId)), critical = hit && (die >= threshold || autoCritical(held, adjacent));
    if(!reaction&&this.active()===actorId){turn.psiStrikeTarget=undefined;turn.monkHit=undefined;}
    let outcome = "errou", dealt = 0;
    if (hit) {
      const [, count, rest] = /^(\d+)(d.*)$/.exec(stats.damage)!;
      const expression = `${Number(count) * (critical ? 2 : 1)}${rest}`;
      const roll = rollExpression(expression);
      const damageTotal = (r: typeof roll) => r.total + r.dice.reduce((sum, d) => sum + d.kept.reduce((more, i) => more + Math.max(0, mine.minDie - d.values[i]!), 0), 0);
      let damage = damageTotal(roll);
      if (mine.savageAttacker && !(turn.savageUsed ?? []).includes(actorId)) {
        damage = Math.max(damage, damageTotal(rollExpression(expression)));
        turn.savageUsed = [...turn.savageUsed ?? [], actorId];
      }
      const heavyBonus = monkStrike || monkAction || monkBonus || this.npcs.has(actorId) ? 0 : heavyWeaponDamageBonus(this.host.sheetOf?.(actorId), !reaction && this.active() === actorId);
      const rolled = Math.max(0, damage + mine.damage + heavyBonus + (die === 20 ? mine.naturalTwentyDamage : 0));
      const effects = [...mine.offence, ...(heavyBonus ? ["Mestre de Armas Grandes"] : [])];
      const type = mine.damageType ?? stats.damageType ?? "slashing", before = this.hpOf(targetId);
      const tempBefore=this.encounter?.combatants.find(c=>c.id===targetId)?.tempHp??0;
      const amount = this.harm(targetId, type, rolled, mine.ignoreResistance.includes(type));
      if(!reaction&&(monkStrike||monkAction||monkBonus||monkWeapon(this.host.sheetOf?.(actorId)))&&classResourceMax(this.host.sheetOf?.(actorId),"focus")>=5&&!turn.monkStunUsed&&this.hpOf(targetId)>0)turn.monkHit=targetId;
      // Only a recognized weapon hit qualifies for the optional psi strike.
      if(!reaction&&!monkStrike&&!monkAction&&!monkBonus&&mine.damageType&&this.active()===actorId&&!turn.psiStruck&&
        classResourceMax(this.host.sheetOf?.(actorId),"psi-fighter")&& reach(this.host.grid().hex,from,to)<=6)
        turn.psiStrikeTarget=targetId;
      this.blow(targetId, { lost: before - this.hpOf(targetId), total, critical, missile: false, melee:stats.range===1,damageType:type,dealt:amount,tempBefore });
      dealt = amount;
      outcome = `${critical ? "acerto crítico" : "acertou"}, ${amount} de dano${effects.length ? ` (${effects.join(", ")})` : ""}${this.reduced(targetId, type, rolled, amount)}${this.hpOf(targetId) === 0 ? " e derrubou" : ""}`;
    }
    const a = this.nameOf(actorId), t = this.nameOf(targetId);
    const unseen = (id: string, name: string) => this.hidden(id) ? "Um inimigo oculto" : name;
    const verb = monkStrike||monkAction||monkBonus ? "golpeou desarmado" : reaction ? "reagiu atacando" : "atacou";
    this.record(`${a} ${verb} ${t} (${total}${NOTE[mode]}): ${outcome}.`,
      this.hidden(actorId) && this.npcs.has(targetId) ? null : `${unseen(actorId, a)} ${verb} ${unseen(targetId, t)}${this.open(actorId, targetId) ? NOTE[mode] : ""}: ${outcome}.`);
    this.host.impact?.({ x: to.x, y: to.y, kind: hit ? "damage" : "miss", amount: dealt, critical });
  }

  private cast(actorId: string, spellId: string, targetId: string, reaction = false, choice:SpellCastChoice={}): string | undefined {
    const spell = COMBAT_SPELLS.find(s => s.id === spellId)!, encounter = this.encounter;
    if (!encounter) return "Não há combate.";
    const from = this.position(actorId), to = this.position(targetId), stats = this.statsOf(actorId);
    const healing = spell.kind === "heal", build = this.buildFor(actorId);
    const sheet=this.host.sheetOf?.(actorId);
    if (!spellsFor(build).includes(spell)) return "Essa magia não está disponível na sua classe ou preparada na sua ficha.";
    if (!from || !to || (!healing && actorId === targetId) || (this.hidden(targetId) && !this.npcs.has(actorId))) return "Alvo indisponível.";
    const meta=choice.metamagic;
    const metaCost=meta?METAMAGIC_COST[meta]:0;
    const marks=this.now();
    if(meta==="quickened-spell"&&marks.leveledUsers?.includes(actorId)||spell.slot&&marks.quickenedUsers?.includes(actorId))return "Magia Acelerada não pode ser combinada com outra magia de círculo neste turno.";
    if(meta&&(!knownCombatMetamagic(sheet).includes(meta)||!metamagicApplies(meta,spell,reaction)||this.resourceLeft(actorId,"sorcery")<metaCost))return "Metamagia indisponível para esta conjuração.";
    const range=meta==="distant-spell"?(spell.range===1?6:spell.range*2):spell.range;
    if (reach(this.host.grid().hex, from, to) > range || !lineOfSight(this.host.grid(), from, to)) return "Alvo fora de alcance.";
    if(!spell.slot&&(choice.slot||choice.freeUse))return "Truques não gastam espaços ou usos gratuitos.";
    const free = spell.slot && !choice.slot ? choice.freeUse ?? (!choice.sourceId ? this.freeSpells(actorId).find(g=>g.spellId===spellId&&g.available)?.key : undefined) : undefined;
    const source=sheet?resolveCastingSource(sheet,spellId,choice.sourceId,free):undefined;
    if((choice.sourceId||free)&&!source)return "Origem de conjuração inválida para essa magia.";
    if(free&&!this.canUseFreeSpell(actorId,free,spellId))return "Uso gratuito indisponível.";
    const slot = spell.slot && !free ? choice.slot ?? this.chooseSlot(actorId, 1) : undefined;
    if (spell.slot && !free && (!slot || !this.canUseSlot(actorId,slot,1))) return "Sem espaços de magia compatíveis ou já foi gasto um neste turno.";
    // The selected class/feat owns the ability, not the client's numbers.
    const chosenBuild=build&&source?{...build,spellcasting:{...build.spellcasting,[spellId]:source.modifier}}:build;
    const innate=source?.classId==="sorcerer"&&this.innateActive(actorId);
    const magic = chosenBuild ? proficiencyBonus(chosenBuild.level) + spellModifier(spell, chosenBuild) : stats.attack;
    const dice = spellDice(spell, chosenBuild, slot?.level ?? 1);
    const quick=meta==="quickened-spell",turn = this.now(), acting = !reaction && !spell.bonus&&!quick;
    // The additional Action Surge action cannot be a Magic action (2024).
    if (acting && turn.surged && (turn.surgeLeft??true) && active(encounter).resources.action<2) return "O Surto de Ação não permite conjurar com a ação adicional.";
    try { this.encounter = spend(encounter, actorId, reaction ? "reaction" : spell.bonus||quick ? "bonus" : "action"); }
    catch { return reaction ? "Sem reação disponível." : "Você não pode conjurar agora."; }
    if (acting) turn.cast = true;
    if(meta&&meta!=="seeking-spell")this.spendClassResource(actorId,"sorcery",metaCost);
    const usedSlot=slot?this.useSlot(actorId,slot,1):undefined;
    if(free)this.useFreeSpell(actorId,free,spellId);
    if(spell.slot)turn.leveledUsers=[...turn.leveledUsers??[],actorId];
    if(quick)turn.quickenedUsers=[...turn.quickenedUsers??[],actorId];
    let outcome: string, impact: Omit<CombatImpact, "x" | "y">;
    if (healing) {
      const amount = Math.max(0, rollExpression(dice).total);
      this.update(targetId, c => heal(c, amount));
      outcome = `recuperou ${amount} PV`;
      impact = { kind: "heal", amount, critical: false };
    } else {
      let hit = true, critical = false, total: number | null = null, legendary = false;
      const { mode, adjacent, held } = this.odds(actorId, targetId,innate,spell.kind==="attack");
      if (spell.kind === "attack") {
        let die = rollExpression("1d20", mode).total;
        if(meta==="seeking-spell"&&(die===1||die!==20&&die+magic-this.penalty(actorId)<this.acOf(targetId))){this.spendClassResource(actorId,"sorcery",metaCost);die=rollExpression("1d20").total;}
        hit = die === 20 || (die !== 1 && die + magic - this.penalty(actorId) >= this.acOf(targetId));
        total = die + magic - this.penalty(actorId);
        critical = hit && (die === 20 || autoCritical(held, adjacent));
      } else if (spell.kind === "save") {
        // The initiative bonus stands in for the Dexterity saving throw.
        hit = failsDexSave(held) || rollExpression("1d20", (slowsDexSave(held)||meta==="heightened-spell") ? this.dodgeActive(targetId)?"normal":"disadvantage" : this.dodgeActive(targetId)?"advantage":"normal").total + this.statsOf(targetId).initiative - this.penalty(targetId) < 8 + magic+(innate?1:0);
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
        const type = "type" in spell ? spell.type : "force", before = this.hpOf(targetId);
        // Shield stops magic missiles altogether.
        const blocked = spell.id === "magic-missile" && this.state.shielded.includes(targetId);
        const tempBefore=this.encounter?.combatants.find(c=>c.id===targetId)?.tempHp??0;
        const amount = blocked ? 0 : this.harm(targetId, type, rolled);
        this.blow(targetId, { lost: before - this.hpOf(targetId), total, critical, missile: spell.id === "magic-missile",damageType:type,dealt:amount,tempBefore });
        outcome = `${amount} de dano${blocked ? ", barrado pelo Escudo" : this.reduced(targetId, type, rolled, amount)}${this.hpOf(targetId) === 0 ? " e derrubou" : ""}`;
        impact = { kind: "damage", amount, critical };
      }
    }
    if(innate)outcome += " · Feitiçaria Inata";
    if(meta)outcome += " · Metamagia";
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
    const build=sheet?.hero ? buildOf(sheet) : this.builds.get(id);
    if(!build?.slotPools||!sheet||classLevelOf(sheet,"sorcerer")<2)return build;
    const normal=Array.from({length:Math.max(5,build.slotPools.normal.length)},(_,i)=>
      (build.slotPools!.normal[i]??0)+(this.spent.get(this.usesKey(id,`created-slot-${i+1}`))??0));
    return {...build,slotPools:{...build.slotPools,normal},slotCount:normal.reduce((a,b)=>a+b,0)+build.slotPools.pact.reduce((a,b)=>a+b,0)};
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

  private canParry(id:string):boolean {
    const sheet=this.host.sheetOf?.(id);
    return !!sheet&&classLevelOf(sheet,"fighter")>=3&&subclassOf(sheet,"fighter")==="hb-s-fighter-battle-master"
      && !!sheet.hero?.lists.options?.includes("bm-maneuver:parry");
  }
  private parryFree(id:string):boolean {
    const sheet=this.host.sheetOf?.(id);
    return !!sheet&&classLevelOf(sheet,"fighter")>=15&&!(this.now().relentlessUsed??[]).includes(id);
  }
  private canDeflect(id:string,blow:Blow|undefined){
    const sheet=this.host.sheetOf?.(id),level=sheet?classLevelOf(sheet,"monk"):0;
    return level>=3&&!!blow&&blow.total!==null&&!!blow.dealt&&!!blow.damageType&&(level>=13||["bludgeoning","piercing","slashing"].includes(blow.damageType));
  }
  private react(command: Reaction): string | undefined {
    const id = command.id;
    if (!this.encounter?.combatants.some(c => c.id === id)) return "Reações só valem durante o combate.";
    if (command.kind === "attack") return this.attack(id, command.target, true);
    if (command.kind === "cast") return this.cast(id, command.spell, command.target, true,command);
    const blow = this.state.blows.find(([who]) => who === id)?.[1];
    // A blow that is taken back is undone before asking whether its target can still act.
    let back = 0, slot = false, done: string, parrySpend=false, parryFree=false, deflectTemp=0;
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
    } else if(command.kind==="deflect"){
      const sheet=this.host.sheetOf?.(id);
      if(!sheet||!blow||!this.canDeflect(id,blow))return "Desviar Ataques indisponível para este golpe.";
      const reduction=Math.min(blow.dealt!,Math.max(0,rollExpression("1d10").total+abilityMod(sheet.abilities.dex)+classLevelOf(sheet,"monk")));
      const remaining=blow.dealt!-reduction, temp=blow.tempBefore??0;
      back=Math.max(0,blow.lost-Math.max(0,remaining-temp));
      deflectTemp=Math.min(temp,blow.dealt!)-Math.min(temp,remaining);
      done=`usou Desviar Ataques, reduziu ${reduction} de dano${remaining===0?" (dano zerado; redirecionamento manual)":""}`;
    } else if(command.kind==="parry"){
      const sheet=this.host.sheetOf?.(id);
      if(!sheet||!this.canParry(id)||!blow?.melee||!blow.lost)return "Aparar exige a manobra conhecida e um golpe corpo a corpo recebido.";
      const dice=superiorityDice(classLevelOf(sheet,"fighter")),key=this.usesKey(id,"superiority-die");
      parryFree=!!command.free;
      if(parryFree?!this.parryFree(id):(this.spent.get(key)??0)>=dice.count)return "Dado de superioridade indisponível.";
      const rolled=rollExpression(`1d${parryFree?8:dice.faces}`).total;
      back=Math.min(blow.lost,Math.max(0,rolled+Math.max(abilityMod(sheet.abilities.str),abilityMod(sheet.abilities.dex))));
      parrySpend=!parryFree;
      done=`usou Aparar, reduziu ${back} de dano${parryFree?" (d8 de Implacável)":""}`;
    } else {
      slot = command.slot;
      done = `usou a reação: ${command.text}`;
    }
    if(slot&&this.now().quickenedUsers?.includes(id))return "Magia Acelerada impede outra magia de círculo neste turno.";
    const shieldChoice:SpellCastChoice=command.kind==="shield"?command:{};
    const free=command.kind==="shield"&&!shieldChoice.slot?shieldChoice.freeUse??(!shieldChoice.sourceId?this.freeSpells(id).find(g=>g.spellId==="shield"&&g.available)?.key:undefined):undefined;
    if(command.kind==="shield"&&(shieldChoice.sourceId||free)){
      const sheet=this.host.sheetOf?.(id);
      if(!sheet||!resolveCastingSource(sheet,"shield",shieldChoice.sourceId,free))return "Origem de Escudo inválida.";
    }
    if(free&&!this.canUseFreeSpell(id,free,"shield"))return "Uso gratuito indisponível.";
    const chosenSlot = slot&&!free ? shieldChoice.slot??this.chooseSlot(id, 1) : undefined;
    if (slot&&!free&&(!chosenSlot||!this.canUseSlot(id,chosenSlot,1))) return "Sem espaços de magia compatíveis ou já foi gasto um neste turno.";
    const kept = this.encounter, hp = this.hp.get(id);
    if (back||deflectTemp) this.update(id, c => ({...heal(c, back),tempHp:c.tempHp+deflectTemp}));
    try { this.encounter = spend(this.encounter!, id, "reaction"); }
    catch {
      this.encounter = kept;
      if (hp === undefined) this.hp.delete(id); else this.hp.set(id, hp);
      return "Sem reação disponível.";
    }
    if (chosenSlot&&this.useSlot(id,chosenSlot,1)==="retained")done+=" · espaço preservado";
    if(free){this.useFreeSpell(id,free,"shield");done+=" · conjuração sem espaço";}
    if(parrySpend){const key=this.usesKey(id,"superiority-die");this.spent.set(key,(this.spent.get(key)??0)+1);}
    if(parryFree)this.now().relentlessUsed=[...(this.now().relentlessUsed??[]),id];
    if(slot)this.now().leveledUsers=[...this.now().leveledUsers??[],id];
    if (command.kind === "shield") this.state.shielded = [...this.state.shielded, id];
    if (back||command.kind==="parry"||command.kind==="deflect") this.state.blows = this.state.blows.filter(([who]) => who !== id);
    const name = this.nameOf(id);
    this.record(`${name} ${done}.`, this.hidden(id) ? null : `${name} ${done}.`);
  }

  private resourceLeft(id:string,key:ResourceKey):number {
    const max=classResourceMax(this.host.sheetOf?.(id),key);
    return Math.max(0,max-(this.spent.get(this.usesKey(id,key))??0));
  }
  private spendClassResource(id:string,key:ResourceKey,amount:number) {
    const ledger=this.usesKey(id,key);
    const next=Math.max(0,(this.spent.get(ledger)??0)+amount);
    if(next)this.spent.set(ledger,next);else this.spent.delete(ledger);
  }
  private conSave(id:string):number|undefined{
    const sheet=this.npcs.has(id)?undefined:this.host.sheetOf?.(id);
    return sheet?saveMod(sheet,"con"):this.statsOf(id).conSave;
  }
  private classResource(actor:Actor,cmd:ClassResourceOp):string|undefined {
    const id=cmd.id, sheet=this.host.sheetOf?.(id), from=this.position(id);
    if(!actor.gm&&actor.id!==id)return "Só o mestre faz isso por outra pessoa.";
    if(!sheet||!from||this.npcs.has(id)||!this.canAct(id))return "Habilidade indisponível.";
    if(cmd.kind==="sorcery-innate"){
      if(!this.encounter||this.active()!==id||!this.innateAvailable(id))return "Feitiçaria Inata indisponível.";
      try{this.encounter=spend(this.encounter,id,"bonus");}catch{return "Ação bônus indisponível.";}
      if(this.innateLeft(id))this.spent.set(this.usesKey(id,"innate-sorcery"),3-this.innateLeft(id));
      else this.spendClassResource(id,"sorcery",2);
      this.state.innate=[...(this.state.innate??[]).filter(([who])=>who!==id),[id,this.encounter.round+10]];
      this.record(`${this.nameOf(id)}: Feitiçaria Inata ativa por 10 rodadas.`);return;
    }
    if(cmd.kind==="monk-attack"||cmd.kind==="monk-bonus"){
      if(!this.encounter||this.active()!==id||!monkUnarmed(sheet))return "Ataque desarmado indisponível.";
      return this.attack(id,cmd.target,false,false,cmd.kind==="monk-attack",cmd.kind==="monk-bonus");
    }
    const key:ResourceKey=cmd.kind.startsWith("lay-")?"lay-on-hands":cmd.kind.startsWith("sorcery-")?"sorcery":
      cmd.kind==="psi-fighter-die"||cmd.kind==="psi-strike"?"psi-fighter":cmd.kind==="psi-rogue-die"?"psi-rogue":cmd.kind==="zealot-heal"?"zealot-healing":"focus";
    if(!classResourceMax(sheet,key))return "Esta classe não tem esse recurso.";
    const left=this.resourceLeft(id,key);
    const ownTurn=!this.encounter||this.active()===id;
    const bonus=()=>{if(!ownTurn)return false;if(!this.encounter)return true;
      try{this.encounter=spend(this.encounter,id,"bonus");return true;}catch{return false;}};
    const note=(msg:string)=>this.record(`${this.nameOf(id)}: ${msg}`);
    if(cmd.kind==="lay-heal"||cmd.kind==="lay-poison"){
      const target=cmd.target, to=this.position(target);
      if(!to||this.hidden(target)||(!actor.gm&&this.npcs.has(target)&&this.secrets.get(target)?.length))return "Alvo indisponível.";
      if(reach(this.host.grid().hex,from,to)>1||!lineOfSight(this.host.grid(),from,to))return "Alvo fora de alcance de toque.";
      if(this.exhaustion(target)>=MAX_EXHAUSTION)return "Alvo indisponível.";
      const missing=this.statsOf(target).hpMax-this.hpOf(target);
      const amount=cmd.kind==="lay-heal"?Math.min(cmd.amount,missing):5;
      if(cmd.kind==="lay-poison"&&!this.conditionsOf(target).includes("poisoned"))return "Alvo não está envenenado.";
      if(amount<=0)return "Os PV já estão completos.";
      if(amount>left)return "Reserva insuficiente.";
      if(!bonus())return "Ação bônus indisponível.";
      this.spendClassResource(id,key,amount);
      if(cmd.kind==="lay-heal"){this.update(target,c=>heal(c,amount));this.host.impact?.({x:to.x,y:to.y,kind:"heal",amount,critical:false});}
      else this.apply({id,gm:true,paused:false},{op:"condition",id:target,kind:"poisoned",on:false});
      const message=cmd.kind==="lay-heal"?`Cura pelas Mãos em ${this.nameOf(target)} (+${amount} PV).`:`Cura pelas Mãos removeu Envenenado de ${this.nameOf(target)}.`;
      this.record(`${this.nameOf(id)}: ${message}`,this.npcs.has(target)&&this.secrets.get(target)?.length?null:`${this.nameOf(id)}: ${message}`);
      return;
    }
    if(cmd.kind==="zealot-heal"){
      if(cmd.amount>left)return "Reserva insuficiente.";
      if(this.hpOf(id)>=this.statsOf(id).hpMax)return "Os PV já estão completos.";
      if(!bonus())return "Ação bônus indisponível.";
      const before=this.hpOf(id),rolled=rollExpression(`${cmd.amount}d12`).total;
      this.update(id,c=>heal(c,rolled));
      this.spendClassResource(id,key,cmd.amount);
      note(`Guerreiro dos Deuses: ${cmd.amount}d12 = ${rolled}; recuperou ${this.hpOf(id)-before} PV.`);return;
    }
    if(cmd.kind==="psi-fighter-die"||cmd.kind==="psi-rogue-die"){
      if(!left)return "Reserva psiônica esgotada.";
      const faces=classResourceDie(sheet,key)!;
      this.spendClassResource(id,key,1);
      note(cmd.roll?`Dado psiônico d${faces} = ${rollExpression(`1d${faces}`).total}; resolução manual.`:"Gasto de dado psiônico confirmado pela mesa.");
      return;
    }
    if(cmd.kind==="psi-strike"){
      const state=this.now(),to=this.position(cmd.target);
      if(!left||!this.encounter||!ownTurn||state.psiStruck||state.psiStrikeTarget!==cmd.target||!to||this.hidden(cmd.target)||
        reach(this.host.grid().hex,from,to)>6||!lineOfSight(this.host.grid(),from,to))return "Golpe Psiônico indisponível para este alvo.";
      const amount=Math.max(0,rollExpression(`1d${classResourceDie(sheet,key)}`).total+abilityMod(sheet.abilities.int));
      this.spendClassResource(id,key,1);state.psiStruck=true;state.psiStrikeTarget=undefined;
      const dealt=this.harm(cmd.target,"force",amount);
      note(`Golpe Psiônico em ${this.nameOf(cmd.target)}: ${dealt} de dano de força.`);
      this.host.impact?.({x:to.x,y:to.y,kind:"damage",amount:dealt,critical:false});
      return;
    }
    if(cmd.kind==="focus-spend"||cmd.kind==="sorcery-spend"){
      if(cmd.amount>left)return "Reserva insuficiente.";
      this.spendClassResource(id,key,cmd.amount);
      note(`gastou ${cmd.amount} ${key==="focus"?"Foco":"Pontos de Feitiçaria"}; resolução manual pela mesa.`);return;
    }
    if(cmd.kind==="sorcery-create"||cmd.kind==="sorcery-convert"){
      if(!this.availableSlots(id))return "Use a ficha guiada para converter espaços.";
      if(cmd.kind==="sorcery-create"){
        const cost=sorcerySlotCost(classLevelOf(sheet,"sorcerer"),cmd.level);
        if(!cost||cost>left)return "Círculo indisponível ou reserva insuficiente.";
        if(!bonus())return "Ação bônus indisponível.";
        this.spendClassResource(id,key,cost);
        const slotKey=this.usesKey(id,`created-slot-${cmd.level}`);
        this.spent.set(slotKey,(this.spent.get(slotKey)??0)+1);
        note(`criou um espaço normal de ${cmd.level}º círculo (${cost} pontos).`);
      }else{
        const debt=classResourceMax(sheet,key)-left;
        if(debt<=0)return "A reserva já está completa.";
        if(!ownTurn)return "Aguarde o seu turno.";
        const next=spendSlot(this.availableSlots(id)!,this.slotSpent.get(id)??emptySlotPools(),cmd.slot,1);
        if(!next)return "Espaço indisponível.";
        this.slotSpent.set(id,next);
        const gain=Math.min(debt,cmd.slot.level);
        this.spendClassResource(id,key,-gain);
        note(`converteu espaço de ${cmd.slot.level}º círculo em ${gain} pontos.`);
      }
      return;
    }
    if(!this.encounter||!ownTurn)return "Aguarde o seu turno em combate.";
    if(cmd.kind==="monk-strike")return this.attack(id,cmd.target,false,true);
    if(cmd.kind==="monk-stun"){
      const turn=this.now(),target=cmd.target,mod=this.conSave(target);
      if(classLevelOf(sheet,"monk")<5||!left||turn.monkStunUsed||turn.monkHit!==target||!this.position(target)||this.hidden(target)||this.hpOf(target)<=0)return "Golpe Atordoante indisponível para este alvo.";
      if(mod===undefined)return "O mestre precisa informar a resistência de Constituição na ficha do alvo.";
      const dc=8+proficiencyBonus(sheet.level)+abilityMod(sheet.abilities.wis);
      let failed=rollExpression("1d20").total+mod-this.penalty(target)<dc;
      const legendary=(this.statsOf(target).legendary??0)-(this.resisted.get(target)??0);
      if(failed&&this.npcs.has(target)&&legendary>0){this.resisted.set(target,(this.resisted.get(target)??0)+1);failed=false;}
      this.spendClassResource(id,key,1);turn.monkStunUsed=true;turn.monkHit=undefined;
      this.state.monkEffects=[...(this.state.monkEffects??[]),{source:id,target,stunned:failed,advantage:!failed}];
      if(failed)this.update(target,c=>addCondition(c,{id:`monk-stun-${id}`,kind:"stunned",source:id}));
      this.refreshMonkSpeed(target);
      this.record(`${this.nameOf(id)}: Golpe Atordoante em ${this.nameOf(target)}; ${failed?"atordoado":"resistiu, deslocamento reduzido e próximo ataque com vantagem"}.`,this.open(target)?undefined:null);
      return;
    }
    if(cmd.kind==="monk-metabolism"){
      const stamp=this.usesKey(id,"monk-metabolism");
      if(!this.metabolismAvailable(id))return "Metabolismo Incomum indisponível.";
      const level=classLevelOf(sheet,"monk"), hp=this.hpOf(id);
      this.spent.set(stamp,1);this.spent.delete(this.usesKey(id,key));
      // The initiation window is represented by the first own turn.
      const d=monkMartialDie(sheet);
      this.update(id,c=>heal(c,level+rollExpression(`1d${d}`).total));
      note(`Metabolismo Incomum: Foco recuperado e +${this.hpOf(id)-hp} PV.`);return;
    }
    const cost=cmd.kind==="monk-dash"?0:1;
    if(left<cost)return "Foco insuficiente.";
    if(cmd.kind==="monk-flurry"&&!monkUnarmed(sheet))return "Artes Marciais indisponíveis com armadura ou escudo.";
    if(cmd.kind==="monk-dash"||cmd.kind==="monk-wind"){
      try{this.encounter=dash(this.encounter,id,"bonus");}catch{return "Ação bônus indisponível.";}
      note(cmd.kind==="monk-wind"?"Passo do Vento: Disparada; desengajar e salto são manuais.":"Passo do Vento: Disparada.");
    }else if(cmd.kind==="monk-patient"){
      if(!bonus())return "Ação bônus indisponível.";
      this.state.dodging=[...new Set([...(this.state.dodging??[]),id])];
      note("Defesa Paciente: Esquivar; desengajar e benefícios situacionais são manuais.");
    }else if(cmd.kind==="monk-flurry"){
      if(!bonus())return "Ação bônus indisponível.";
      this.now().monkSwings=classLevelOf(sheet,"monk")>=10?3:2;
      note("Rajada de Golpes: ataques desarmados disponíveis.");
    }else return "Habilidade indisponível.";
    this.spendClassResource(id,key,cost);
  }

  /** Applies a command already parsed. Returns a message when it is refused. */
  apply(actor: Actor, command: CombatOp): string | undefined {
    for (const hero of this.host.heroes()) this.names.set(hero.id, hero.name);
    const turn = this.encounter ? active(this.encounter).id : undefined;
    // On a foe's turn the master acts for it; on a player's, only that player or the master.
    const mine = turn !== undefined && (turn === actor.id || actor.gm);
    if (!actor.gm && actor.paused) return "A mesa está pausada.";
    switch (command.op) {
      case "class-resource": return this.classResource(actor,command);
      case "attack": return mine ? this.attack(turn!, command.target) : "Aguarde o seu turno.";
      case "cast": return mine ? this.cast(turn!, command.spell, command.target,false,command) : "Aguarde o seu turno.";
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
        if (!command.on) { if (effect.toggle?.instant) return "Esta habilidade não pode ser desativada."; this.on.set(id, others); return; }
        if (this.on.get(id)?.includes(effect.id)) return;
        const key = this.usesKey(id, effect.id), used = this.spent.get(key) ?? 0;
        if (!this.canAct(id)) return "Você não pode agir agora.";
        if (used >= effect.uses) return "Sem usos. O mestre pode conceder um descanso.";
        if (effect.toggle?.mode === "heal") {
          if (this.encounter && this.active() !== id) return "Aguarde o seu turno.";
          if (this.hpOf(id) >= this.statsOf(id).hpMax) return "Os PV já estão completos.";
          if (this.encounter) {
            try { this.encounter = spend(this.encounter, id, "bonus"); } catch { return "Sem ação bônus neste turno."; }
          }
          const before = this.hpOf(id), amount = rollExpression("1d10").total + classLevelOf(sheet!, "fighter");
          this.update(id, c => heal(c, amount));
          this.spent.set(key, used + 1);
          const healed = this.hpOf(id) - before;
          this.record(`${this.nameOf(id)}: ${effect.name}, recuperou ${healed} PV (rolagem + nível: ${amount}).`);
          return;
        }
        if (effect.toggle?.mode === "manual-die") {
          const faces = effect.toggle.die!(sheet!), result = rollExpression(`1d${faces}`).total;
          this.spent.set(key, used + 1);
          this.record(`${this.nameOf(id)}: ${effect.name}: d${faces} = ${result}. A mesa resolve a manobra e seu custo de ação/reação.`);
          return;
        }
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
        this.stats.set(id, command.stats);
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
        for(const id of new Set([...this.host.heroes().map(h=>h.id),...Array.from(this.spent.keys(),key=>key.split(":",1)[0]!) ])) {
          for(const grant of this.freeSpells(id))if(grant.recovery==="short")this.spent.delete(this.usesKey(id,grant.key));
          for (const effect of EFFECTS) {
            const key = this.usesKey(id, effect.id);
            if (effect.toggle?.shortRest === "all") this.spent.delete(key);
            if (effect.toggle?.shortRest === "one" && this.spent.has(key)) {
              const left = Math.max(0, (this.spent.get(key) ?? 0) - 1);
              if (left) this.spent.set(key, left); else this.spent.delete(key);
            }
          }
          // Focus fully recharges; Sorcerous Restoration is once per long rest.
          this.spent.delete(this.usesKey(id,"focus"));
          for(const key of ["psi-fighter","psi-rogue"] as const)this.spendClassResource(id,key,-1);
          const sheet=this.host.sheetOf?.(id), sorcerer=sheet?classLevelOf(sheet,"sorcerer"):0;
          const restoration=this.usesKey(id,"sorcery-restoration"), debt=this.spent.get(this.usesKey(id,"sorcery"))??0;
          if(sorcerer>=5&&debt>0&&!this.spent.has(restoration)){
            this.spendClassResource(id,"sorcery",-Math.min(debt,Math.floor(sorcerer/2)));this.spent.set(restoration,1);
          }
          // A short rest exceeds the maximum duration of Rage.
          this.on.delete(id);
        }
        this.record("Descanso curto: Pacto, Magias Assinatura, Surto de Ação e dados de superioridade recuperados; +1 uso de Fúria e Retomar o Fôlego. Foco recuperado; +1 dado psiônico por reserva; Restauração Feiticeira quando disponível. Demais recursos e Dados de Vida são resolvidos pelo mestre.");
        return;
      case "rest":
        if (this.encounter) return "Encerre o combate antes de descansar.";
        this.used.clear();
        this.slotSpent.clear();
        this.resisted.clear();
        this.on.clear();
        this.spent.clear();
        for (const id of [...this.hp.keys()]) if (!this.npcs.has(id) && this.exhaustion(id) < MAX_EXHAUSTION) this.hp.delete(id);
        // A long rest takes away one level of exhaustion, but does not raise the dead.
        for (const [id, level] of [...this.tired]) if (!this.npcs.has(id) && level < MAX_EXHAUSTION) this.tire(id, level - 1);
        this.record("O grupo descansou.");
        return;
      case "npc:add": {
        if (this.npcs.size >= MAX_NPCS) return "Limite de inimigos.";
        if (!this.free(command)) return "Casa ocupada ou bloqueada.";
        // Random, so players cannot count the foes they have not seen.
        const id = `npc-${randomBytes(4).toString("hex")}`;
        this.npcs.set(id, { id, name: command.name, x: command.x, y: command.y, ...(command.art ? { art: command.art } : {}) });
        this.stats.set(id, command.stats);
        this.join(id);
        return;
      }
      case "npc:move": {
        const npc = this.npcs.get(command.id);
        if (!npc || !this.free(command)) return "Casa ocupada ou bloqueada.";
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
        if (command.delta >= 0) this.update(command.id, c => heal(c, command.delta));
        else if (command.type) this.harm(command.id, command.type, -command.delta);
        else this.update(command.id, c => applyDamage({ ...c, resistance: [], immunity: [], vulnerability: [] }, [{ type: "force", amount: -command.delta }]).combatant);
        return;
      case "exhaustion":
        if (!this.position(command.id)) return "Alvo indisponível.";
        this.tire(command.id, command.level);
        return;
      case "condition": {
        if (!this.position(command.id)) return "Alvo indisponível.";
        if(command.kind==="stunned"&&!command.on){
          const effects=this.state.monkEffects?.filter(e=>e.target===command.id&&e.stunned)??[];
          this.state.monkEffects=this.state.monkEffects?.filter(e=>!(e.target===command.id&&e.stunned));
          for(const e of effects)this.update(command.id,c=>removeCondition(c,`monk-stun-${e.source}`));
        }
        const others = (this.conditions.get(command.id) ?? []).filter(k => k !== command.kind);
        this.conditions.set(command.id, command.on ? [...others, command.kind] : others);
        const found = this.encounter?.combatants.find(c => c.id === command.id);
        if (found) {
          const cleared = removeCondition(found, command.kind);
          this.encounter = replaceCombatant(this.encounter!, command.on ? addCondition(cleared, { id: command.kind, kind: command.kind, source: "mestre" }) : cleared);
        }
      }
    }
  }
  private free(cell: Cell) {
    return canWalk(this.host.grid(), cell) && !this.blocks(cell) && !this.host.heroes().some(h => h.x === cell.x && h.y === cell.y);
  }

  private metabolismAvailable(id:string):boolean {
    if(!this.encounter||this.active()!==id||this.encounter.round!==1||this.spent.has(this.usesKey(id,"monk-metabolism")))return false;
    const c=active(this.encounter);
    return c.resources.action===1&&c.resources.bonus===1&&c.resources.movement===c.speed&&!this.now().swings&&!this.now().monkSwings;
  }
  private classResourcesFor(id:string) {
    const sheet=this.host.sheetOf?.(id);
    const classResources=RESOURCE_KEYS.flatMap(key=>{const max=classResourceMax(sheet,key);const die=classResourceDie(sheet,key);return max?[{id:key,max,left:this.resourceLeft(id,key),...(die?{die}:{})}]:[];});
    return {classResources, monkAttack:!!sheet&&!!monkUnarmed(sheet), metamagic:knownCombatMetamagic(sheet), ...(sheet&&classLevelOf(sheet,"sorcerer")?{innateSorcery:{left:this.innateLeft(id),active:this.innateActive(id),canActivate:this.innateAvailable(id)}}:{}), ...(this.active()===id&&this.encounter?{monkStrikes:this.now().monkSwings??0,monkMetabolism:this.metabolismAvailable(id),...(this.now().monkHit?{monkStunTarget:this.now().monkHit}:{}),...(this.now().psiStrikeTarget?{psiStrikeTarget:this.now().psiStrikeTarget}:{})}:{})};
  }
  private togglesFor(id: string) {
    const sheet = this.host.sheetOf?.(id), found = sheet ? togglesOf(sheet) : [];
    return found.length ? { toggles: found.map(e => ({ id: e.id, name: e.name, on: !!this.on.get(id)?.includes(e.id) && this.hpOf(id) > 0, left: Math.max(0, e.uses - (this.spent.get(this.usesKey(id, e.id)) ?? 0)), ...(e.toggle?.instant ? { instant: true } : {}), ...(e.toggle?.mode ? { mode: e.toggle.mode } : {}), ...(e.toggle?.die && sheet ? { die: e.toggle.die(sheet) } : {}) })) } : {};
  }

  private combatCastingSources(id:string){
    const sheet=this.host.sheetOf?.(id);
    return sheet?.hero?Object.fromEntries([...COMBAT_SPELLS.map(s=>s.id),"shield"].map(spellId=>[spellId,castingSourcesFor(sheet,spellId)]).filter(([,sources])=>sources.length)):undefined;
  }
  private reactionOf(id: string) {
    const c = this.encounter!.combatants.find(x => x.id === id);
    const blow=this.state.blows.find(([who])=>who===id)?.[1],sheet=this.host.sheetOf?.(id);
    const eligible=this.canParry(id)&&!!blow?.melee&&!!blow.lost;
    const parry=eligible&&!!sheet&&(this.spent.get(this.usesKey(id,"superiority-die"))??0)<superiorityDice(classLevelOf(sheet,"fighter")).count;
    return { ready: !!c?.resources.reaction, deflect:this.canDeflect(id,blow), parry, parryFree:eligible&&this.parryFree(id), shield: this.canShield(id), dodge: this.canDodge(id), slots: this.slotsLeft(id), shielded: this.state.shielded.includes(id),freeShield:this.freeSpells(id).some(g=>g.spellId==="shield"&&g.available) };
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
        id, name: this.nameOf(id), kind: npc ? "npc" : "player", x: at.x, y: at.y, ...(npc?.art ? { art: npc.art } : {}),
        health, conditions: !gm && hides.includes("conditions") ? [] : this.conditionsOf(id),
        exhaustion: !gm && hides.includes("conditions") ? 0 : this.exhaustion(id),
        ...(gm && npc ? { hides } : {}),
        ...(gm || !npc ? { hp, stats } : {}),
        ...(!npc && (gm || id === memberId) ? {...this.togglesFor(id),...this.classResourcesFor(id)} : {}),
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
    };
  }
}
