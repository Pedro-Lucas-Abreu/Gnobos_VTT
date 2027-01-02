/** Original/authorized spells and character options saved by the master for this table. */
import type { ClassId } from "./combat.ts";
export const CUSTOM_GET = "custom:get", CUSTOM_VIEW = "custom:view", CUSTOM_OP = "custom:op", CUSTOM_RESULT = "custom:result";
export const MAX_CUSTOM_SPELLS = 150, MAX_CUSTOM_FEATS = 500, MAX_CUSTOM_SUBCLASSES = 300, MAX_CUSTOM_SIZE = 1_500_000;
export const FEAT_CATEGORIES = ["origin","general","fighting-style","epic-boon"] as const;
export type FeatCategory = typeof FEAT_CATEGORIES[number];
export type TableFeat = {
  id: string; name: string; requires: string; text: string;
  category?: FeatCategory; referenceOnly?: boolean; level?: number; edition?: number; source?: string; sourceUrl?: string; lineage?: string;
};
/** A manual subclass option, not executable rules. The lineage identifies its editions. */
export type TableSubclass = {
  id: string; classId: ClassId; name: string; edition: number; source: string;
  sourceUrl?: string; lineage?: string; requires?: string; summary?: string;
};
/** Spells are validated by the rules package on both ends. Older snapshots lack subclasses. */
export type CustomView = { spells: unknown[]; feats: TableFeat[]; subclasses?: TableSubclass[]; catalogVersion?:number };
export type CustomOp =
  | { op: "spells:save"; spells: unknown[] }
  | { op: "feat:save"; feat: unknown }
  | { op: "subclass:save"; subclass: unknown }
  | { op: "catalog:save"; feats: unknown[]; subclasses: unknown[] }
  | { op: "spell:remove" | "feat:remove" | "subclass:remove"; id: string };
