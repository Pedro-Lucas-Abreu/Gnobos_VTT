import type { ClassId, Inventory, Sheet } from "../../protocol/src/index.ts";
import { castingSourcesFor, ritualCastingSources } from "./progression/casting-sources.ts";
import { castingProgressionForClass } from "./progression/derive.ts";
import { classLevelsOf } from "./progression/class-levels.ts";
import type { Spell } from "./spells.ts";
import { componentInventoryKey, planSpellComponents, resolveSpellComponents, type MaterialCharge } from "./spell-components.ts";

const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const FOCI: readonly [readonly string[], readonly ClassId[]][] = [
  [["foco arcano", "arcane focus"], ["sorcerer", "warlock", "wizard"]],
  [["foco druidico", "druidic focus"], ["druid", "ranger"]],
  [["simbolo sagrado", "holy symbol"], ["cleric", "paladin"]],
  [["instrumento musical", "musical instrument"], ["bard"]],
];

export function inventoryComponentPlan(spell: Spell, sheet: Sheet | null | undefined, bag: Inventory, conditions: readonly string[] = [], sourceId?:string, ritual=false) {
  const classes = Object.keys(sheet ? classLevelsOf(sheet) : {}) as ClassId[];
  const spellId=spell.source.kind==="srd"?spell.source.recordKey:spell.id;
  const sources=sheet?.hero?(ritual&&spell.ritual?ritualCastingSources(sheet,spellId):castingSourcesFor(sheet,spellId)):[];
  const resolved=sources.find(s=>s.id===sourceId);
  const relevant: ClassId[] = sourceId ? resolved?.classId?[resolved.classId]:[]:classes.filter(c => (spell.classes as readonly string[]).includes(c)||sources.some(s=>s.classId===c));
  // Reviewed third casters use an arcane focus for their own class spells; a base
  // fighter/rogue or an unrelated feat grant does not gain that permission.
  const focusClasses=relevant.map(id=>sheet&&castingProgressionForClass(sheet,id)?.factor==="third"?"wizard":id);
  const items = bag.items.filter(i => i.qty > 0);
  const focusEligible = items.some(i => !!i.slot && FOCI.some(([names, allowed]) => names.includes(normal(i.name)) && focusClasses.some(c => allowed.includes(c))));
  const pouchAccessible = items.some(i => ["bolsa de componentes", "component pouch"].includes(normal(i.name)));
  const inventory: Record<string, number> = {};
  for (const item of items) {
    const key = componentInventoryKey(item.name);
    if (key) inventory[key] = (inventory[key] ?? 0) + item.qty;
  }
  const impaired = conditions.some(c => ["unconscious", "paralyzed", "petrified", "stunned", "incapacitated"].includes(c));
  const spec = resolveSpellComponents(spell);
  const plan = planSpellComponents(spec, { focusEligible, pouchAccessible, inventory, canSpeak: impaired ? false : undefined, canGesture: impaired ? false : undefined });
  return { spec, ...plan };
}

/** Atomic, revision-checked, all-or-nothing for the agreed charges; never spends coins. */
export function consumeSpellMaterials(bag: Inventory, revision: number, charges: readonly MaterialCharge[]): Inventory | undefined {
  if (revision !== bag.revision) return;
  const remaining = new Map<string, number>();
  for (const c of charges) {
    if (!c.itemId || !Number.isSafeInteger(c.quantity) || c.quantity <= 0) return;
    remaining.set(c.itemId, (remaining.get(c.itemId) ?? 0) + c.quantity);
  }
  if (!remaining.size) return bag;
  const items = bag.items.flatMap(item => {
    const key = componentInventoryKey(item.name);
    const wanted = key ? remaining.get(key) ?? 0 : 0;
    if (!key || !wanted) return [item];
    const taken = Math.min(wanted, item.qty);
    remaining.set(key, wanted - taken);
    return item.qty > taken ? [{ ...item, qty: item.qty - taken }] : [];
  });
  if ([...remaining.values()].some(q => q > 0)) return;
  return { ...bag, items, revision: bag.revision + 1 };
}
