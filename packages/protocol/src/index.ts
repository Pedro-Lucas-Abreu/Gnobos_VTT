export const ROOM = "gnobos_table";
export const DIRECTIONS = ["up", "down", "left", "right"] as const;
export type Direction = typeof DIRECTIONS[number];
export type Role = "gm" | "player";
export const DELTA: Record<Direction, readonly [number, number]> = {
  up: [0,-1], down: [0,1], left: [-1,0], right: [1,0],
};

export type Avatar = {
  name: string; role: Role; x: number; y: number; direction: Direction;
  color: string; connected: boolean; moves: number;
  /** Canonical modular appearance id; empty means the default token. */
  appearanceId?: string;
};
export type TableView = { players: Record<string, Avatar>; paused: boolean; sceneRevision: number };

export function moveDirection(payload: unknown): Direction | undefined {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return;
  const data = payload as Record<string, unknown>;
  if (Object.keys(data).length !== 1 || !Object.hasOwn(data, "direction")) return;
  return DIRECTIONS.find(direction => data.direction === direction);
}
export function playerName(value: unknown): string {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 24) || "Aventureiro"
    : "Aventureiro";
}

export * from "./integration.ts";

export type TableCommand =
  | { type: "move"; direction: Direction; sceneRevision?: number; expectedMoves?: number }
  | { type: "scene:get" }
  | { type: "scene:publish"; document: unknown }
  | { type: "pause"; paused: boolean }
  | { type: "appearance:set"; appearanceId: string }
  | { type: "gm:context:get" };

/** A command carries intent only: identity and permissions come from the server session. */
export function parseTableCommand(type: unknown, payload: unknown): TableCommand | undefined {
  if (type === "move") {
    if (payload && typeof payload === "object" && !Array.isArray(payload) && Object.hasOwn(payload,"sceneRevision")) {
      const data=payload as Record<string,unknown>, revision=data.sceneRevision, expected=data.expectedMoves;
      const hasExpected=Object.hasOwn(data,"expectedMoves");
      if(Object.keys(data).length!==(hasExpected?3:2) || typeof revision!=="number" || !Number.isSafeInteger(revision) || revision<0 || revision>0xffffffff) return;
      if(hasExpected&&(typeof expected!=="number"||!Number.isSafeInteger(expected)||expected<0||expected>0xffffffff))return;
      const direction=moveDirection({direction:data.direction});
      return direction ? {type,direction,sceneRevision:revision,...(hasExpected?{expectedMoves:expected as number}:{})}:undefined;
    }
    const direction = moveDirection(payload);
    return direction ? { type, direction } : undefined;
  }
  if (type === "scene:get" && (payload === undefined || payload === null)) return {type};
  if (type === "scene:publish") return {type,document:payload};
  if (type === "appearance:set" && payload && typeof payload === "object" && !Array.isArray(payload)) {
    const data = payload as Record<string, unknown>;
    // Exactly AppearanceRefV1: a target session or role in the payload rejects the command.
    if (Object.keys(data).length !== 2 || data.schemaVersion !== 1 || typeof data.appearanceId !== "string") return;
    return { type, appearanceId: data.appearanceId };
  }
  if (type === "pause" && typeof payload === "boolean") return { type, paused: payload };
  if (type === "gm:context:get" && (payload === undefined || payload === null)) return { type };
}
