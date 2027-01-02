import type { TableCommand } from "@gnobos/protocol";

/** Only an admitted, connected server-side session may act. */
export function mayExecute(command: TableCommand, sessionId: string, hostId: string | undefined, connected: boolean): boolean {
  if (!connected) return false;
  const open = ["move", "scene:get", "appearance:set", "sprite:set", "sprite:get", "spell:cast", "poi:get", "poi:interact", "poi:image", "poi:buy", "light:set", "item:photo", "art:list", "token:list", "audio:get", "audio:file", "sell:ask", "sell:accept", "sell:drop", "token:image", "token:set", "art:image", "dice:roll", "dice:get", "door:toggle", "sheet:get", "sheet:save", "sheet:levelup", "sheet:create", "sheet:prepare", "sheet:roll", "map:mark", "chat:get", "chat:send", "note:get", "note:save", "note:delete", "inv:get", "inv:save"];
  return open.includes(command.type) || sessionId === hostId;
}
