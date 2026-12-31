/** Spells and feats the master writes for this table. Everyone reads them; only the master writes. */
export const CUSTOM_GET = "custom:get", CUSTOM_VIEW = "custom:view", CUSTOM_OP = "custom:op", CUSTOM_RESULT = "custom:result";
export const MAX_CUSTOM_SPELLS = 150, MAX_CUSTOM_FEATS = 100, MAX_CUSTOM_SIZE = 1_500_000;
export type TableFeat = { id: string; name: string; requires: string; text: string };
/** Spells are validated by the rules package on both ends. */
export type CustomView = { spells: unknown[]; feats: TableFeat[] };
export type CustomOp =
  | { op: "spells:save"; spells: unknown[] }
  | { op: "feat:save"; feat: unknown }
  | { op: "spell:remove" | "feat:remove"; id: string };
