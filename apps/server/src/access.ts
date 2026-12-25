import type { TableCommand } from "@gnobos/protocol";

/** Only an admitted, connected server-side session may act. */
export function mayExecute(command: TableCommand, sessionId: string, hostId: string | undefined, connected: boolean): boolean {
  if (!connected) return false;
  return command.type === "move" || command.type === "scene:get" || command.type === "appearance:set" || sessionId === hostId;
}
