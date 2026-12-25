import { Room, type Client } from "@colyseus/core";
import { randomUUID } from "node:crypto";
import { DELTA, SCENE_GET, SCENE_PUBLISH, SCENE_UPDATE, SCENE_RESULT, GM_CONTEXT_REQUEST, GM_CONTEXT_RESPONSE, APPEARANCE_SET, parseTableCommand, playerName, type GmContextV1 } from "@gnobos/protocol";
import { mayExecute } from "./access.ts";
import { spawnCells } from "@gnobos/world/demo";
import { canWalk } from "@gnobos/world/terrain";
import {decodeAppearanceId} from "@gnobos/world/characters/ref";
import {sceneCooldown} from "./png.ts";
import {initialScene,prepareScene,entryCells} from "./scene.ts";
import {TableFeatures} from "./features.ts";
import { AvatarState, TableState } from "./state.ts";

const colors = ["#e3b56a", "#7bbba8", "#b59ad9", "#d8887d", "#88a9d7", "#d7bf85", "#83aec5", "#b0bf77"];

export class TableRoom extends Room {
  state = new TableState();
  maxClients = 8;
  private published = initialScene;
  private entries = [...spawnCells];
  private lastPublish=0;
  private lastSceneRequest=new Map<string,number>();
  private hostId: string | undefined;
  private lastMove = new Map<string, number>();
  private lastAppearance = new Map<string, number>();
  private features = new TableFeatures(this, {
    state: () => this.state, hostId: () => this.hostId, grid: () => this.published.scene.grid,
  });
  // Internal preparation reference; never attach private data to the broadcast schema.
  private readonly gmContext: GmContextV1 = { schemaVersion: 1, preparationId: randomUUID() };

  async onCreate() {
    await this.setPrivate(true);
    this.state.paused = false;
    this.state.sceneRevision=0;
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
      const [dx, dy] = DELTA[direction];
      const next = { x: actor.x + dx, y: actor.y + dy };
      if (!canWalk(this.published.scene.grid, next)) return;
      actor.x = next.x;
      actor.y = next.y;
      actor.moves++;
    });
    this.onMessage("pause", (client, message: unknown) => {
      const command = parseTableCommand("pause", message);
      if (command?.type === "pause" && mayExecute(command, client.sessionId, this.hostId, this.state.players.get(client.sessionId)?.connected === true)) {
        this.state.paused = command.paused;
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
    });
    this.onMessage(SCENE_GET,(client,message:unknown)=>{
      const command=parseTableCommand(SCENE_GET,message);
      if(command&&mayExecute(command,client.sessionId,this.hostId,this.state.players.get(client.sessionId)?.connected===true)){
        const now=Date.now();
        if(now-(this.lastSceneRequest.get(client.sessionId)??0)<sceneCooldown(this.published.raster?.dataUrl))return;
        this.lastSceneRequest.set(client.sessionId,now);
        client.send(SCENE_UPDATE,this.published);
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
        const entries=entryCells(next);
        this.published=next;this.entries=entries;this.lastMove.clear();
        let index=0;
        for(const actor of this.state.players.values()){
          const spot=entries[index++]??entries[0]!;
          actor.x=spot.x;actor.y=spot.y;actor.direction="up";actor.moves++;
        }
        this.state.sceneRevision=next.revision;
        this.broadcast(SCENE_UPDATE,next);
        this.features.resetScene();
        client.send(SCENE_RESULT,{ok:true,revision:next.revision});
      }catch(error){client.send(SCENE_RESULT,{ok:false,error:error instanceof Error?error.message:"Mapa inválido."});}
    });
    this.onMessage(GM_CONTEXT_REQUEST, (client, message: unknown) => {
      const command = parseTableCommand(GM_CONTEXT_REQUEST, message);
      if (command && mayExecute(command, client.sessionId, this.hostId, this.state.players.get(client.sessionId)?.connected === true)) {
        // Unicast only, never broadcast and never place this on TableState.
        client.send(GM_CONTEXT_RESPONSE, { schemaVersion: 1, preparationId: this.gmContext.preparationId });
      }
    });
    this.features.register();
  }

  onJoin(client: Client, options: { name?: unknown } = {}) {
    const index = [...this.state.players.values()].length;
    const spot = this.entries.find(p => ![...this.state.players.values()].some(a => a.x === p.x && a.y === p.y)) ?? this.entries[0]!;
    if (!this.hostId) this.hostId = client.sessionId;
    const actor = new AvatarState();
    actor.name = playerName(options?.name);
    actor.role = this.hostId === client.sessionId ? "gm" : "player";
    actor.x = spot.x; actor.y = spot.y; actor.direction = "up";
    actor.color = colors[index % colors.length]!;
    actor.connected = true; actor.moves = 0; actor.appearanceId = "";
    this.state.players.set(client.sessionId, actor);
  }

  async onDrop(client: Client) {
    const actor = this.state.players.get(client.sessionId);
    if (actor) actor.connected = false;
    try { await this.allowReconnection(client, 30); }
    catch { this.removePlayer(client.sessionId); }
  }

  onReconnect(client: Client) {
    const actor = this.state.players.get(client.sessionId);
    if (actor) actor.connected = true;
  }

  onLeave(client: Client) {
    this.removePlayer(client.sessionId);
  }

  private removePlayer(id: string) {
    this.state.players.delete(id);
    this.lastMove.delete(id);
    this.lastAppearance.delete(id);
    this.lastSceneRequest.delete(id);
    this.features.remove(id);
    // The host isn't silently reassigned to a joining player.
    if (id === this.hostId) this.state.paused = false;
  }
}
