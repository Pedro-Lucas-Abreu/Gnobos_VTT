// The table's album: portraits of people and pictures of places, shown by the master.
export const ART_LIST = "art:list", ART_IMAGE = "art:image", ART_ADD = "art:add", ART_REMOVE = "art:remove", ART_SHOW = "art:show";
export const ART_ENTRIES = "art:entries", ART_DATA = "art:data", ART_SHOWN = "art:shown";
export const ART_KINDS = { npc: "NPCs e criaturas", place: "Ambientes" } as const;
export type ArtKind = keyof typeof ART_KINDS;
export const MAX_ART = 24, MAX_ART_CHARS = 300_000;
export type ArtEntry = Readonly<{ id: string; name: string; kind: ArtKind; shown: boolean }>;
export type ArtDraft = Readonly<{ name: string; kind: ArtKind; image: string }>;

export function parseArt(value: unknown): ArtDraft | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const d = value as Record<string, unknown>;
  if (Object.keys(d).length !== 3 || typeof d.name !== "string" || typeof d.kind !== "string" || !Object.hasOwn(ART_KINDS, d.kind) || typeof d.image !== "string") return;
  const name = d.name.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  if (!name || name.length > 60 || d.image.length > MAX_ART_CHARS || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(d.image)) return;
  return { name, kind: d.kind as ArtKind, image: d.image };
}
