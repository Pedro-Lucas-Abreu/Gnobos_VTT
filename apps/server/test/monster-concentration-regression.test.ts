import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@colyseus/sdk";
import {
  COMBAT, COMBAT_VIEW, NOTICE, ROOM, SCENE_PUBLISH, SCENE_UPDATE, SPELL_EFFECT, FOG_PAINT,
  type CombatViewV1, type MapCast, type Notice, type SpellEffect, type StatBlock, type TableView,
} from "@gnobos/protocol";
import { makeGrid } from "@gnobos/world/terrain";
import { Combat } from "../src/combat.ts";
import { createGameServer } from "../src/server.ts";
import { encodePng } from "../src/png.ts";

const gm = { id: "gm", gm: true, paused: false };
const stats: StatBlock = {
  hpMax: 300, ac: 15, attack: 4, damage: "1d6", initiative: -20, speed: 6, range: 1,
  saves: { str: -20, dex: -20, con: -20, wis: -20 },
};

// Unlike the existing failed-damage test, cover an immune blow and a successful
// concentration save before a later failed save releases exactly its spell.
test("immune and successfully saved damage do not break concentration; failure releases only its spell", () => {
  const heroes = [{ id: "ana", name: "Ana", x: 5, y: 4 }];
  const combat = new Combat({ heroes: () => heroes, grid: () => makeGrid(18, 12), seen: () => true });
  assert.equal(combat.apply(gm, { op: "stats", id: "ana", stats }), undefined);
  const high = { ...stats, initiative: 20, spellDc: 40, immune: ["force" as const], saves: { con: 25 } };
  assert.equal(combat.apply(gm, { op: "npc:add", name: "Mago", x: 3, y: 4, stats: high }), undefined);
  const npc = combat.viewFor(gm.id, true).fighters.find(f => f.kind === "npc")!;
  const fighter = (id: string) => combat.viewFor(gm.id, true).fighters.find(f => f.id === id)!;
  assert.equal(combat.apply(gm, { op: "start" }), undefined);
  assert.equal(combat.apply(gm, { op: "condition", id: "ana", kind: "poisoned", on: true }), undefined);
  assert.equal(combat.apply(gm, { op: "npc:cast", id: npc.id, spell: "srd-2024:hold-person", x: 5, y: 4, automatic: true }), undefined);
  assert.ok(fighter(npc.id).concentration);
  assert.deepEqual(new Set(fighter("ana").conditions), new Set(["poisoned", "paralyzed"]));
  const hp = fighter(npc.id).hp;
  assert.equal(combat.apply(gm, { op: "hp", id: npc.id, delta: -30, type: "force" }), undefined);
  assert.equal(fighter(npc.id).hp, hp);
  assert.ok(fighter(npc.id).concentration, "damage immunity must not trigger a failing save");
  assert.equal(combat.apply(gm, { op: "hp", id: npc.id, delta: -2 }), undefined);
  assert.equal(fighter(npc.id).hp, hp! - 2);
  assert.ok(fighter(npc.id).concentration, "a guaranteed successful damage save preserves the spell");
  assert.deepEqual(new Set(fighter("ana").conditions), new Set(["poisoned", "paralyzed"]));
  assert.equal(combat.apply(gm, { op: "stats", id: npc.id, stats: { ...high, saves: { con: -20 } } }), undefined);
  assert.equal(combat.apply(gm, { op: "hp", id: npc.id, delta: -2 }), undefined);
  assert.equal(fighter(npc.id).concentration, undefined);
  assert.deepEqual(fighter("ana").conditions, ["poisoned"]);
});

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate: () => unknown, label: string) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await delay(25);
  }
  assert.fail(`State did not converge: ${label}`);
}

// Real clients: the master can cast from an invisible foe, but its identity,
// source square, concentration and visual effects never leak to players in fog.
// A legitimate condition may still affect their character. Invalid commands
// do not consume actions and the owner cannot voluntarily drop someone else's.
test("monster-origin cast and concentration are GM-authoritative and fog-safe on the wire", async () => {
  const server = createGameServer();
  const port = 2676;
  await server.listen(port, "127.0.0.1");
  const sdk = new Client(`ws://127.0.0.1:${port}`);
  try {
    const master = await sdk.create<{ toJSON(): TableView }>(ROOM, { name: "Mestre" });
    const player = await sdk.joinById<{ toJSON(): TableView }>(master.roomId, { name: "Ana" });
    const masterCombat: CombatViewV1[] = [], playerCombat: CombatViewV1[] = [];
    const masterEffects: SpellEffect[] = [], playerEffects: SpellEffect[] = [];
    const masterNotices: Notice[] = [], playerNotices: Notice[] = [];
    let published = false;
    for (const [room, views, effects, notices] of [
      [master, masterCombat, masterEffects, masterNotices],
      [player, playerCombat, playerEffects, playerNotices],
    ] as const) {
      room.onMessage(COMBAT_VIEW, (v: CombatViewV1) => views.push(v));
      room.onMessage(SPELL_EFFECT, (v: SpellEffect) => effects.push(v));
      room.onMessage(NOTICE, (v: Notice) => notices.push(v));
    }
    player.onMessage(SCENE_UPDATE, () => published = true);
    const view = () => masterCombat.at(-1)!;
    const clientView = () => playerCombat.at(-1)!;
    const fighter = (id: string) => view().fighters.find(f => f.id === id);
    await until(() => !!master.state?.toJSON()?.players?.[player.sessionId], "player seat");

    const w = 16, h = 12, px = 8, origin = { x: 7, y: 4 };
    const fog = Array<0 | 1 | 2>(w * h).fill(0);
    fog[origin.y * w + origin.x] = 1;
    master.send(SCENE_PUBLISH, {
      schemaVersion: 1, id: "monster-concentration-wire", title: "Audit",
      image: { kind: "raster", mime: "image/png", width: w * px, height: h * px,
        dataUrl: encodePng({ width: w * px, height: h * px, rgba: new Uint8Array(w * px * h * px * 4).fill(160) }) },
      alignment: { cellSize: px, originX: 0, originY: 0 },
      grid: { width: w, height: h, cells: Array(w * h).fill(0) },
      spawn: { x: 2, y: 2 }, vision: true, fog: { schemaVersion: 1, cells: fog },
    });
    await until(() => published && !!view()?.fighters?.find(f => f.kind === "player" && f.x < w && f.y < h), "published map");
    const hero = view().fighters.find(f => f.kind === "player")!;
    const hiddenName = "SEGREDO Mago";
    const sendMaster = async (command: unknown, predicate: () => unknown, label: string) => {
      // The real transport intentionally throttles even valid combat messages.
      await delay(180); master.send(COMBAT, command); await until(predicate, label);
    };
    await sendMaster({ op: "stats", id: hero.id, stats }, () => fighter(hero.id)?.stats?.hpMax === stats.hpMax, "hero stats");
    await sendMaster({ op: "npc:add", name: hiddenName, ...origin,
      stats: { ...stats, initiative: 20, spellDc: 40 } }, () => !!view().fighters.find(f => f.name === hiddenName), "hidden foe");
    const npc = view().fighters.find(f => f.name === hiddenName)!;
    await sendMaster({ op: "start" }, () => view().turn === npc.id, "foe turn");
    await until(() => !!clientView()?.active, "player combat");

    const command: MapCast = { op: "npc:cast", id: npc.id, spell: "srd-2024:hold-person", x: hero.x, y: hero.y, automatic: true };
    player.send(COMBAT, command);
    await until(() => playerNotices.some(n => !n.ok && /mestre/.test(n.text)), "player cannot cast as foe");
    assert.equal(view().resources?.action, 1);
    assert.equal(masterEffects.length, 0);
    const noticesBefore = masterNotices.length;
    await sendMaster({ ...command, id: hero.id }, () => masterNotices.length > noticesBefore, "GM cannot use hero as NPC origin");
    assert.match(masterNotices.at(-1)!.text, /Monstro indisponível/);
    assert.equal(view().resources?.action, 1);

    await sendMaster({ op: "condition", id: hero.id, kind: "poisoned", on: true },
      () => fighter(hero.id)?.conditions.includes("poisoned"), "manual condition");
    await sendMaster(command, () => fighter(hero.id)?.conditions.includes("paralyzed") && masterEffects.length === 1, "legitimate cast");
    assert.equal(view().resources?.action, 0);
    assert.deepEqual(masterEffects[0]?.from, origin);
    assert.equal(masterEffects[0]?.caster, hiddenName);
    await until(() => clientView().fighters.find(f => f.id === hero.id)?.conditions.includes("paralyzed"), "player receives own condition");
    assert.equal(playerEffects.length, 0, "hidden origin must never be drawn");
    assert.ok(!JSON.stringify(playerCombat).includes(hiddenName));
    assert.ok(!JSON.stringify(playerCombat).includes(npc.id));
    assert.ok(!JSON.stringify(playerCombat).includes('"concentrationRef"'));
    assert.equal(clientView().turn, null, "the hidden turn is not identified");

    const playerBefore = playerNotices.length;
    player.send(COMBAT, { op: "concentration:end", id: npc.id });
    await until(() => playerNotices.length > playerBefore, "player cannot drop another creature concentration");
    assert.match(playerNotices.at(-1)!.text, /mestre/);
    assert.ok(fighter(npc.id)?.concentration);
    await sendMaster({ op: "concentration:end", id: npc.id }, () => !fighter(npc.id)?.concentration &&
      !fighter(hero.id)?.conditions.includes("paralyzed"), "master drops concentration");
    await until(() => clientView().fighters.find(f => f.id === hero.id)?.conditions.length === 1, "player sees release");
    assert.deepEqual(clientView().fighters.find(f => f.id === hero.id)?.conditions, ["poisoned"]);
    assert.equal(view().resources?.action, 0, "dropping concentration does not refresh the action");
    assert.equal(playerEffects.length, 0);
    assert.ok(!JSON.stringify(playerCombat).includes(hiddenName));

    // Reveal the source and verify that a later legal cast does expose the real
    // monster origin, rather than replacing it with the master's avatar.
    master.send(FOG_PAINT, { ...origin, mode: 2 });
    await until(() => !!clientView().fighters.find(f => f.id === npc.id), "revealed foe");
    await sendMaster({ op: "next" }, () => view().turn === hero.id, "hero turn");
    await sendMaster({ op: "next" }, () => view().turn === npc.id, "next foe turn");
    await sendMaster(command, () => masterEffects.length === 2 && playerEffects.length === 1, "revealed effect reaches player");
    assert.deepEqual(playerEffects[0]?.from, origin);
    assert.equal(playerEffects[0]?.caster, hiddenName);
    await master.leave();
    await player.leave();
  } finally { await server.gracefullyShutdown(false); }
});
