import { type ClassId } from "../../../protocol/src/index.ts";
import { CATALOG, SPELLS, spellNamePt, type SpellRef } from "./catalog.ts";
import { shortage, type Option, type Run } from "./choices.ts";
import { alwaysPreparedForClass, castingProgressionForClass, classSlotsOf, listOf, slotsOf, topSlot, type ClassCastingProgression } from "./derive.ts";
import { SCHOOL_NAMES } from "./gear-pt.ts";

const scopeKnown = ["cantrips", "spells", "arcanum"] as const;
// A spell independently granted by a feat or species does not erase a class source.
const classAlways = (run: Run) => run.sheet.classId?alwaysPreparedForClass(run.sheet,run.sheet.classId):[];
export const knownSpells = (run: Run): Set<string> =>
  new Set([...scopeKnown.flatMap(list => listOf(run.sheet, list)), ...classAlways(run)]);

export function spellOption(run: Run, spell: SpellRef, top = 9, known = knownSpells(run)): Option {
  const locked = known.has(spell.id) ? "Você já tem esta magia" : spell.level > top ? `Exige espaço de nível ${spell.level}` : "";
  return { id: spell.id, name: spellNamePt(spell.id), summary: SCHOOL_NAMES[spell.school] ?? spell.school, group: spell.level ? `Nível ${spell.level}` : "Truques", ...(locked ? { locked } : {}) };
}
type Filter = (spell: SpellRef) => boolean;
export function spellOptions(run: Run, wanted: Filter, top = 9): Option[] {
  const known = knownSpells(run);
  return CATALOG.spells.filter(wanted).map(s => spellOption(run, s, top, known)).sort((a, b) => SPELLS.get(a.id)!.level - SPELLS.get(b.id)!.level);
}
const name = (run: Run) => (id: string): Option => ({ ...spellOption(run, SPELLS.get(id)!), locked: undefined });
const from = (lists: readonly string[]): Filter => s => s.classes.some(c => lists.includes(c));

/** Whose cantrips a class picks from: some fighting styles borrow another class's list. */
function cantrips(run: Run, before: number) {
  const { classId, level } = run.sheet, table = CATALOG.classes[classId as ClassId];
  const borrowed = classId === "paladin" && listOf(run.sheet, "styles").includes("blessed-warrior") ? "cleric" : classId === "ranger" && listOf(run.sheet, "styles").includes("druidic-warrior") ? "druid" : "";
  const bonus = Number(classId === "cleric" && run.has("options", "divine-order:thaumaturge") || classId === "druid" && run.has("options", "primal-order:magician")) + (borrowed ? 2 : 0);
  const have = listOf(run.sheet, "cantrips").length, total = table.cantrips[level - 1]! + bonus;
  const pool: Filter = s => s.level === 0 && s.classes.includes(borrowed || classId);
  // The wizard changes cantrips when resting, not when gaining a level.
  if (before && classId !== "wizard" && classId!=="artificer") run.swap("cantrips", `cantrip-${classId}`, "Trocar um truque", "Opcional, a cada nível.", name(run), () => spellOptions(run, pool));
  // Bonus cantrips come along with a choice made in this same pass, so they are always due now.
  const due = table.cantrips[level - 1]! - (before ? table.cantrips[before - 1]! : 0) + (run.fresh.has("bonus-cantrips") ? bonus : 0), max = Math.max(0, total - have);
  run.add("cantrips", run.ask({ id: `cantrips-${classId}`, title: "Truques", hint: "Magias simples, sem gastar espaço.", min: Math.min(due, max), max, options: max ? spellOptions(run, pool) : [] }));
}

function spellbook(run: Run, before: number) {
  const { level } = run.sheet, top = topSlot(run.sheet);
  const schools: Record<string,string>={evoker:"evocation","hb-s-wizard-abjurer":"abjuration","hb-s-wizard-diviner":"divination","hb-s-wizard-illusionist":"illusion","hb-s-wizard-conjurer":"conjuration","hb-s-wizard-enchanter":"enchantment","hb-s-wizard-necromancer":"necromancy","hb-s-wizard-transmuter":"transmutation"};
  const school=schools[run.sheet.hero!.subclass];
  const inBook = (wanted: Filter, limit: number) => CATALOG.spells.filter(s => s.level > 0 && s.classes.includes("wizard") && wanted(s))
    .sort((a, b) => a.level - b.level).map((s): Option => ({ ...spellOption(run, s, limit, new Set()), ...(run.has("book", s.id) ? { locked: "Já está no grimório" } : {}) }));
  const opened = !before || top > slotsOf({ ...run.sheet, level: before }).filter(Boolean).length;
  const gift = !school ? 0 : level === 3 ? 2 : level > 3 && opened ? 1 : 0;
  const free = gift ? run.ask({ id: `book-${school}`, title: `Grimório: ${(SCHOOL_NAMES[school!]??school!).toLocaleLowerCase("pt-BR")} grátis`, hint: "Benefício de especialização da subclasse.", max: gift, options: inBook(s => s.school === school, level === 3 ? 2 : top) }) : [];
  run.add("book", free);
  // Two at level 3, then one for each new spell level after the second.
  const gifts = school && level >= 3 ? top : 0;
  const max = Math.max(0, 6 + 2 * (level - 1) + gifts - listOf(run.sheet, "book").length - (gift - free.length));
  run.add("book", run.ask({ id: "book", title: "Magias para o grimório", hint: "O grimório guarda o que você sabe; depois você escolhe quais preparar.", min: Math.min(before ? 2 : 6, max), max, options: inBook(() => true, top) }));
}

/**
 * Wizard features that pick from the spellbook, so they wait until this level's spells are in it.
 * They come before preparing, because what they pick no longer takes a prepared place.
 */
function bookChoices(run: Run) {
  const owned = listOf(run.sheet, "options"), book = (level: number, action: boolean): Option[] => listOf(run.sheet, "book").map(id => SPELLS.get(id)!)
    .filter(s => s.level === level && (!action || s.action)).map(s => ({ id: `${action ? "mastered" : "signature"}:${s.id}`, name: spellNamePt(s.id), summary: `Nível ${s.level}` }));
  if (run.sheet.level >= 18) for (const level of [1, 2]) {
    if (owned.some(o => o.startsWith("mastered:") && SPELLS.get(o.slice(9))!.level === level)) continue;
    run.add("options", run.ask({ id: `mastered-${level}`, title: `Maestria em Magias: nível ${level}`, hint: "Do grimório, com conjuração de uma ação.", max: 1, options: book(level, true) }));
  }
  if (run.sheet.level >= 20 && !owned.some(o => o.startsWith("signature:")))
    run.add("options", run.ask({ id: "signature", title: "Magias Assinatura", hint: "Duas magias de nível 3 do grimório.", max: 2, options: book(3, false) }));
}

/** The two reviewed third-caster procedures choose from the wizard list, not a book.
 * Their class spellcasting ability is Intelligence. The rest of each subclass stays manual. */
function thirdCasterChoices(run: Run, before: number, progression: ClassCastingProgression) {
  const classId=run.sheet.classId as ClassId, level=run.sheet.level;
  const top=classSlotsOf(run.sheet,classId).reduce((n,count,i)=>count?i+1:n,0);
  const pool=(list:"cantrips"|"spells")=>CATALOG.spells.filter(s=>s.classes.includes(progression.spellList)&&(list==="cantrips"?s.level===0:s.level>0&&s.level<=top))
    .map(s=>spellOption(run,s,top,new Set(listOf(run.sheet,list))));
  const fixed=progression.fixedCantrip;
  // A rogue's required cantrip is separate from the freely chosen ones and cannot be exchanged.
  if(fixed&&!run.has("cantrips",fixed))run.add("cantrips",[fixed]);
  if(before>=3)run.swap("cantrips",`cantrip-${classId}`,"Trocar um truque", "Opcional, a cada nível.", id=>({
    ...name(run)(id),...(id===fixed?{locked:"Truque obrigatório da subclasse"}:{})
  }),()=>pool("cantrips"));
  const cantripShort=shortage(progression.cantrips,level,before,listOf(run.sheet,"cantrips").length);
  run.add("cantrips",run.ask({id:`cantrips-${classId}`,title:progression.spellList==="sorcerer"?"Truques da lista de feiticeiro":"Truques da lista de mago",hint:fixed?"Mãos Mágicas já está incluída automaticamente.":"Truques da subclasse.",...cantripShort,options:cantripShort.max?pool("cantrips"):[]}));
  if(before>=3)run.swap("spells",`spell-${classId}`,"Trocar uma magia preparada","Opcional, a cada nível.",name(run),()=>pool("spells"));
  const spellShort=shortage(progression.prepared,level,before,listOf(run.sheet,"spells").length);
  run.add("spells",run.ask({id:`spells-${classId}`,title:progression.spellList==="sorcerer"?"Magias preparadas da lista de feiticeiro":"Magias preparadas da lista de mago",hint:"Sem grimório; escolha apenas dos círculos liberados por esta classe.",...spellShort,options:spellShort.max?pool("spells"):[]}));
}

/** Cantrips, spellbook and prepared spells for the sheet's level. */
export function spellChoices(run: Run, before: number) {
  const { classId, level } = run.sheet, table = CATALOG.classes[classId as ClassId];
  if (!classId) return;
  const progression=castingProgressionForClass(run.sheet,classId);
  if(!progression)return;
  run.step = "spells";
  if(progression.factor==="third"){thirdCasterChoices(run, before, progression);return;}
  cantrips(run, before);
  if (classId === "wizard") { spellbook(run, before); bookChoices(run); }
  // A spell that a feature now always prepares gives its place back.
  const always = new Set(classAlways(run)), listed = listOf(run.sheet, "spells"), kept = listed.filter(id => !always.has(id));
  if (kept.length < listed.length) run.set("spells", kept);
  const lists = classId === "bard" && level >= 10 ? ["bard", "cleric", "druid", "wizard"] : [classId], top = topSlot(run.sheet);
  const pool: Filter = s => s.level > 0 && (classId === "wizard" ? run.has("book", s.id) : from(lists)(s));
  if (before && ["bard", "sorcerer", "warlock"].includes(classId)) run.swap("spells", `spell-${classId}`, "Trocar uma magia preparada", "Opcional, a cada nível.", name(run), () => spellOptions(run, pool, top));
  const { min, max } = shortage(table.prepared, level, before, kept.length);
  run.add("spells", run.ask({ id: `spells-${classId}`, title: "Magias preparadas", hint: classId === "wizard" ? "Escolha entre as magias do grimório." : "",
    min: Math.min(max, min + listed.length - kept.length), max, options: max ? spellOptions(run, pool, top) : [] }));
}
