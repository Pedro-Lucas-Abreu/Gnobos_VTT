/**
 * Reviewed compatibility data for the Artificer under the 2024 rules.
 * The Eberron revision was published in 2025; Reanimator was added in 2026.
 * Only rule facts and identifiers are included, never book descriptions.
 * See https://www.dndbeyond.com/posts/2106-whats-new-with-the-artificer-in-eberron-forge-of
 * and https://www.dndbeyond.com/posts/2191-become-the-monster-in-the-shadows-with-7
 */
import rawData from "../data/srd-5.2-progression.ts";
import type { ClassTable, SubclassRef } from "./catalog.ts";

const data=rawData as {spells:readonly {id:string}[]};
const SRD_IDS = new Set(data.spells.map(s=>s.id));

/** Reviewed 2025 Artificer spell-list references.
 * Do not fabricate records for spells that are outside the existing SRD catalog. */
const officialList = [
  "acid-splash","dancing-lights","elementalism","fire-bolt","guidance","light","mage-hand","message","poison-spray",
  "prestidigitation","ray-of-frost","resistance","shocking-grasp","spare-the-dying","thorn-whip","thunderclap","true-strike",
  "alarm","cure-wounds","detect-magic","disguise-self","expeditious-retreat","faerie-fire","false-life","feather-fall",
  "grease","identify","jump","longstrider","purify-food-and-drink","sanctuary",
  "aid","alter-self","arcane-lock","arcane-vigor","blur","continual-flame","darkvision","dragons-breath","enhance-ability",
  "enlarge-reduce","heat-metal","homunculus-servant","invisibility","lesser-restoration","levitate","magic-mouth",
  "magic-weapon","protection-from-poison","rope-trick","see-invisibility","spider-climb","web",
  "blink","create-food-and-water","dispel-magic","elemental-weapon","fly","glyph-of-warding","haste",
  "protection-from-energy","revivify","water-breathing","water-walk",
  "arcane-eye","fabricate","freedom-of-movement","secret-chest","faithful-hound","private-sanctum","resilient-sphere",
  "stone-shape","stoneskin","summon-construct",
  "animate-objects","arcane-hand","circle-of-power","creation","greater-restoration","wall-of-stone",
] as const;
export const ARTIFICER_SPELL_IDS:ReadonlySet<string> = new Set(officialList.filter(id=>SRD_IDS.has(id)));
export const ARTIFICER_MISSING_SPELL_IDS = officialList.filter(id=>!SRD_IDS.has(id));
/** Mending is a fixed grant of Tinker's Magic, not a choice in the class spell list. */
export const ARTIFICER_FIXED_CANTRIP = "mending";

export const ARTIFICER_SUBCLASS_IDS = ["alchemist","armorer","artillerist","battle-smith","cartographer","reanimator"] as const;
type ArtificerSubclass = typeof ARTIFICER_SUBCLASS_IDS[number];
export const artificerSubclassId=(id:ArtificerSubclass)=>`hb-s-artificer-${id}`;
const subclassSpells:Readonly<Record<ArtificerSubclass,Readonly<Record<number,readonly string[]>>>> = {
  alchemist:{3:["healing-word","ray-of-sickness"],5:["flaming-sphere","acid-arrow"],9:["gaseous-form","mass-healing-word"],13:["death-ward","vitriolic-sphere"],17:["cloudkill","raise-dead"]},
  armorer:{3:["magic-missile","thunderwave"],5:["mirror-image","shatter"],9:["hypnotic-pattern","lightning-bolt"],13:["fire-shield","greater-invisibility"],17:["passwall","wall-of-force"]},
  artillerist:{3:["shield","thunderwave"],5:["scorching-ray","shatter"],9:["fireball","wind-wall"],13:["ice-storm","wall-of-fire"],17:["cone-of-cold","wall-of-force"]},
  "battle-smith":{3:["heroism","shield"],5:["shining-smite","warding-bond"],9:["aura-of-vitality","conjure-barrage"],13:["aura-of-purity","fire-shield"],17:["banishing-smite","mass-cure-wounds"]},
  cartographer:{3:["faerie-fire","guiding-bolt","healing-word"],5:["locate-object","mind-spike"],9:["call-lightning","clairvoyance"],13:["banishment","locate-creature"],17:["scrying","teleportation-circle"]},
  reanimator:{3:["false-life","spare-the-dying","witch-bolt"],5:["blindness-deafness","enhance-ability"],9:["animate-dead","lightning-bolt"],13:["blight","death-ward"],17:["antilife-shell","raise-dead"]},
};
export const ARTIFICER_SUBCLASS_MISSING_SPELL_IDS = [...new Set(Object.values(subclassSpells).flatMap(group=>Object.values(group).flat()).filter(id=>!SRD_IDS.has(id)))];
const summaries:Record<ArtificerSubclass,readonly [string,string]> = {
  alchemist:["Alquimista (Alchemist)","Elixires, cura e alquimia ofensiva."],
  armorer:["Armeiro (Armorer)","Armadura arcana personalizável e combate equipado."],
  artillerist:["Artilheiro (Artillerist)","Canhões mágicos ofensivos e defensivos."],
  "battle-smith":["Ferreiro de Batalha (Battle Smith)","Combate armado e companheiro construto."],
  cartographer:["Cartógrafo (Cartographer)","Mapas arcanos, reconhecimento e mobilidade."],
  reanimator:["Reanimador (Reanimator)","Companheiro reanimado e ciência necromântica."],
};
export const ARTIFICER_SUBCLASSES:readonly SubclassRef[]=ARTIFICER_SUBCLASS_IDS.map(id=>{
  const [name,summary]=summaries[id];
  const always=Object.fromEntries(Object.entries(subclassSpells[id]).map(([level,spells])=>[level,spells.filter(s=>SRD_IDS.has(s))]));
  return {id:artificerSubclassId(id),name,summary:summary+" Magias SRD preparadas automaticamente; demais recursos sob controle do mestre.",edition:id==="reanimator"?2026:2025,source:id==="reanimator"?"Ravenloft: The Horrors Within — 2026":"Eberron: Forge of the Artificer — 2025",always,
    features:[3,5,9,15].map(level=>[`artificer-${id}-${level}`,level] as const)};
});

/** Fixed half-caster progression: two class levels per caster level, rounded up.
 * The arrays have 20 entries and slots are padded through the ninth circle. */
const HALF_SLOTS = [[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,2]];
export const ARTIFICER_TABLE:ClassTable = {
  hitDie:8,
  skills:{count:2,from:["arcana","history","investigation","medicine","nature","perception","sleightOfHand"]},
  training:["light-armor","medium-armor","shields","simple-weapons"],
  cantrips:Array.from({length:20},(_,i)=>i<9?2:i<13?3:4),
  prepared:[2,3,4,5,6,6,7,7,9,9,10,10,11,11,12,12,14,14,15,15],
  slots:Array.from({length:20},(_,i)=>[...HALF_SLOTS[Math.floor(i/2)]!,0,0,0,0,0,0,0,0,0].slice(0,9)),
  resources:{
    artificer_plans:[0,4,4,4,4,5,5,5,5,6,6,6,6,7,7,7,7,8,8,8],
    artificer_items:[0,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,6,6,6],
    artificer_attunements:Array.from({length:20},(_,i)=>i<9?3:i<13?4:i<17?5:6),
  },
  features:[
    ["artificer-spellcasting",1],["artificer-tinkers-magic",1],["artificer-replicate-item",2],["artificer-subclass",3],
    ["artificer-ability-score-improvement",4],["artificer-item-tinker",6],["artificer-flash-genius",7],["artificer-item-adept",10],
    ["artificer-spell-storing-item",11],["artificer-advanced-artifice",14],["artificer-item-master",18],["artificer-epic-boon",19],["artificer-soul",20],
  ],
  featLevels:[4,8,12,16],
  subclass:ARTIFICER_SUBCLASSES[0]!,
  subclasses:ARTIFICER_SUBCLASSES.slice(1),
  packages:[[
    ["studded-leather-armor",1],["dagger",1],["thieves-tools",1],["tinkers-tools",1],["dungeoneer-pack",1],["gp",16]
  ],[["gp",150]]],
};

export const ARTIFICER_FEATURES_PT:Readonly<Record<string,readonly [string,string]>> = {
  "artificer-spellcasting":["Conjuração","Inteligência, lista do Artífice e espaços de meio-conjurador."],
  "artificer-tinkers-magic":["Engenharia Mágica","Concede o truque Consertar. A produção temporária de equipamentos é controlada pelo mestre."],
  "artificer-replicate-item":["Replicar Item Mágico","Limites de projetos e itens acompanham o nível. Escolha e fabricação de itens são manuais."],
  "artificer-item-tinker":["Engenharia de Itens","Administração de itens replicados; resolução manual."],
  "artificer-flash-genius":["Lampejo de Genialidade","Apoio reativo a testes e resistências; resolução manual."],
  "artificer-item-adept":["Perito em Itens Mágicos","Limite de quatro itens sintonizados; gerencie a sintonia manualmente."],
  "artificer-spell-storing-item":["Item Armazenador de Magia","Armazenamento de magias em item; resolução manual."],
  "artificer-advanced-artifice":["Artifício Avançado","Limite de cinco itens sintonizados e recuperação de Lampejo; resolução manual."],
  "artificer-item-master":["Mestre de Itens Mágicos","Limite de seis itens sintonizados; gerencie a sintonia manualmente."],
  "artificer-soul":["Alma do Artifício","Proteção contra derrota e recuperação de recursos; resolução manual."],
  ...Object.fromEntries(ARTIFICER_SUBCLASS_IDS.flatMap(id=>[3,5,9,15].map(level=>[
    `artificer-${id}-${level}`,[`${summaries[id][0]} — nível ${level}`,"Consulte a referência da subclasse; efeitos ainda não automatizados."]
  ]))),
};

/** Fixed tool proficiencies at subclass level 3. An already-owned proficiency
 * is replaced with another artisan-tool proficiency when a player chooses it. */
export const ARTIFICER_SUBCLASS_TOOLS:Readonly<Record<string,readonly string[]>> = {
  [artificerSubclassId("alchemist")]:["alchemists-supplies","herbalism-kit"],
  [artificerSubclassId("armorer")]:["smiths-tools"],
  [artificerSubclassId("artillerist")]:["woodcarvers-tools"],
  [artificerSubclassId("battle-smith")]:["smiths-tools"],
  [artificerSubclassId("cartographer")]:["calligraphers-supplies","cartographers-tools"],
  [artificerSubclassId("reanimator")]:["alchemists-supplies"],
};
export const ARTIFICER_SUBCLASS_TRAINING:Readonly<Record<string,readonly string[]>> = {
  [artificerSubclassId("armorer")]:["heavy-armor"],
  [artificerSubclassId("artillerist")]:["martial-ranged-weapons"],
  [artificerSubclassId("battle-smith")]:["martial-weapons"],
};
export const ARTIFICER_EXTRA_ATTACK_SUBCLASSES:ReadonlySet<string>=new Set([artificerSubclassId("armorer"),artificerSubclassId("battle-smith")]);
