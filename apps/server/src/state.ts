import { schema, t } from "@colyseus/schema";

export const AvatarState = schema({
  name: t.string(), role: t.string(), x: t.uint16(), y: t.uint16(),
  direction: t.string(), color: t.string(), connected: t.boolean(), moves: t.uint32(), appearanceId: t.string(),
}, "AvatarState");

export const TableState = schema({
  players: t.map(AvatarState), paused: t.boolean(), sceneRevision: t.uint32(),
}, "TableState");
