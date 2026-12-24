import { Room, type Client } from "@colyseus/core";
import { DELTA, moveDirection, playerName } from "@gnobos/protocol";
import { demoTerrain, spawnCells } from "@gnobos/world/demo";
import { canWalk } from "@gnobos/world/terrain";
import { AvatarState, TableState } from "./state.ts";

const colors = ["#e3b56a", "#7bbba8", "#b59ad9", "#d8887d", "#88a9d7", "#d7bf85", "#83aec5", "#b0bf77"];

export class TableRoom extends Room {
  state = new TableState();
  maxClients = 8;
  private terrain = demoTerrain();
  private hostId: string | undefined;
  private lastMove = new Map<string, number>();

  async onCreate() {
    await this.setPrivate(true);
    this.state.paused = false;
    this.onMessage("move", (client, message: unknown) => {
      const direction = moveDirection(message);
      const actor = this.state.players.get(client.sessionId);
      if (!direction || !actor?.connected || this.state.paused) return;
      const now = Date.now();
      if (now - (this.lastMove.get(client.sessionId) ?? 0) < 100) return;
      this.lastMove.set(client.sessionId, now);
      actor.direction = direction;
      const [dx, dy] = DELTA[direction];
      const next = { x: actor.x + dx, y: actor.y + dy };
      if (!canWalk(this.terrain, next)) return;
      actor.x = next.x;
      actor.y = next.y;
      actor.moves++;
    });
    this.onMessage("pause", (client, message: unknown) => {
      if (client.sessionId === this.hostId && typeof message === "boolean") {
        this.state.paused = message;
      }
    });
  }

  onJoin(client: Client, options: { name?: unknown } = {}) {
    const index = [...this.state.players.values()].length;
    const spot = spawnCells.find(p => ![...this.state.players.values()].some(a => a.x === p.x && a.y === p.y)) ?? spawnCells[0]!;
    if (!this.hostId) this.hostId = client.sessionId;
    const actor = new AvatarState();
    actor.name = playerName(options?.name);
    actor.role = this.hostId === client.sessionId ? "gm" : "player";
    actor.x = spot.x; actor.y = spot.y; actor.direction = "up";
    actor.color = colors[index % colors.length]!;
    actor.connected = true; actor.moves = 0;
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
    // The host isn't silently reassigned to a joining player.
    if (id === this.hostId) this.state.paused = false;
  }
}
