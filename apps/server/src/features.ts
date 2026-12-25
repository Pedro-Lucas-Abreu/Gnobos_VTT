import { createHash } from "node:crypto";
import type { Client, Room } from "@colyseus/core";
import {
  NOTICE, POI_GET, POI_GM, POI_INTERACT, POI_OVERRIDE, POI_SAVE, POI_VIEW,
  SPELL_CAST, SPELL_EFFECT, SPRITE_DATA, SPRITE_GET, SPRITE_SET,
  parseTableCommand, type SpellEffect, type TableCommand,
} from "@gnobos/protocol";
import { validateAppearance, type SpriteAppearance } from "@gnobos/world/characters/appearance";
import { initialPoiState, interact, overridePoi, projectPoi } from "@gnobos/world/interactions/engine";
import { validatePoiScene } from "@gnobos/world/interactions/validate";
import type { PoiScene, PoiState, TrustedActor } from "@gnobos/world/interactions/model";
import type { Grid } from "@gnobos/world/terrain";
import { mayExecute } from "./access.ts";
import { validatePublishedPng } from "./png.ts";

type Actor = { name: string; role: string; x: number; y: number; connected: boolean; appearanceId: string };
type Host = {
  state: () => { players: { get(id: string): Actor | undefined }; paused: boolean };
  hostId: () => string | undefined;
  grid: () => Grid;
};
type Handler<K extends TableCommand["type"]> = (client: Client, actor: Actor, command: Extract<TableCommand, { type: K }>) => void;

const emptyScene = (): PoiScene => ({ schemaVersion: 1, id: "mesa", points: [] });

/** Sprites, spell announcements and points of interest. All state lives in the room's memory. */
export class TableFeatures {
  private sprites = new Map<string, { id: string; sprite: SpriteAppearance }>();
  private scene = emptyScene();
  private poi: PoiState = initialPoiState(emptyScene());
  private last = new Map<string, number>();
  private room: Room;
  private host: Host;

  constructor(room: Room, host: Host) { this.room = room; this.host = host; }

  register() {
    this.on(SPRITE_SET, 3000, (client, actor, command) => {
      try {
        const value = validateAppearance(command.sprite);
        if (value.kind !== "sprite") throw new Error("Sprite inválido.");
        const dataUrl = validatePublishedPng(value.image.dataUrl, value.image.width, value.image.height);
        const sprite = { ...value, image: { ...value.image, dataUrl } };
        const id = "sprite:" + createHash("sha256").update(JSON.stringify(sprite)).digest("hex").slice(0, 32);
        this.sprites.set(client.sessionId, { id, sprite });
        actor.appearanceId = id;
        client.send(NOTICE, { ok: true, text: "Sprite aplicado." });
      } catch (error) {
        client.send(NOTICE, { ok: false, text: error instanceof Error ? error.message : "Sprite inválido." });
      }
    });
    // Limited per requested sprite, so joining a table with several sprites is not throttled.
    this.on(SPRITE_GET, 2000, (client, _actor, command) => {
      const found = [...this.sprites.values()].find(entry => entry.id === command.id);
      if (found) client.send(SPRITE_DATA, found);
    }, command => command.id);
    this.on(SPELL_CAST, 1000, (client, actor, command) => {
      const { spell } = command, grid = this.host.grid();
      if (this.host.state().paused && client.sessionId !== this.host.hostId()) return this.notice(client, false, "A mesa está pausada.");
      if (spell.x >= grid.width || spell.y >= grid.height) return this.notice(client, false, "Alvo fora do mapa.");
      const effect: SpellEffect = { ...spell, caster: actor.name, from: { x: actor.x, y: actor.y } };
      this.room.broadcast(SPELL_EFFECT, effect);
    });
    this.on(POI_GET, 200, client => this.sendPoi(client));
    // Host only, and a save dropped silently would lose the edit, so the limit is short.
    this.on(POI_SAVE, 50, (client, _actor, command) => {
      try {
        const next = validatePoiScene(command.scene);
        const grid = this.host.grid(), cells = new Set<string>();
        for (const point of next.points) {
          const { x, y } = point.position;
          if (x >= grid.width || y >= grid.height) throw new Error("Há um ponto fora do mapa.");
          if (cells.has(`${x},${y}`)) throw new Error("Já existe um ponto nessa casa.");
          cells.add(`${x},${y}`);
        }
        // Points that did not change keep what already happened to them.
        const before = new Map(this.scene.points.map(p => [p.id, JSON.stringify(p)]));
        const fresh = initialPoiState(next);
        const points = fresh.points.map((runtime, i) =>
          before.get(runtime.id) === JSON.stringify(next.points[i]) ? this.poi.points.find(r => r.id === runtime.id) ?? runtime : runtime);
        this.scene = next;
        this.poi = { ...this.poi, revision: this.poi.revision + 1, points };
        this.publishPoi();
        this.notice(client, true, "Pontos de interesse salvos.");
      } catch (error) {
        this.notice(client, false, error instanceof Error ? error.message : "Pontos inválidos.");
      }
    });
    this.on(POI_INTERACT, 700, (client, actor, command) => {
      if (this.host.state().paused) return this.notice(client, false, "A mesa está pausada.");
      const result = interact(this.scene, this.poi, this.trusted(client.sessionId, actor), command);
      if (!result.ok) {
        this.sendPoi(client);
        return this.notice(client, false, result.reason === "stale" ? "Algo mudou. Tente de novo." : "Nada acontece.");
      }
      this.poi = result.state;
      this.publishPoi();
      this.notice(client, true, result.messages.join(" ") || "Feito.");
    });
    this.on(POI_OVERRIDE, 200, (client, actor, command) => {
      const result = overridePoi(this.scene, this.poi, this.trusted(client.sessionId, actor), command.poiId, command.operation, command.expectedRevision);
      if (!result.ok) { this.sendPoi(client); return this.notice(client, false, "Operação indisponível."); }
      this.poi = result.state;
      this.publishPoi();
    });
  }

  forgetSprite(sessionId: string) { this.sprites.delete(sessionId); }
  remove(sessionId: string) {
    this.sprites.delete(sessionId);
    for (const key of this.last.keys()) if (key.startsWith(sessionId + " ")) this.last.delete(key);
  }
  /** A new map makes old positions meaningless. */
  resetScene() {
    this.scene = emptyScene();
    this.poi = { ...initialPoiState(this.scene), revision: this.poi.revision + 1 };
    this.publishPoi();
  }

  private on<K extends TableCommand["type"]>(type: K, cooldown: number, handler: Handler<K>, key: (c: Extract<TableCommand, { type: K }>) => string = () => "") {
    this.room.onMessage(type, (client: Client, message: unknown) => {
      const command = parseTableCommand(type, message);
      const actor = this.host.state().players.get(client.sessionId);
      if (command?.type !== type || !actor || !mayExecute(command, client.sessionId, this.host.hostId(), actor.connected)) return;
      const typed = command as Extract<TableCommand, { type: K }>;
      const slot = `${client.sessionId} ${type} ${key(typed)}`, now = Date.now();
      if (now - (this.last.get(slot) ?? 0) < cooldown) return;
      this.last.set(slot, now);
      handler(client, actor, typed);
    });
  }
  private trusted(id: string, actor: Actor): TrustedActor {
    return { id, role: id === this.host.hostId() ? "gm" : "player", position: { x: actor.x, y: actor.y } };
  }
  private notice(client: Client, ok: boolean, text: string) { client.send(NOTICE, { ok, text }); }
  /** Each client gets only its own projection; the full scene goes to the host alone. */
  private sendPoi(client: Client) {
    client.send(POI_VIEW, projectPoi(this.scene, this.poi, client.sessionId));
    if (client.sessionId === this.host.hostId()) client.send(POI_GM, { scene: this.scene, state: this.poi });
  }
  private publishPoi() { for (const client of this.room.clients) this.sendPoi(client); }
}
