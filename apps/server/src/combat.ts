import { reach } from "../../../packages/world/src/hex.ts";
import { attackEffects, togglesOf } from "../../../packages/rules/src/effects.ts";
import type { Sheet } from "@gnobos/protocol";
import { randomBytes } from "node:crypto";
import { type CombatImpact, type Secret, attackMode, autoCritical, exhaustionPenalty, MAX_EXHAUSTION, failsDexSave, resistsAll, slowsDexSave, COMBAT_SPELLS, proficiencyBonus, spellDice, spellSlots, spellsFor, type Build, type CombatCondition, type CombatOp, type CombatSpell, type CombatViewV1, type FighterViewV1, type StatBlock } from "@gnobos/protocol";
import { lineOfSight } from "@gnobos/world/maps/lighting";
import { canWalk, type Cell, type Grid } from "@gnobos/world/terrain";
import {
  addCondition, active, applyDamage, createCombatant, dash, heal, nextTurn, removeCondition, replaceCombatant, spend, spendMovement,
  type Combatant, type Encounter,
} from "../../../packages/rules/src/combat/encounter.ts";
import { rollExpression } from "../../../packages/rules/src/dice/roller.ts";

export const DEFAULT_STATS: StatBlock = { hpMax: 12, ac: 12, attack: 3, damage: "1d8+1", initiative: 1, speed: 6, range: 1 };
const MAX_NPCS = 40, LOG = 30;

type Npc = { id: string; name: string; x: number; y: number };
/** A line may name hidden foes, so players get their own wording, or nothing. */
type Entry = { gm: string; player: string | null };
export type CombatSnapshot = {
  stats: [string, StatBlock][]; hp: [string, number][]; conditions: [string, CombatCondition[]][];
  npcs: Npc[]; encounter: Encounter | null; log: Entry[]; used?: [string, number][]; builds?: [string, Build][]; secrets?: [string, Secret[]][];
  exhaustion?: [string, number][];
  /** Switched-on effects and uses spent since the last rest. */
  active?: [string, string[]][]; spent?: [string, number][];
};
/** Foes left waiting in a place the party walked out of. */
export type FoeStash = { npc: Npc; stats: StatBlock; hp: number; conditions: CombatCondition[]; secrets: Secret[]; exhaustion: number }[];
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
  private names = new Map<string, string>();
  private builds = new Map<string, Build>();
  /** Per foe, what players are not told. */
  private secrets = new Map<string, Secret[]>();
  private tired = new Map<string, number>();
  private on = new Map<string, string[]>();
  private spent = new Map<string, number>();
  private host: CombatHost;

  constructor(host: CombatHost, saved?: CombatSnapshot) {
    this.host = host;
    if (!saved) return;
    this.stats = new Map(saved.stats); this.hp = new Map(saved.hp); this.conditions = new Map(saved.conditions);
    this.npcs = new Map(saved.npcs.map(n => [n.id, n])); this.encounter = saved.encounter; this.log = saved.log; this.used = new Map(saved.used ?? []); this.builds = new Map(saved.builds ?? []); this.secrets = new Map(saved.secrets ?? []); this.tired = new Map(saved.exhaustion ?? []); this.on = new Map(saved.active ?? []); this.spent = new Map(saved.spent ?? []);
  }
  snapshot(): CombatSnapshot {
    return { stats: [...this.stats], hp: [...this.hp], conditions: [...this.conditions], npcs: [...this.npcs.values()], encounter: this.encounter, log: this.log, used: [...this.used], builds: [...this.builds], secrets: [...this.secrets], exhaustion: [...this.tired], active: [...this.on], spent: [...this.spent] };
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
      secrets: this.secrets.get(npc.id) ?? [], exhaustion: this.exhaustion(npc.id),
    }));
    for (const { npc } of foes) this.drop(npc.id);
    return foes;
  }
  putFoes(foes: FoeStash) {
    for (const { npc, stats, hp, conditions, secrets, exhaustion } of foes) {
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
    const before = this.statsOf(id), after = next(before), current = this.hpOf(id);
    this.stats.set(id, after);
    this.hp.set(id, fresh || current >= before.hpMax ? after.hpMax : Math.min(current, after.hpMax));
    if (build) this.builds.set(id, build);
  }
  hasStats(id: string) { return this.stats.has(id); }
  private drop(id: string) {
    this.npcs.delete(id); this.stats.delete(id); this.hp.delete(id); this.conditions.delete(id); this.used.delete(id); this.builds.delete(id); this.secrets.delete(id); this.tired.delete(id); this.on.delete(id); this.spent.delete(id);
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
  private speedOf(id: string) { return Math.max(0, this.statsOf(id).speed - this.exhaustion(id)); }
  private statsOf(id: string) { return this.stats.get(id) ?? DEFAULT_STATS; }
  private hpOf(id: string) { return this.encounter?.combatants.find(c => c.id === id)?.hp ?? this.hp.get(id) ?? this.statsOf(id).hpMax; }
  private nameOf(id: string) { return this.npcs.get(id)?.name ?? this.host.heroes().find(h => h.id === id)?.name ?? this.names.get(id) ?? "Aventureiro"; }
  private position(id: string): Cell | undefined { return this.npcs.get(id) ?? this.host.heroes().find(h => h.id === id); }
  private hidden(id: string) { const npc = this.npcs.get(id); return !!npc && !this.host.seen(npc); }
  private record(gm: string, player: string | null = gm) { this.log = [{ gm, player }, ...this.log].slice(0, LOG); }

  private effects(id: string) {
    return attackEffects(this.npcs.has(id) ? undefined : this.host.sheetOf?.(id), new Set(this.hpOf(id) > 0 ? this.on.get(id) : []));
  }
  private usesKey(id: string, effect: string) { return `${id}:${effect}`; }

  private odds(actorId: string, targetId: string) {
    const from = this.position(actorId)!, to = this.position(targetId)!;
    const adjacent = reach(this.host.grid().hex, from, to) <= 1;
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
      const total = Math.max(-100, Math.min(100, rollExpression("1d20").total + this.statsOf(id).initiative - this.penalty(id)));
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
      this.encounter = nextTurn(this.encounter);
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

  private attack(actorId: string, targetId: string): string | undefined {
    const encounter = this.encounter;
    if (!encounter) return "Não há combate.";
    const from = this.position(actorId), to = this.position(targetId), stats = this.statsOf(actorId);
    // One message for unknown and unseen targets, so ids cannot be probed.
    if (actorId === targetId || !from || !to || (this.npcs.has(targetId) && this.hidden(targetId) && !this.npcs.has(actorId))) return "Alvo indisponível.";
    if (reach(this.host.grid().hex, from, to) > stats.range || !lineOfSight(this.host.grid(), from, to)) return "Alvo fora de alcance.";
    try { this.encounter = spend(encounter, actorId, "action"); }
    catch { return "Você não pode atacar agora."; }
    const { mode, adjacent, held } = this.odds(actorId, targetId);
    const mine = this.effects(actorId), theirs = this.effects(targetId);
    const die = rollExpression("1d20", mode).total, total = die + stats.attack + mine.attack - this.penalty(actorId);
    const hit = die === 20 || (die !== 1 && total >= this.statsOf(targetId).ac), critical = hit && (die === 20 || autoCritical(held, adjacent));
    let outcome = "errou", dealt = 0;
    if (hit) {
      const [, count, rest] = /^(\d+)(d.*)$/.exec(stats.damage)!;
      const roll = rollExpression(`${Number(count) * (critical ? 2 : 1)}${rest}`);
      const raised = roll.dice.reduce((sum, d) => sum + d.kept.reduce((more, i) => more + Math.max(0, mine.minDie - d.values[i]!), 0), 0);
      const rolled = Math.max(0, roll.total + raised + mine.damage);
      // Resistances do not stack.
      const amount = resistsAll(held) || theirs.resist ? Math.floor(rolled / 2) : rolled;
      this.update(targetId, c => amount ? applyDamage(c, [{ type: "slashing", amount }]).combatant : c);
      dealt = amount;
      outcome = `${critical ? "acerto crítico" : "acertou"}, ${amount} de dano${mine.offence.length ? ` (${mine.offence.join(", ")})` : ""}${theirs.resist ? `, reduzido por ${theirs.defence.join(", ")}` : ""}${this.hpOf(targetId) === 0 ? " e derrubou" : ""}`;
    }
    const a = this.nameOf(actorId), t = this.nameOf(targetId);
    const unseen = (id: string, name: string) => this.hidden(id) ? "Um inimigo oculto" : name;
    this.record(`${a} atacou ${t} (${total}${NOTE[mode]}): ${outcome}.`,
      this.hidden(actorId) && this.npcs.has(targetId) ? null : `${unseen(actorId, a)} atacou ${unseen(targetId, t)}${this.open(actorId, targetId) ? NOTE[mode] : ""}: ${outcome}.`);
    this.host.impact?.({ x: to.x, y: to.y, kind: hit ? "damage" : "miss", amount: dealt, critical });
  }

  private cast(actorId: string, spellId: string, targetId: string): string | undefined {
    const spell = COMBAT_SPELLS.find(s => s.id === spellId)!, encounter = this.encounter;
    if (!encounter) return "Não há combate.";
    const from = this.position(actorId), to = this.position(targetId), stats = this.statsOf(actorId);
    const healing = spell.kind === "heal", build = this.builds.get(actorId);
    if (!spellsFor(build).includes(spell)) return "A sua classe não tem essa magia.";
    // With a class chosen, spells use its numbers instead of the weapon attack bonus.
    const magic = build ? proficiencyBonus(build.level) + build.casting : stats.attack, dice = spellDice(spell, build);
    if (!from || !to || (!healing && actorId === targetId) || (this.hidden(targetId) && !this.npcs.has(actorId))) return "Alvo indisponível.";
    if (reach(this.host.grid().hex, from, to) > spell.range || !lineOfSight(this.host.grid(), from, to)) return "Alvo fora de alcance.";
    const used = this.used.get(actorId) ?? 0;
    if (spell.slot && used >= spellSlots(build)) return "Sem espaços de magia. O mestre pode conceder um descanso.";
    try { this.encounter = spend(encounter, actorId, spell.bonus ? "bonus" : "action"); }
    catch { return "Você não pode conjurar agora."; }
    if (spell.slot) this.used.set(actorId, used + 1);
    let outcome: string, impact: Omit<CombatImpact, "x" | "y">;
    if (healing) {
      const amount = Math.max(0, rollExpression(dice).total);
      this.update(targetId, c => heal(c, amount));
      outcome = `recuperou ${amount} PV`;
      impact = { kind: "heal", amount, critical: false };
    } else {
      let hit = true, critical = false;
      const { mode, adjacent, held } = this.odds(actorId, targetId);
      if (spell.kind === "attack") {
        const die = rollExpression("1d20", mode).total;
        hit = die === 20 || (die !== 1 && die + magic - this.penalty(actorId) >= this.statsOf(targetId).ac);
        critical = hit && (die === 20 || autoCritical(held, adjacent));
      } else if (spell.kind === "save") {
        // The initiative bonus stands in for the Dexterity saving throw.
        hit = failsDexSave(held) || rollExpression("1d20", slowsDexSave(held) ? "disadvantage" : "normal").total + this.statsOf(targetId).initiative - this.penalty(targetId) < 8 + magic;
      }
      outcome = spell.kind === "save" ? "resistiu" : "errou";
      impact = { kind: "miss", amount: 0, critical: false };
      if (hit) {
        const [, count, rest] = /^(\d+)(d.*)$/.exec(dice)!;
        const rolled = rollExpression(`${Number(count) * (critical ? 2 : 1)}${rest}`).total;
        const amount = resistsAll(held) ? Math.floor(rolled / 2) : rolled;
        this.update(targetId, c => applyDamage(c, [{ type: "force", amount }]).combatant);
        outcome = `${amount} de dano${this.hpOf(targetId) === 0 ? " e derrubou" : ""}`;
        impact = { kind: "damage", amount, critical };
      }
    }
    const a = this.nameOf(actorId), t = this.nameOf(targetId);
    const unseen = (id: string, name: string) => this.hidden(id) ? "Um inimigo oculto" : name;
    this.record(`${a} conjurou ${spell.name} em ${t}: ${outcome}.`,
      this.hidden(actorId) && this.npcs.has(targetId) ? null : `${unseen(actorId, a)} conjurou ${spell.name} em ${unseen(targetId, t)}: ${outcome}.`);
    this.host.effect?.(spell, unseen(actorId, a), from, to);
    this.host.impact?.({ x: to.x, y: to.y, ...impact });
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
      case "next":
        // Without the master, anyone may pass a foe's turn so the fight is not stuck.
        if (!mine && !(turn && this.npcs.has(turn) && this.host.masterAway?.())) return "Aguarde o seu turno.";
        this.encounter = nextTurn(this.encounter!); this.skipIdle();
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
      case "start": return this.start() ? undefined : "Não há quem lutar.";
      case "end": this.end(); return;
      case "rest":
        if (this.encounter) return "Encerre o combate antes de descansar.";
        this.used.clear();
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
        this.npcs.set(id, { id, name: command.name, x: command.x, y: command.y });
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
        this.update(command.id, c => command.delta >= 0 ? heal(c, command.delta) : command.delta ? applyDamage(c, [{ type: "force", amount: -command.delta }]).combatant : c);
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
      }
    }
  }
  private free(cell: Cell) {
    return canWalk(this.host.grid(), cell) && !this.blocks(cell) && !this.host.heroes().some(h => h.x === cell.x && h.y === cell.y);
  }

  private togglesFor(id: string) {
    const sheet = this.host.sheetOf?.(id), found = sheet ? togglesOf(sheet) : [];
    return found.length ? { toggles: found.map(e => ({ id: e.id, name: e.name, on: !!this.on.get(id)?.includes(e.id) && this.hpOf(id) > 0, left: Math.max(0, e.uses - (this.spent.get(this.usesKey(id, e.id)) ?? 0)) })) } : {};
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
        id, name: this.nameOf(id), kind: npc ? "npc" : "player", x: at.x, y: at.y,
        health, conditions: !gm && hides.includes("conditions") ? [] : this.conditions.get(id) ?? [],
        exhaustion: !gm && hides.includes("conditions") ? 0 : this.exhaustion(id),
        ...(gm && npc ? { hides } : {}),
        ...(gm || !npc ? { hp, stats } : {}),
        ...(!npc && (gm || id === memberId) ? this.togglesFor(id) : {}), ...(this.builds.has(id) ? { build: this.builds.get(id)! } : {}),
      };
    });
    const turn = this.encounter ? active(this.encounter) : undefined;
    return {
      active: !!this.encounter, round: this.encounter?.round ?? 0, you: memberId,
      turn: turn && ids.includes(turn.id) ? turn.id : null,
      order: this.encounter?.combatants.map(c => c.id).filter(id => ids.includes(id)) ?? [],
      fighters,
      resources: turn && (gm || turn.id === memberId) ? {
        movement: turn.resources.movement, action: turn.resources.action, bonus: turn.resources.bonus, slots: Math.max(0, spellSlots(this.builds.get(turn.id)) - (this.used.get(turn.id) ?? 0)),
      } : null,
      log: this.log.flatMap(e => (gm ? e.gm : e.player) ?? []),
    };
  }
}
