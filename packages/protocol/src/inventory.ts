import { ITEM_PHOTO_ID, isPhotoRef } from "./item-photo.ts";
// Equipment, attunement and coins. Each player edits their own; the master sees all and hands out rewards.
export const INV_GET = "inv:get", INV_SAVE = "inv:save", INV_GIVE = "inv:give", INV_VIEW = "inv:view", INV_PARTY = "inv:party";
export const SLOTS = {
  head: "Cabeça", necklace: "Colar", cloak: "Capa", armor: "Armadura", gloves: "Luvas", belt: "Cinto", boots: "Botas",
  ring1: "Anel 1", ring2: "Anel 2", mainHand: "Arma principal", offHand: "Mão secundária / escudo", ranged: "Arma à distância",
} as const;
export type SlotId = keyof typeof SLOTS;
export const SLOT_IDS = Object.keys(SLOTS) as SlotId[];
export const COINS = { pp: "Platina", gp: "Ouro", ep: "Electro", sp: "Prata", cp: "Cobre" } as const;
export type CoinId = keyof typeof COINS;
export const COIN_IDS = Object.keys(COINS) as CoinId[];
export const MAX_ATTUNED = 3, MAX_ITEMS = 100, MAX_COINS = 999_999;

export type Item = Readonly<{ name: string; qty: number; note: string; slot: SlotId | ""; attuned: boolean; photo?: string }>;
/** revision guards against saving over a reward that arrived meanwhile. */
export type Inventory = Readonly<{ revision: number; items: readonly Item[]; coins: Readonly<Record<CoinId, number>> }>;
export type PartyInventory = Readonly<{ id: string; name: string; inventory: Inventory }>;
export type Gift = Readonly<{ to: string; name: string; qty: number; coin: CoinId; amount: number; photo?: string }>;

export const emptyInventory = (): Inventory => ({ revision: 0, items: [], coins: { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 } });

const exact = (value: unknown, keys: readonly string[]): Record<string, unknown> | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const data = value as Record<string, unknown>;
  return Object.keys(data).length === keys.length && keys.every(k => Object.hasOwn(data, k)) ? data : undefined;
};
const int = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const clean = (v: unknown, max: number) => {
  if (typeof v !== "string") return;
  const text = v.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  return text.length <= max ? text : undefined;
};

export function parseInventory(value: unknown): Inventory | undefined {
  const data = exact(value, ["revision", "items", "coins"]), coins = exact(data?.coins, COIN_IDS);
  if (!data || !coins || !int(data.revision, 0, 0xffffffff) || !COIN_IDS.every(c => int(coins[c], 0, MAX_COINS))) return;
  if (!Array.isArray(data.items) || data.items.length > MAX_ITEMS) return;
  const items: Item[] = [], taken = new Set<string>();
  let attuned = 0;
  for (const raw of data.items) {
    const { photo, ...rest } = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    if (photo !== undefined && (typeof photo !== "string" || !ITEM_PHOTO_ID.test(photo))) return;
    const i = exact(rest, ["name", "qty", "note", "slot", "attuned"]);
    const name = clean(i?.name, 60), note = clean(i?.note, 200);
    const slot = i?.slot === "" ? "" : SLOT_IDS.find(s => s === i?.slot);
    if (!i || !name || note === undefined || slot === undefined || !int(i.qty, 1, 999) || typeof i.attuned !== "boolean") return;
    if (slot) { if (taken.has(slot)) return; taken.add(slot); }
    if (i.attuned && ++attuned > MAX_ATTUNED) return;
    items.push({ name, qty: i.qty, note, slot, attuned: i.attuned, ...(photo ? { photo } : {}) });
  }
  return { revision: data.revision, items, coins: coins as Record<CoinId, number> };
}

export function parseGift(value: unknown): Gift | undefined {
  const { photo, ...rest } = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  if (!isPhotoRef(photo)) return;
  const d = exact(rest, ["to", "name", "qty", "coin", "amount"]), name = clean(d?.name, 60), coin = COIN_IDS.find(c => c === d?.coin);
  if (!d || name === undefined || !coin || typeof d.to !== "string" || d.to.length > 64 || !int(d.qty, 1, 999) || !int(d.amount, 0, MAX_COINS)) return;
  return name || d.amount ? { to: d.to, name, qty: d.qty, coin, amount: d.amount, ...(photo ? { photo } : {}) } : undefined;
}

/** Returns undefined when the backpack is full. */
export function receive(inventory: Inventory, gift: Gift): Inventory | undefined {
  if (gift.name && inventory.items.length >= MAX_ITEMS) return;
  return {
    revision: inventory.revision + 1,
    items: gift.name ? [...inventory.items, { name: gift.name, qty: gift.qty, note: "", slot: "", attuned: false, ...(gift.photo ? { photo: gift.photo } : {}) }] : inventory.items,
    coins: { ...inventory.coins, [gift.coin]: Math.min(MAX_COINS, inventory.coins[gift.coin] + gift.amount) },
  };
}

const COPPER: Record<CoinId, number> = { pp: 1000, gp: 100, ep: 50, sp: 10, cp: 1 };
/** Pays in copper. Smaller coins go first; change comes back as gold, silver and copper.
 *  Returns undefined when there is not enough money. */
export function pay(coins: Inventory["coins"], price: number): Inventory["coins"] | undefined {
  const total = COIN_IDS.reduce((sum, c) => sum + coins[c] * COPPER[c], 0);
  if (price > total) return;
  const next = { ...coins };
  let owed = price;
  for (const c of ["cp", "sp", "ep", "gp", "pp"] as const) {
    const used = Math.min(next[c], Math.floor(owed / COPPER[c]));
    next[c] -= used;
    owed -= used * COPPER[c];
  }
  if (owed > 0) {
    // Break the smallest coin still held that covers the rest, and give change.
    const c = (["sp", "ep", "gp", "pp"] as const).find(c => next[c] > 0 && COPPER[c] >= owed)!;
    next[c] -= 1;
    let change = COPPER[c] - owed;
    for (const back of ["gp", "sp", "cp"] as const) {
      const n = Math.floor(change / COPPER[back]);
      next[back] = Math.min(MAX_COINS, next[back] + n);
      change -= n * COPPER[back];
    }
  }
  return next;
}

/** Money received, as gold, silver and copper. */
export function earn(coins: Inventory["coins"], price: number): Inventory["coins"] {
  return { ...coins, gp: Math.min(MAX_COINS, coins.gp + Math.floor(price / 100)), sp: Math.min(MAX_COINS, coins.sp + Math.floor(price % 100 / 10)), cp: Math.min(MAX_COINS, coins.cp + price % 10) };
}
