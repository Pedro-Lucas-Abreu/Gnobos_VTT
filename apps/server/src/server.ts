import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ROOM } from "@gnobos/protocol";
import { TableRoom } from "./table.ts";

export function createGameServer() {
  const server = new Server({ transport: new WebSocketTransport({maxPayload: 13 * 1024 * 1024}), gracefullyShutdown: false });
  server.define(ROOM, TableRoom);
  return server;
}
