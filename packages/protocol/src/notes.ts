// Table journal. The master's entries stay private until shared; players' entries belong to the party.
export const NOTE_GET = "note:get", NOTE_SAVE = "note:save", NOTE_DELETE = "note:delete", NOTE_VIEW = "note:view";
export const MAX_NOTES = 100, MAX_TITLE = 80, MAX_TEXT = 4000;
export type Note = Readonly<{
  id: string; title: string; text: string; author: string; updatedAt: number;
  shared: boolean;
  /** Whether this session may change or remove it. */
  editable: boolean;
}>;
export type NoteDraft = Readonly<{ id: string; title: string; text: string; shared: boolean }>;

export function parseNote(value: unknown): NoteDraft | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const d = value as Record<string, unknown>;
  if (Object.keys(d).length !== 4 || typeof d.id !== "string" || d.id.length > 64 || typeof d.title !== "string" || typeof d.text !== "string" || typeof d.shared !== "boolean") return;
  const title = d.title.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  // Line breaks are kept in the body.
  const text = d.text.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ");
  if (!title || title.length > MAX_TITLE || text.length > MAX_TEXT) return;
  return { id: d.id, title, text, shared: d.shared };
}
