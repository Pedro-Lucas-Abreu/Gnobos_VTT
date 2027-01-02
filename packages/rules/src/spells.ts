import {spellPt} from "./spell-pt.ts";

/** Serializable rules data. No renderer, game state, HTML, or executable user code. */
export const SCHOOLS = {
  abjuration: "Abjuração", conjuration: "Conjuração", divination: "Adivinhação",
  enchantment: "Encantamento", evocation: "Evocação", illusion: "Ilusão",
  necromancy: "Necromancia", transmutation: "Transmutação",
} as const;
export const CLASSES = {
  artificer: "Artífice",
  bard: "Bardo", cleric: "Clérigo", druid: "Druida", paladin: "Paladino", ranger: "Patrulheiro",
  sorcerer: "Feiticeiro", warlock: "Bruxo", wizard: "Mago",
} as const;
export const ABILITIES = {
  strength: "Força", dexterity: "Destreza", constitution: "Constituição",
  intelligence: "Inteligência", wisdom: "Sabedoria", charisma: "Carisma",
} as const;
export const VISUALS = ["none","projectile","beam","circle","burst"] as const;
export type Edition = "5e-2014" | "5e-2024";
export type School = keyof typeof SCHOOLS;
export type SpellClass = keyof typeof CLASSES;
export type Ability = keyof typeof ABILITIES;
export const SUPPLEMENT_BOOKS = {
  "phb-2024": "Livro do Jogador 2024",
  "heroes-of-faerun": "Forgotten Realms · Heroes of Faerûn",
  "forge-of-the-artificer": "Eberron · Forge of the Artificer",
} as const;
export type SpellSource =
  | {kind:"supplement"; document:keyof typeof SUPPLEMENT_BOOKS; recordKey:string}
  | {kind:"srd"; document:"srd-2014"|"srd-2024"; recordKey:string; provider:"open5e-v2"|"local-snapshot"}
  | {kind:"homebrew"; document:"local"; author:string}
  | {kind:"fixture"; document:"gnobos-examples"};
export type SpellVisual = { kind: typeof VISUALS[number]; color: string };
export type Spell = {
  schemaVersion: 1;
  id: string;
  source: SpellSource;
  edition: Edition;
  name: string;
  aliases: string[];
  level: number;
  school: School;
  classes: SpellClass[];
  castingTime: string;
  range: string;
  area: string;
  target: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  components: string;
  resolution: {kind:"manual"|"attack"|"save"; ability: Ability|null; damage:string; healing:string};
  description: string;
  upcast: string;
  /** Cosmetic preset only. Does not change damage, area, or eligibility. */
  visual: SpellVisual;
};
export type SpellDraft = Omit<Spell,"id"|"source"|"schemaVersion">;
export type SpellFilters = { query?:string; level?:number; school?:School; spellClass?:SpellClass; edition?:Edition; concentration?:boolean; ritual?:boolean; source?:SpellSource["kind"] };

export const SRD_51_ATTRIBUTION = "This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.";
export const SRD_52_ATTRIBUTION = "This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.";
export function sourceLabel(source:SpellSource):string {
  if(source.kind === "srd") return `SRD ${source.document==="srd-2024"?"5.2":"5.1"} · CC BY 4.0`;
  if(source.kind === "supplement") return SUPPLEMENT_BOOKS[source.document];
  if(source.kind === "fixture") return "Exemplo original Gnobos";
  return "Homebrew local";
}

/** Progression uses the same short key across editions. Other namespaces stay separate. */
export function spellRecordKey(spell: Pick<Spell, "source" | "id">): string {
  return "recordKey" in spell.source ? spell.source.recordKey : spell.id;
}

function record(value:unknown, field:string):Record<string,unknown>{
  if(!value || typeof value!=="object" || Array.isArray(value)) throw new Error(`${field}: objeto inválido.`);
  return value as Record<string,unknown>;
}
function string(value:unknown, field:string, max:number, optional=false):string{
  if(typeof value!=="string" || value.length>max || (!optional&&!value.trim())) throw new Error(`${field}: texto inválido (máx. ${max}).`);
  return value.trim();
}
function choice<T extends string>(value:unknown, options:readonly T[], field:string):T{
  if(typeof value!=="string" || !options.includes(value as T)) throw new Error(`${field}: opção inválida.`);
  return value as T;
}
function bool(value:unknown, field:string):boolean{
  if(typeof value!=="boolean") throw new Error(`${field}: booleano inválido.`);
  return value;
}
function list<T>(value:unknown, field:string, max:number, parse:(item:unknown)=>T):T[]{
  if(!Array.isArray(value)||value.length>max) throw new Error(`${field}: lista inválida.`);
  return [...new Set(value.map(parse))];
}
function parseSource(value:unknown):SpellSource{
  const s=record(value,"origem");
  switch(s.kind){
    case "srd":
      if(s.document!=="srd-2014"&&s.document!=="srd-2024") throw new Error("Documento não autorizado.");
      return {kind:"srd", document:s.document, recordKey:string(s.recordKey,"chave",160), provider:choice(s.provider,["open5e-v2","local-snapshot"],"provedor")};
    case "supplement":
      return {
        kind: "supplement",
        document: choice(s.document, Object.keys(SUPPLEMENT_BOOKS) as (keyof typeof SUPPLEMENT_BOOKS)[], "livro"),
        recordKey: string(s.recordKey, "chave", 160),
      };
    case "fixture":
      if(s.document!=="gnobos-examples") throw new Error("Documento de exemplo inválido.");
      return {kind:"fixture",document:"gnobos-examples"};
    case "homebrew":
      if(s.document!=="local") throw new Error("Documento homebrew inválido.");
      return {kind:"homebrew",document:"local",author:string(s.author,"autor",100)};
    default: throw new Error("Origem inválida.");
  }
}

/** Rebuild a whitelisted DTO; rejects unknown enum values and invalid ranges. */
export function validateSpell(value:unknown):Spell{
  const s=record(value,"magia");
  if(s.schemaVersion!==1) throw new Error("Versão da magia não suportada.");
  const source=parseSource(s.source);
  const id=string(s.id,"ID",180);
  if(!/^[a-z0-9][a-z0-9:_-]*$/i.test(id)) throw new Error("ID inválido.");
  if(source.kind==="srd" && id!==`${source.document}:${source.recordKey}`) throw new Error("ID e origem não correspondem.");
  if(source.kind==="homebrew" && !id.startsWith("homebrew:")) throw new Error("ID homebrew inválido.");
  if(source.kind==="fixture" && !id.startsWith("fixture:")) throw new Error("ID de exemplo inválido.");
  const edition=choice(s.edition,["5e-2014","5e-2024"],"edição");
  if (source.kind === "supplement" && (id !== `supplement-2024:${source.recordKey}` || edition !== "5e-2024"))
    throw new Error("Identificador ou edição incompatível com o suplemento.");
  if(source.kind==="srd"&&edition!==(source.document==="srd-2024"?"5e-2024":"5e-2014")) throw new Error("Edição incompatível com o documento SRD.");
  if(typeof s.level!=="number" || !Number.isInteger(s.level) || s.level<0 || s.level>9) throw new Error("Nível deve ficar entre 0 e 9.");
  const r=record(s.resolution,"resolução");
  const kind=choice(r.kind,["manual","attack","save"],"resolução");
  const ability=kind==="save"?choice(r.ability,Object.keys(ABILITIES) as Ability[],"atributo"):null;
  const visual=record(s.visual,"efeito visual");
  const color=string(visual.color,"cor",7);
  if(!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Cor deve ser hexadecimal.");
  return {
    schemaVersion:1,id,source,edition,
    name:string(s.name,"nome",120), aliases:list(s.aliases,"apelidos",12,x=>string(x,"apelido",120)),
    level:s.level, school:choice(s.school,Object.keys(SCHOOLS) as School[],"escola"),
    classes:list(s.classes,"classes",Object.keys(CLASSES).length,x=>choice(x,Object.keys(CLASSES) as SpellClass[],"classe")),
    castingTime:string(s.castingTime,"conjuração",160),range:string(s.range,"alcance",160),
    area:string(s.area,"área",160,true),target:string(s.target,"alvo",160,true),
    duration:string(s.duration,"duração",160),concentration:bool(s.concentration,"concentração"),
    ritual:bool(s.ritual,"ritual"),components:string(s.components,"componentes",1000,true),
    resolution:{kind,ability,damage:string(r.damage,"dano",160,true),healing:string(r.healing,"cura",160,true)},
    description:string(s.description,"descrição",18000),upcast:string(s.upcast,"níveis superiores",6000,true),
    visual:{kind:choice(visual.kind,VISUALS,"efeito"),color:color.toLowerCase()}
  };
}

export function createHomebrew(draft:SpellDraft, id:string, author="Autor local"):Spell{
  // Provenance is not accepted from editable form fields.
  return validateSpell({...draft, schemaVersion:1, id:`homebrew:${id}`, source:{kind:"homebrew",document:"local",author}});
}
/** All records must be original or authorized table material. The stable homebrew id
 * identifies a lineage; the most recent edition wins, and equal editions permit edits. */
export function mergeHomebrewSpells(old:readonly Spell[], incoming:readonly Spell[]):Spell[] {
  const byId=new Map<string,Spell>();
  for(const spell of [...old,...incoming]){
    if(spell.source.kind!=="homebrew")throw Error("A importação aceita apenas magias próprias ou autorizadas, no formato homebrew.");
    const previous=byId.get(spell.id);
    if(!previous||spell.edition>=previous.edition)byId.set(spell.id,spell);
  }
  return [...byId.values()];
}
export function parseHomebrewImport(raw:string,max=150):Spell[]{
  if(raw.length>1_500_000)throw Error("Arquivo de magias grande demais (limite de 1,5 milhão de caracteres).");
  let records:unknown;
  try{records=JSON.parse(raw);}catch{throw Error("JSON inválido.");}
  if(!Array.isArray(records)||!records.length||records.length>max)throw Error(`Forneça uma lista JSON de 1 a ${max} magias.`);
  const spells=records.map((record,i)=>{
    try{return validateSpell(record);}catch(error){throw Error(`Magia ${i+1}: ${error instanceof Error?error.message:"registro inválido"}`);}
  });
  return mergeHomebrewSpells([],spells);
}
export const normalizeSearch=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
/** Treat curly apostrophes and omitted possessive punctuation alike in spell names. */
export const normalizeSpellQuery = (value: string) => normalizeSearch(value).replace(/['’]/g, "");
export function filterSpells(spells:readonly Spell[], filters:SpellFilters={}):Spell[]{
  const tokens=normalizeSpellQuery(filters.query??"").split(/\s+/).filter(Boolean);
  return spells.filter(s=>{
    if(filters.level!==undefined&&s.level!==filters.level) return false;
    if(filters.school&&s.school!==filters.school) return false;
    if(filters.spellClass&&!s.classes.includes(filters.spellClass)) return false;
    if(filters.edition&&s.edition!==filters.edition) return false;
    if(filters.concentration!==undefined&&s.concentration!==filters.concentration) return false;
    if(filters.ritual!==undefined&&s.ritual!==filters.ritual) return false;
    if(filters.source&&s.source.kind!==filters.source) return false;
    const haystack=normalizeSpellQuery([s.name,...s.aliases,s.school,SCHOOLS[s.school],...s.classes,...s.classes.map(c=>CLASSES[c]),s.description,spellPt(s).summary??""].join(" "));
    return tokens.every(token=>haystack.includes(token));
  }).sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name,"pt-BR")||a.id.localeCompare(b.id));
}

export const blankDraft=():SpellDraft=>({
  edition:"5e-2014",name:"",aliases:[],level:1,school:"evocation",classes:[],
  castingTime:"1 ação",range:"Pessoal",area:"",target:"",duration:"Instantânea",concentration:false,ritual:false,
  components:"",resolution:{kind:"manual",ability:null,damage:"",healing:""},description:"",upcast:"",
  visual:{kind:"none",color:"#d5b575"}
});
