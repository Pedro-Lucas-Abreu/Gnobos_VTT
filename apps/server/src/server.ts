import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ROOM } from "@gnobos/protocol";
import { TableRoom } from "./table.ts";
import { CampaignStore } from "./store.ts";
import { serveClient } from "./static.ts";

export function createGameServer(options: { dataDir?: string; clientDir?: string; createPassword?: string } = {}) {
  const { dataDir, clientDir, createPassword } = options;
  const server = new Server({
    transport: new WebSocketTransport({maxPayload: 13 * 1024 * 1024}), gracefullyShutdown: false,
    ...(clientDir ? { express: serveClient(clientDir) } : {}),
  });
  // Without a data directory tables live only in memory.
  server.define(ROOM, TableRoom, {
    store: dataDir ? new CampaignStore(dataDir) : undefined, ...(createPassword ? { createPassword } : {}),
  });
  return server;
}
