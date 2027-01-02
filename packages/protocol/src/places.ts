/** The web of places: several maps in one table, linked to each other. Only the master travels. */
export const PLACES_GET = "places:get", PLACES_VIEW = "places:view", PLACE_OP = "place:op", PLACE_RESULT = "place:result";
export const MAX_PLACES = 24, MAX_PLACE_NAME = 40, PLACE_WIDTH = 1000, PLACE_HEIGHT = 700;
export type PlaceView = { id: string; name: string; x: number; y: number; visited: boolean };
/** Players receive only visited places and the links between them. */
export type PlacesView = { current: string; places: PlaceView[]; links: [string, string][] };
export type PlaceOp =
  | { op: "add"; name: string; document: unknown }
  | { op: "rename"; id: string; name: string }
  | { op: "move"; id: string; x: number; y: number }
  | { op: "link"; a: string; b: string; on: boolean }
  | { op: "remove" | "go"; id: string };

const PLACE_ID = /^[0-9a-f]{16}$/;
export function parsePlaceOp(value: unknown): PlaceOp | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const d = value as Record<string, unknown>;
  const id = (v: unknown): v is string => typeof v === "string" && PLACE_ID.test(v);
  const name = typeof d.name === "string" ? d.name.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, MAX_PLACE_NAME) : "";
  const at = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
  if (d.op === "add") return name ? { op: "add", name, document: d.document } : undefined;
  if (d.op === "rename") return id(d.id) && name ? { op: "rename", id: d.id, name } : undefined;
  if (d.op === "move") return id(d.id) && at(d.x, PLACE_WIDTH) && at(d.y, PLACE_HEIGHT) ? { op: "move", id: d.id, x: d.x, y: d.y } : undefined;
  if (d.op === "link") return id(d.a) && id(d.b) && d.a !== d.b && typeof d.on === "boolean" ? { op: "link", a: d.a, b: d.b, on: d.on } : undefined;
  if (d.op === "remove" || d.op === "go") return id(d.id) ? { op: d.op, id: d.id } : undefined;
}
