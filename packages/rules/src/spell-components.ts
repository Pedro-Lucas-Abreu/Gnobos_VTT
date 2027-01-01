/** Structured components only: never derive costs or consume items from prose. */
export type MaterialRequirement = Readonly<{
  itemId: string;
  name: string;
  quantity: number;
  /** Zero means verified as not specifying a price, null means unknown. */
  costGp: number | null;
  consumed: boolean | null;
}>;
export type SpellComponents = Readonly<{
  verbal: boolean;
  somatic: boolean;
  material: boolean;
  materials: readonly MaterialRequirement[];
}>;
export type ComponentContext = Readonly<{
  canSpeak?: boolean;
  canGesture?: boolean;
  /** Caller checks the caster's class, equipped focus and access to it. */
  focusEligible: boolean;
  pouchAccessible: boolean;
  inventory: Readonly<Record<string, number>>;
}>;
export type ComponentWarning = Readonly<{ code: string; message: string; itemId?: string }>;
export type MaterialCharge = Readonly<{ itemId: string; quantity: number }>;

/**
 * A preview, never a hard veto and never an inventory mutation. The server
 * rechecks and applies the explicitly accepted charges atomically with casting.
 * A warning must be acknowledged/adjudicated when the table permits exceptions.
 */
export function planSpellComponents(spec: SpellComponents, context: ComponentContext) {
  const warnings: ComponentWarning[] = [];
  const satisfied: { itemId: string; via: "focus" | "pouch" | "inventory" }[] = [];
  const reserved = new Map<string, number>();
  const warn = (code: string, message: string, itemId?: string) => warnings.push({ code, message, ...(itemId ? { itemId } : {}) });
  if (spec.verbal && context.canSpeak === false) warn("verbal", "O componente verbal pode estar impedido.");
  if (spec.somatic && context.canGesture === false) warn("somatic", "O componente somático pode estar impedido.");
  if (spec.material && !spec.materials.length) warn("unknown-material", "O material não foi detalhado; confirme com o mestre.");
  for (const material of spec.materials) {
    const { itemId, quantity, costGp, consumed, name } = material;
    if (!itemId || !Number.isSafeInteger(quantity) || quantity <= 0 || costGp === null ||
        !Number.isFinite(costGp) || costGp < 0 || consumed === null) {
      warn("unknown-material", `Requisitos não verificados: ${name}.`, itemId);
      continue;
    }
    if (costGp === 0 && consumed === false && (context.focusEligible || context.pouchAccessible)) {
      satisfied.push({ itemId, via: context.focusEligible ? "focus" : "pouch" });
      continue;
    }
    const available = Math.max(0, Math.floor(context.inventory[itemId] ?? 0)) - (reserved.get(itemId) ?? 0);
    if (!Number.isFinite(available) || available < quantity) {
      warn("missing-material", `Material insuficiente: ${name} (necessário: ${quantity}).`, itemId);
      continue;
    }
    satisfied.push({ itemId, via: "inventory" });
    if (consumed) {
      reserved.set(itemId, (reserved.get(itemId) ?? 0) + quantity);
    }
  }
  // Merge repeated proposals; no raw inventory quantity changes are returned.
  const merged: MaterialCharge[] = [...reserved].map(([itemId, quantity]) => ({ itemId, quantity }));
  return { warnings, proposedCharges: merged, satisfied, requiresAcknowledgement: warnings.length > 0 };
}

/** Tactical grid convention: 5 feet = 1.5 metres; never change the stored feet. */
export function rangePt(feet: number): string {
  if (!Number.isFinite(feet) || feet < 0) throw new Error("Alcance inválido.");
  const format = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  return `${format.format(feet * 0.3)} m / ${format.format(feet)} ${feet === 1 ? "pé" : "pés"}`;
}
