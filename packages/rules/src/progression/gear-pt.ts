/** Portuguese names for gear, tools and languages. Ids come from the SRD catalog. */
export const WEAPON_NAMES: Readonly<Record<string, string>> = {
  battleaxe: "Machado de batalha", blowgun: "Zarabatana", club: "Clava", dagger: "Adaga", dart: "Dardo", flail: "Mangual", glaive: "Glaive",
  greataxe: "Machado grande", greatclub: "Clava grande", greatsword: "Espada grande", halberd: "Alabarda", "hand-crossbow": "Besta de mão",
  handaxe: "Machadinha", "heavy-crossbow": "Besta pesada", javelin: "Azagaia", lance: "Lança de montaria", "light-crossbow": "Besta leve",
  "light-hammer": "Martelo leve", longbow: "Arco longo", longsword: "Espada longa", mace: "Maça", maul: "Marreta", morningstar: "Maça estrela",
  musket: "Mosquete", pike: "Pique", pistol: "Pistola", quarterstaff: "Bordão", rapier: "Rapieira", scimitar: "Cimitarra", shortbow: "Arco curto",
  shortsword: "Espada curta", sickle: "Foice curta", sling: "Funda", spear: "Lança", trident: "Tridente", warhammer: "Martelo de guerra",
  "war-pick": "Picareta de guerra", whip: "Chicote",
};
export const MASTERY_NAMES: Readonly<Record<string, string>> = {
  cleave: "Trespassar", graze: "Raspar", nick: "Talhar", push: "Empurrar", sap: "Enfraquecer", slow: "Desacelerar", topple: "Derrubar", vex: "Importunar",
};
export const ITEM_NAMES: Readonly<Record<string, string>> = {
  ...WEAPON_NAMES,
  "chain-mail": "Cota de malha", "chain-shirt": "Camisão de malha", "leather-armor": "Armadura de couro", "studded-leather-armor": "Couro batido", shield: "Escudo",
  "explorers-pack": "Kit de aventureiro", "entertainers-pack": "Kit de artista", "priests-pack": "Kit de sacerdote", "dungeoneer-pack": "Kit de explorador de masmorras",
  "burglars-pack": "Kit de assaltante", "scholars-pack": "Kit de estudioso", "holy-symbols": "Símbolo sagrado", "herbalism-kit": "Kit de herbalismo",
  arrows: "Flechas", quiver: "Aljava", "sprig-of-mistletoe": "Foco druídico (ramo de visco)", crystal: "Foco arcano (cristal)", orb: "Foco arcano (orbe)", book: "Livro",
  robe: "Manto", gp: "Peças de ouro", spellbook: "Grimório", parchment: "Pergaminho (folhas)", crowbar: "Pé de cabra", pouch: "Bolsa", "clothes-travelers": "Roupas de viajante",
  bolts:"Virotes", "scale-mail":"Cota de escamas",
  "healers-kit": "Kit de curandeiro", "any-tool": "Ferramenta ou instrumento à escolha", "any-instrument": "Instrumento musical à escolha", "any-gaming-set": "Jogo à escolha",
};
export const TOOL_NAMES: Readonly<Record<string, string>> = {
  "alchemists-supplies": "Suprimentos de alquimista", "brewers-supplies": "Suprimentos de cervejeiro", "calligraphers-supplies": "Suprimentos de calígrafo",
  "carpenters-tools": "Ferramentas de carpinteiro", "cartographers-tools": "Ferramentas de cartógrafo", "cobblers-tools": "Ferramentas de sapateiro",
  "cooks-utensils": "Utensílios de cozinheiro", "glassblowers-tools": "Ferramentas de vidreiro", "jewelers-tools": "Ferramentas de joalheiro",
  "leatherworkers-tools": "Ferramentas de coureiro", "masons-tools": "Ferramentas de pedreiro", "painters-supplies": "Suprimentos de pintor",
  "potters-tools": "Ferramentas de oleiro", "smiths-tools": "Ferramentas de ferreiro", "tinkers-tools": "Ferramentas de funileiro",
  "weavers-tools": "Ferramentas de tecelão", "woodcarvers-tools": "Ferramentas de entalhador", "disguise-kit": "Kit de disfarce", "forgery-kit": "Kit de falsificação",
  "herbalism-kit": "Kit de herbalismo", "navigators-tools": "Ferramentas de navegador", "poisoners-kit": "Kit de venenos", "thieves-tools": "Ferramentas de ladrão",
  dice: "Dados", dragonchess: "Xadrez do dragão", "playing-cards": "Baralho", "three-dragon-ante": "Ante dos três dragões",
  bagpipes: "Gaita de foles", drum: "Tambor", dulcimer: "Saltério", flute: "Flauta", lute: "Alaúde", lyre: "Lira", horn: "Trompa", "pan-flute": "Flauta de Pã", shawm: "Charamela", viol: "Viola",
};
export const GAMING_SETS = ["dice", "dragonchess", "playing-cards", "three-dragon-ante"];
export const INSTRUMENTS = ["bagpipes", "drum", "dulcimer", "flute", "lute", "lyre", "horn", "pan-flute", "shawm", "viol"];
export const ARTISAN_TOOLS = Object.keys(TOOL_NAMES).slice(0, 17);
export const LANGUAGE_NAMES: Readonly<Record<string, string>> = {
  "common-sign-language": "Língua comum de sinais", draconic: "Dracônico", dwarvish: "Anão", elvish: "Élfico", giant: "Gigante", gnomish: "Gnômico", goblin: "Goblin",
  halfling: "Halfling", orc: "Orc", abyssal: "Abissal", celestial: "Celestial", "deep-speech": "Dialeto Subterrâneo", infernal: "Infernal", primordial: "Primordial",
  sylvan: "Silvestre", undercommon: "Subcomum",
};
export const SCHOOL_NAMES: Readonly<Record<string, string>> = {
  abjuration: "Abjuração", conjuration: "Conjuração", divination: "Adivinhação", enchantment: "Encantamento", evocation: "Evocação", illusion: "Ilusão",
  necromancy: "Necromancia", transmutation: "Transmutação",
};
