import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createGameServer } from "./server.ts";
const port = Number(process.env.PORT ?? 2567);
// Local only unless a host is asked for, as in the container.
const host = process.env.HOST ?? "127.0.0.1";
const dataDir = process.env.DATA_DIR ?? fileURLToPath(new URL("../../../data", import.meta.url));
const built = fileURLToPath(new URL("../../web/dist", import.meta.url));
const clientDir = process.env.NODE_ENV === "production" && existsSync(built) ? built : undefined;
const server = createGameServer({ dataDir, clientDir, createPassword: process.env.TABLE_PASSWORD });
await server.listen(port, host);
console.log(`Gnobos VTT: http://${host}:${port}${clientDir ? "" : " (somente multiplayer)"}`);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => { void server.gracefullyShutdown().finally(() => process.exit(0)); });
}
