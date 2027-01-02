import type { Spell } from "./spells.ts";
import { SUPPLEMENTAL_SPELLS } from "./data/supplemental-spells.ts";

const commonSupplementMaterials = new Set(SUPPLEMENTAL_SPELLS.filter(s => s.commonMaterial).map(s => s.id));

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
  /** A source did not reliably supply a component code. No assumptions are made. */
  unknown?: boolean;
  /** Display-only source detail; never an instruction to debit inventory. */
  materialText?: string;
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
  if (spec.unknown) warn("unknown-components", "Componentes não verificados; confirme com o mestre.");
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

/** A reviewed catalog of specific priced material portions. Quantity refers to portions,
 * not gold coins; a name identifies the priced portion and cannot imply the value of a loose gem.
 * For complex/variable-cost material bundles, no debit is inferred (manual adjudication).
 */
type ReviewedMaterial = readonly [name: string, kind: string, costGp: number, consumed: boolean, quantity?: number];
const REVIEWED: Readonly<Record<string, readonly ReviewedMaterial[]>> = {
  augury: [["Instrumentos de adivinhação","augury-tools",25,false]],
  "find-the-path": [["Ferramentas de adivinhação","divination-tools",100,false]],
  "magic-circle": [["Sal e prata em pó","salt-silver-powder",100,true]],
  "summon-dragon": [["Objeto com dragão gravado","dragon-engraving",500,false]],
  "arcane-lock": [["Pó de ouro","gold-dust",25,true]],
  "arcane-sword": [["Espada em miniatura","miniature-sword",250,false]],
  awaken: [["Ágata","agate",1000,true]],
  bless: [["Símbolo sagrado","holy-symbol",5,false]],
  "chromatic-orb": [["Diamante","diamond",50,false]],
  "circle-of-death": [["Pérola negra em pó","black-pearl-powder",500,false]],
  contingency: [["Estatueta cravejada","gem-statuette",1500,false]],
  "continual-flame": [["Pó de rubi","ruby-dust",50,true]],
  divination: [["Incenso","incense",25,true]],
  "find-familiar": [["Incenso","incense",10,true]],
  forcecage: [["Pó de rubi","ruby-dust",1500,true]],
  gate: [["Diamante","diamond",5000,false]],
  "glyph-of-warding": [["Pó de diamante","diamond-dust",200,true]],
  "greater-restoration": [["Pó de diamante","diamond-dust",100,true]],
  "guards-and-wards": [["Haste de prata","silver-rod",10,false]],
  hallow: [["Incenso","incense",1000,true]],
  "heroes-feast": [["Tigela cravejada","gem-bowl",1000,true]],
  "holy-aura": [["Relicário","reliquary",1000,false]],
  identify: [["Pérola","pearl",100,false]],
  "illusory-script": [["Tinta","ink",10,true]],
  imprisonment: [["Estatueta do alvo","target-statuette",5000,false]],
  "magic-mouth": [["Pó de jade","jade-dust",10,true]],
  "magnificent-mansion": [["Porta em miniatura","miniature-door",15,false]],
  nondetection: [["Pó de diamante","diamond-dust",25,true]],
  "planar-binding": [["Joia","jewel",1000,true]],
  "programmed-illusion": [["Pó de jade","jade-dust",25,false]],
  "project-image": [["Estatueta própria","self-statuette",5,false]],
  "protection-from-evil-and-good": [["Água benta","holy-water",25,true]],
  "raise-dead": [["Diamante","diamond",500,true]],
  reincarnate: [["Óleos raros","rare-oils",1000,true]],
  resurrection: [["Diamante","diamond",1000,true]],
  revivify: [["Diamante","diamond",300,true]],
  sequester: [["Pó de gema","gem-dust",5000,true]],
  shapechange: [["Diadema de jade","jade-circlet",1500,false]],
  simulacrum: [["Pó de rubi","ruby-dust",1500,true]],
  stoneskin: [["Pó de diamante","diamond-dust",100,true]],
  symbol: [["Pó de diamante","diamond-dust",1000,true]],
  "teleportation-circle": [["Tintas raras","rare-inks",50,true]],
  "true-resurrection": [["Diamantes","diamonds",25000,true]],
  "true-seeing": [["Pó de cogumelo","mushroom-powder",25,true]],
};
// Only unambiguous priced items. A bundle requiring tool proficiency stays manual.
const SUPPLEMENT_MATERIALS: Readonly<Record<string, readonly ReviewedMaterial[]>> = {
  "death-armor": [["Ônix", "onyx", 50, true]],
  "homunculus-servant": [["Gema", "gem", 100, false]],
  "laerals-silver-lance": [["Alfinete de prata", "silver-pin", 250, false]],
  "summon-fey": [["Flor dourada", "gilded-flower", 300, false]],
  "summon-undead": [["Crânio dourado", "gilded-skull", 300, false]],
  "summon-construct": [["Cofre", "lockbox", 400, false]],
  "alustriels-mooncloak": [["Pedra da lua", "moonstone", 50, false]],
  "songals-elemental-suffusion": [["Pérola", "pearl", 100, false]],
  "summon-celestial": [["Relicário", "reliquary", 500, false]],
  "swift-quiver": [["Aljava", "quiver", 1, false]],
  "elminsters-effulgent-spheres": [["Opala", "opal", 1000, false]],
  "summon-fiend": [["Frasco com sangue", "blood-vial", 600, false]],
  "tashas-bubbling-cauldron": [["Concha dourada", "gilded-ladle", 500, false]],
};
const materialId = (r: ReviewedMaterial) => `${r[1]}-${r[2]}gp`;
const materialLabel = (r: ReviewedMaterial) => `${r[0]} (${r[2]} PO)`;
const allReviewed = [...Object.values(REVIEWED), ...Object.values(SUPPLEMENT_MATERIALS)].flat();
const normalizeItem = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ");

/** Inventory has free-form names; use only exact reviewed denominations, never fuzzy matching.
 * The item name must itself show the denomination, e.g. Pó de diamante (100 PO).
 */
export function componentInventoryKey(name: string): string | undefined {
  const normalized = normalizeItem(name);
  const item = allReviewed.find(r => [materialLabel(r), materialId(r)].some(s => normalizeItem(s) === normalized));
  return item ? materialId(item) : undefined;
}
export function materialInventoryLabel(id: string): string {
  const item = allReviewed.find(r => materialId(r) === id);
  return item ? materialLabel(item) : id;
}

type ComponentInput = Pick<Spell, "source" | "components" | "range">;
/**
 * Recover a small known upstream import defect: nine source component codes
 * were appended to the range. Extract only the component prefix; metadata is
 * not a source of arbitrary inventory charges.
 */
export function componentText(spell: Pick<Spell,"components"|"range">): string {
  if (spell.components.trim()) return spell.components.trim();
  return spell.range.match(/\s+Components?:\s*([VSM](?:\s*,\s*[VSM])*)\s*$/i)?.[1] ?? "";
}
export function cleanSpellRange(range: string): string {
  return range.replace(/\s+Components?:\s*[VSM](?:\s*,\s*[VSM])*\s*$/i,"").trim();
}
/** Known reviewed costs above; no consuming items from text alone. Unknown and
 * variable-cost specs remain visible with warnings. Ordinary SRD components
 * are eligible for a focus/pouch once metadata explicitly has no price or consumption. */
export function resolveSpellComponents(spell: ComponentInput): SpellComponents {
  const text = componentText(spell);
  const prefix = text.split("(")[0]!.trim();
  const codes = prefix.split(",").map(x => x.trim().toUpperCase());
  const unknown = !prefix || codes.some(x => !["V","S","M"].includes(x));
  const parts = { verbal: codes.includes("V"), somatic: codes.includes("S"), material: codes.includes("M") };
  const materialText = text.includes("(") ? text.slice(text.indexOf("(")+1).replace(/^[ (]+|[ )]+$/g,"") : "";
  if (!parts.material || unknown) return { ...parts, materials: [], ...(unknown ? {unknown:true} : {}), ...(materialText ? {materialText} : {}) };
  const {source} = spell;
  const isSrd = source.kind === "srd" && source.document === "srd-2024";
  const isSupplement = source.kind === "supplement";
  const reviewed = isSrd ? REVIEWED[source.recordKey]
    : isSupplement ? SUPPLEMENT_MATERIALS[source.recordKey] : undefined;
  if (reviewed) {
    const materials = reviewed.map(r => ({ itemId:materialId(r), name:materialLabel(r), quantity:r[4] ?? 1, costGp:r[2], consumed:r[3] }));
    return {...parts, materials, materialText};
  }
  // The trusted SRD metadata reports cost and consumption inline. Only classify
  // no-cost/non-consumed material as generic when neither is stated; no price
  // is extracted and no inventory debit is possible. Other sources require GM.
  const ordinarySrd = isSrd && materialText && !/\b(?:GP|SP|CP|PP|EP|worth|cost|consum|gold|copper pieces?)\b|consum/i.test(materialText);
  if (ordinarySrd || (isSupplement && commonSupplementMaterials.has(source.recordKey))) {
    return {...parts, materialText, materials:[{itemId:"ordinary-component",name:"Material comum",quantity:1,costGp:0,consumed:false}]};
  }
  return {...parts, materials:[], materialText};
}

export function componentSummary(spec: SpellComponents): string {
  const codes = [spec.verbal?"V (verbal)":"",spec.somatic?"S (somático)":"",spec.material?"M (material)":""].filter(Boolean);
  return [codes.join(" · "),spec.unknown?"Componentes não verificados":""].filter(Boolean).join(" · ") || "Nenhum componente informado";
}
export function materialGuidance(spec: SpellComponents): string[] {
  if (!spec.material) return [];
  if (!spec.materials.length) return ["Material específico sem automação verificada. Confirme com o mestre."];
  return spec.materials.map(m => {
    if (m.costGp === 0 && m.consumed === false) return "Foco ou bolsa de componentes pode substituir o material comum, se elegível.";
    return `${m.name} · ${m.quantity} porção(ões) · ${m.consumed ? "consumido na conjuração" : "não consumido"}`;
  });
}
