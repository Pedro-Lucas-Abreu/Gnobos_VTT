import { MAX_CUSTOM_FEATS, MAX_CUSTOM_SIZE, MAX_CUSTOM_SPELLS, MAX_CUSTOM_SUBCLASSES, type CustomView, type TableFeat, type TableSubclass } from "@gnobos/protocol";
import { validateTableFeat as feat, validateTableSubclass as subclass } from "../../../packages/rules/src/progression/supplemental.ts";
import {DEFAULT_FEATS} from "../../../packages/rules/src/data/supplemental-feats.ts";
import { DEFAULT_SUBCLASSES } from "../../../packages/rules/src/data/supplemental-subclasses.ts";
import { validateSpell, mergeHomebrewSpells, type Spell } from "../../../packages/rules/src/spells.ts";

function homebrew(value: unknown): Spell {
  const spell = validateSpell(value);
  if (spell.source.kind !== "homebrew") throw new Error("Só magias criadas por você podem ser guardadas na mesa.");
  return spell;
}
const merge = <T extends { id: string }>(old: T[], next: T[]) => [...new Map([...old, ...next].map(x => [x.id, x])).values()];

/** Bulk imports never replace a newer record with the same stable ID. */
const mergeNewest = <T extends { id: string; edition?: number }>(old: T[], next: T[]): T[] => {
  const records = new Map(old.map(x => [x.id, x]));
  for (const item of next) {
    const previous = records.get(item.id);
    if (!previous || (item.edition ?? 2024) >= (previous.edition ?? 2024)) records.set(item.id, item);
  }
  return [...records.values()];
};

export class CustomContent {
  private spells: Spell[] = [];
  private feats: TableFeat[] = [];
  private subclasses: TableSubclass[] = [];
  /** Throws when the saved content is not acceptable, so a bad backup is refused. */
  constructor(saved?: CustomView) {
    if (!saved) { this.set([],DEFAULT_FEATS.map(feat),DEFAULT_SUBCLASSES.map(subclass)); return; }
    this.set(mergeHomebrewSpells([],saved.spells.map(homebrew)), (saved.catalogVersion===1?saved.feats:mergeNewest(DEFAULT_FEATS.slice(),saved.feats)).map(feat), (saved.subclasses??DEFAULT_SUBCLASSES).map(subclass));
  }
  private set(spells: Spell[], feats: TableFeat[], subclasses: TableSubclass[]) {
    if (spells.length > MAX_CUSTOM_SPELLS) throw new Error(`A mesa aceita até ${MAX_CUSTOM_SPELLS} magias próprias.`);
    if (feats.length > MAX_CUSTOM_FEATS) throw new Error(`A mesa aceita até ${MAX_CUSTOM_FEATS} talentos próprios.`);
    if (subclasses.length > MAX_CUSTOM_SUBCLASSES) throw new Error(`A mesa aceita até ${MAX_CUSTOM_SUBCLASSES} subclasses próprias.`);
    if (JSON.stringify([spells, feats, subclasses]).length > MAX_CUSTOM_SIZE) throw new Error("O conteúdo da mesa ficou grande demais. Encurte as descrições.");
    this.spells = spells; this.feats = feats; this.subclasses = subclasses;
  }
  view(): CustomView { return { spells: this.spells, feats: this.feats, subclasses:this.subclasses,catalogVersion:1 }; }
  /** Throws with a message for the master when refused. */
  apply(value: unknown) {
    const d = (value ?? {}) as Record<string, unknown>;
    if (d.op === "spells:save" && Array.isArray(d.spells) && d.spells.length <= MAX_CUSTOM_SPELLS) this.set(mergeHomebrewSpells(this.spells, d.spells.map(homebrew)), this.feats,this.subclasses);
    else if (d.op === "feat:save") this.set(this.spells, merge(this.feats, [feat(d.feat)]),this.subclasses);
    else if(d.op==="subclass:save")this.set(this.spells,this.feats,merge(this.subclasses,[subclass(d.subclass)]));
    else if(d.op==="catalog:save"&&Array.isArray(d.feats)&&d.feats.length<=MAX_CUSTOM_FEATS&&Array.isArray(d.subclasses)&&d.subclasses.length<=MAX_CUSTOM_SUBCLASSES)
      this.set(this.spells,mergeNewest(this.feats,d.feats.map(feat)),mergeNewest(this.subclasses,d.subclasses.map(subclass)));
    else if (d.op === "spell:remove") this.spells = this.spells.filter(s => s.id !== d.id);
    else if (d.op === "feat:remove") this.feats = this.feats.filter(f => f.id !== d.id);
    else if (d.op === "subclass:remove") this.subclasses = this.subclasses.filter(f => f.id !== d.id);
    else throw new Error("Pedido inválido.");
  }
}
