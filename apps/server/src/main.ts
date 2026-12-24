import { createGameServer } from "./server.ts";
const port = Number(process.env.PORT ?? 2567);
const server = createGameServer();
await server.listen(port, "127.0.0.1");
console.log(`Gnobos VTT: ws://127.0.0.1:${port}`);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => { void server.gracefullyShutdown().finally(() => process.exit(0)); });
}
