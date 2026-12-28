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

export type Item = Readonly<{ name: string; qty: number; note: string; slot: SlotId | ""; attuned: boolean }>;
/** revision guards against saving over a reward that arrived meanwhile. */
export type Inventory = Readonly<{ revision: number; items: readonly Item[]; coins: Readonly<Record<CoinId, number>> }>;
export type PartyInventory = Readonly<{ id: string; name: string; inventory: Inventory }>;
export type Gift = Readonly<{ to: string; name: string; qty: number; coin: CoinId; amount: number }>;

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
    const i = exact(raw, ["name", "qty", "note", "slot", "attuned"]);
    const name = clean(i?.name, 60), note = clean(i?.note, 200);
    const slot = i?.slot === "" ? "" : SLOT_IDS.find(s => s === i?.slot);
    if (!i || !name || note === undefined || slot === undefined || !int(i.qty, 1, 999) || typeof i.attuned !== "boolean") return;
    if (slot) { if (taken.has(slot)) return; taken.add(slot); }
    if (i.attuned && ++attuned > MAX_ATTUNED) return;
    items.push({ name, qty: i.qty, note, slot, attuned: i.attuned });
  }
  return { revision: data.revision, items, coins: coins as Record<CoinId, number> };
}

export function parseGift(value: unknown): Gift | undefined {
  const d = exact(value, ["to", "name", "qty", "coin", "amount"]), name = clean(d?.name, 60), coin = COIN_IDS.find(c => c === d?.coin);
  if (!d || name === undefined || !coin || typeof d.to !== "string" || d.to.length > 64 || !int(d.qty, 1, 999) || !int(d.amount, 0, MAX_COINS)) return;
  return name || d.amount ? { to: d.to, name, qty: d.qty, coin, amount: d.amount } : undefined;
}

/** Returns undefined when the backpack is full. */
export function receive(inventory: Inventory, gift: Gift): Inventory | undefined {
  if (gift.name && inventory.items.length >= MAX_ITEMS) return;
  return {
    revision: inventory.revision + 1,
    items: gift.name ? [...inventory.items, { name: gift.name, qty: gift.qty, note: "", slot: "", attuned: false }] : inventory.items,
    coins: { ...inventory.coins, [gift.coin]: Math.min(MAX_COINS, inventory.coins[gift.coin] + gift.amount) },
  };
}
