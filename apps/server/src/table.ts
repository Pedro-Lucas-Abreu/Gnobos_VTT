import {LIGHT_SET,LIGHT_VIEW,isLight,type LightKind} from "@gnobos/protocol";
import { Room, type Client } from "@colyseus/core";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { stepFrom, SCENE_GET, SCENE_PUBLISH, SCENE_UPDATE, SCENE_RESULT, GM_CONTEXT_REQUEST, GM_CONTEXT_RESPONSE, APPEARANCE_SET, SPELL_EFFECT, type SpellEffect, MAP_VIEW, COMBAT, COMBAT_VIEW, COMBAT_IMPACT, COMBAT_CAST_RESULT, type CombatCastResult, parseCombatOp, DOOR_TOGGLE, FOG_PAINT, BACKUP_GET, BACKUP_PUT, BACKUP_PART, BACKUP_DONE, BACKUP_CHUNK, CUSTOM_GET, CUSTOM_VIEW, CUSTOM_OP, CUSTOM_RESULT, PLACES_GET, PLACES_VIEW, PLACE_OP, PLACE_RESULT, parsePlaceOp, type PlaceOp, parseTableCommand, playerName, type Direction, type GmContextV1, type PublishedSceneV1 } from "@gnobos/protocol";
import { mayExecute } from "./access.ts";
import { spawnCells } from "@gnobos/world/demo";
import { canWalk, type Cell } from "@gnobos/world/terrain";
import {decodeAppearanceId} from "@gnobos/world/characters/ref";
import {sceneCooldown} from "./png.ts";
import {initialScene,prepareScene,prepareSecret,entryCells} from "./scene.ts";
import {MapWorld} from "./world.ts";
import { playerImpact } from "./impact.ts";
import {Combat, type CombatSnapshot} from "./combat.ts";
import {TableFeatures,emptyStash} from "./features.ts";
import {CustomContent} from "./custom.ts";
import srdSpells from "../../../packages/rules/src/data/srd-5.2-spells.ts";
import {OFFLINE_SPELLS} from "../../../packages/rules/src/fixtures.ts";
import {normalizeSearch, validateSpell, type Spell} from "../../../packages/rules/src/spells.ts";
import {Places, type Stash} from "./places.ts";
import { CAMPAIGN_CODE, PLAYER_TOKEN, CampaignStore, hashToken, newMemberId, type Campaign, type Member } from "./store.ts";
import { parseBackup, type Backup } from "./backup.ts";
import { AvatarState, TableState } from "./state.ts";

const colors = ["#e3b56a", "#7bbba8", "#b59ad9", "#d8887d", "#88a9d7", "#d7bf85", "#83aec5", "#b0bf77"];
const MAX_MEMBERS = 32;
/** Live campaign codes, so one saved table is never open twice. */
const openCodes = new Set<string>();
const MAX_OPEN_TABLES = 40;

type JoinOptions = { name?: unknown; token?: unknown; campaign?: unknown; password?: unknown };
/** A session in the room. Only members with a token are remembered after leaving. */
type Seat = { memberId: string; tokenHash?: string };

export class TableRoom extends Room {
  state = new TableState();
  maxClients = 8;
  maxMessagesPerSecond = 60;
  private store: CampaignStore | undefined;
  private published: PublishedSceneV1 = initialScene;
  private entries: Cell[] = [...spawnCells];
  private world = new MapWorld(initialScene);
  private sounds = new Map<string, string>();
  private places = new Places();
  private custom = new CustomContent();
  /** Places left behind, for servers that keep no files. */
  private stashes = new Map<string, string>();
  private lights = new Map<string, LightKind>();
  private lastLight = new Map<string, number>();
  private viewTimer: ReturnType<typeof setTimeout> | undefined;
  private lastPublish=0;
  private lastSceneRequest=new Map<string,number>();
  private gmId: string | undefined;
  private hostId: string | undefined;
  private seats = new Map<string, Seat>();
  private members = new Map<string, Member>();
  private dirty = false;
  /** What the master last chose; the live flag is lifted while they are away. */
  private pauseChoice = false;
  private reconnections = new Map<string, ReturnType<Room["allowReconnection"]>>();
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private restored = false;
  private upload: { sessionId: string; total: number; parts: string[] } | undefined;
  private lastMove = new Map<string, number>();
  private lastDoor = new Map<string, number>();
  private lastCombat = new Map<string, number>();
  /** Idempotent acknowledgement for a bounded number of recent multi-casts in this live room. */
  private castReceipts = new Map<string, CombatCastResult>();
  private combat = this.newCombat();
  private lastAppearance = new Map<string, number>();
  private features = new TableFeatures(this, {
    state: () => this.state, hostId: () => this.hostId, grid: () => this.world.grid,
    explored: cell => this.world.explored(cell),
    memberOf: sessionId => this.seats.get(sessionId)?.memberId ?? sessionId,
    changed: () => this.touch(),
    custom: () => this.custom.view(),
    players: () => [...this.state.players.keys()],
    // Without a campaign store (tests, throwaway servers) sounds stay in memory.
    audio: {
      put: (id, data) => this.store ? this.store.putAudio(id, data) : void this.sounds.set(id, data),
      get: id => this.store ? this.store.getAudio(id) : this.sounds.get(id),
      remove: id => this.store ? this.store.removeAudio(id) : void this.sounds.delete(id),
    },
    fighters: sessionId => {
      const seat = this.seats.get(sessionId);
      return seat ? this.combat.viewFor(seat.memberId, sessionId === this.hostId).fighters : [];
    },
    combat: {
      fighting: () => this.combat.fighting, known: id => this.combat.hasStats(id),
      exhaustion: id => this.combat.exhaustion(id),
      useSlot: (id, slot, min) => { const ok = this.combat.useSlot(id, slot, min); if (ok) { this.sendCombat(); this.touch(); } return ok; },
      useFreeSpell: (id,key,spellId)=>{const ok=this.combat.useFreeSpell(id,key,spellId);if(ok){this.sendCombat();this.touch();}return ok;},
      conditions: id=>this.combat.conditionsOf(id),
        follow: (id, build, next, fresh) => { this.combat.follow(id, build, next, fresh); this.sendCombat(); },
    },
  });
  // Internal preparation reference; never attach private data to the broadcast schema.
  private readonly gmContext: GmContextV1 = { schemaVersion: 1, preparationId: randomUUID() };

  async onCreate(options: JoinOptions & { store?: unknown; createPassword?: string } = {}) {
    // Server definition options override anything a client sends under the same key.
    this.store = options.store instanceof CampaignStore ? options.store : undefined;
    if (openCodes.size >= MAX_OPEN_TABLES) throw new Error("Servidor cheio.");
    this.state.paused = false;
    this.state.sceneRevision=0;
    if (options.campaign !== undefined) this.resume(options);
    else {
      // Reopening needs a member's token; only brand new tables ask for the server password.
      const given = typeof options.password === "string" ? options.password : "";
      if (options.createPassword && !timingSafeEqual(Buffer.from(hashToken(given)), Buffer.from(hashToken(options.createPassword)))) throw new Error("Senha para criar mesas incorreta.");
      if (this.store?.full()) throw new Error("Limite de mesas salvas atingido.");
    }
    openCodes.add(this.roomId);
    await this.setPrivate(true);
    this.onMessage("move", (client, message: unknown) => {
      const command = parseTableCommand("move", message);
      const actor = this.state.players.get(client.sessionId);
      if (!command || command.type !== "move" || !actor || !mayExecute(command, client.sessionId, this.hostId, actor.connected) || this.state.paused) return;
      if ((command.sceneRevision??0)!==this.published.revision || (command.expectedMoves!==undefined&&command.expectedMoves!==actor.moves)) return;
      const { direction } = command;
      const now = Date.now();
      if (now - (this.lastMove.get(client.sessionId) ?? 0) < 100) return;
      this.lastMove.set(client.sessionId, now);
      actor.direction = direction;
      const next = stepFrom(this.world.grid.hex, actor, direction);
      if (!next || !canWalk(this.world.grid, next)) return;
      if (this.combat.blocks(next)) {
        // Bumping into an unseen foe costs the step, so the dark cannot be probed for free.
        if (client.sessionId !== this.hostId && this.combat.ambush(next) && this.combat.step(this.seats.get(client.sessionId)!.memberId)) {
          client.send("table:notice", { ok: false, text: "Algo bloqueia o caminho." });
          this.look();
        }
        return;
      }
      // The master's own token is free to move; everyone else spends their turn.
      if (client.sessionId !== this.hostId && !this.combat.step(this.seats.get(client.sessionId)!.memberId,next)) return;
      actor.x = next.x;
      actor.y = next.y;
      actor.moves++;
      this.look();
      this.touch();
    });
    this.onMessage(COMBAT, (client, message: unknown) => {
      const command = parseCombatOp(message), actor = this.state.players.get(client.sessionId), seat = this.seats.get(client.sessionId);
      if (!actor?.connected || !seat) return;
      const raw=message && typeof message==="object"&&!Array.isArray(message) ? message as Record<string,unknown> : undefined;
      const requestId=raw && (raw.op==="npc:cast"||raw.op==="spell:resolve") &&
        typeof raw.requestId==="string" && /^[a-zA-Z0-9_-]{1,64}$/.test(raw.requestId) ? raw.requestId : undefined;
      const key=requestId ? seat.memberId+":"+requestId : undefined;
      if(key) {
        const prev=this.castReceipts.get(key);
        if(prev) { client.send(COMBAT_CAST_RESULT,prev); return; }
      }
      const receipt=(error?:string)=>{
        if(key&&requestId){
          const result:CombatCastResult={requestId,ok:!error,...(error?{error}:{})};
          this.castReceipts.set(key,result);
          if(this.castReceipts.size>256)this.castReceipts.delete(this.castReceipts.keys().next().value!);
          client.send(COMBAT_CAST_RESULT,result);
        } else if(error) client.send("table:notice",{ok:false,text:error});
      };
      if (!command) { if(key)receipt("Conjuração inválida."); return; }
      const now = Date.now();
      if (now - (this.lastCombat.get(client.sessionId) ?? 0) < 150) { receipt("Aguarde um instante e tente de novo."); return; }
      this.lastCombat.set(client.sessionId, now);
      const refused = this.combat.apply({ id: seat.memberId, gm: client.sessionId === this.hostId, paused: this.state.paused }, command);
      if (refused) { receipt(refused); return; }
      if(command.op==="rest")this.features.openRestPreparation();
      if(command.op==="start")this.features.closeRestPreparation();
      // Visibility is worked out again first, so a moved foe is judged by where it is now.
      this.look();
      this.touch();
      receipt();
    });
    this.onMessage(DOOR_TOGGLE, (client, message: unknown) => {
      const command = parseTableCommand(DOOR_TOGGLE, message);
      const actor = this.state.players.get(client.sessionId);
      if (command?.type !== "door:toggle" || !actor || !mayExecute(command, client.sessionId, this.hostId, actor.connected)) return;
      const gm = client.sessionId === this.hostId;
      if (!gm && this.state.paused) return;
      const now = Date.now();
      if (now - (this.lastDoor.get(client.sessionId) ?? 0) < 250) return;
      this.lastDoor.set(client.sessionId, now);
      const occupied = (cell: Cell) => this.combat.blocks(cell) || [...this.state.players.values()].some(a => a.x === cell.x && a.y === cell.y);
      if (!this.world.toggleDoor(command.id, actor, gm, occupied)) return;
      this.look();
      this.touch();
    });
    this.onMessage(LIGHT_SET, (client, message: unknown) => {
      const command = parseTableCommand(LIGHT_SET, message), actor = this.state.players.get(client.sessionId), seat = this.seats.get(client.sessionId);
      if (command?.type !== "light:set" || !actor || !seat || !mayExecute(command, client.sessionId, this.hostId, actor.connected)) return;
      // Anything that is not a light source is just asking what this character holds.
      if (!isLight(command.light)) return this.sendLight(client);
      const now = Date.now();
      if ((client.sessionId !== this.hostId && this.state.paused) || now - (this.lastLight.get(client.sessionId) ?? 0) < 250) return this.sendLight(client);
      this.lastLight.set(client.sessionId, now);
      this.lights.set(seat.memberId, command.light);
      this.sendLight(client);
      this.look();
      this.touch();
    });
    this.onMessage(FOG_PAINT, (client, message: unknown) => {
      const command = parseTableCommand(FOG_PAINT, message);
      if (command?.type !== "fog:paint" || !mayExecute(command, client.sessionId, this.hostId, this.state.players.get(client.sessionId)?.connected === true)) return;
      if (!this.world.paint(command, command.mode)) return;
      this.look();
      this.touch();
    });
    this.onMessage(BACKUP_GET, (client, message: unknown) => {
      const command = parseTableCommand(BACKUP_GET, message);
      if (command && mayExecute(command, client.sessionId, this.hostId, this.state.players.get(client.sessionId)?.connected === true)) this.sendBackup(client);
    });
    this.onMessage(BACKUP_PUT, (client, message: unknown) => {
      const command = parseTableCommand(BACKUP_PUT, message);
      if (command?.type === "backup:put" && mayExecute(command, client.sessionId, this.hostId, this.state.players.get(client.sessionId)?.connected === true)) this.receiveBackup(client, command);
    });
    this.onMessage("pause", (client, message: unknown) => {
      const command = parseTableCommand("pause", message);
      if (command?.type === "pause" && mayExecute(command, client.sessionId, this.hostId, this.state.players.get(client.sessionId)?.connected === true)) {
        this.state.paused = this.pauseChoice = command.paused;
        this.touch();
      }
    });
    this.onMessage(APPEARANCE_SET, (client, message: unknown) => {
      const command = parseTableCommand(APPEARANCE_SET, message);
      // The target is always the sender's own avatar.
      const actor = this.state.players.get(client.sessionId);
      if (command?.type !== "appearance:set" || !actor || !mayExecute(command, client.sessionId, this.hostId, actor.connected)) return;
      const now = Date.now();
      if (now - (this.lastAppearance.get(client.sessionId) ?? 0) < 250) return;
      this.lastAppearance.set(client.sessionId, now);
      try { decodeAppearanceId(command.appearanceId); } catch { return; }
      this.features.forgetSprite(client.sessionId);
      actor.appearanceId = command.appearanceId;
      this.touch();
    });
    this.onMessage(SCENE_GET,(client,message:unknown)=>{
      const command=parseTableCommand(SCENE_GET,message);
      if(command&&mayExecute(command,client.sessionId,this.hostId,this.state.players.get(client.sessionId)?.connected===true)){
        const now=Date.now();
        if(now-(this.lastSceneRequest.get(client.sessionId)??0)<sceneCooldown(this.published.raster?.dataUrl))return;
        this.lastSceneRequest.set(client.sessionId,now);
        client.send(SCENE_UPDATE,this.world.sceneFor(client.sessionId===this.hostId));
        this.sendLight(client);
        if(this.observe()){this.features.publishPoi();this.touch();}
        client.send(MAP_VIEW,this.world.viewFor(client.sessionId,client.sessionId===this.hostId,true));
        this.sendCombat(client);
      }
    });
    this.onMessage(SCENE_PUBLISH,(client,message:unknown)=>{
      const command=parseTableCommand(SCENE_PUBLISH,message);
      if(command?.type!=="scene:publish"||!mayExecute(command,client.sessionId,this.hostId,this.state.players.get(client.sessionId)?.connected===true))return;
      const now=Date.now();
      if(now-this.lastPublish<sceneCooldown(this.published.raster?.dataUrl)){client.send(SCENE_RESULT,{ok:false,error:"Aguarde um instante antes de publicar novamente."});return;}
      this.lastPublish=now;
      try{
        const next=prepareScene(command.document,this.published.revision+1);
        const world=new MapWorld(next,prepareSecret(command.document));
        this.combat.resetMap();
        this.arrive(next,world);
        this.features.resetScene();
        this.sendPlaces();
        this.look();
        client.send(SCENE_RESULT,{ok:true,revision:next.revision});
        this.touch();
      }catch(error){client.send(SCENE_RESULT,{ok:false,error:error instanceof Error?error.message:"Mapa inválido."});}
    });
    this.onMessage(GM_CONTEXT_REQUEST, (client, message: unknown) => {
      const command = parseTableCommand(GM_CONTEXT_REQUEST, message);
      if (command && mayExecute(command, client.sessionId, this.hostId, this.state.players.get(client.sessionId)?.connected === true)) {
        // Unicast only, never broadcast and never place this on TableState.
        client.send(GM_CONTEXT_RESPONSE, { schemaVersion: 1, preparationId: this.gmContext.preparationId });
      }
    });
    this.onMessage(CUSTOM_GET, client => { if (this.seats.has(client.sessionId)) client.send(CUSTOM_VIEW, this.custom.view()); });
    this.onMessage(CUSTOM_OP, (client, message: unknown) => {
      if (client.sessionId !== this.hostId || !this.state.players.get(client.sessionId)?.connected) return;
      try { this.custom.apply(message); }
      catch (error) { client.send(CUSTOM_RESULT, { ok: false, error: error instanceof Error ? error.message : "Não foi possível guardar." }); return; }
      for (const other of this.clients) other.send(CUSTOM_VIEW, this.custom.view());
      client.send(CUSTOM_RESULT, { ok: true });
      this.touch();
    });
    this.onMessage(PLACES_GET, client => { if (this.seats.has(client.sessionId)) this.sendPlaces(client); });
    this.onMessage(PLACE_OP, (client, message: unknown) => {
      const command = parsePlaceOp(message);
      if (!command || client.sessionId !== this.hostId || !this.state.players.get(client.sessionId)?.connected) return;
      let refused: string | undefined;
      try { refused = this.changePlaces(command); }
      catch (error) { refused = error instanceof Error ? error.message : "Não foi possível mudar os lugares."; }
      client.send(PLACE_RESULT, refused ? { ok: false, error: refused } : { ok: true });
    });
    this.features.register();
  }

  private getStash(id: string): Stash | undefined {
    const text = this.store ? this.store.getPlace(this.roomId, id) : this.stashes.get(id);
    return text === undefined ? undefined : JSON.parse(text) as Stash;
  }
  private putStash(id: string, stash: Stash) {
    const text = JSON.stringify(stash);
    if (this.store) this.store.putPlace(this.roomId, id, text);
    else this.stashes.set(id, text);
  }
  private sendPlaces(only?: Client) {
    for (const client of only ? [only] : this.clients) client.send(PLACES_VIEW, this.places.view(client.sessionId === this.hostId, this.published.scene.title));
  }

  /** Master only. Returns why it was refused. */
  private changePlaces(command: PlaceOp): string | undefined {
    if (command.op === "add") {
      if (this.places.full) return "A rede já tem o máximo de lugares.";
      const published = prepareScene(command.document, 1);
      const map = new MapWorld(published, prepareSecret(command.document)).snapshot();
      this.putStash(this.places.add(command.name), { published, map, foes: [], features: emptyStash() });
    } else if (command.op === "go") {
      if (command.id === this.places.data.current || !this.places.find(command.id)) return "Escolha outro lugar.";
      const next = this.getStash(command.id);
      if (!next) return "O mapa desse lugar não foi encontrado no servidor.";
      const foes = this.combat.takeFoes();
      this.putStash(this.places.data.current, { published: this.published, map: this.world.snapshot(), foes, features: this.features.stashScene(foes.map(f => f.npc.id)) });
      this.places.travel(command.id, this.published.scene.title);
      const { seen, ...secret } = next.map;
      // Revisions only go up, or clients would ignore a map they consider older.
      // The header shows where the group is, by the name the master gave the place.
      const title = this.places.find(command.id)!.name ?? next.published.scene.title;
      const published = { ...next.published, revision: this.published.revision + 1, scene: { ...next.published.scene, title } };
      const world = new MapWorld(published, secret, seen);
      this.arrive(published, world);
      this.combat.putFoes(next.foes);
      this.features.loadScene(next.features);
      this.look();
    } else {
      if (!this.places.edit(command)) return "Não foi possível fazer isso com esse lugar.";
      if (command.op === "remove") { this.stashes.delete(command.id); this.store?.removePlace(this.roomId, command.id); }
    }
    this.sendPlaces();
    // Written at once, so the table file never disagrees with the place files for long.
    this.touch();
    if (command.op === "go" || command.op === "add") { clearTimeout(this.saveTimer); this.flush(); }
  }

  /** Puts the whole group at the entrance of another map and sends it to everyone. */
  private arrive(published: PublishedSceneV1, world: MapWorld) {
    const entries = entryCells(published, world.grid);
    this.published = published; this.world = world; this.entries = entries; this.lastMove.clear();
    let index = 0;
    for (const actor of this.state.players.values()) {
      const spot = entries[index++] ?? entries[0]!;
      actor.x = spot.x; actor.y = spot.y; actor.direction = "up"; actor.moves++;
    }
    // Positions remembered for absent members belong to the old map.
    for (const member of this.members.values()) { delete member.x; delete member.y; }
    this.state.sceneRevision = published.revision;
    for (const other of this.clients) other.send(SCENE_UPDATE, this.world.sceneFor(other.sessionId === this.hostId));
  }

  /** Reopens a saved table. Only someone who already belongs to it may wake it. */
  private resume(options: JoinOptions) {
    const { campaign: code, token } = options;
    const denied = new Error("Mesa indisponível.");
    if (typeof code !== "string" || !CAMPAIGN_CODE.test(code) || typeof token !== "string" || !PLAYER_TOKEN.test(token)) throw denied;
    if (openCodes.has(code)) throw denied;
    const saved = this.store?.load(code);
    if (!saved || !Object.hasOwn(saved.members, hashToken(token))) throw denied;
    this.roomId = code;
    this.gmId = saved.gmId;
    this.published = saved.published;
    this.places = new Places(saved.places);
    this.custom = new CustomContent(saved.custom);
    const { seen, ...secret } = saved.map ?? { seen: "", vision: false, doors: [] };
    this.world = new MapWorld(saved.published, secret, seen);
    this.entries = saved.published.revision ? entryCells(saved.published, this.world.grid) : [...spawnCells];
    this.members = new Map(Object.entries(saved.members));
    this.pauseChoice = saved.paused;
    this.state.paused = saved.paused;
    this.state.sceneRevision = saved.published.revision;
    this.features.restore(saved.features);
    this.lights = new Map(saved.lights ?? []);
    this.combat = this.newCombat(saved.combat);
    this.combat.prune(new Set(Object.values(saved.members).map(m => m.id)));
  }

  onJoin(client: Client, options: JoinOptions = {}) {
    const token = typeof options.token === "string" && PLAYER_TOKEN.test(options.token) ? options.token : undefined;
    let tokenHash = token ? hashToken(token) : undefined;
    let member = tokenHash ? this.members.get(tokenHash) : undefined;
    const held = member ? [...this.seats].find(([, seat]) => seat.tokenHash === tokenHash)?.[0] : undefined;
    if (held !== undefined) {
      // A dropped seat (reload, lost network) is handed to its owner. A live one means
      // a second tab, which joins as a guest instead of sharing the seat.
      if (this.state.players.get(held)?.connected) { member = undefined; tokenHash = undefined; }
      else this.release(held);
    }
    const returning = member !== undefined;
    if (!member) {
      if (tokenHash && this.members.size >= MAX_MEMBERS && !this.evictMember()) tokenHash = undefined;
      member = { id: newMemberId(), name: "", color: colors[(this.members.size || this.seats.size) % colors.length]!, appearanceId: "", direction: "up" };
      if (tokenHash) this.members.set(tokenHash, member);
    }
    this.seats.set(client.sessionId, { memberId: member.id, tokenHash });
    // The role comes from who created the table, never from anything the client claims.
    this.gmId ??= member.id;
    const gm = this.gmId === member.id;
    if (gm) { this.hostId = client.sessionId; this.state.paused = this.pauseChoice; }
    const actor = new AvatarState();
    member.name = returning && typeof options.name !== "string" ? member.name : playerName(options.name);
    actor.name = member.name;
    actor.role = gm ? "gm" : "player";
    const free = (p: Cell) => !this.combat.blocks(p) && ![...this.state.players.values()].some(a => a.x === p.x && a.y === p.y);
    const kept = member.x !== undefined && member.y !== undefined ? { x: member.x, y: member.y } : undefined;
    // Doors move during play, so the way in is worked out again for each arrival.
    if (this.published.revision) this.entries = entryCells(this.published, this.world.grid);
    const spot = kept && canWalk(this.world.grid, kept) && free(kept) ? kept : this.entries.find(free) ?? this.entries[0]!;
    actor.x = spot.x; actor.y = spot.y; actor.direction = member.direction as Direction;
    actor.color = member.color;
    actor.connected = true; actor.moves = 0; actor.appearanceId = member.appearanceId;
    this.state.players.set(client.sessionId, actor);
    if (!gm) this.combat.join(member.id);
    this.look();
    this.touch();
  }

  async onDrop(client: Client) {
    const actor = this.state.players.get(client.sessionId);
    if (actor) actor.connected = false;
    try {
      const reconnection = this.allowReconnection(client, 30);
      this.reconnections.set(client.sessionId, reconnection);
      await reconnection;
    } catch { this.removePlayer(client.sessionId); }
    finally { this.reconnections.delete(client.sessionId); }
  }

  onReconnect(client: Client) {
    const actor = this.state.players.get(client.sessionId);
    if (actor) actor.connected = true;
    // Updates sent while the connection was down are lost, so send the whole view again.
    this.world.forgetSession(client.sessionId);
    this.look();
  }

  onLeave(client: Client) {
    this.removePlayer(client.sessionId);
  }

  onDispose() {
    clearTimeout(this.saveTimer);
    clearTimeout(this.viewTimer);
    this.flush();
    openCodes.delete(this.roomId);
  }

  /** Frees a dropped seat for its owner and cancels the old session's way back. */
  private release(sessionId: string) {
    const pending = this.reconnections.get(sessionId);
    this.removePlayer(sessionId);
    pending?.reject();
  }

  /** Makes room by forgetting whoever has been away longest, never the master. */
  private evictMember(): boolean {
    const seated = new Set([...this.seats.values()].map(seat => seat.tokenHash));
    const away = [...this.members].filter(([hash, m]) => m.id !== this.gmId && !seated.has(hash))
      .sort((a, b) => (a[1].seen ?? 0) - (b[1].seen ?? 0))[0];
    if (!away) return false;
    this.members.delete(away[0]);
    this.features.forget(away[1].id);
    this.combat.forget(away[1].id);
    return true;
  }

  private removePlayer(id: string) {
    const seat = this.seats.get(id);
    if (!seat) return;
    this.remember(id);
    this.features.remove(id, seat.tokenHash !== undefined);
    // A guest cannot return, so they leave the fight too.
    if (seat.tokenHash === undefined) this.combat.forget(seat.memberId);
    this.seats.delete(id);
    this.state.players.delete(id);
    this.combat.skipIdle();
    this.lastMove.delete(id);
    this.lastAppearance.delete(id);
    this.lastSceneRequest.delete(id);
    this.lastDoor.delete(id);
    this.lastCombat.delete(id);
    this.world.forgetSession(id);
    this.look();
    // The host isn't silently reassigned to a joining player.
    if (id === this.hostId) this.state.paused = false;
    this.touch();
  }

  private remember(sessionId: string) {
    const hash = this.seats.get(sessionId)?.tokenHash, actor = this.state.players.get(sessionId);
    const member = hash ? this.members.get(hash) : undefined;
    if (member && actor) Object.assign(member, { x: actor.x, y: actor.y, direction: actor.direction, appearanceId: actor.appearanceId, seen: Date.now() });
  }

  /** Groups bursts of steps into one update of what each session may see. */
  private look() {
    this.viewTimer ??= setTimeout(() => {
      this.viewTimer = undefined;
      try {
        const changed = this.observe();
        for (const client of this.clients) client.send(MAP_VIEW, this.world.viewFor(client.sessionId, client.sessionId === this.hostId, false));
        if (changed) this.features.publishPoi();
        this.sendCombat();
      } catch (error) { console.error("Could not update the map view", this.roomId, error); }
    }, 40);
  }

  private newCombat(saved?: CombatSnapshot): Combat {
    return new Combat({
      heroes: () => [...this.state.players].flatMap(([sessionId, a]) => {
        const seat = this.seats.get(sessionId);
        return seat && sessionId !== this.hostId && a.role !== "gm" ? [{ id: seat.memberId, name: a.name, x: a.x, y: a.y }] : [];
      }),
      sheetOf: id => this.features.sheetOf(id),
      grid: () => this.world.grid,
      seen: cell => this.world.sees(cell),
      effect: (spell, caster, from, to) => {
        const effect: SpellEffect = { name: spell.name, level: spell.slot ? 1 : 0, visual: spell.visual, color: spell.color, x: to.x, y: to.y, caster, from: { x: from.x, y: from.y } };
        for (const client of this.clients) {
          if (client.sessionId === this.hostId || (this.world.sees(from) && this.world.sees(to))) client.send(SPELL_EFFECT, effect);
        }
      },
      mapEffect: (effect, originalCaster=effect.from, publicSequence) => {
        for (const client of this.clients) {
          if (client.sessionId === this.hostId) { client.send(SPELL_EFFECT,effect); continue; }
          // A secondary chain arc from a visible primary must not identify a hidden original caster.
          if (!this.world.sees(originalCaster) || !this.world.sees(effect.from)) continue;
          const projection=publicSequence===undefined?effect:{...effect,sequence:publicSequence};
          const cells = effect.cells?.filter(cell => this.world.sees(cell));
          if (cells?.length) {
            const point = this.world.sees(effect) ? effect : cells[0]!;
            client.send(SPELL_EFFECT,{...projection,x:point.x,y:point.y,cells});
          } else if (!effect.cells && this.world.sees(effect)) client.send(SPELL_EFFECT,projection);
        }
      },
      impact: (impact,audience) => {
        const visible = audience?.gmOnly ? undefined : playerImpact(audience?.sequence===undefined?impact:{...impact,sequence:audience.sequence}, cell => this.world.sees(cell));
        for (const client of this.clients) {
          const projected = client.sessionId === this.hostId ? impact : visible;
          if (projected) client.send(COMBAT_IMPACT, projected);
        }
      },
      masterAway: () => !this.hostId || !this.state.players.get(this.hostId)?.connected,
    }, saved);
  }

  /** Each session gets its own projection of the fight. */
  private sendCombat(only?: Client) {
    for (const client of only ? [only] : this.clients) {
      const seat = this.seats.get(client.sessionId);
      if (seat) { client.send(COMBAT_VIEW, this.combat.viewFor(seat.memberId, client.sessionId === this.hostId)); this.features.sendTokens(client); }
    }
  }

  /** The master's own token does not reveal the map to the party. */
  private observe() {
    return this.world.observe([...this.state.players].filter(([id]) => id !== this.hostId).map(([id, a]) => ({ id, cell: { x: a.x, y: a.y }, light: this.lights.get(this.seats.get(id)?.memberId ?? "") })));
  }

  private sendLight(client: Client) {
    client.send(LIGHT_VIEW, this.lights.get(this.seats.get(client.sessionId)?.memberId ?? "") ?? "torch");
  }

  private campaign(): Campaign {
    for (const sessionId of this.seats.keys()) this.remember(sessionId);
    return {
      version: 1, code: this.roomId, gmId: this.gmId!, paused: this.pauseChoice,
      members: Object.fromEntries(this.members), published: this.published,
      map: this.world.snapshot(),
      places: this.places.data,
      custom: this.custom.view(),
      combat: this.combat.snapshot(),
      lights: [...this.lights],
      features: this.features.snapshot(new Set([...this.members.values()].map(m => m.id))),
    };
  }

  private sendBackup(client: Client) {
    const campaign = this.campaign();
    const audio = (campaign.features.audio?.files ?? []).flatMap(({ id }): [string, string][] => {
      const data = this.store ? this.store.getAudio(id) : this.sounds.get(id);
      return data ? [[id, data]] : [];
    });
    const places = this.places.data.list.filter(p => p.id !== this.places.data.current).flatMap(({ id }): [string, string][] => {
      const stash = this.getStash(id);
      return stash ? [[id, JSON.stringify(stash)]] : [];
    });
    const backup: Backup = { kind: "gnobos-backup", version: 1, campaign, audio, places };
    const text = JSON.stringify(backup), total = Math.ceil(text.length / BACKUP_CHUNK);
    for (let index = 0; index < total; index++) client.send(BACKUP_PART, { index, total, part: text.slice(index * BACKUP_CHUNK, (index + 1) * BACKUP_CHUNK) });
  }

  private receiveBackup(client: Client, { index, total, part, key }: { index: number; total: number; part: string; key: string }) {
    if (index === 0) this.upload = { sessionId: client.sessionId, total, parts: [] };
    const upload = this.upload;
    if (!upload || upload.sessionId !== client.sessionId || upload.total !== total || upload.parts.length !== index) return;
    upload.parts.push(part);
    if (upload.parts.length < total) return;
    this.upload = undefined;
    const refused = this.restoreBackup(client, upload.parts.join(""), key);
    if (refused) client.send(BACKUP_DONE, { error: refused });
  }

  /** Writes the file back as a saved table under its own code. The sender takes the master's seat.
   *  `key` is the token this browser already holds for that code, when it has one. */
  private restoreBackup(client: Client, text: string, key: string): string | undefined {
    const store = this.store;
    const hash = PLAYER_TOKEN.test(key) ? hashToken(key) : this.seats.get(client.sessionId)?.tokenHash;
    if (!store || !hash) return "Este servidor não guarda mesas.";
    const backup = parseBackup(text);
    if (!backup) return "Esse arquivo não é um backup válido do Gnobos.";
    const { campaign, audio, places = [] } = backup, code = campaign.code, here = code === this.roomId;
    if (!here) {
      if (openCodes.has(code)) return "A mesa desse backup está aberta. Todos precisam sair dela; espere meio minuto e tente de novo.";
      const saved = store.load(code);
      if (saved && saved.members[hash]?.id !== saved.gmId) return "Só o mestre dessa mesa pode substituí-la.";
    }
    // Whoever restores is the master from now on, even from a new browser.
    const master = Object.entries(campaign.members).find(([, m]) => m.id === campaign.gmId)!;
    const theirs = campaign.members[hash];
    if (theirs && theirs.id !== campaign.gmId) return "Este navegador já é de um jogador dessa mesa.";
    delete campaign.members[master[0]];
    campaign.members[hash] = master[1];
    try {
      // Build the parts that could fail before anything on disk changes.
      const { seen, ...secret } = campaign.map ?? { seen: "", vision: false, doors: [] };
      new MapWorld(campaign.published, secret, seen);
      this.newCombat(campaign.combat);
      new CustomContent(campaign.custom);
      for (const [, data] of places) {
        const { published, map: { seen: known, ...hidden } } = JSON.parse(data) as Stash;
        new MapWorld(published, hidden, known);
      }
      for (const [id, data] of audio) if (store.getAudio(id) === undefined) store.putAudio(id, data);
      store.keep(code);
      for (const [id, data] of places) store.putPlace(code, id, data);
      store.save(campaign);
    } catch (error) {
      console.error("Could not restore a table", code, error);
      return "Não foi possível restaurar esse backup.";
    }
    client.send(BACKUP_DONE, { code });
    if (here) {
      // The open table must not write over the restored file while it closes.
      this.restored = true;
      this.broadcast("table:notice", { ok: true, text: "O mestre restaurou um backup. Entre na mesa de novo." });
      setTimeout(() => void this.disconnect(), 200);
    }
  }

  /** Saves shortly after a change, grouping bursts such as walking. */
  private touch() {
    if (!this.store) return;
    this.dirty = true;
    this.saveTimer ??= setTimeout(() => this.flush(), 1500);
  }

  private flush() {
    this.saveTimer = undefined;
    // A table whose creator kept no token could never be resumed, so it is not written.
    if (this.restored || !this.dirty || !this.store || !CAMPAIGN_CODE.test(this.roomId) || !this.members.size) return;
    this.dirty = false;
    const campaign = this.campaign();
    try { this.store.save(campaign); }
    catch (error) {
      console.error("Could not save table", this.roomId, error);
      this.broadcast("table:notice", { ok: false, text: "A mesa não pôde ser salva no servidor." });
      this.dirty = true;
      this.saveTimer = setTimeout(() => this.flush(), 15000);
    }
  }
}
