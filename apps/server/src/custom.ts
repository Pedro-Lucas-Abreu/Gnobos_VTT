import { MAX_CUSTOM_FEATS, MAX_CUSTOM_SIZE, MAX_CUSTOM_SPELLS, type CustomView, type TableFeat } from "@gnobos/protocol";
import { validateSpell, type Spell } from "../../../packages/rules/src/spells.ts";

const clean = (v: unknown, max: number) => typeof v === "string" && v.length <= max ? v.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").trim() : undefined;

function feat(value: unknown): TableFeat {
  const d = (value ?? {}) as Record<string, unknown>;
  const id = clean(d.id, 64), name = clean(d.name, 120), requires = clean(d.requires, 200), text = clean(d.text, 6000);
  if (!id || !/^[a-zA-Z0-9-]+$/.test(id) || !name || requires === undefined || !text) throw new Error("Talento inválido: preencha nome e descrição.");
  return { id, name, requires, text };
}
function homebrew(value: unknown): Spell {
  const spell = validateSpell(value);
  if (spell.source.kind !== "homebrew") throw new Error("Só magias criadas por você podem ser guardadas na mesa.");
  return spell;
}
const merge = <T extends { id: string }>(old: T[], next: T[]) => [...new Map([...old, ...next].map(x => [x.id, x])).values()];

export class CustomContent {
  private spells: Spell[] = [];
  private feats: TableFeat[] = [];
  /** Throws when the saved content is not acceptable, so a bad backup is refused. */
  constructor(saved?: CustomView) {
    if (!saved) return;
    this.set(saved.spells.map(homebrew), saved.feats.map(feat));
  }
  private set(spells: Spell[], feats: TableFeat[]) {
    if (spells.length > MAX_CUSTOM_SPELLS) throw new Error(`A mesa aceita até ${MAX_CUSTOM_SPELLS} magias próprias.`);
    if (feats.length > MAX_CUSTOM_FEATS) throw new Error(`A mesa aceita até ${MAX_CUSTOM_FEATS} talentos próprios.`);
    if (JSON.stringify([spells, feats]).length > MAX_CUSTOM_SIZE) throw new Error("O conteúdo da mesa ficou grande demais. Encurte as descrições.");
    this.spells = spells;
    this.feats = feats;
  }
  view(): CustomView { return { spells: this.spells, feats: this.feats }; }
  /** Throws with a message for the master when refused. */
  apply(value: unknown) {
    const d = (value ?? {}) as Record<string, unknown>;
    if (d.op === "spells:save" && Array.isArray(d.spells) && d.spells.length <= MAX_CUSTOM_SPELLS) this.set(merge(this.spells, d.spells.map(homebrew)), this.feats);
    else if (d.op === "feat:save") this.set(this.spells, merge(this.feats, [feat(d.feat)]));
    else if (d.op === "spell:remove") this.spells = this.spells.filter(s => s.id !== d.id);
    else if (d.op === "feat:remove") this.feats = this.feats.filter(f => f.id !== d.id);
    else throw new Error("Pedido inválido.");
  }
}
