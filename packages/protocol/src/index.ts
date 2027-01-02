import { DAMAGE_KINDS } from "./combat.ts";
import { AREA_SHAPES, BLAST_DICE, type SpellArea, type SpellHit } from "./marks.ts";
import { BACKUP_CHUNK, MAX_BACKUP_PARTS } from "./backup.ts";
export const ROOM = "gnobos_table";
export const DIRECTIONS = ["up", "down", "left", "right", "upleft", "upright", "downleft", "downright"] as const;
export type Direction = typeof DIRECTIONS[number];
export type Role = "gm" | "player";
/** Where one step leads, or undefined when that grid shape has no such direction. */
export function stepFrom(hex: boolean | undefined, { x, y }: { x: number; y: number }, direction: Direction) {
  if (direction === "left" || direction === "right") return { x: x + (direction === "left" ? -1 : 1), y };
  const diagonal = direction.length > 4 && direction !== "down";
  if (!hex) return diagonal ? undefined : { x, y: y + (direction === "up" ? -1 : 1) };
  if (!diagonal) return;
  return { x: x + (y & 1) - (direction.endsWith("left") ? 1 : 0), y: y + (direction.startsWith("up") ? -1 : 1) };
}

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

import { CLASS_IDS, parseCastChoice, type ClassId, type SpellCastChoice } from "./combat.ts";
import { ABILITY_IDS, parseCreation, parsePicks, parseRestPreparationPicks, isPreparationTicket, type RestPreparationPicks, type Creation, type Picks } from "./sheet.ts";
export * from "./integration.ts";
export * from "./map.ts";
export * from "./conditions.ts";
export * from "./combat.ts";
export * from "./sheet.ts";
export * from "./marks.ts";
export * from "./chat.ts";
export * from "./notes.ts";
export * from "./handout.ts";
export * from "./lights.ts";
export * from "./item-photo.ts";
export * from "./art.ts";
export * from "./token.ts";
export * from "./token.ts";
export * from "./token.ts";
export * from "./trade.ts";
export * from "./audio.ts";
export * from "./backup.ts";
export * from "./places.ts";
export * from "./custom.ts";
export * from "./inventory.ts";

export type TableCommand =
  | { type: "move"; direction: Direction; sceneRevision?: number; expectedMoves?: number }
  | { type: "scene:get" }
  | { type: "scene:publish"; document: unknown }
  | { type: "pause"; paused: boolean }
  | { type: "door:toggle"; id: string }
  | { type: "fog:paint"; x: number; y: number; mode: 0 | 1 | 2 }
  | { type: "appearance:set"; appearanceId: string }
  | { type: "gm:context:get" }
  | { type: "dice:roll"; id: string; expression: string; advantage: string; purpose: string; visibility: string }
  | { type: "dice:get" }
  | { type: "sheet:get" }
  | { type: "chat:get" }
  | { type: "poi:extra"; extra: unknown }
  | { type: "poi:buy"; poiId: string; index: number; name: string; price: number }
  | { type: "light:set"; light: string }
  | { type: "item:photo"; id: string }
  | { type: "art:list" }
  | { type: "token:list" }
  | { type: "token:image"; hash: string }
  | { type: "token:set"; id: string; image: string | null }
  | { type: "token:list" }
  | { type: "token:image"; hash: string }
  | { type: "token:set"; id: string; image: string | null }
  | { type: "sell:ask"; poiId: string; index: number; name: string }
  | { type: "sell:price"; id: string; price: number }
  | { type: "sell:accept"; id: string; price: number }
  | { type: "sell:drop"; id: string }
  | { type: "audio:get" }
  | { type: "backup:get" }
  | { type: "backup:put"; index: number; total: number; part: string; key: string }
  | { type: "audio:play"; channel: string; id: string | null }
  | { type: "audio:queue"; queue: readonly string[]; shuffle: boolean }
  | { type: "audio:next"; turn: number }
  | { type: "audio:sfx"; id: string }
  | { type: "audio:add"; name: string; kind: string; data: string }
  | { type: "audio:remove"; id: string }
  | { type: "audio:file"; id: string }
  | { type: "token:list" }
  | { type: "token:image"; hash: string }
  | { type: "token:set"; id: string; image: string | null }
  | { type: "art:add"; art: unknown }
  | { type: "art:image"; id: string }
  | { type: "art:remove"; id: string }
  | { type: "art:show"; id: string }
  | { type: "poi:image"; poiId: string }
  | { type: "poi:show"; poiId: string }
  | { type: "note:get" }
  | { type: "note:save"; note: unknown }
  | { type: "note:delete"; id: string }
  | { type: "inv:get" }
  | { type: "inv:save"; inventory: unknown }
  | { type: "inv:give"; gift: unknown }
  | { type: "chat:send"; text: string; to: string }
  | { type: "map:mark"; kind: string; x: number; y: number; toX: number; toY: number; show: boolean }
  | { type: "sheet:save"; sheet: unknown }
  | { type: "sheet:levelup"; from: number; picks: Picks; classId?: ClassId }
  | { type: "sheet:create"; creation: Creation }
  | { type: "sheet:prepare"; ticket: string; picks: RestPreparationPicks }
  | { type: "sheet:roll"; id: string; kind: string; key: string; advantage: string; visibility: string }
  | { type: "sprite:set"; sprite: unknown }
  | { type: "sprite:get"; id: string }
  | { type: "spell:cast"; spell: SpellCast }
  | { type: "poi:get" }
  | { type: "poi:save"; scene: unknown }
  | { type: "poi:interact"; poiId: string; expectedRevision: number; answer?: string }
  | { type: "poi:override"; poiId: string; operation: "reveal" | "open" | "close"; expectedRevision: number };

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
  if ((type === "door:toggle" || type === "fog:paint") && payload && typeof payload === "object" && !Array.isArray(payload)) {
    const data = payload as Record<string, unknown>, keys = Object.keys(data).length;
    if (type === "door:toggle") return keys === 1 && typeof data.id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(data.id) ? { type, id: data.id } : undefined;
    const { x, y, mode } = data;
    if (keys !== 3 || !Number.isSafeInteger(x) || !Number.isSafeInteger(y) || (x as number) < 0 || (y as number) < 0 || !(mode === 0 || mode === 1 || mode === 2)) return;
    return { type, x: x as number, y: y as number, mode };
  }
  const feature = parseFeatureCommand(type, payload);
  if (feature) return feature;
  if (type === "pause" && typeof payload === "boolean") return { type, paused: payload };
  if (type === "gm:context:get" && (payload === undefined || payload === null)) return { type };
}

export const SPRITE_SET = "sprite:set", SPRITE_GET = "sprite:get", SPRITE_DATA = "sprite:data", SPRITE_RESULT = "sprite:result";
export const SPELL_CAST = "spell:cast", SPELL_EFFECT = "spell:effect";
export const POI_GET = "poi:get", POI_SAVE = "poi:save", POI_INTERACT = "poi:interact", POI_OVERRIDE = "poi:override";
export const POI_VIEW = "poi:view", POI_GM = "poi:gm", NOTICE = "table:notice";
export const SPRITE_ID = /^sprite:[0-9a-f]{32}$/;
export const SPELL_VISUALS = ["none", "projectile", "beam", "circle", "burst"] as const;
/** Cosmetic announcement only: no damage, resources or turns are resolved. */
export type SpellCast = { name: string; level: number; visual: typeof SPELL_VISUALS[number]; color: string; x: number; y: number; spellId?: string; componentMode?: "inventory" | "manual"; inventoryRevision?: number; ritual?:true; area?: SpellArea; hit?: SpellHit } & SpellCastChoice;
export type SpellEffect = SpellCast & { caster: string; from: { x: number; y: number }; directional?: true; shape?: SpellArea["shape"]; /** The master still has to settle this area. */ manual?: true; cells?: readonly { x: number; y: number }[]; sequence?: number };
export type Notice = { ok: boolean; text: string };

function exact(payload: unknown, keys: readonly string[], optional: readonly string[] = []): Record<string, unknown> | undefined {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return;
  const data = payload as Record<string, unknown>;
  if (!keys.every(k => Object.hasOwn(data, k))) return;
  if (!Object.keys(data).every(k => keys.includes(k) || optional.includes(k))) return;
  return data;
}
const uint = (v: unknown, max = 0xffffffff): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= max;

function parseFeatureCommand(type: unknown, payload: unknown): TableCommand | undefined {
  if (type === "poi:get" && (payload === undefined || payload === null)) return { type };
  if (type === "dice:get" && (payload === undefined || payload === null)) return { type };
  if (type === "dice:roll") {
    const d = exact(payload, ["id", "expression", "advantage", "purpose", "visibility"]);
    // Shape only: the dice engine validates the meaning of each field.
    const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
    if (d && text(d.id, 64) && text(d.expression, 120) && text(d.advantage, 16) && text(d.purpose, 16) && text(d.visibility, 16))
      return { type, id: d.id, expression: d.expression, advantage: d.advantage, purpose: d.purpose, visibility: d.visibility };
    return;
  }
  if (type === "sheet:get" && (payload === undefined || payload === null)) return { type };
  if (type === "sheet:save") return { type, sheet: payload };
  if (type === "sheet:create") {
    const creation = parseCreation(payload);
    return creation && { type, creation };
  }
  if (type === "sheet:levelup") {
    const data = exact(payload, ["from", "picks"], ["classId"]), picks = parsePicks(data?.picks);
    // `from` is the level the player was looking at, so a repeated tap cannot raise two levels.
    const classId = CLASS_IDS.find(c => c === data?.classId);
    return data && picks && uint(data.from, 20) && (data.classId === undefined || classId) ? { type, from: data.from, picks, ...(classId ? { classId } : {}) } : undefined;
  }
  if(type==="sheet:prepare"){
    const d=exact(payload,["ticket","picks"]),picks=parseRestPreparationPicks(d?.picks);
    return d&&picks&&isPreparationTicket(d.ticket)?{type,ticket:d.ticket,picks}:undefined;
  }
  if (type === "sheet:roll") {
    const d = exact(payload, ["id", "kind", "key", "advantage", "visibility"]);
    const text = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
    if (d && text(d.id) && text(d.kind) && text(d.key) && text(d.advantage) && text(d.visibility))
      return { type, id: d.id, kind: d.kind, key: d.key, advantage: d.advantage, visibility: d.visibility };
    return;
  }
  if (type === "chat:get" && (payload === undefined || payload === null)) return { type };
  if (type === "chat:send") {
    const d = exact(payload, ["text", "to"]);
    if (!d || typeof d.text !== "string" || typeof d.to !== "string" || d.to.length > 64 || d.text.length > 300) return;
    const text = d.text.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
    return text ? { type, text, to: d.to } : undefined;
  }
  if (type === "inv:get" && (payload === undefined || payload === null)) return { type };
  if (type === "inv:save") return { type, inventory: payload };
  if (type === "inv:give") return { type, gift: payload };
  if (type === "note:get" && (payload === undefined || payload === null)) return { type };
  if (type === "poi:buy") {
    const d = exact(payload, ["poiId", "index", "name", "price"]);
    if (d && typeof d.poiId === "string" && d.poiId.length <= 64 && uint(d.index, 99) && typeof d.name === "string" && d.name.length <= 60 && uint(d.price)) return { type, poiId: d.poiId, index: d.index, name: d.name, price: d.price };
    return;
  }
  if (type === "art:list" && (payload === undefined || payload === null)) return { type };
  if (type === "sell:ask") {
    const d = exact(payload, ["poiId", "index", "name"]);
    return d && typeof d.poiId === "string" && d.poiId.length <= 64 && uint(d.index, 999) && typeof d.name === "string" && d.name.length <= 60 ? { type, poiId: d.poiId, index: d.index, name: d.name } : undefined;
  }
  if (type === "sell:price" || type === "sell:accept") {
    const d = exact(payload, ["id", "price"]);
    return d && typeof d.id === "string" && d.id.length <= 64 && uint(d.price, 99_999_900) ? { type, id: d.id, price: d.price } : undefined;
  }
  if (type === "sell:drop") {
    const d = exact(payload, ["id"]);
    return d && typeof d.id === "string" && d.id.length <= 64 ? { type, id: d.id } : undefined;
  }
  if (type === "audio:get" && (payload === undefined || payload === null)) return { type };
  if (type === "backup:get" && (payload === undefined || payload === null)) return { type };
  if (type === "backup:put") {
    const d = exact(payload, ["index", "total", "part", "key"]);
    if (!d || typeof d.index !== "number" || typeof d.total !== "number" || typeof d.part !== "string" || typeof d.key !== "string" || d.key.length > 64 || d.part.length > BACKUP_CHUNK) return;
    if (!Number.isSafeInteger(d.index) || !Number.isSafeInteger(d.total) || d.total < 1 || d.total > MAX_BACKUP_PARTS || d.index < 0 || d.index >= d.total) return;
    return { type, index: d.index, total: d.total, part: d.part, key: d.key };
  }
  if (type === "audio:play") {
    const d = exact(payload, ["channel", "id"]);
    return d && typeof d.channel === "string" && d.channel.length <= 10 && (d.id === null || (typeof d.id === "string" && d.id.length <= 48)) ? { type, channel: d.channel, id: d.id } : undefined;
  }
  if (type === "audio:queue") {
    const d = exact(payload, ["queue", "shuffle"]);
    return d && Array.isArray(d.queue) && d.queue.length <= 40 && d.queue.every(q => typeof q === "string" && q.length <= 48) && typeof d.shuffle === "boolean" ? { type, queue: d.queue as string[], shuffle: d.shuffle } : undefined;
  }
  if (type === "audio:next") {
    const d = exact(payload, ["turn"]);
    return d && uint(d.turn) ? { type, turn: d.turn } : undefined;
  }
  if (type === "audio:sfx" || type === "audio:remove" || type === "audio:file") {
    const d = exact(payload, ["id"]);
    if (!d || typeof d.id !== "string" || d.id.length > 48) return;
    return type === "audio:sfx" ? { type, id: d.id } : type === "audio:remove" ? { type, id: d.id } : { type, id: d.id };
  }
  if (type === "audio:add") {
    const d = exact(payload, ["name", "kind", "data"]);
    return d && typeof d.name === "string" && d.name.length <= 60 && typeof d.kind === "string" && typeof d.data === "string" ? { type, name: d.name, kind: d.kind, data: d.data } : undefined;
  }
  if (type === "token:list" && (payload === undefined || payload === null)) return { type };
  if (type === "token:image") {
    const d = exact(payload, ["hash"]);
    return d && typeof d.hash === "string" && d.hash.length <= 64 ? { type, hash: d.hash } : undefined;
  }
  if (type === "token:set") {
    const d = exact(payload, ["id", "image"]);
    return d && typeof d.id === "string" && d.id.length <= 64 && (d.image === null || typeof d.image === "string") ? { type, id: d.id, image: d.image } : undefined;
  }
  if (type === "token:list" && (payload === undefined || payload === null)) return { type };
  if (type === "token:image") {
    const d = exact(payload, ["hash"]);
    return d && typeof d.hash === "string" && d.hash.length <= 64 ? { type, hash: d.hash } : undefined;
  }
  if (type === "token:set") {
    const d = exact(payload, ["id", "image"]);
    return d && typeof d.id === "string" && d.id.length <= 64 && (d.image === null || typeof d.image === "string") ? { type, id: d.id, image: d.image } : undefined;
  }
  if (type === "token:list" && (payload === undefined || payload === null)) return { type };
  if (type === "token:image") {
    const d = exact(payload, ["hash"]);
    return d && typeof d.hash === "string" && d.hash.length <= 64 ? { type, hash: d.hash } : undefined;
  }
  if (type === "token:set") {
    const d = exact(payload, ["id", "image"]);
    return d && typeof d.id === "string" && d.id.length <= 64 && (d.image === null || typeof d.image === "string") ? { type, id: d.id, image: d.image } : undefined;
  }
  if (type === "art:add") return { type, art: payload };
  if (type === "art:image" || type === "art:remove" || type === "art:show") {
    const d = exact(payload, ["id"]);
    return d && typeof d.id === "string" && d.id.length <= 40 ? { type, id: d.id } : undefined;
  }
  if (type === "item:photo") {
    const d = exact(payload, ["id"]);
    return d && typeof d.id === "string" && d.id.length <= 40 ? { type, id: d.id } : undefined;
  }
  if (type === "light:set") {
    const d = exact(payload, ["light"]);
    return d && typeof d.light === "string" && d.light.length <= 16 ? { type, light: d.light } : undefined;
  }
  if (type === "poi:extra") return { type, extra: payload };
  if (type === "poi:image" || type === "poi:show") {
    const d = payload as { poiId?: unknown } | null;
    return d && typeof d.poiId === "string" && d.poiId.length <= 64 ? { type, poiId: d.poiId } : undefined;
  }
  if (type === "note:save") return { type, note: payload };
  if (type === "note:delete") {
    const d = exact(payload, ["id"]);
    return d && typeof d.id === "string" && d.id.length <= 64 ? { type, id: d.id } : undefined;
  }
  if (type === "map:mark") {
    const d = exact(payload, ["kind", "x", "y", "toX", "toY", "show"]);
    if (d && typeof d.kind === "string" && d.kind.length <= 8 && typeof d.show === "boolean" && uint(d.x, 65535) && uint(d.y, 65535) && uint(d.toX, 65535) && uint(d.toY, 65535))
      return { type, kind: d.kind, x: d.x, y: d.y, toX: d.toX, toY: d.toY, show: d.show };
    return;
  }
  if (type === "sprite:set") return { type, sprite: payload };
  if (type === "poi:save") return { type, scene: payload };
  if (type === "sprite:get") {
    const d = exact(payload, ["id"]);
    if (d && typeof d.id === "string" && SPRITE_ID.test(d.id)) return { type, id: d.id };
  }
  if (type === "spell:cast") {
    const d = exact(payload, ["name", "level", "visual", "color", "x", "y"], ["spellId", "componentMode", "inventoryRevision", "slot", "sourceId", "freeUse", "ritual", "area", "hit"]);
    if (!d || typeof d.name !== "string" || d.name.length > 120 || !uint(d.level, 9) || !uint(d.x, 65535) || !uint(d.y, 65535)) return;
    const name = d.name.replace(/[\u0000-\u001F\u007F]/g, "").trim();
    const visual = SPELL_VISUALS.find(v => v === d.visual);
    if (!name || !visual || typeof d.color !== "string" || !/^#[0-9a-f]{6}$/i.test(d.color)) return;
    let area: SpellArea | undefined;
    if (d.area !== undefined) {
      const a = exact(d.area, ["shape", "size"]), shape = AREA_SHAPES.find(s => s === a?.shape);
      if (!a || !shape || !uint(a.size, 40) || !a.size) return;
      area = { shape, size: a.size };
    }
    let hit: SpellHit | undefined;
    if (d.hit !== undefined) {
      const h = exact(d.hit, ["dice", "type", "save", "half"]);
      const type = DAMAGE_KINDS.find(k => k === h?.type), save = h?.save === null ? null : ABILITY_IDS.find(a => a === h?.save);
      if (!h || typeof h.dice !== "string" || !BLAST_DICE.test(h.dice) || !type || save === undefined || typeof h.half !== "boolean") return;
      hit = { dice: h.dice, type, save, half: h.half };
    }
    const { spellId, componentMode, inventoryRevision, ritual } = d;
    const cast = parseCastChoice(d);
    if (!cast || ((cast.slot || cast.sourceId || cast.freeUse || ritual) && !spellId) || (ritual!==undefined&&(ritual!==true||cast.slot||cast.freeUse||!cast.sourceId))) return;
    if (spellId !== undefined && (typeof spellId !== "string" || spellId.length > 160 || !spellId)) return;
    if (componentMode !== undefined && componentMode !== "inventory" && componentMode !== "manual") return;
    if (inventoryRevision !== undefined && !uint(inventoryRevision)) return;
    if ((componentMode !== undefined && !spellId) || (componentMode === "inventory" && inventoryRevision === undefined)) return;
    return { type, spell: { name, level: d.level, visual, color: d.color.toLowerCase(), x: d.x, y: d.y, ...(spellId ? { spellId } : {}), ...(componentMode ? { componentMode } : {}), ...(inventoryRevision !== undefined ? { inventoryRevision } : {}), ...(ritual===true?{ritual:true as const}:{}), ...(area?{area}:{}), ...(hit?{hit}:{}), ...cast } };
  }
  if (type === "poi:interact") {
    const d = exact(payload, ["poiId", "expectedRevision"], ["answer"]);
    if (!d || typeof d.poiId !== "string" || d.poiId.length > 64 || !uint(d.expectedRevision)) return;
    if (d.answer !== undefined && (typeof d.answer !== "string" || d.answer.length > 128)) return;
    return { type, poiId: d.poiId, expectedRevision: d.expectedRevision, ...(d.answer === undefined ? {} : { answer: d.answer as string }) };
  }
  if (type === "poi:override") {
    const d = exact(payload, ["poiId", "operation", "expectedRevision"]);
    const operation = (["reveal", "open", "close"] as const).find(o => o === d?.operation);
    if (d && operation && typeof d.poiId === "string" && d.poiId.length <= 64 && uint(d.expectedRevision)) return { type, poiId: d.poiId, operation, expectedRevision: d.expectedRevision };
  }
}

export const DICE_ROLL = "dice:roll", DICE_GET = "dice:get", DICE_RESULT = "dice:result", DICE_HISTORY = "dice:history";
