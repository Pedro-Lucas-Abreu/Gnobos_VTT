import {blankDraft,validateSpell,type Spell,type SpellDraft} from "./spells.ts";

/** Local, original demonstration data. Not presented as official 5e spells. */
const demo=(slug:string,changes:Partial<SpellDraft>):Spell=>validateSpell({
  ...blankDraft(),...changes,id:`fixture:${slug}`,schemaVersion:1,source:{kind:"fixture",document:"gnobos-examples"},
});
export const EXAMPLE_SPELLS:readonly Spell[]=[
  demo("spark",{name:"Faísca Âmbar",aliases:["Amber Spark"],level:0,classes:["wizard","sorcerer"],range:"18 m",target:"1 criatura",description:"Uma pequena centelha cruza o ar; o mestre decide como ela afeta objetos não mágicos.",resolution:{kind:"attack",ability:null,damage:"1d6 fogo",healing:""},visual:{kind:"projectile",color:"#f4ae45"}}),
  demo("ward",{name:"Véu do Carvalhal",aliases:["Oakshade Ward"],level:1,school:"abjuration",classes:["druid","ranger"],range:"Toque",duration:"1 minuto",concentration:true,description:"Folhas espectrais rodeiam o alvo. O efeito narrativo e a proteção são definidos pelo mestre.",visual:{kind:"circle",color:"#77b58d"}}),
  demo("lantern",{name:"Lanterna de Ecos",aliases:["Echo Lantern"],level:2,school:"divination",classes:["bard","cleric"],ritual:true,range:"Pessoal",area:"6 m de raio",duration:"10 minutos",description:"Uma luz tênue sugere a direção dos sons recentes. Sua precisão depende da adjudicação do mestre.",visual:{kind:"burst",color:"#90c3e3"}}),
  demo("bridge",{name:"Ponte de Névoa",aliases:["Mist Bridge"],level:3,school:"conjuration",classes:["druid","wizard"],range:"12 m",duration:"1 minuto",concentration:true,description:"O mestre pode autorizar a passagem sobre um pequeno vão por um caminho de névoa sólida.",visual:{kind:"beam",color:"#b0a9ed"}})
];

// Short independently written summaries of SRD 5.1 mechanics; identifiers are
// local snapshot keys, not a claim that the full upstream text is bundled.
const srd=(slug:string,changes:Partial<SpellDraft>):Spell=>validateSpell({
  ...blankDraft(),...changes,schemaVersion:1,id:`srd-2014:srd_${slug.replaceAll("-", "_")}`,
  source:{kind:"srd",document:"srd-2014",recordKey:`srd_${slug.replaceAll("-", "_")}`,provider:"local-snapshot"},
});
export const SRD_FALLBACK:readonly Spell[]=[
  srd("light",{name:"Luz",aliases:["Light"],school:"evocation",level:0,classes:["bard","cleric","sorcerer","wizard"],range:"Toque",target:"1 objeto",duration:"1 hora",components:"V, M",description:"O objeto tocado emite luz intensa em um raio de 6 m e penumbra por mais 6 m. A cor pode ser escolhida.",visual:{kind:"circle",color:"#f2d99d"}}),
  srd("fire-bolt",{name:"Raio de Fogo",aliases:["Fire Bolt"],level:0,classes:["sorcerer","wizard"],range:"36 m (120 ft)",target:"1 criatura ou objeto",components:"V, S",description:"Faça um ataque mágico à distância. Em caso de acerto, o alvo recebe dano de fogo; objetos inflamáveis desprotegidos podem pegar fogo.",resolution:{kind:"attack",ability:null,damage:"1d10 fogo",healing:""},visual:{kind:"projectile",color:"#e8844e"}}),
  srd("cure-wounds",{name:"Curar Ferimentos",aliases:["Cure Wounds"],level:1,classes:["bard","cleric","druid","paladin","ranger"],range:"Toque",target:"1 criatura",components:"V, S",description:"A criatura tocada recupera pontos de vida. Mortos-vivos e constructos não são afetados.",resolution:{kind:"manual",ability:null,damage:"",healing:"1d8 + modificador de conjuração"},visual:{kind:"circle",color:"#81cba2"}}),
  srd("magic-missile",{name:"Mísseis Mágicos",aliases:["Magic Missile"],level:1,classes:["sorcerer","wizard"],range:"36 m (120 ft)",target:"Uma ou mais criaturas",components:"V, S",description:"Crie três projéteis que atingem automaticamente criaturas escolhidas no alcance.",resolution:{kind:"manual",ability:null,damage:"1d4 + 1 de força por projétil",healing:""},visual:{kind:"projectile",color:"#91b0f5"}}),
  srd("detect-magic",{name:"Detectar Magia",aliases:["Detect Magic"],school:"divination",level:1,classes:["bard","cleric","druid","paladin","ranger","sorcerer","wizard"],range:"Pessoal",area:"9 m de raio",duration:"Até 10 minutos",concentration:true,ritual:true,components:"V, S",description:"Perceba a presença de magia nas proximidades. Barreiras espessas podem impedir a detecção.",visual:{kind:"circle",color:"#ad91e2"}}),
  srd("fireball",{name:"Bola de Fogo",aliases:["Fireball"],level:3,classes:["sorcerer","wizard"],range:"45 m (150 ft)",area:"6 m de raio",target:"Criaturas na área",components:"V, S, M",description:"Um ponto escolhido explode em chamas. Cada criatura na área faz um teste de Destreza; sucesso reduz o dano à metade.",resolution:{kind:"save",ability:"dexterity",damage:"8d6 fogo",healing:""},visual:{kind:"burst",color:"#ec8c51"}}),
];
export const OFFLINE_SPELLS:readonly Spell[]=[...SRD_FALLBACK,...EXAMPLE_SPELLS];
