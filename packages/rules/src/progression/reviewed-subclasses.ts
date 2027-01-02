/** Independently reviewed progression metadata. Spell references are identifiers,
 * not copied spell or subclass text. Mechanisms requiring turn/reaction/terrain
 * state remain manual. 2014 subclasses use the 2024 base-class subclass entry level. */
import type { ClassId, DamageKind } from "../../../protocol/src/index.ts";
import type { SubclassRef } from "./catalog.ts";
import {registerMartialSubclasses} from "./reviewed-martials.ts";
import {registerDivineSubclasses} from "./reviewed-divine.ts";
import {registerArcaneSubclasses} from "./reviewed-arcane.ts";
import {registerOtherMartials} from "./reviewed-other-martials.ts";
import {registerOtherArcane} from "./reviewed-other-arcane.ts";
import {registerSpecialSubclasses} from "./reviewed-special.ts";
import data from "../data/srd-5.2-progression.ts";

export type Stage = readonly [level: number, slug: string, title: string, summary: string];
type SpellRow = readonly [id: string, name: string];
export type SpellTable = Readonly<Record<number, readonly SpellRow[]>>;
export type ReviewedSubclass = SubclassRef & Readonly<{
  sourceUrl: string;
  missingSpells: Readonly<Record<number, readonly string[]>>;
}>;
const available = new Set((data as {spells:readonly {id:string}[]}).spells.map(s => s.id));
const spell = (id: string, name = id) => [id,name] as const;
const spells = (...ids: string[]) => ids.map(id=>spell(id));
const featureText: Record<string, readonly [string,string]> = {};
const manual = "Aplicação manual: ";
function reviewed(classId: ClassId,lineage:string,name:string,edition:number,sourceUrl:string,stages:readonly Stage[],table:SpellTable={},note="",sourceLabel?:string):ReviewedSubclass {
  const id = `hb-s-${classId}-${lineage}`;
  const always:Record<number,string[]>={}, missingSpells:Record<number,string[]>={};
  for(const [level,entries] of Object.entries(table)) {
    always[Number(level)]=entries.filter(([key])=>available.has(key)).map(([key])=>key);
    const missing=entries.filter(([key])=>!available.has(key)).map(([,name])=>name);
    if(missing.length) missingSpells[Number(level)]=missing;
  }
  const features: [string,number][] = stages.map(([level,slug,title,summary])=>{
    const key=`${id}-${slug}`;
    featureText[key]=[title,summary];
    return [key,level];
  });
  if(Object.keys(table).length) {
    // The table grants spell access, not new spell slots or prepared-list capacity.
    // Keep an explicit prompt per missing row so the table never silently loses a grant.
    for(const [level,list] of Object.entries(missingSpells)){
      const key=`${id}-missing-spells-${level}`;
      featureText[key]=["Magias complementares",`Ainda fora do catálogo SRD: ${list.join(", ")}. A mesa pode consultar a fonte e resolver essas magias manualmente.`];
      features.push([key,Number(level)]);
    }
    const first=Math.min(...Object.keys(table).map(Number)), key=`${id}-prepared-spells`;
    featureText[key]=["Magias da subclasse","As magias disponíveis no SRD previstas para o seu nível de classe ficam preparadas sem ocupar sua cota."];
    features.push([key,first]);
  }
  const source=sourceLabel??(edition===2014?"Tasha's Cauldron of Everything · edição legada":"Player’s Handbook 2024");
  const missing=Object.values(missingSpells).flat();
  const summary=[Object.keys(table).length?"Magias de subclasse do catálogo SRD preparadas automaticamente por nível.":"Características por nível revisadas; seus efeitos dependem da mesa.",note,missing.length?`Magias ainda fora do catálogo: ${missing.join(", ")}.`:""].filter(Boolean).join(" ");
  return {id,name,edition,source,sourceUrl,summary,always,missingSpells,features:features.sort((a,b)=>a[1]-b[1])};
}
export type ReviewedBuilder = typeof reviewed;
const roll20=(name:string)=>`https://roll20.net/compendium/dnd5e/Subclasses%3A${encodeURIComponent(name)}?expansion=32231`;
const druid:ReviewedSubclass[]=[
  reviewed("druid","moon","Círculo da Lua (Circle of the Moon)",2024,roll20("Circle of the Moon"),[
    [3,"circle-forms","Formas lunares","Limite de ND igual ao nível de Druida dividido por 3 (arredondado para baixo), respeitando restrição de voo. CA e pontos temporários durante transformação ainda manuais."],
    [6,"improved-forms","Formas lunares aprimoradas",manual+"opção de dano radiante e bônus de Sabedoria nos testes de Constituição em forma animal."],
    [10,"moonlight-step","Passo lunar",manual+"teleporte e vantagem no ataque, com usos limitados."],
    [14,"lunar-form","Forma lunar",manual+"dano radiante adicional e teleporte de uma criatura com você."],
  ],{3:spells("cure-wounds","moonbeam","starry-wisp"),5:spells("conjure-animals"),7:[spell("fount-of-moonlight","Fount of Moonlight")],9:spells("mass-cure-wounds")},"A transformação, sua CA e PV temporários requerem controle do estado da Forma Selvagem."),
  reviewed("druid","circle-of-the-sea","Círculo do Mar (Circle of the Sea)",2024,roll20("Circle of the Sea"),[
    [3,"sea-wrath","Ira marítima",manual+"usa Forma Selvagem para criar uma aura de borrifos que pode ferir e empurrar um alvo."],
    [6,"aquatic-affinity","Afinidade aquática",manual+"natação equivalente ao deslocamento e maior raio da aura."],
    [10,"stormborn","Nascido da tempestade",manual+"voo e resistências elementais enquanto a aura estiver ativa."],
    [14,"oceanic-gift","Dádiva do oceano",manual+"permite atribuir a aura a um aliado, ou manter duas auras."],
  ],{3:spells("fog-cloud","gust-of-wind","ray-of-frost","shatter","thunderwave"),5:spells("lightning-bolt","water-breathing"),7:spells("control-water","ice-storm"),9:spells("conjure-elemental","hold-monster")}),
  reviewed("druid","wildfire","Círculo do Fogo Selvagem (Wildfire)",2014,"https://dnd5e.wikidot.com/druid:wildfire",[
    [3,"wildfire-spirit","Espírito do fogo selvagem",manual+"invoca um espírito ligado à Forma Selvagem; seus ataques e ações exigem controle próprio."],
    [6,"enhanced-bond","Vínculo com as chamas",manual+"o espírito aprimora certas magias de cura ou fogo e pode ser a origem de algumas magias."],
    [10,"cauterizing-flames","Chamas cauterizantes",manual+"permite curar ou ferir com chamas geradas ao cair uma criatura próxima."],
    [14,"blazing-revival","Renascimento ardente",manual+"o espírito pode se sacrificar para impedir a queda do druida."],
  ],{3:spells("burning-hands","cure-wounds","flaming-sphere","scorching-ray"),5:spells("plant-growth","revivify"),7:spells("aura-of-life","fire-shield"),9:spells("flame-strike","mass-cure-wounds")},"Compatibilidade legada: os benefícios originais do nível 2 passam ao nível 3 da classe de 2024."),
  reviewed("druid","stars","Círculo das Estrelas (Circle of the Stars)",2024,roll20("Circle of the Stars"),[
    [3,"star-map","Mapa estelar",manual+"ao segurar o mapa, recebe Orientação e Raio Guiador e usos gratuitos deste último conforme Sabedoria. O jogo ainda não acompanha o mapa na mão nem os usos."],
    [3,"starry-form","Forma estelar",manual+"gaste Forma Selvagem para adotar a constelação escolhida, com benefícios distintos."],
    [6,"cosmic-omen","Presságio cósmico",manual+"após o descanso longo, o presságio pode alterar testes de d20 com sua reação."],
    [10,"twinkling-constellations","Constelações intensificadas",manual+"fortalece as três formas e permite trocar a constelação durante a transformação."],
    [14,"full-of-stars","Corpo celeste",manual+"resistência a dano físico apenas durante a Forma Estelar."],
  ],{},"Orientação e Raio Guiador dependem de segurar o mapa; ausente esse controle, não são concedidos automaticamente."),
];
const cleric:ReviewedSubclass[]=[
  reviewed("cleric","light","Domínio da Luz (Light Domain)",2024,roll20("Light Domain"),[
    [3,"dawn","Luz da aurora",manual+"Canalizar Divindade para dissipar escuridão mágica e ferir criaturas próximas."],
    [3,"flare","Clarão protetor",manual+"reação que impõe desvantagem no ataque, com usos limitados."],
    [6,"improved-flare","Clarão protetor aprimorado",manual+"recuperação em descansos curtos e possibilidade de PV temporários para o alvo protegido."],
    [17,"corona","Coroa de luz",manual+"aura de luz que pode dificultar resistências dos inimigos às suas magias relevantes."],
  ],{3:spells("burning-hands","faerie-fire","scorching-ray","see-invisibility"),5:spells("daylight","fireball"),7:spells("arcane-eye","wall-of-fire"),9:spells("flame-strike","scrying")}),
  reviewed("cleric","trickery","Domínio da Trapaça (Trickery Domain)",2024,roll20("Trickery Domain"),[
    [3,"trickster","Bênção furtiva",manual+"concede vantagem em Furtividade a um escolhido."],
    [3,"duplicity","Duplicidade",manual+"cria e movimenta uma ilusão que distrai inimigos e permite originar magias."],
    [6,"transposition","Transposição ardilosa",manual+"troca de posição com a ilusão."],
    [17,"improved-duplicity","Duplicidade aprimorada",manual+"aliados aproveitam a distração e a ilusão pode curar ao terminar."],
  ],{3:spells("charm-person","disguise-self","invisibility","pass-without-trace"),5:spells("hypnotic-pattern","nondetection"),7:spells("confusion","dimension-door"),9:spells("dominate-person","modify-memory")}),
  reviewed("cleric","war","Domínio da Guerra (War Domain)",2024,roll20("War Domain"),[
    [3,"guided-strike","Golpe guiado",manual+"Canalizar Divindade pode acrescentar 10 a um ataque que errou."],
    [3,"war-priest","Sacerdote guerreiro",manual+"ataque adicional por ação bônus, com usos ligados à Sabedoria."],
    [6,"war-blessing","Bênção da guerra",manual+"Canalizar Divindade pode conjurar determinadas magias defensivas sem concentração."],
    [17,"avatar","Avatar de batalha","Resistência permanente a dano contundente, perfurante e cortante."],
  ],{3:spells("guiding-bolt","magic-weapon","shield-of-faith","spiritual-weapon"),5:[spell("crusaders-mantle","Crusader’s Mantle"),spell("spirit-guardians")],7:spells("fire-shield","freedom-of-movement"),9:[spell("hold-monster"),spell("steel-wind-strike","Steel Wind Strike")]}),
];
const paladin:ReviewedSubclass[]=[
  reviewed("paladin","ancients","Juramento dos Anciões (Oath of the Ancients)",2024,roll20("Oath of the Ancients"),[
    [3,"natures-wrath","Ira da natureza",manual+"Canalizar Divindade para prender criaturas próximas com vinhas."],
    [7,"warding","Aura protetora",manual+"resistência necrótica, psíquica e radiante no contexto da Aura de Proteção."],
    [15,"sentinel","Sentinela imortal",manual+"pode resistir a uma queda a 0 PV e recuperar vida, com uso limitado."],
    [20,"elder-champion","Campeão ancestral",manual+"por tempo limitado a aura favorece suas magias e sua recuperação de PV."],
  ],{3:spells("ensnaring-strike","speak-with-animals"),5:spells("misty-step","moonbeam"),9:spells("plant-growth","protection-from-energy"),13:spells("ice-storm","stoneskin"),17:spells("commune-with-nature","tree-stride")}),
  reviewed("paladin","glory","Juramento da Glória (Oath of Glory)",2024,roll20("Oath of Glory"),[
    [3,"inspiring-smite","Destruição inspiradora",manual+"Canalizar Divindade após a magia Destruição Divina para distribuir PV temporários."],
    [3,"peerless-athlete","Atleta incomparável",manual+"Canalizar Divindade para melhorar testes físicos e saltos."],
    [7,"alacrity","Aura da agilidade","Deslocamento pessoal aumenta em 3 m / 10 pés. O benefício aos aliados depende da aura em combate."],
    [15,"glorious-defense","Defesa gloriosa",manual+"reação aumenta a CA contra um ataque e pode permitir um contra-ataque."],
    [20,"living-legend","Lenda viva",manual+"por tempo limitado, melhora testes sociais e oferece opções de repetir uma resistência ou converter um erro em acerto."],
  ],{3:spells("guiding-bolt","heroism"),5:spells("enhance-ability","magic-weapon"),9:spells("haste","protection-from-energy"),13:spells("compulsion","freedom-of-movement"),17:[spell("legend-lore"),spell("yolandes-regal-presence","Yolande’s Regal Presence")]}),
  reviewed("paladin","vengeance","Juramento da Vingança (Oath of Vengeance)",2024,roll20("Oath of Vengeance"),[
    [3,"enmity","Voto de inimizade",manual+"Canalizar Divindade para marcar um adversário e ganhar vantagem nos ataques contra ele."],
    [7,"relentless-avenger","Vingador incansável",manual+"ataque de oportunidade que interrompe o deslocamento e permite movimentar-se."],
    [15,"soul-vengeance","Alma vingadora",manual+"reação de ataque quando o inimigo marcado ataca."],
    [20,"avenging-angel","Anjo vingador",manual+"voo e aura assustadora, com duração e usos limitados."],
  ],{3:spells("bane","hunters-mark"),5:spells("hold-person","misty-step"),9:spells("haste","protection-from-energy"),13:spells("banishment","dimension-door"),17:spells("hold-monster","scrying")}),
];
const ranger:ReviewedSubclass[]=[
  reviewed("ranger","fey-wanderer","Andarilho Feérico (Fey Wanderer)",2024,roll20("Fey Wanderer"),[
    [3,"dreadful-strikes","Ataques temíveis",manual+"pode infligir dano psíquico adicional, limitado por alvo e turno."],
    [3,"glamour","Encanto feérico","Adiciona Sabedoria (mínimo +1) aos testes de Carisma. Proficiência adicional em uma perícia social requer escolha."],
    [7,"twist","Encanto revertido",manual+"vantagem em resistências contra medo e encanto e reação que pode transferi-los."],
    [11,"fey-reinforcements","Reforços feéricos",manual+"alternativas para conjurar Summon Fey e modificar sua concentração."],
    [15,"misty-wanderer","Viajante das brumas",manual+"usos gratuitos de teleporte e possibilidade de transportar um aliado."],
  ],{3:spells("charm-person"),5:spells("misty-step"),9:[spell("summon-fey","Summon Fey")],13:spells("dimension-door"),17:spells("mislead")}),
  reviewed("ranger","gloom-stalker","Espreitador Sombrio (Gloom Stalker)",2024,roll20("Gloom Stalker"),[
    [3,"ambusher","Emboscador", "Adiciona Sabedoria à iniciativa. Movimento inicial e dano psíquico extra dependem de turno e uso disponível."],
    [3,"umbral-sight","Visão umbral",manual+"amplia a visão no escuro e protege contra a visão no escuro inimiga quando você está em escuridão."],
    [7,"iron-mind","Mente de ferro","Proficiência em resistência de Sabedoria, ou escolha Inteligência ou Carisma se já tiver Sabedoria."],
    [11,"stalker-flurry","Arremetida sombria",manual+"amplia o dano da emboscada e permite efeitos adicionais."],
    [15,"shadowy-dodge","Esquiva das sombras",manual+"reação que dificulta o ataque do adversário e permite teleporte."],
  ],{3:spells("disguise-self"),5:spells("rope-trick"),9:spells("fear"),13:spells("greater-invisibility"),17:spells("seeming")}),
];
const sorcerer:ReviewedSubclass[]=[
  reviewed("sorcerer","aberrant","Feitiçaria Aberrante (Aberrant Sorcery)",2024,roll20("Aberrant Sorcery"),[
    [3,"telepathic","Conversa telepática",manual+"estabelece um elo mental temporário com outra criatura."],
    [6,"psionic","Feitiçaria psíquica",manual+"pontos de feitiçaria substituem espaços e determinados componentes de suas magias psíquicas."],
    [6,"defenses","Defesas psíquicas","Resistência permanente ao dano psíquico. Vantagem contra medo e encanto depende do teste."],
    [14,"revelation","Revelação corporal",manual+"modifique o corpo gastando pontos de feitiçaria, com opções como voo, natação e percepção."],
    [18,"implosion","Implosão espacial",manual+"teleporte que atrai e fere criaturas, com usos limitados."],
  ],{3:[spell("arms-of-hadar","Arms of Hadar"),...spells("calm-emotions","detect-thoughts","dissonant-whispers"),spell("mind-sliver","Mind Sliver")],5:[spell("hunger-of-hadar","Hunger of Hadar"),spell("sending")],7:[spell("black-tentacles"),spell("summon-aberration","Summon Aberration")],9:spells("telepathic-bond","telekinesis")}),
  reviewed("sorcerer","clockwork","Feitiçaria Mecânica (Clockwork Sorcery)",2024,roll20("Clockwork Sorcery"),[
    [3,"balance","Restaurar equilíbrio",manual+"reação para cancelar vantagem ou desvantagem de um teste."],
    [6,"bastion","Bastião da lei",manual+"gaste pontos de feitiçaria para criar um reservatório de dados que atenua dano."],
    [14,"trance","Transe da ordem",manual+"durante o transe, determinados testes recebem um piso e atacantes perdem vantagem."],
    [18,"cavalcade","Cavalgada da ordem",manual+"espíritos reparam objetos, curam criaturas e dissipam efeitos mágicos."],
  ],{3:spells("aid","alarm","lesser-restoration","protection-from-evil-and-good"),5:spells("dispel-magic","protection-from-energy"),7:[spell("freedom-of-movement"),spell("summon-construct","Summon Construct")],9:spells("greater-restoration","wall-of-force")}),
];
const prior:Partial<Record<ClassId,readonly ReviewedSubclass[]>>={druid,cleric,paladin,ranger,sorcerer};
const groups=[prior,registerDivineSubclasses(reviewed),registerMartialSubclasses(reviewed),registerArcaneSubclasses(reviewed),registerOtherMartials(reviewed),registerOtherArcane(reviewed),registerSpecialSubclasses(reviewed)];
const merged:Partial<Record<ClassId,ReviewedSubclass[]>>={};
for(const group of groups)for(const [id,rows] of Object.entries(group)) (merged[id as ClassId]??=[]).push(...rows);
export const REVIEWED_SUBCLASSES: Readonly<Partial<Record<ClassId,readonly ReviewedSubclass[]>>>=merged;
export const REVIEWED_SUBCLASS_FEATURES: Readonly<Record<string,readonly [string,string]>>=featureText;
export const isReviewedSupplementalSubclass = (id:string):boolean => Object.values(REVIEWED_SUBCLASSES).some(rows=>rows.some(s=>s.id===id));

/** Passive grants are scoped to the class level, not a multiclass character's total level.
 * This calculation is separate from timed effects, reactions and auras. */
export function reviewedSubclassPassives(id:string,classLevel:number,wisdomModifier:number,options:readonly string[] = []) {
  const resistance:DamageKind[]=[], immunity:DamageKind[]=[];
  if(id==="hb-s-fighter-psi-warrior"&&classLevel>=10)resistance.push("psychic");
  if(id==="hb-s-wizard-necromancer"&&classLevel>=3)resistance.push("necrotic");
  if(id==="hb-s-warlock-undead"&&classLevel>=10)resistance.push("necrotic");
  if(id==="hb-s-warlock-celestial"&&classLevel>=6)resistance.push("radiant");
  if(id==="hb-s-warlock-great-old-one"&&classLevel>=10)resistance.push("psychic");
  if(id==="hb-s-cleric-forge"&&classLevel>=6)(classLevel>=17?immunity:resistance).push("fire");
  if(id==="hb-s-sorcerer-storm-sorcery"&&classLevel>=6)(classLevel>=18?immunity:resistance).push("lightning","thunder");
  if(id==="hb-s-ranger-winter-walker"&&classLevel>=3)resistance.push("cold");
  if(id==="hb-s-cleric-war"&&classLevel>=17)resistance.push("bludgeoning","piercing","slashing");
  if(id==="hb-s-sorcerer-aberrant"&&classLevel>=6)resistance.push("psychic");
  if(id==="hb-s-warlock-fathomless"&&classLevel>=6)resistance.push("cold");
  if(id==="hb-s-fighter-sorrow-knight"&&classLevel>=15)resistance.push("necrotic","psychic");
  if(id==="hb-s-barbarian-storm-herald"&&classLevel>=6){
    const environment = {"storm-aura:desert":"fire","storm-aura:sea":"lightning","storm-aura:tundra":"cold"} as const;
    for(const [key,kind] of Object.entries(environment))if(options.includes(key))resistance.push(kind);
  }
  if(id==="hb-s-warlock-genie"&&classLevel>=6){
    const patron={"genie-kind:dao":"bludgeoning","genie-kind:djinni":"thunder","genie-kind:efreeti":"fire","genie-kind:marid":"cold"} as const;
    for(const [key,kind] of Object.entries(patron))if(options.includes(key))resistance.push(kind);
  }
  return {
    resistance, immunity,
    speedFeet:(id==="hb-s-paladin-glory"&&classLevel>=7||id==="hb-s-rogue-scout"&&classLevel>=9)?10:0,
    initiative:id==="hb-s-ranger-gloom-stalker"&&classLevel>=3?wisdomModifier:0,
    charismaChecks:id==="hb-s-ranger-fey-wanderer"&&classLevel>=3?Math.max(1,wisdomModifier):0,
  };
}
