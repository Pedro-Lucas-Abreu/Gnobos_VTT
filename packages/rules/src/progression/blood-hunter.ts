/**
 * Partnered homebrew: Matt Mercer's Blood Hunter, revision of 2020 with 2022 errata.
 * Sources: https://www.dndbeyond.com/classes/357975-blood-hunter
 * https://www.dndbeyond.com/forums/d-d-beyond-general/news-announcements/132962-wont-you-be-our-valentine-blood-hunter-update
 * Structural rules and original guidance only. Not an SRD class.
 */
import type { ClassTable, Package, SubclassRef } from "./catalog.ts";

export const BLOOD_HUNTER_SOURCE = "Matt Mercer · revisão de 2020, errata de 2022 (homebrew parceiro; aprovação do mestre)";
const column = <T>(atLevel: (level: number) => T): readonly T[] => Array.from({length:20},(_,i)=>atLevel(i+1));
const at = (level:number, thresholds: readonly number[]): number => thresholds.filter(n => n<=level).length;
const emptyMagic = column(()=>0);

const order = (slug:string, name:string, summary:string, features:SubclassRef["features"]):SubclassRef => ({
  id:`hb-s-blood-hunter-${slug}`, name, summary, edition:2022, source:BLOOD_HUNTER_SOURCE, always:{}, features,
});

export const BLOOD_HUNTER_SUBCLASSES = [
  order("ghostslayer","Ordem do Exterminador de Fantasmas","Especialista em perseguir mortos-vivos e atravessar barreiras etéreas. Efeitos da ordem: aplicação manual.",[
    ["bh-ghost-dawn",3],["bh-ghost-curse-specialist",3],["bh-ghost-aether",7],["bh-ghost-sundering",11],
    ["bh-ghost-exorcism",15],["bh-ghost-revival",18],
  ]),
  order("lycan","Ordem do Licantropo","Assume uma forma híbrida e desenvolve sentidos e capacidades físicas. Transformação, modificadores e regeneração: aplicação manual.",[
    ["bh-lycan-senses",3],["bh-lycan-hybrid",3],["bh-lycan-stalker",7],["bh-lycan-advanced",11],
    ["bh-lycan-voracious",15],["bh-lycan-mastery",18],
  ]),
  order("mutant","Ordem do Mutante","Cria mutágenos que oferecem vantagens e contrapartidas. Fórmulas, imunidades e efeitos dos mutágenos: aplicação manual.",[
    ["bh-mutant-mutagens",3],["bh-mutant-formulas",3],["bh-mutant-metabolism",7],["bh-mutant-axiom",11],
    ["bh-mutant-corrosion",15],["bh-mutant-exalted",18],
  ]),
  order("profane-soul","Ordem da Alma Profana","Acordo sobrenatural com patrono e magia de pacto própria. Espaços, magias, foco e benefícios do patrono: aplicação manual até integrar a conjuração desta ordem.",[
    ["bh-profane-patron",3],["bh-profane-pact",3],["bh-profane-focus",3],["bh-profane-frenzy",7],
    ["bh-profane-revealed",7],["bh-profane-brand",11],["bh-profane-unsealed",15],["bh-profane-soul-eater",18],
  ]),
] as const;

export const BLOOD_HUNTER_PROFANE_SOUL_ID = BLOOD_HUNTER_SUBCLASSES[3].id;

/** Legacy fighting-style choice restricted to the class's four documented options.
 * The 2014/2022 Great Weapon Fighting die procedure differs from the 2024 feat.
 * Integration should not silently apply the 2024 damage handler to this style.
 */
export const BLOOD_HUNTER_FIGHTING_STYLES = ["archery","dueling","great-weapon-fighting","two-weapon-fighting"] as const;
export const BLOOD_HUNTER_TOOLS = ["alchemists-supplies"] as const;

/** Representative preset packages, not an exhaustive weapon chooser.
 * All packages include the documented common gear. Other weapon combinations
 * are left to the inventory/mestre; none of these packages introduces extra gold.
 */
const packages: readonly Package[] = ["studded-leather-armor","scale-mail"].flatMap(armor => [
  [["longsword",1],[armor,1],["light-crossbow",1],["bolts",20],["explorers-pack",1],["alchemists-supplies",1]] as Package,
  [["dagger",1],["handaxe",1],[armor,1],["light-crossbow",1],["bolts",20],["explorers-pack",1],["alchemists-supplies",1]] as Package,
]);

export const BLOOD_HUNTER_TABLE: ClassTable = {
  hitDie:10,
  skills:{count:3,from:["acrobatics","arcana","athletics","history","insight","investigation","religion","survival"]},
  training:["light-armor","medium-armor","shields","simple-weapons","martial-weapons"],
  // Base class does not have Spellcasting or Pact Magic.
  cantrips:emptyMagic, prepared:emptyMagic, slots:[],
  resources:{
    hemocraft_die:column(level=>level<5?4:level<11?6:level<17?8:10),
    blood_curses_known:column(level=>at(level,[1,6,10,14,18])),
    blood_maledict_uses:column(level=>at(level,[1,6,13,17])),
    crimson_rites_known:column(level=>at(level,[2,7,14])),
  },
  features:[
    ["bh-hunters-bane",1],["bh-blood-maledict",1],["bh-fighting-style",2],["bh-crimson-rite",2],
    ["blood-hunter-subclass",3],["blood-hunter-ability-score-improvement",4],["bh-extra-attack",5],
    ["bh-brand-castigation",6],["bh-blood-maledict-improvement",6],["bh-crimson-rite-improvement",7],
    ["blood-hunter-ability-score-improvement",8],["bh-grim-psychometry",9],["bh-dark-augmentation",10],
    ["blood-hunter-ability-score-improvement",12],["bh-brand-tethering",13],["bh-blood-maledict-improvement",13],
    ["bh-hardened-soul",14],["bh-crimson-rite-improvement",14],["blood-hunter-ability-score-improvement",16],
    ["bh-blood-maledict-improvement",17],["blood-hunter-ability-score-improvement",19],["bh-sanguine-mastery",20],
  ],
  // Level 19 in this revision is an ordinary ASI, not a mandatory epic boon.
  featLevels:[4,8,12,16,19],
  subclass:BLOOD_HUNTER_SUBCLASSES[0], subclasses:BLOOD_HUNTER_SUBCLASSES.slice(1),
  packages,
};

/** Reviewed numeric facts of Profane Soul's individual-level progression.
 * Exported independently; never count this as a normal 1/3 Spellcasting class.
 * If multiclassed with Warlock, the source defines the special combination
 * Warlock level + floor(Blood Hunter level / 3). That needs separate integration.
 */
export const BLOOD_HUNTER_PROFANE_PACT = {
  cantrips:column(level=>level<3?0:level<10?2:3),
  known:column(level=>level<3?0:level===20?11:Math.floor((level-3)/2)+2),
  slots:column(level=>level<3?0:level<6?1:2),
  slotLevel:column(level=>level<3?0:level<7?1:level<13?2:level<19?3:4),
} as const;

export const BLOOD_HUNTER_FEATURES_PT: Readonly<Record<string,readonly [string,string]>> = {
  "bh-hunters-bane":["Iniciação do Caçador","Hemocraft usa Inteligência (Sabedoria com autorização). Rastreamento e conhecimento de certas criaturas: manual."],
  "bh-blood-maledict":["Maldição de Sangue","Conheça maldições escolhidas e acompanhe usos por descanso curto ou longo. Escolha, intensificação e resolução: manual."],
  "bh-fighting-style":["Estilo de Luta","Selecione um estilo permitido pela classe; aplique a versão das regras acordada com o mestre."],
  "bh-crimson-rite":["Rito Carmesim","Escolha um rito elemental. Ativação, custo de PV e dano extra da arma: manual."],
  "bh-extra-attack":["Ataque Extra","Dois ataques na ação Atacar, sem acumular com Ataque Extra de outra classe."],
  "bh-brand-castigation":["Marca de Castigo","Marque um alvo com seu rito para rastreá-lo e retaliar. Marcação e resolução: manual."],
  "bh-blood-maledict-improvement":["Maldições de Sangue Aprimoradas","Mais usos entre descansos, confira as reservas da classe."],
  "bh-crimson-rite-improvement":["Ritos Carmesins Aprimorados","Aprenda outro rito. Confira os pré-requisitos e a escolha com o mestre."],
  "bh-grim-psychometry":["Psicometria Sombria","Investigue passado sinistro de lugares ou objetos. Vantagem situacional: manual."],
  "bh-dark-augmentation":["Aprimoramento Sombrio","Aumenta deslocamento em 5 pés e resistências físicas pelo modificador de Inteligência (mínimo 1). Variante de Sabedoria depende do mestre."],
  "bh-brand-tethering":["Marca de Aprisionamento","A marca dificulta a fuga do alvo e amplia a punição. Resolução manual."],
  "bh-hardened-soul":["Alma Endurecida","Vantagem em resistências contra medo e encantamento. Aplicação manual."],
  "bh-sanguine-mastery":["Maestria Sanguínea","Melhora rolagens de Hemocraft e recupera maldições mediante certos críticos. Resolução manual."],
  "bh-ghost-dawn":["Rito da Aurora","Rito radiante especializado em mortos-vivos. Aplicação manual."],
  "bh-ghost-curse-specialist":["Especialista em Maldição","Mais um uso de Maldição de Sangue e novos alvos possíveis. Resolução manual."],
  "bh-ghost-aether":["Caminhada Etérea","Travessia temporária através de obstáculos. Resolução manual."],
  "bh-ghost-sundering":["Marca de Ruptura","A marca interage com seus ritos e limita alvos incorpóreos. Aplicação manual."],
  "bh-ghost-exorcism":["Maldição do Exorcista","Maldição adicional para combater certos efeitos de controle. Resolução manual."],
  "bh-ghost-revival":["Renascimento pelo Rito","Pode sacrificar ritos ativos para permanecer de pé. Resolução manual."],
  "bh-lycan-senses":["Sentidos Aguçados","Percepção baseada em audição ou olfato favorecida. Aplicação manual."],
  "bh-lycan-hybrid":["Forma Híbrida","Transformação com vantagens físicas e risco de perder controle. Aplicação manual."],
  "bh-lycan-stalker":["Proeza do Predador","Amplia mobilidade e ataques desarmados da forma híbrida. Aplicação manual."],
  "bh-lycan-advanced":["Transformação Avançada","Mais transformações e regeneração na forma híbrida. Resolução manual."],
  "bh-lycan-voracious":["Marca Voraz","A marca beneficia o ataque ao alvo na forma híbrida. Resolução manual."],
  "bh-lycan-mastery":["Domínio da Transformação","Amplia domínio da forma e concede maldição adicional. Resolução manual."],
  "bh-mutant-mutagens":["Criação de Mutágenos","Prepare substâncias com benefícios e efeitos colaterais. Aplicação manual."],
  "bh-mutant-formulas":["Fórmulas","Escolha fórmulas de mutágenos conforme o nível. Escolhas manuais."],
  "bh-mutant-metabolism":["Metabolismo Incomum","Proteção contra venenos e controle temporário de contrapartida. Aplicação manual."],
  "bh-mutant-axiom":["Marca da Revelação","Marca expõe alterações na forma do alvo. Resolução manual."],
  "bh-mutant-corrosion":["Maldição da Corrosão","Maldição adicional com efeitos tóxicos. Resolução manual."],
  "bh-mutant-exalted":["Mutação Exaltada","Troque um mutágeno ativo por outro conhecido. Resolução manual."],
  "bh-profane-patron":["Patrono Sobrenatural","Escolha o patrono para determinar benefícios da ordem. Escolha manual."],
  "bh-profane-pact":["Magia de Pacto","Conjuração da lista de bruxo com progressão própria de pacto. Gestão manual nesta etapa."],
  "bh-profane-focus":["Foco do Rito","Arma com rito ativo serve para conjuração e recebe benefício do patrono. Aplicação manual."],
  "bh-profane-frenzy":["Frenesi Místico","Conjurar truque permite ataque adicional mediante ação bônus. Aplicação manual."],
  "bh-profane-revealed":["Arcano Revelado","Magia concedida pelo patrono, com restrição de uso. Gestão manual."],
  "bh-profane-brand":["Marca da Cicatriz","O alvo marcado fica mais suscetível à sua magia. Resolução manual."],
  "bh-profane-unsealed":["Arcano Libertado","Outra magia concedida pelo patrono, com uso por descanso longo. Gestão manual."],
  "bh-profane-soul-eater":["Maldição do Devorador de Almas","Maldição exclusiva adicional. Resolução manual."],
};

/** Selection metadata only; applying these effects to combat is not implicit.
 * Subclass-exclusive maledictions are granted by the order and do not occupy
 * the selectable curse allowance of the base class.
 */
export const BLOOD_HUNTER_CURSES = [
  ["anxious","Ansiedade"],["binding","Aprisionamento"],["bloated-agony","Agonia Dilatada"],
  ["exposure","Exposição"],["eyeless","Cegueira"],["fallen-puppet","Marionete Caída"],
  ["marked","Marcado"],["muddled-mind","Mente Confusa"],
] as const;
export const BLOOD_HUNTER_RITES = [
  {id:"flame",name:"Rito da Chama",level:2},{id:"frozen",name:"Rito do Gelo",level:2},
  {id:"storm",name:"Rito da Tempestade",level:2},{id:"dead",name:"Rito dos Mortos",level:14},
  {id:"oracle",name:"Rito do Oráculo",level:14},{id:"roar",name:"Rito do Rugido",level:14},
] as const;
export const BLOOD_HUNTER_PATRONS = [
  ["archfey","Arquifada"],["fiend","Corruptor"],["great-old-one","Grande Antigo"],["undying","Imortal"],
  ["celestial","Celestial"],["hexblade","Lâmina Maldita"],["fathomless","Insondável"],["genie","Gênio"],["undead","Morto-vivo"],
] as const;
export const BLOOD_HUNTER_MUTAGENS = [
  {id:"aether",name:"Éter",level:11},{id:"alluring",name:"Sedutor",level:3},
  {id:"celerity",name:"Celeridade",level:3},{id:"conversant",name:"Versado",level:3},
  {id:"cruelty",name:"Crueldade",level:11},{id:"deftness",name:"Destreza",level:3},
  {id:"embers",name:"Brasas",level:3},{id:"gelid",name:"Gélido",level:3},
  {id:"impermeable",name:"Impermeável",level:3},{id:"mobility",name:"Mobilidade",level:3},
  {id:"nighteye",name:"Olho Noturno",level:3},{id:"percipient",name:"Perceptivo",level:3},
  {id:"potency",name:"Potência",level:3},{id:"precision",name:"Precisão",level:11},
  {id:"rapidity",name:"Rapidez",level:3},{id:"reconstruction",name:"Reconstrução",level:7},
  {id:"sagacity",name:"Sagacidade",level:3},{id:"shielded",name:"Blindado",level:3},
  {id:"unbreakable",name:"Inquebrável",level:3},{id:"vermillion",name:"Vermelhão",level:3},
] as const;
export const BLOOD_HUNTER_MUTAGEN_FORMULAS = column(level=>level<3?0:4+at(level,[7,11,15,18]));
export const BLOOD_HUNTER_MUTAGENS_CREATED = column(level=>level<3?0:1+at(level,[7,15]));
