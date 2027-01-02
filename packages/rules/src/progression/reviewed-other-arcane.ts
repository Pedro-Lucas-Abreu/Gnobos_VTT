/** Reviewed legacy arcane subclass progressions, adapted to the 2024 level-3
 * subclass entry without replacing their original mechanics. These labels
 * describe the rule effects; they do not imply that situational automation exists.
 */
import type { ClassId } from "../../../protocol/src/index.ts";
import type { ReviewedBuilder, ReviewedSubclass } from "./reviewed-subclasses.ts";

const source = (cls: ClassId, name: string) => `https://dnd5e.wikidot.com/${cls}:${name}`;
const manual = "Aplicação manual: ";
const tasha = "Tasha's Cauldron of Everything (2020)";
const xanathar = "Xanathar's Guide to Everything (2017)";
const wildemount = "Explorer's Guide to Wildemount (2020)";
const legacyWarlock = "A lista ampliada da versão de 2014 oferece opções de escolha de magias de bruxo; não concede toda a lista automaticamente. Consulte a lista da subclasse ao escolher magias.";

export function registerOtherArcane(reviewed: ReviewedBuilder): Partial<Record<ClassId, readonly ReviewedSubclass[]>> {
  const bard = [
    reviewed("bard","creation","Colégio da Criação (College of Creation)",2014,source("bard","creation"),[
      [3,"mote","Partícula de potencial",manual+"a Inspiração de Bardo pode oferecer uma segunda rolagem do dado de Inspiração em teste de atributo, dano trovejante próximo ao ataque ou PV temporários na resistência."],
      [3,"performance","Apresentação da criação",manual+"crie temporariamente um objeto não mágico de tamanho Médio ou menor, com valor de até 20 PO por nível de bardo. Recarga em descanso longo ou espaço de 2º círculo ou maior; tamanho melhora nos níveis 6 e 14."],
      [6,"animating","Apresentação animada",manual+"anime um objeto Grande ou menor por uma hora; o construto tem CA 16 e PV de 10 + cinco vezes o nível de bardo. Comando por ação bônus, inclusive junto com a Inspiração; recarga em descanso longo ou espaço de 3º círculo ou maior."],
      [14,"crescendo","Crescendo criativo",manual+"crie múltiplos objetos conforme Carisma (mínimo dois), respeitando o tamanho máximo de um deles; outros são Pequenos ou Minúsculos e não há mais teto de valor."],
    ],{},"",tasha),
    reviewed("bard","eloquence","Colégio da Eloquência (College of Eloquence)",2014,source("bard","eloquence"),[
      [3,"silver-tongue","Língua de prata","Em testes de Carisma (Persuasão ou Enganação), resultados de d20 abaixo de 10 são tratados como 10."],
      [3,"unsettling-words","Palavras inquietantes",manual+"gaste Inspiração de Bardo como ação bônus para subtrair o dado da próxima resistência da criatura antes do início do seu próximo turno."],
      [6,"unfailing","Inspiração infalível",manual+"o aliado conserva o dado de Inspiração caso o teste ao qual foi aplicado ainda falhe."],
      [6,"universal-speech","Fala universal",manual+"criaturas em quantidade igual a Carisma (mínimo uma) entendem sua fala por uma hora; recarga em descanso longo ou espaço de magia."],
      [14,"infectious","Inspiração contagiante",manual+"quando um aliado usa Inspiração com sucesso, sua reação pode inspirar outro aliado sem gastar um dado; Carisma (mínimo um) usos por descanso longo."],
    ],{},"",tasha),
    reviewed("bard","swords","Colégio das Espadas (College of Swords)",2014,source("bard","swords"),[
      [3,"bonus-proficiencies","Treinamento de armas","Treinamento em armaduras médias, proficiência com cimitarras e uso de arma corpo a corpo na qual é proficiente como foco de bardo."],
      [3,"fighting-style","Estilo de combate","Escolha Duelo ou Combate com Duas Armas no level up. Seus efeitos de ataque são condicionais e dependem da mesa."],
      [3,"blade-flourish","Floreio da lâmina",manual+"ganhe 3 m (10 pés) de deslocamento no turno da ação Atacar e gaste Inspiração uma vez por turno após acertar com arma para dano extra e defesa, golpe adjacente ou empurrão."],
      [6,"extra-attack","Ataque extra","Dois ataques com a ação Atacar."],
      [14,"masters-flourish","Floreio de mestre",manual+"use um d6 fixo no floreio em vez de consumir um dado de Inspiração de Bardo."],
    ],{}, "O Ataque Extra desta versão não permite substituir um ataque por truque.",xanathar),
    reviewed("bard","whispers","Colégio dos Sussurros (College of Whispers)",2014,source("bard","whispers"),[
      [3,"psychic-blades","Lâminas psíquicas",manual+"após acertar com arma no próprio turno, gaste Inspiração para dano psíquico adicional de 2d6; passa a 3d6 no nível 5, 5d6 no 10 e 8d6 no 15. Limite de uma vez por rodada."],
      [3,"words-of-terror","Palavras de terror",manual+"após conversar a sós por um minuto, o humanoide pode ficar amedrontado se falhar em resistência de Sabedoria; recarga em descanso curto ou longo."],
      [6,"mantle","Manto de sussurros",manual+"capture a sombra de um humanoide que morre perto de você e use-a para assumir sua aparência e parte de seu conhecimento."],
      [14,"shadow-lore","Segredo sombrio",manual+"sussurre a uma criatura para encantá-la por longo período quando falhar em resistência de Sabedoria; recarga em descanso longo."],
    ],{},"",xanathar),
  ];
  const warlock = [
    reviewed("warlock","fathomless","Patrono das Profundezas (The Fathomless)",2014,source("warlock","fathomless"),[
      [3,"tentacle","Tentáculo das profundezas",manual+"crie um tentáculo por ação bônus que ataca com magia corpo a corpo, causa 1d8 de frio e reduz deslocamento em 3 m (10 pés); dano 2d8 no nível 10. Usos iguais à proficiência por descanso longo."],
      [3,"gift","Dádiva do mar","Deslocamento de natação de 12 m (40 pés) e respiração subaquática."],
      [6,"oceanic-soul","Alma oceânica","Resistência a frio; comunicação recíproca com criatura completamente submersa, se você também estiver submerso."],
      [6,"guardian-coil","Espiral guardiã",manual+"reação para reduzir dano de criatura próxima ao tentáculo em 1d8, passando a 2d8 no nível 10."],
      [10,"grasping","Tentáculos envolventes",manual+"aprenda Tentáculos Negros sem contar no limite e conjure gratuitamente uma vez por descanso longo. Receba PV temporários iguais ao nível de bruxo e o dano não quebra a concentração nessa magia."],
      [14,"plunge","Mergulho abissal",manual+"teleporte a si e até cinco aliados próximos para corpo d'água conhecido a até 1,6 km (1 milha); recarga em descanso curto ou longo."],
    ],{10:[["black-tentacles","Tentáculos Negros"]]},legacyWarlock,tasha),
    reviewed("warlock","genie","Patrono Gênio (The Genie)",2014,source("warlock","the-genie"),[
      [3,"patron-type","Natureza do patrono","Escolha dao (contundente), djinni (trovão), efreeti (fogo) ou marid (frio) no level up; a natureza define opções de magia, dano e resistência."],
      [3,"vessel","Recipiente do gênio",manual+"acesse um espaço extradimensional dentro do recipiente uma vez por descanso longo. Uma vez em seu turno, ao acertar um ataque, acrescente o bônus de proficiência em dano do tipo do patrono."],
      [6,"elemental-gift","Presente elemental","Resistência automática ao dano associado ao patrono. Aplicação manual: voo temporário de 9 m (30 pés) com capacidade de pairar, usos iguais à proficiência por descanso longo."],
      [10,"sanctuary","Santuário no recipiente",manual+"abra o recipiente para até cinco aliados; dez minutos dentro equivalem a descanso curto e melhoram a recuperação por dados de vida."],
      [14,"limited-wish","Desejo limitado",manual+"reproduza uma magia de até 6º círculo de qualquer lista cujo tempo seja uma ação, sem cumprir seus requisitos; recarga após 1d4 descansos longos."],
    ],{},legacyWarlock+" A seleção do tipo de gênio é necessária.",tasha),
    reviewed("warlock","hexblade","Patrono Lâmina Maldita (The Hexblade)",2014,source("warlock","hexblade"),[
      [3,"curse","Maldição da lâmina",manual+"amaldiçoe um alvo por um minuto: dano adicional igual à proficiência, crítico em 19–20 e cura ao morrer (nível de bruxo + Carisma, mínimo 1). Recarga em descanso curto ou longo."],
      [3,"hex-warrior","Guerreiro maldito","Treinamento em armaduras médias, escudos e armas marciais. Escolha manual ao descanso longo uma arma proficiente sem a propriedade Duas Mãos para usar Carisma no ataque e dano; o benefício também alcança a arma criada pelo Pacto da Lâmina legado."],
      [6,"specter","Espectro amaldiçoado",manual+"ao matar humanoide, vincule temporariamente seu espírito como espectro aliado; recarga em descanso longo."],
      [10,"armor","Armadura de maldições",manual+"reação após ataque certeiro do alvo de sua maldição; role d6, anulando o acerto com resultado 4 ou maior."],
      [14,"master","Mestre das maldições",manual+"quando o alvo amaldiçoado morre, transfira sua maldição a outro alvo próximo em vez de recuperar PV."],
    ],{},legacyWarlock,xanathar),
    reviewed("warlock","undying","Patrono Imorredouro (The Undying)",2014,source("warlock","undying"),[
      [3,"among-dead","Entre os mortos","Truque Poupar os Moribundos adicional; vantagem em resistências contra doenças. Mortos-vivos podem precisar de resistência de Sabedoria para atacar diretamente você, sob condições."],
      [6,"defy-death","Desafiar a morte",manual+"cure 1d8 + Constituição (mínimo 1) ao ter sucesso em resistência contra a morte ou estabilizar criatura com o truque concedido. Recarga em descanso longo."],
      [10,"undying-nature","Natureza imorredoura","Não precisa respirar, comer, beber nem dormir, embora ainda precise descansar; envelhecimento desacelerado e proteção contra envelhecimento mágico."],
      [14,"indestructible-life","Vida indestrutível",manual+"cure 1d8 + nível de bruxo com ação bônus e, se aplicável, reanexe um membro perdido; recarga em descanso curto ou longo."],
    ],{3:[["spare-the-dying","Poupar os Moribundos"]]},legacyWarlock,"Sword Coast Adventurer's Guide (2015)"),
  ];
  const wizard = [
    reviewed("wizard","chronurgy","Magia da Cronurgia (Chronurgy Magic)",2014,source("wizard","chronurgy"),[
      [3,"chronal-shift","Mudança cronológica",manual+"reação para forçar nova rolagem de ataque, teste de atributo ou resistência próximo, usando o novo resultado. Dois usos por descanso longo."],
      [3,"temporal-awareness","Percepção temporal","Some o modificador de Inteligência à iniciativa."],
      [6,"momentary-stasis","Estase momentânea",manual+"incapacite criatura Grande ou menor e reduza seu deslocamento a zero se falhar em resistência de Constituição, até final do próximo turno ou sofrer dano; Inteligência (mínimo um) usos por descanso longo."],
      [10,"arcane-abeyance","Suspensão arcana",manual+"ao conjurar magia de até 4º círculo usando espaço, armazene-a por uma hora em esfera que outra criatura pode liberar com ação; recarga em descanso curto ou longo."],
      [14,"convergent-future","Futuro convergente",manual+"use reação para ajustar uma rolagem próxima ao resultado mínimo de sucesso ou a um resultado abaixo; cada uso causa exaustão removível por descanso longo."],
    ],{},"As características do antigo nível 2 são recebidas no nível 3 na progressão de 2024.",wildemount),
    reviewed("wizard","graviturgy","Magia da Graviturgia (Graviturgy Magic)",2014,source("wizard","graviturgy"),[
      [3,"density","Ajustar densidade",manual+"concentração para alterar densidade de objeto ou criatura Grande ou menor: ajuste de deslocamento de 3 m (10 pés), saltos e testes/resistências de Força; limite de tamanho Enorme no nível 10."],
      [6,"gravity-well","Poço gravitacional",manual+"mova um alvo de magia em 1,5 m (5 pés) quando estiver disposto, for atingido ou falhar em resistência."],
      [10,"violent-attraction","Atração violenta",manual+"reação para acrescentar 1d10 a um ataque com arma ou 2d10 ao dano de queda de criatura próxima; Inteligência (mínimo um) usos por descanso longo."],
      [14,"event-horizon","Horizonte de eventos",manual+"aura de gravidade com concentração que causa dano de energia e restringe deslocamento mediante resistência de Força; recarga em descanso longo ou espaço de 3º círculo ou maior."],
    ],{},"As características do antigo nível 2 são recebidas no nível 3 na progressão de 2024.",wildemount),
    reviewed("wizard","order-of-scribes","Ordem dos Escribas (Order of Scribes)",2014,source("wizard","order-of-scribes"),[
      [3,"quill","Pena mágica",manual+"pena sem consumo de tinta; transcreva magias no grimório em dois minutos por círculo."],
      [3,"awakened-book","Grimório desperto",manual+"grimório como foco; altere dano de magia pelo tipo de outra magia de mesmo círculo registrada; um ritual em seu tempo normal por descanso longo. Reconstituição de grimório perdido em descanso curto."],
      [6,"manifest-mind","Mente manifesta",manual+"manifeste e mova mente espectral do grimório, use seus sentidos e conjure a partir dela quantidade de vezes igual à proficiência por descanso longo."],
      [10,"master-scrivener","Mestre escriba",manual+"crie um pergaminho especial de magia de 1º ou 2º círculo para seu uso, com potência de um círculo acima; reduza tempo e custo de fabricar pergaminhos."],
      [14,"one-with-word","Uno com a palavra",manual+"vantagem em testes de Inteligência (Arcanismo) com grimório desperto próximo; reaja para negar todo um dano, sacrificando temporariamente magias do grimório conforme 3d6 círculos. Recarga em descanso longo."],
    ],{},"As características do antigo nível 2 são recebidas no nível 3 na progressão de 2024.",tasha),
    reviewed("wizard","war-magic","Magia de Guerra (War Magic)",2014,source("wizard","war-magic"),[
      [3,"arcane-deflection","Deflexão arcana",manual+"reação ao ser atingido ou falhar em resistência: +2 à CA contra aquele ataque ou +4 à resistência; até o fim do próximo turno só pode conjurar truques."],
      [3,"tactical-wit","Sagacidade tática","Some o modificador de Inteligência à iniciativa."],
      [6,"power-surge","Surto de poder",manual+"reserva de surtos limitada pelo modificador de Inteligência (mínimo um). Ao fim do descanso longo, a reserva volta a um; receba um surto ao interromper magia com Contramágica ou Dissipar Magia, ou ao fim do descanso curto se estiver sem surtos; gaste um por turno para dano de energia adicional igual à metade do nível de mago."],
      [10,"durable-magic","Magia duradoura",manual+"enquanto mantiver concentração, recebe +2 na CA e nos testes de resistência."],
      [14,"deflecting-shroud","Manto de deflexão",manual+"ao usar Deflexão Arcana, até três criaturas próximas recebem dano de energia igual à metade do nível de mago."],
    ],{},"As características do antigo nível 2 são recebidas no nível 3 na progressão de 2024.",xanathar),
  ];
  return { bard, warlock, wizard };
}
