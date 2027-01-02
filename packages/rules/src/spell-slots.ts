import type { SlotChoice, SlotPools } from "../../protocol/src/combat.ts";
export const emptySlotPools = (): SlotPools => ({ normal: [], pact: [] });
export function availableSlotPools(max: SlotPools, spent: SlotPools, legacySpent = 0): SlotPools {
  // Old saves stored only the number of slots used. Assign those lowest normal
  // first, then pact, so migration cannot grant free uses.
  const left = {} as { normal: number[]; pact: number[] };
  let legacy = Math.max(0, legacySpent);
  // Pact Magic has a single shared capacity whose circle rises with Warlock level.
  // A level-up cannot refresh the previously expended Pact slots.
  let pactDebt = spent.pact.reduce((sum,n)=>sum+n,0);
  for (const pool of ["normal", "pact"] as const) left[pool] = max[pool].map((n, i) => {
    const used=pool==="pact"?Math.min(n,pactDebt):(spent.normal[i]??0);
    if(pool==="pact")pactDebt-=used;
    const available = Math.max(0, n - used);
    const historic = Math.min(available, legacy); legacy -= historic;
    return available - historic;
  });
  return left;
}
export function firstAvailableSlot(pools: SlotPools, minimumLevel: number): SlotChoice | undefined {
  for (let i = Math.max(0, minimumLevel - 1); i < 9; i++) {
    for (const pool of ["normal", "pact"] as const) if ((pools[pool][i] ?? 0) > 0) return { pool, level: i + 1 };
  }
}
export function spendSlot(pools: SlotPools, spent: SlotPools, choice: SlotChoice, minimumLevel: number): SlotPools | undefined {
  if (!Number.isInteger(choice.level) || choice.level < Math.max(minimumLevel, 1) || choice.level > 9 ||
    (choice.pool !== "normal" && choice.pool !== "pact") || !(pools[choice.pool][choice.level - 1] ?? 0)) return;
  const next = [...spent[choice.pool]];
  while (next.length < choice.level) next.push(0);
  next[choice.level - 1] = (next[choice.level - 1] ?? 0) + 1;
  return { ...spent, [choice.pool]: next };
}
