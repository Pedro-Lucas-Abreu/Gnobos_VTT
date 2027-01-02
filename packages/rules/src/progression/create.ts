/** A level 1 character from its choices. The browser previews with it and the server builds the real sheet with it. */
import {
  ABILITY_IDS, ABILITY_NAMES, CLASS_IDS, CLASS_NAMES, CLASS_SAVES, MAX_ATTACKS, SKILLS, abilityMod, attackMod, emptySheet,
  type AbilityId, type ClassId, type Creation, type Sheet, type SheetAttack, type SkillId,
} from "../../../protocol/src/index.ts";
import { BACKGROUNDS, CATALOG, SPECIES, WEAPONS, type BackgroundRef, type Package } from "./catalog.ts";
import { Run, type Choice } from "./choices.ts";
import { classOf, traitsOf } from "./derive.ts";
import { featOptions, takeFeat } from "./feats.ts";
import { FEATS } from "./features-pt.ts";
import { EMPTY_SUPPLEMENTAL, type SupplementalCatalog } from "./supplemental.ts";
import { ARTISAN_TOOLS, GAMING_SETS, INSTRUMENTS, ITEM_NAMES, LANGUAGE_NAMES, TOOL_NAMES, WEAPON_NAMES } from "./gear-pt.ts";
import { advance, usesWeapon } from "./level-up.ts";
import { BACKGROUND_NAMES, CLASS_BLURBS, LINEAGE_TEXT, LINEAGE_TITLE, SIZE_NAMES, SPECIES_TEXT } from "./origins-pt.ts";

export const STEPS = [
  ["species", "Espécie"], ["class", "Classe"], ["background", "Antecedente"], ["abilities", "Atributos"],
  ["skills", "Perícias"], ["feat", "Talento"], ["spells", "Magias"], ["gear", "Equipamento"],
] as const;
export type StepId = (typeof STEPS)[number][0];
export type Draft = Readonly<{ sheet: Sheet; choices: readonly Choice[]; missing: readonly string[]; refused: readonly string[]; scoreError: string }>;

/* Ability scores: SRD 5.2.1, "Character Creation", step 3. */
export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
export const POINTS = 27;
export const POINT_COST: Readonly<Record<number, number>> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const scores = (...[str, dex, con, int, wis, cha]: [number, number, number, number, number, number]) => ({ str, dex, con, int, wis, cha });
/** The document's own suggestion of where to put the standard array. */
export const SUGGESTED: Readonly<Record<ClassId, Sheet["abilities"]>> = {
  artificer: scores(8,14,13,15,12,10), "blood-hunter": scores(12,15,14,13,10,8),
  barbarian: scores(15, 13, 14, 10, 12, 8), bard: scores(8, 14, 12, 13, 10, 15), cleric: scores(14, 8, 13, 10, 15, 12), druid: scores(8, 12, 14, 13, 15, 10),
  fighter: scores(15, 14, 13, 8, 10, 12), monk: scores(12, 15, 13, 10, 14, 8), paladin: scores(15, 10, 13, 8, 12, 14), ranger: scores(12, 15, 13, 8, 14, 10),
  rogue: scores(12, 15, 13, 14, 10, 8), sorcerer: scores(10, 13, 14, 8, 12, 15), warlock: scores(8, 14, 13, 12, 10, 15), wizard: scores(8, 12, 13, 15, 14, 10),
};
export const pointsSpent = (abilities: Sheet["abilities"]) => ABILITY_IDS.reduce((sum, a) => sum + (POINT_COST[abilities[a]] ?? Infinity), 0);
/** Why these scores do not follow the chosen method, or nothing. */
export function scoreProblem(method: Creation["method"], abilities: Sheet["abilities"]): string {
  const values = ABILITY_IDS.map(a => abilities[a]);
  if (method === "array" && values.sort((a, b) => b - a).join() !== STANDARD_ARRAY.join()) return "Use cada número do conjunto padrão uma vez.";
  if (method === "points") {
    if (values.some(v => POINT_COST[v] === undefined)) return "Na compra de pontos, cada atributo vai de 8 a 15.";
    if (pointsSpent(abilities) > POINTS) return `A compra passou de ${POINTS} pontos.`;
  }
  return values.every(v => Number.isInteger(v) && v >= 3 && v <= 18) ? "" : "Cada atributo vai de 3 a 18 antes dos bônus.";
}

const LISTS: Readonly<Record<string, string>> = { Cleric: "cleric", Druid: "druid", Wizard: "wizard" };
const itemName = (id: string) => ITEM_NAMES[id] ?? TOOL_NAMES[id] ?? id;
const toolCards = (run: Run, ids: readonly string[]) => ids.map(id => ({ id, name: TOOL_NAMES[id]!, summary: "", ...(run.has("tools", id) ? { locked: "Você já é proficiente" } : {}) }));
const backgroundSummary = (b: BackgroundRef) =>
  `${b.abilities.map(a => ABILITY_NAMES[a]).join(", ")} · ${b.skills.map(s => SKILLS[s][0]).join(" e ")} · Talento: ${FEATS[b.feat]![0]}`;

/** One of the starting packages, as item id to amount. */
function choosePackage(run: Run, id: string, title: string, packages: readonly Package[], open: Readonly<Record<string, string>>): Package {
  const [picked] = run.ask({ id, title, max: 1, options: packages.map((items, i) => ({
    id: `pack-${i}`, name: items.length === 1 ? "Só dinheiro" : `Conjunto ${String.fromCharCode(65 + i)}`,
    summary: items.map(([item, n]) => item === "gp" ? `${n} PO` : `${n > 1 ? `${n}× ` : ""}${itemName(open[item] ?? item)}`).join(", "),
  })) });
  return picked ? packages[Number(picked.slice(5))]! : [];
}

/** Attacks for the weapons carried, best first, plus the monk's fists. */
export function attacksFor(sheet: Sheet, carried: readonly string[]): SheetAttack[] {
  const table = classOf(sheet)!, monk = sheet.classId === "monk", mod = (a: AbilityId) => abilityMod(sheet.abilities[a]);
  const better: AbilityId = mod("dex") > mod("str") ? "dex" : "str";
  const attacks = carried.flatMap((id): SheetAttack[] => {
    const w = WEAPONS.get(id);
    if (!w) return [];
    // Monk weapons: simple melee, and martial melee that is Light.
    const martialArt = monk && !w.ranged && (!w.martial || w.properties.includes("light"));
    const ability = w.properties.includes("finesse") || martialArt ? better : w.ranged ? "dex" : "str";
    return [{ name: WEAPON_NAMES[id]!, ability, proficient: usesWeapon(table.training, w) || w.martial && sheet.hero!.lists.options?.some(o => /:(protector|warden)$/.test(o)) === true, bonus: 0, damage: w.dice }];
  });
  if (monk) attacks.push({ name: "Ataque desarmado", ability: better, proficient: true, bonus: 0, damage: `1d${table.resources.martial_arts_die![sheet.level - 1]}` });
  const worth = (a: SheetAttack) => { const [n, die] = a.damage.split("d").map(Number) as [number, number]; return attackMod(sheet, a) * 2 + n * (die + 1) / 2; };
  return attacks.sort((a, b) => worth(b) - worth(a)).slice(0, MAX_ATTACKS);
}
/** Squares the main attack reaches, within what the combat sheet allows. */
export function attackRange(sheet: Sheet): number {
  const name = sheet.attacks[0]?.name, weapon = CATALOG.weapons.find(w => WEAPON_NAMES[w.id] === name);
  return !weapon ? 1 : weapon.ranged ? Math.max(1, Math.min(30, Math.floor(weapon.range / 5))) : weapon.properties.includes("reach") ? 2 : 1;
}

export function planCreation({ method, scores: abilities, picks }: Creation, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): Draft {
  const run = new Run({ ...emptySheet(), abilities }, picks, undefined, supplemental);

  run.step = "species";
  const [speciesId = ""] = run.ask({ id: "species", title: "Espécie", hint: "De onde vêm seu corpo e alguns dons.", max: 1,
    options: CATALOG.species.map(s => ({ id: s.id, name: SPECIES_TEXT[s.id]![0], summary: SPECIES_TEXT[s.id]![1] })) });
  const species = SPECIES.get(speciesId);
  if (species) {
    const [lineage = ""] = species.lineages.length ? run.ask({ id: `lineage-${speciesId}`, title: LINEAGE_TITLE[speciesId]!, max: 1,
      options: species.lineages.map(l => ({ id: l.id, name: LINEAGE_TEXT[l.id]![0], summary: LINEAGE_TEXT[l.id]![1] })) }) : [];
    const [size = ""] = species.sizes.length > 1 ? run.ask({ id: `size-${speciesId}`, title: "Tamanho", max: 1,
      options: species.sizes.map(s => ({ id: s, name: SIZE_NAMES[s]!, summary: s === "Small" ? "Cabe em mais lugares, mas armas pesadas podem atrapalhar." : "O tamanho mais comum." })) }) : species.sizes;
    run.hero({ species: speciesId, lineage, size });
    if (["elf", "gnome", "tiefling"].includes(speciesId)) {
      const [casting] = run.ask({ id: `casting-${speciesId}`, title: "Atributo das magias da espécie", hint: "Em geral, o mesmo atributo de conjuração da sua classe.", max: 1,
        options: (["int", "wis", "cha"] as const).map(a => ({ id: a, name: ABILITY_NAMES[a], summary: "" })) });
      if (casting) run.add("options", [`species-casting:${casting}`]);
    }
  }

  run.step = "class";
  const [classId = ""] = run.ask({ id: "class", title: "Classe", hint: "O que você faz de melhor. É a escolha que mais muda o jogo.", max: 1,
    options: CLASS_IDS.map(id => ({ id, name: CLASS_NAMES[id], summary: CLASS_BLURBS[id]! })) }) as [ClassId?];
  const table = classId ? CATALOG.classes[classId] : undefined;
  if (classId) run.sheet = { ...run.sheet, classId, saves: CLASS_SAVES[classId] };

  run.step = "background";
  const [backgroundId = ""] = run.ask({ id: "background", title: "Antecedente", hint: "O que você fazia antes da aventura: atributos, duas perícias e um talento.", max: 1,
    options: CATALOG.backgrounds.map(b => ({ id: b.id, name: BACKGROUND_NAMES[b.id]!, summary: backgroundSummary(b) })) });
  const background = BACKGROUNDS.get(backgroundId), open: Record<string, string> = {};
  if (background) {
    run.hero({ background: backgroundId });
    run.train(background.skills, 1);
    run.add("tools", background.tools.filter(t => !t.startsWith("any-")));
    if (background.tools.includes("any-gaming-set")) {
      const [game] = run.ask({ id: `tool-${backgroundId}`, title: "Jogo que você domina", max: 1, options: toolCards(run, GAMING_SETS) });
      if (game) { run.add("tools", [game]); open["any-gaming-set"] = game; }
    }
    run.step = "abilities";
    for (const a of run.ask({ id: `boost-${backgroundId}`, title: "Bônus do antecedente", hint: "Três pontos: +2 em um e +1 em outro, ou +1 nos três.", max: 3, options: run.abilityOptions(background.abilities, 20, 2) }))
      run.raise(a as AbilityId, 1, 20);
  }

  run.step = "skills";
  const senses: SkillId[] = ["insight", "perception", "survival"];
  if (table) run.train(run.ask({ id: `skills-${classId}`, title: "Perícias da classe", max: table.skills.count, options: run.skillOptions(table.skills.from) }), 1);
  if (speciesId === "elf") run.train(run.ask({ id: "skill-elf", title: "Sentidos Aguçados", max: 1, options: run.skillOptions(senses) }), 1);
  if (speciesId === "human") run.train(run.ask({ id: "skill-human", title: "Habilidoso: uma perícia", max: 1, options: run.skillOptions() }), 1);
  run.add("languages", run.ask({ id: "languages", title: "Idiomas", hint: "Todos falam o idioma Comum. Escolha mais dois.", max: 2,
    options: Object.entries(LANGUAGE_NAMES).slice(0, 9).map(([id, name]) => ({ id, name, summary: "" })) }));
  if (classId === "bard") {
    const picked = run.ask({ id: "tools-bard", title: "Instrumentos musicais", hint: "Você toca três. O primeiro vem no conjunto inicial.", max: 3, options: toolCards(run, INSTRUMENTS) });
    run.add("tools", picked); if (picked[0]) open["any-instrument"] = picked[0];
  }
  if (classId === "monk") {
    const picked = run.ask({ id: "tools-monk", title: "Ferramenta ou instrumento", max: 1, options: [...toolCards(run, ARTISAN_TOOLS), ...toolCards(run, INSTRUMENTS)] });
    run.add("tools", picked); if (picked[0]) open["any-tool"] = picked[0];
  }
  if(classId==="artificer"){
    run.add("tools",["thieves-tools","tinkers-tools"].filter(t=>!run.has("tools",t)));
    const [tool]=run.ask({id:"tools-artificer",title:"Ferramenta de artesão",max:1,options:toolCards(run,ARTISAN_TOOLS)});
    if(tool){run.add("tools",[tool]);open["any-artisan-tool"]=tool;}
  }
  if(classId==="blood-hunter"&&!run.has("tools","alchemists-supplies"))run.add("tools",["alchemists-supplies"]);
  if (classId === "druid" || classId === "rogue") run.add("tools", [classId === "druid" ? "herbalism-kit" : "thieves-tools"].filter(t => !run.has("tools", t)));

  run.step = "feat";
  if (background) takeFeat(run, background.feat, `feat-${backgroundId}`, LISTS[background.note]);
  if (traitsOf(run.sheet).some(t => t.id === "versatile")) {
    const [feat] = run.ask({ id: "feat-human", title: "Versátil: talento de origem", hint: "O SRD recomenda Habilidoso.", max: 1, options: featOptions(run, "origin") });
    if (feat) takeFeat(run, feat, `feat-human-${feat}`);
  }

  if (table) {
    advance(run, 0);
    run.step = "gear";
    const gear = new Map<string, number>();
    const packs = [choosePackage(run, `gear-${classId}`, "Equipamento da classe", table.packages, open), background ? choosePackage(run, `gear-${backgroundId}`, "Equipamento do antecedente", background.packages, open) : []];
    for (const [item, n] of packs.flat()) { const id = open[item] ?? item; gear.set(id, (gear.get(id) ?? 0) + n); }
    run.add("gear", [...gear].map(([id, n]) => n > 1 ? `${id} x${n}` : id));
    run.sheet = { ...run.sheet, attacks: attacksFor(run.sheet, [...gear.keys()]) };
  }
  return { sheet: run.sheet, choices: run.choices, missing: run.missing, refused: [...run.refused, ...run.strays().map(() => "Há uma escolha que não pertence a este personagem.")], scoreError: scoreProblem(method, abilities) };
}

/** The server's version: a finished sheet or the reason there is none. */
export function applyCreation(creation: Creation, supplemental: SupplementalCatalog = EMPTY_SUPPLEMENTAL): { sheet: Sheet } | { error: string } {
  const draft = planCreation(creation, supplemental);
  const error = draft.scoreError || draft.refused[0] || (draft.missing.length ? `Falta escolher: ${draft.missing.join(", ")}.` : "");
  return error ? { error } : { sheet: draft.sheet };
}
