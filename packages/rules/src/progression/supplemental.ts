/** Table-authorized, descriptive supplemental content. No external text or executable effects. */
import { CLASS_IDS, type ClassId } from "../../../protocol/src/index.ts";
import { FEAT_CATEGORIES, MAX_CUSTOM_FEATS, MAX_CUSTOM_SUBCLASSES, type TableFeat, type TableSubclass } from "../../../protocol/src/custom.ts";
import { FEAT_REFS, subclassesFor, type FeatRef, type SubclassRef } from "./catalog.ts";
import { FEATS, SUBCLASSES } from "./features-pt.ts";

const ID = /^[a-zA-Z0-9-]+$/;
const MIN_LEVEL = { origin: 1, general: 4, "fighting-style": 1, "epic-boon": 19 } as const;
const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const obj = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Registro de catálogo inválido.");
  return value as Record<string, unknown>;
};
function field(data: Record<string, unknown>, key: string, max: number, required = false): string | undefined {
  const value = data[key];
  if (value === undefined && !required) return;
  if (typeof value !== "string" || value.length > max || /[\u0000-\u0008\u000B-\u001F\u007F]/.test(value)) throw new Error(`Campo inválido: ${key}.`);
  const result = value.trim();
  if (required && !result) throw new Error(`Campo obrigatório: ${key}.`);
  return result;
}
function identifier(data: Record<string, unknown>, key: string, max: number, required = false): string | undefined {
  const id = field(data, key, max, required);
  if (id !== undefined && (!id || !ID.test(id))) throw new Error(`Identificador inválido: ${key}.`);
  return id;
}
function numberField(data: Record<string, unknown>, key: string, min: number, max: number, required = false): number | undefined {
  const value = data[key];
  if (value === undefined && !required) return;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Campo inválido: ${key}.`);
  return value;
}
function link(data: Record<string, unknown>): string | undefined {
  const value = field(data, "sourceUrl", 500);
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname) throw new Error();
    return value;
  } catch { throw new Error("A referência de origem deve ser uma URL HTTPS válida, sem credenciais."); }
}
const onlyFields = (data: Record<string, unknown>, keys: readonly string[]) => {
  if (Object.keys(data).some(k => !keys.includes(k))) throw new Error("Campos não reconhecidos; o conteúdo suplementar não aceita efeitos executáveis.");
};

export function validateTableFeat(value: unknown): TableFeat {
  const d = obj(value);
  onlyFields(d, ["id","name","requires","text","category","level","edition","source","sourceUrl","lineage","referenceOnly"]);
  const id = identifier(d, "id", 64, true)!, name = field(d, "name", 120, true)!, text = field(d, "text", 6000, true)!;
  const requires = field(d, "requires", 200) ?? "";
  const category = d.category === undefined ? undefined : FEAT_CATEGORIES.find(value => value === d.category);
  if (d.category !== undefined && !category) throw new Error("Categoria de talento inválida.");
  if(d.referenceOnly!==undefined&&typeof d.referenceOnly!=="boolean")throw Error("Modo de referência inválido.");
  const level = numberField(d, "level", MIN_LEVEL[category ?? "general"], 20);
  const edition = numberField(d, "edition", 2014, 2100), source = field(d, "source", 240), sourceUrl = link(d), lineage = identifier(d, "lineage", 60);
  return { id, name, requires, text, ...(category ? { category } : {}), ...(level !== undefined ? { level } : {}),
    ...(d.referenceOnly===true?{referenceOnly:true}:{}), ...(edition !== undefined ? { edition } : {}), ...(source ? { source } : {}), ...(sourceUrl ? { sourceUrl } : {}), ...(lineage ? { lineage } : {}) };
}

export function validateTableSubclass(value: unknown): TableSubclass {
  const d = obj(value);
  onlyFields(d, ["id","classId","name","edition","source","sourceUrl","lineage","requires","summary"]);
  const classId = CLASS_IDS.find(c => c === d.classId);
  if (!classId) throw new Error("Classe da subclasse inválida ou ainda não suportada.");
  const id = identifier(d, "id", 64, true)!, name = field(d, "name", 120, true)!,
    edition = numberField(d, "edition", 2014, 2100, true)!, source = field(d, "source", 240, true)!;
  const sourceUrl = link(d), lineage = identifier(d, "lineage", 60), requires = field(d, "requires", 200), summary = field(d, "summary", 6000);
  return { id, classId, name, edition, source, ...(sourceUrl ? { sourceUrl } : {}), ...(lineage ? { lineage } : {}), ...(requires ? { requires } : {}), ...(summary ? { summary } : {}) };
}

/** Explicit lineage wins; record id is the legacy fallback. Long IDs remain within parsePicks' 60-character limit. */
const lineageOf = (record: {id: string; lineage?: string}) => (record.lineage ?? record.id).toLowerCase();
function hashId(s: string): string {
  // FNV-1a 64-bit, same browser/server output, restricted to an ASCII identifier.
  let n = 0xcbf29ce484222325n;
  for (const ch of s) n = BigInt.asUintN(64, (n ^ BigInt(ch.charCodeAt(0))) * 0x100000001b3n);
  return n.toString(16).padStart(16, "0");
}
const compact = (prefix: string, longPrefix: string, lineage: string, limit = 60) => prefix.length + lineage.length <= limit ? prefix + lineage : longPrefix + hashId(lineage);
export const manualFeatId = (record: TableFeat) => compact("hb-f-", "hb-fx-", lineageOf(record));
export const manualSubclassId = (record: TableSubclass) => compact(`hb-s-${record.classId}-`, `hb-sx-${record.classId}-`, lineageOf(record));
export const isManualFeat = (id: string) => /^hb-fx?-/.test(id) && !FEAT_REFS.has(id);
export const isManualSubclass = (id: string) => /^hb-sx?-/.test(id);

type ManualSource = Readonly<{ manual: true; recordId: string; edition: number; source: string; sourceUrl?: string; requires: string }>;
export type ManualFeat = FeatRef & ManualSource & Readonly<{ text: string; referenceOnly?:boolean }>;
export type ManualSubclass = SubclassRef & ManualSource & Readonly<{ classId: ClassId }>;
export type SupplementalCatalog = Readonly<{ feats: readonly ManualFeat[]; subclasses: readonly ManualSubclass[]; warnings: readonly string[] }>;
export const EMPTY_SUPPLEMENTAL: SupplementalCatalog = { feats: [], subclasses: [], warnings: [] };
type SupplementalInput = Readonly<{ feats?: readonly TableFeat[]; subclasses?: readonly TableSubclass[] }>;

const description = (s: ManualSource, detail = "") => [
  detail, `Edição ${s.edition} · ${s.source}`, s.sourceUrl, s.requires ? `Requisito: ${s.requires} (mestre confere)` : "",
  "Aplicação manual · o registro não concede efeitos, atributos ou magias automaticamente.",
].filter(Boolean).join(" · ");
export const manualFeatText = (feat: ManualFeat): string => description(feat, feat.text)+(feat.referenceOnly?" · Apenas referência no compêndio; o mestre deve habilitar a seleção.":"");
export const manualSubclassText = (subclass: ManualSubclass): string => description(subclass, subclass.summary);
export function supplementalSubclassName(id: string, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): string | undefined {
  return CLASS_IDS.flatMap(cls=>subclassesFor(cls)).find(s=>s.id===id)?.name ?? supplemental.subclasses.find(s => s.id === id)?.name ?? SUBCLASSES[id]?.[0] ?? (isManualSubclass(id) ? "Subclasse da mesa (registro removido)" : undefined);
}
export function supplementalFeatName(id: string, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): string | undefined {
  return supplemental.feats.find(f => f.id === id)?.name ?? (isManualFeat(id) ? "Talento da mesa (registro removido)" : undefined);
}

/** Do not shadow reviewed built-in rules with text-only records. Both explicit
 * lineage and exact known English/PT titles are useful here (e.g. metadata aliases). */
export function builtinFeat(record: TableFeat): boolean {
  const lineage = normal(lineageOf(record)), name = normal(record.name);
  return [...FEAT_REFS.values()].some(f => f.id === lineage || f.id===manualFeatId(record) || normal(f.name) === name || normal(FEATS[f.id]?.[0] ?? "") === name);
}
export function builtinSubclass(record: TableSubclass): boolean {
  const lineage = normal(lineageOf(record)), name = normal(record.name);
  return subclassesFor(record.classId).some(s => s.id === lineage || s.id===manualSubclassId(record) || normal(s.name) === name || normal(SUBCLASSES[s.id]?.[0] ?? "") === name);
}
function dedup<T extends {id: string; edition?: number}>(items: readonly T[], stable: (item: T) => string): T[] {
  const unique = new Map<string, T>();
  for (const item of items) {
    const key = stable(item), prior = unique.get(key);
    // Same-edition ties keep the first entry. Existing saved choices keep the lineage ID.
    if (!prior || (item.edition ?? 2024) > (prior.edition ?? 2024)) unique.set(key, item);
  }
  return [...unique.values()];
}

/** Pure per-campaign projection. Never mutate the SRD catalogue or trust an
 * identically named record to grant an existing automation. */
export function buildSupplementalCatalog(input: SupplementalInput = {}): SupplementalCatalog {
  const warnings: string[] = [], validFeats: TableFeat[] = [], validSubclasses: TableSubclass[] = [];
  for (const raw of input.feats ?? []) try { validFeats.push(validateTableFeat(raw)); } catch (e) { warnings.push((e as Error).message); }
  for (const raw of input.subclasses ?? []) try { validSubclasses.push(validateTableSubclass(raw)); } catch (e) { warnings.push((e as Error).message); }
  const feats: ManualFeat[] = dedup(validFeats.filter(f => !builtinFeat(f)), manualFeatId).map(f => ({
    id: manualFeatId(f), recordId: f.id, name: f.name, type: f.category ?? "general", level: f.level ?? MIN_LEVEL[f.category ?? "general"], feature: "",
    repeatable: false, manual: true, referenceOnly:f.referenceOnly, edition: f.edition ?? 2024, source: f.source ?? "Conteúdo da mesa", sourceUrl: f.sourceUrl, requires: f.requires, text: f.text,
  }));
  const subclasses: ManualSubclass[] = dedup(validSubclasses.filter(s => !builtinSubclass(s)), manualSubclassId).map(s => ({
    id: manualSubclassId(s), recordId: s.id, classId: s.classId, name: s.name, edition: s.edition, source: s.source, sourceUrl: s.sourceUrl,
    requires: s.requires ?? "", summary: s.summary, manual: true, always: {}, features: [],
  }));
  return { feats, subclasses, warnings };
}

type Import = { feats: TableFeat[]; subclasses: TableSubclass[]; warnings: string[] };
function checkedArray(value: unknown, max: number, optional = false): unknown[] {
  if (value === undefined && optional) return [];
  if (!Array.isArray(value) || value.length > max) throw new Error(`Lista de catálogo inválida (máximo ${max}).`);
  return value;
}
const rawClass = (s: unknown) => typeof s === "string" ? CLASS_IDS.find(c => c === (normal(s)==="blood-hunter-homebrew"?"blood-hunter":normal(s))) : undefined;
function candidatePack(data: Record<string, unknown>): Import {
  if (data.schema_version !== 1) throw new Error("Versão de lista de referências não suportada.");
  const records: TableSubclass[] = [], warnings: string[] = [];
  let reviewed = 0, unsupported = 0, builtin = 0, nonHttps = 0, unknownSource = 0;
  for (const rawGroup of checkedArray(data.classes, 30)) {
    const group = obj(rawGroup), entries = checkedArray(group.subclasses, MAX_CUSTOM_SUBCLASSES);
    for (const raw of entries) {
      if (++reviewed > MAX_CUSTOM_SUBCLASSES) throw new Error("A lista contém subclasses demais.");
      const entry = obj(raw), classId = rawClass(entry.class);
      if (!classId || rawClass(group.class_name) !== classId) { unsupported++; continue; }
      const rawId = field(entry, "id", 120, true)!, name = field(entry, "name", 120, true)!;
      const [prefix, suffix] = rawId.split(":");
      if (rawClass(prefix) !== classId || !suffix || rawId.split(":").length !== 2) throw new Error("ID da referência não corresponde à classe.");
      const lineage = compact("", "long-", normal(suffix));
      if (!lineage) throw new Error("Linhagem de subclasse ausente.");
      const id = compact(`${classId}-`, `${classId}-long-`, lineage, 64);
      const edition = typeof entry.edition === "string" && /^\d{4}$/.test(entry.edition) ? Number(entry.edition) : entry.edition;
      const url = field(entry, "source_url", 500);
      const source = entry.source_label === null || entry.source_label === undefined || entry.source_label === ""
        ? (++unknownSource, "Publicação não identificada na lista de referências") : field(entry, "source_label", 240, true)!;
      let sourceUrl: string | undefined, sourceLabel = source;
      if (url) {
        if (url.startsWith("https://")) sourceUrl = url;
        else { nonHttps++; sourceLabel = `${source} · Referência: ${url}`.slice(0, 240); }
      }
      const category = field(entry, "category", 60) ?? "";
      const requires = /ua|unearthed|unofficial|homebrew/i.test(category) ? "Conteúdo não oficial ou de teste; mestre precisa conferir compatibilidade." : undefined;
      const record = validateTableSubclass({ id, classId, name, edition, source: sourceLabel, lineage, ...(sourceUrl ? { sourceUrl } : {}), ...(requires ? { requires } : {}),
        summary: "Referência importada pela mesa; confira as regras da fonte. Nenhuma característica da subclasse foi importada." });
      if (builtinSubclass(record)) { builtin++; continue; }
      records.push(record);
    }
  }
  if (unsupported) warnings.push(`${unsupported} referências de classes ainda não suportadas foram ignoradas.`);
  if (builtin) warnings.push(`${builtin} referências já correspondem ao catálogo revisado (SRD e outras fontes) e mantiveram sua implementação.`);
  if (unknownSource) warnings.push(`${unknownSource} referências sem publicação identificada exigem conferência do mestre.`);
  if (nonHttps) warnings.push(`${nonHttps} referências não HTTPS foram mantidas apenas como texto.`);
  const subclasses = dedup(records, manualSubclassId);
  const experimental = subclasses.filter(s => s.requires).length;
  if (experimental) warnings.push(`${experimental} referências de teste ou não oficiais foram incluídas apenas para conferência manual do mestre.`);
  if (records.length !== subclasses.length) warnings.push(`${records.length - subclasses.length} versões anteriores ou repetidas foram ignoradas.`);
  return { feats: [], subclasses, warnings };
}

/** Import only user-provided descriptive records or their metadata list.
 * No fetching source URLs, no conversion of descriptive text into rules. */
export function parseSupplementalImport(value: unknown): Import {
  const data = obj(value);
  if (data.kind === "subclass-candidates") return candidatePack(data);
  onlyFields(data, ["feats", "subclasses"]);
  const inputFeats = checkedArray(data.feats, MAX_CUSTOM_FEATS, true).map(validateTableFeat);
  const inputSubclasses = checkedArray(data.subclasses, MAX_CUSTOM_SUBCLASSES, true).map(validateTableSubclass);
  const feats = dedup(inputFeats.filter(f => !builtinFeat(f)), manualFeatId), subclasses = dedup(inputSubclasses.filter(s => !builtinSubclass(s)), manualSubclassId);
  const ignored = inputFeats.length + inputSubclasses.length - feats.length - subclasses.length;
  return { feats, subclasses, warnings: ignored ? [`${ignored} registros repetidos ou já cobertos pelo SRD foram ignorados.`] : [] };
}
