import { isPhotoRef } from "./item-photo.ts";
// What lies at a point of interest besides its text: a photo and treasure, both set by the master.
export const POI_EXTRA = "poi:extra", POI_IMAGE = "poi:image", POI_SHOW = "poi:show";
export const POI_IMAGE_DATA = "poi:image-data", POI_FOUND = "poi:found";
export const MAX_LOOT = 10, MAX_IMAGE_CHARS = 400_000, MAX_IMAGES = 12;
export type Loot = Readonly<{ name: string; qty: number; photo?: string }>;
/** image: a new JPEG data URL, null to remove it, "" to keep what is there. */
export type ExtraDraft = Readonly<{ poiId: string; items: readonly Loot[]; gold: number; image: string | null; shop: readonly Ware[]; open: boolean }>;
export const POI_BUY = "poi:buy";
export const MAX_WARES = 20, MAX_PRICE_CP = 99_999_900;
/** Something for sale: price is kept in copper so fractions of gold stay exact. */
export type Ware = Readonly<{ name: string; qty: number; price: number; photo?: string }>;
export type ExtraInfo = Readonly<{ items: readonly Loot[]; gold: number; taken: boolean; hasImage: boolean; shop: readonly Ware[]; open: boolean }>;
/** What one player has already learned at a point. */
export type Discovery = Readonly<{ messages: readonly string[]; hasImage: boolean; shop: readonly Ware[] }>;
export type Found = Readonly<{ poiId: string; title: string; text: string; messages: readonly string[]; items: readonly Loot[]; gold: number; image?: string }>;

export function parseExtra(value: unknown): ExtraDraft | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const d = value as Record<string, unknown>;
  if (Object.keys(d).length !== 6 || typeof d.open !== "boolean" || !Array.isArray(d.shop) || d.shop.length > MAX_WARES || typeof d.poiId !== "string" || d.poiId.length > 64 || !Array.isArray(d.items) || d.items.length > MAX_LOOT) return;
  if (typeof d.gold !== "number" || !Number.isSafeInteger(d.gold) || d.gold < 0 || d.gold > 999_999) return;
  // Only a re-encoded JPEG: starts with FF D8 FF, and nothing that could leave the data URL.
  if (d.image !== null && d.image !== "" && (typeof d.image !== "string" || d.image.length > MAX_IMAGE_CHARS || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(d.image))) return;
  const items: Loot[] = [];
  for (const raw of d.items) {
    if (!raw || typeof raw !== "object") return;
    const { name, qty, photo } = raw as Record<string, unknown>;
    if (!isPhotoRef(photo)) return;
    if (typeof name !== "string" || typeof qty !== "number" || !Number.isSafeInteger(qty) || qty < 1 || qty > 999) return;
    const clean = name.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
    if (!clean || clean.length > 60) return;
    items.push({ name: clean, qty, ...(photo ? { photo } : {}) });
  }
  const shop: Ware[] = [];
  for (const raw of d.shop) {
    if (!raw || typeof raw !== "object") return;
    const { name, qty, price, photo } = raw as Record<string, unknown>;
    if (!isPhotoRef(photo)) return;
    if (typeof name !== "string" || typeof qty !== "number" || !Number.isSafeInteger(qty) || qty < 0 || qty > 999) return;
    if (typeof price !== "number" || !Number.isSafeInteger(price) || price < 0 || price > MAX_PRICE_CP) return;
    const clean = name.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
    if (!clean || clean.length > 60) return;
    shop.push({ name: clean, qty, price, ...(photo ? { photo } : {}) });
  }
  return { poiId: d.poiId, items, gold: d.gold, image: d.image as string | null, shop, open: d.open };
}
