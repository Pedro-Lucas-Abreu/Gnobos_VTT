/** Original compact mechanical notes for official legacy and newer martial subclasses.
 * Effects that depend on encounter or resource state remain explicitly manual. */
import type { ClassId } from "../../../protocol/src/index.ts";
import type { ReviewedBuilder, ReviewedSubclass } from "./reviewed-subclasses.ts";

const manual = "Aplicação manual: ";
const legacy = "Edição legada, compatível com a classe-base de 2024.";
const xanathar = "Xanathar’s Guide to Everything · edição legada";
const tasha = "Tasha’s Cauldron of Everything · edição legada";
const scag = "Sword Coast Adventurer’s Guide · edição legada";
const old = (name:string) => `https://dnd5e.wikidot.com/${name}`;
const latest = (name:string) => `https://dnd2024.wikidot.com/${name}`;

export function registerOtherMartials(reviewed:ReviewedBuilder):Partial<Record<ClassId,readonly ReviewedSubclass[]>> {
  const barbarian=[
    reviewed("barbarian","battlerager","Combatente Furioso (Battlerager)",2014,old("barbarian:battlerager"),[
      [3,"spiked-armor","Armadura espinhosa",manual+"durante Fúria usando essa armadura, ataque perfurante de ação bônus; agarrar com sucesso causa 3 de dano perfurante."],
      [6,"reckless-abandon","Imprudência obstinada",manual+"Ataque Descuidado em Fúria concede PV temporários pelo modificador de Constituição (mínimo 1); desaparecem ao fim da Fúria."],
      [10,"charge","Investida furiosa",manual+"Disparada por ação bônus enquanto estiver em Fúria."],
      [14,"retribution","Retaliação espinhosa",manual+"atacante corpo a corpo adjacente sofre 3 de dano perfurante se você estiver em Fúria, de armadura espinhosa e não incapacitado."],
    ],{},legacy+" A restrição original de ancestralidade anã pode ser dispensada pelo mestre.",scag),
    reviewed("barbarian","giant","Gigante (Giant)",2014,old("barbarian:giant"),[
      [3,"power","Poder do gigante",manual+"aprende Gigante (ou outro idioma, se já souber) e escolhe Arte Druídica ou Taumaturgia como truque de Sabedoria."],
      [3,"havoc","Ímpeto gigantesco",manual+"Fúria aumenta tamanho e alcance em 1,5 m (5 pés) e permite somar seu bônus de dano de Fúria a arremessos com Força."],
      [6,"elemental-cleaver","Cutelo elemental",manual+"escolha elemento para arma ao iniciar Fúria, converte seu dano, acrescenta 1d6 e permite arremesso com retorno; muda elemento por ação bônus."],
      [10,"mighty-impel","Arremesso poderoso",manual+"ação bônus em Fúria desloca criatura Média ou menor em até 9 m (30 pés); criatura indisposta resiste com Força."],
      [14,"colossus","Colosso demiúrgico",manual+"durante Fúria pode crescer a Enorme, ganha 3 m (10 pés) de alcance adicional, arremessa alvos Grandes e aumenta o dano elemental para 2d6."],
    ],{},legacy,"Bigby Presents: Glory of the Giants (2023) · edição legada"),
    reviewed("barbarian","storm-herald","Arauto da Tempestade (Storm Herald)",2014,old("barbarian:storm-herald"),[
      [3,"aura","Aura da tempestade",manual+"escolha Deserto, Mar ou Tundra ao obter a característica; a Fúria cria aura de fogo, raio ou PV temporários, ativável por ação bônus. Pode trocar ao subir nível de Bárbaro."],
      [6,"soul","Alma da tempestade","Resistência permanente (fogo, elétrico ou frio) conforme o ambiente escolhido. Aplicação manual: utilidades ambientais próprias."],
      [10,"shielding","Escudo da tempestade",manual+"aliados escolhidos recebem resistência da Alma da Tempestade enquanto estiverem na aura."],
      [14,"raging","Tempestade furiosa",manual+"o ambiente concede retaliação de fogo, derrubada elétrica ou imobilização gélida, conforme gatilhos da aura."],
    ],{},legacy,xanathar),
    reviewed("barbarian","wild-magic","Magia Selvagem (Wild Magic)",2014,old("barbarian:wild-magic"),[
      [3,"awareness","Consciência mágica",manual+"detecta magia próxima por ação; usos iguais à proficiência por descanso longo."],
      [3,"surge","Surto selvagem",manual+"role na tabela de efeitos mágicos ao ativar Fúria; preserve o resultado enquanto durar a Fúria, quando aplicável."],
      [6,"bolstering","Magia fortalecedora",manual+"concede d3 aos ataques e testes ou recupera um espaço de magia até o nível sorteado num d3; usos iguais à proficiência por descanso longo, com limite próprio de recarga de espaços por alvo."],
      [10,"backlash","Reação instável",manual+"se sofrer dano ou falhar em resistência durante Fúria, pode gerar novo surto com reação."],
      [14,"controlled","Surto controlado",manual+"role dois resultados de surto e escolha um; resultados iguais liberam qualquer opção."],
    ],{},legacy,tasha),
  ];
  const fighter=[
    reviewed("fighter","arcane-archer","Arqueiro Arcano (Arcane Archer)",2024,latest("fighter:arcane-archer"),[
      [3,"lore","Conhecimento do arqueiro",manual+"escolha o truque Arte Druídica ou Prestidigitação por Inteligência; proficiência em Arcanismo e Natureza, trocando eventuais duplicatas por perícias de Guerreiro."],
      [3,"arcane-shot","Disparo arcano",manual+"escolha duas opções de disparo mágico, usando uma por turno com arma de munição. Usos pelo modificador de Inteligência (mínimo 1) por descanso curto ou longo; dado d6; CD de Inteligência."],
      [7,"curving","Disparo curvo",manual+"após errar tiro com munição, pode fazer outra jogada de ataque contra alvo próximo do original por ação bônus."],
      [7,"ammunition","Munição mágica",manual+"dispare munição encantada em superfície para criar sombra, abrir trancas ou gerar trepadeira; descanso curto ou longo, ou gaste Retomar o Fôlego para recuperar. Aprenda mais um Disparo Arcano."],
      [10,"ever-ready","Disparo sempre pronto",manual+"recupera um uso de Disparo Arcano na iniciativa; dado passa a d8 e aprende outra opção."],
      [15,"teleport","Teleporte indomável",manual+"após sucesso usando Indomável, pode teleportar 18 m (60 pés); dado de Disparo Arcano passa a d10 e aprende outra opção."],
      [18,"masterful","Disparos magistrais",manual+"quando inimigo visível errar um ataque contra você, reação para afastar-se metade do deslocamento sem provocar ataques de oportunidade e revidar à distância; dado passa a d12 e aprende outra opção."],
    ],{},"Revisão da geração 2024; a versão antiga não constitui uma segunda subclasse.","Arcana Unleashed (2026)"),
    reviewed("fighter","cavalier","Cavaleiro (Cavalier)",2014,old("fighter:cavalier"),[
      [3,"proficiency","Treinamento adicional",manual+"escolha Adestrar Animais, História, Intuição, Atuação ou Persuasão, ou um idioma."],
      [3,"saddle","Nascido na sela",manual+"montar/desmontar custa 1,5 m (5 pés), vantagem para evitar queda da montaria e pode cair de pé em quedas curtas."],
      [3,"mark","Marca inabalável",manual+"acerto corpo a corpo marca alvo, prejudicando ataques contra outros alvos próximos; pode retaliar no turno seguinte com ataque bônus reforçado em usos limitados por Força."],
      [7,"warding","Manobra protetora",manual+"reação para adicionar d8 à CA após um acerto contra você ou aliado adjacente; se ainda acertar, alvo resiste ao dano. Usos por Constituição (mínimo 1) por descanso longo."],
      [10,"hold-line","Manter a linha",manual+"movimento inimigo dentro de seu alcance pode provocar ataque de oportunidade que zera seu deslocamento ao acertar."],
      [15,"charge","Investida feroz",manual+"avance 3 m (10 pés) em linha reta e acerte para exigir resistência de Força ou derrubar o alvo."],
      [18,"defender","Defensor vigilante",manual+"recebe reação exclusiva de ataque de oportunidade em cada turno inimigo, sem acumular com a reação normal no mesmo turno."],
    ],{},legacy,xanathar),
    reviewed("fighter","sorrow-knight","Cavaleiro da Tristeza (Sorrow Knight)",2024,latest("fighter:sorrow-knight"),[
      [3,"despairing","Golpes de desespero",manual+"reserva de três dados d8 recuperada em descanso curto ou longo; usa para dano psíquico extra e escolha entre perturbar a próxima resistência do alvo ou ensurdecê-lo com percepção hostil, CD de Sabedoria."],
      [3,"gaze","Olhar solene","Visão no escuro de 18 m (60 pés), ou acréscimo equivalente se já possuir. "+manual+"leitura emocional por ação com usos ligados à Sabedoria."],
      [7,"appearance","Aparição temível",manual+"Deslocamento Tático permite teleporte de 9 m (30 pés) e pode causar dano psíquico e medo nas proximidades."],
      [10,"unsettled","Golpes perturbadores",manual+"quatro dados d10 e novas opções debilitantes: incapacidade, cegueira, lentidão e exaustão."],
      [15,"constitution","Constituição sombria","Resistência permanente a dano necrótico e psíquico. "+manual+"resistência de Constituição para impedir redução de PV máximos; reserva de cinco dados d12."],
      [18,"mantle","Manto do pesar",manual+"ao usar Surto de Ação, pode adotar manto de 1 minuto com imunidade a encanto e medo e reação que anula dano."],
    ],{},"Subclasse da geração de regras 2024 publicada em 2026.","D&D Beyond Drops · outubro de 2026"),
  ];
  const monk=[
    reviewed("monk","ascendant-dragon","Dragão Ascendente (Ascendant Dragon)",2014,old("monk:ascendant-dragon"),[
      [3,"disciple","Discípulo dracônico",manual+"troque dano de ataques desarmados por elemento dracônico, repita certos testes sociais malsucedidos e aprenda Dracônico ou um idioma substituto."],
      [3,"breath","Sopro do dragão",manual+"substitua ataque por sopro elemental de 2 dados de Artes Marciais (3 no nível 11), usando proficiência por descanso longo ou 2 pontos de Foco quando esgotados."],
      [6,"wings","Asas abertas",manual+"Passo do Vento permite voo temporário até terminar o turno, usos iguais à proficiência por descanso longo."],
      [11,"aspect","Aspecto da serpe",manual+"aura de 1 minuto proporciona resistência elemental compartilhada ou amedronta inimigos; descanso longo ou 3 pontos de Foco."],
      [17,"ascendant","Aspecto ascendente",manual+"sopro pode ter alcance e dano ampliados por Foco; visão às cegas de 3 m (10 pés) e dano elemental ao ativar aura."],
    ],{},legacy,"Fizban’s Treasury of Dragons · edição legada"),
    reviewed("monk","astral-self","Eu Astral (Astral Self)",2014,old("monk:astral-self"),[
      [3,"arms","Braços astrais",manual+"um ponto de Foco manifesta braços por 10 minutos, causa dano de força na ativação, permite usar Sabedoria em testes de Força e ataques dos braços e amplia alcance no próprio turno."],
      [6,"visage","Semblante astral",manual+"um ponto de Foco manifesta rosto com visão através de escuridão, vantagem social selecionada e projeção controlada da voz."],
      [11,"body","Corpo astral",manual+"com braços e rosto ativos, reação reduz dano elemental ou de força e ataques dos braços recebem dano adicional uma vez por turno."],
      [17,"awakened","Eu astral desperto",manual+"cinco pontos de Foco manifestam forma completa com +2 CA e terceiro ataque dos braços ao realizar Ação de Ataque."],
    ],{},legacy,tasha),
    reviewed("monk","kensei","Kensei",2014,old("monk:kensei"),[
      [3,"path","Caminho do Kensei",manual+"escolha uma arma corpo a corpo e uma à distância elegíveis, mais uma nos níveis 6, 11 e 17. Aparar usando golpe desarmado amplia CA em 2; ação bônus reforça dano à distância em 1d4. Escolha ferramenta de pintor ou calígrafo."],
      [6,"blade","Um com a lâmina",manual+"armas Kensei superam certas defesas contra ataques não mágicos; um ponto de Foco acrescenta dado de Artes Marciais ao dano de um acerto por turno."],
      [11,"sharpen","Afiar a lâmina",manual+"ação bônus gasta até três pontos de Foco para bônus equivalente de ataque e dano por 1 minuto, em arma que não já tenha bônus mágico."],
      [17,"accuracy","Precisão infalível",manual+"uma vez no próprio turno, repita um ataque de arma de Monge que errou."],
    ],{},legacy,xanathar),
    reviewed("monk","long-death","Morte Longa (Long Death)",2014,old("monk:long-death"),[
      [3,"touch","Toque da morte",manual+"reduzir criatura a 0 PV dentro de 1,5 m (5 pés) concede PV temporários iguais ao nível de Monge mais Sabedoria (mínimo 1)."],
      [6,"reaping","Hora da colheita",manual+"ação provoca medo em criaturas visíveis dentro de 9 m (30 pés) que falhem em resistência de Sabedoria."],
      [11,"mastery","Domínio da morte",manual+"ao cair a 0 PV, gaste um ponto de Foco para ficar com 1 PV."],
      [17,"long-touch","Toque da morte longa",manual+"ação toca alvo, gasta de um a dez pontos de Foco e causa 2d10 necrótico por ponto; resistência de Constituição para metade."],
    ],{},legacy,scag),
    reviewed("monk","mystic-arts","Guerreiro das Artes Místicas (Warrior of the Mystic Arts)",2024,latest("monk:warrior-of-the-mystic-arts"),[
      [3,"spellcasting","Conjuração","Conjuração parcial pela Sabedoria, lista de Feiticeiro, foco arcano. Começa com dois truques e três magias de 1º círculo; ganha outro truque no nível 10. Tome um terço dos níveis de Monge, arredondado para baixo, na multiclasse."],
      [6,"fighting-style","Estilo de combate místico",manual+"ao realizar a Ação de Ataque, substitua um golpe desarmado por truque de Feiticeiro de tempo de conjuração de uma ação."],
      [6,"focus","Foco místico",manual+"converta espaço de magia em pontos de Foco pelo círculo do espaço; recupera espaço com pontos ao descansar brevemente ou usar Metabolismo Sobrenatural, conforme tabela e nível de Monge."],
      [11,"focused-strike","Golpe focado",manual+"alvo de Golpe Atordoante tem desvantagem nas resistências contra suas magias até o início do próximo turno, mesmo se resistir ao golpe."],
      [17,"improved-style","Estilo místico aprimorado",manual+"substitua dois golpes da Rajada de Golpes por uma magia de Feiticeiro de 1º ou 2º círculo que normalmente exige uma ação."],
    ],{},"Conjuração parcial integrada ao level up, usando a lista de Feiticeiro do SRD. Conversão de Foco e ataques místicos ainda manuais.","Arcana Unleashed (2026)"),
    reviewed("monk","sun-soul","Alma Solar (Sun Soul)",2014,old("monk:sun-soul"),[
      [3,"sun-bolt","Raio solar radiante",manual+"ataque de magia à distância, 9 m (30 pés), usa Destreza e dado de Artes Marciais em dano radiante; ao atacar dessa forma, pode gastar Foco para dois raios por ação bônus."],
      [6,"arc-strike","Golpe de arco abrasador",manual+"após Ação de Ataque, conjure Mãos Flamejantes por ação bônus com dois pontos de Foco, ampliáveis dentro do limite do nível."],
      [11,"sunburst","Explosão solar",manual+"ação cria esfera de 6 m (20 pés) de raio a até 45 m (150 pés), causando 2d6 radiante na falha de Constituição; até três pontos de Foco acrescentam 2d6 cada."],
      [17,"sun-shield","Escudo solar",manual+"emite luz voluntariamente e, enquanto iluminado, reação após acerto corpo a corpo causa radiante igual a 5 mais Sabedoria."],
    ],{},legacy,xanathar+" / "+scag),
  ];
  const rogue=[
    reviewed("rogue","inquisitive","Inquisitivo (Inquisitive)",2014,old("rogue:inquisitive"),[
      [3,"ear","Ouvido para enganações",manual+"trate d20 menor que 8 como 8 em Intuição para detectar mentiras."],
      [3,"detail","Olho para detalhes",manual+"ação bônus para teste de Percepção que detecte ocultos ou Investigação para descobrir pistas."],
      [3,"insightful","Combate perspicaz",manual+"teste oposto de Intuição contra Enganação permite Ataque Furtivo contra alvo por 1 minuto sem vantagem, desde que não tenha desvantagem."],
      [9,"steady","Olhar constante",manual+"vantagem em Percepção e Investigação se mover até metade do deslocamento no próprio turno."],
      [13,"unerring","Olhar infalível",manual+"detecta engano sensorial nas proximidades, se não estiver cego nem surdo; usos por Sabedoria (mínimo 1) por descanso longo."],
      [17,"weakness","Olho para fraquezas",manual+"Ataque Furtivo recebe 3d6 adicionais contra o alvo do Combate Perspicaz."],
    ],{},legacy,xanathar),
    reviewed("rogue","mastermind","Mentor (Mastermind)",2014,old("rogue:mastermind"),[
      [3,"intrigue","Mestre da intriga",manual+"proficiência em kit de disfarce, kit de falsificação e jogo escolhido; aprende dois idiomas e pode imitar fala de outro falante."],
      [3,"tactics","Mestre da tática",manual+"Ajudar por ação bônus; auxílio a ataque pode alcançar alvo a 9 m (30 pés) se ele puder vê-lo ou ouvi-lo."],
      [9,"manipulator","Manipulador perspicaz",manual+"observar criatura por 1 minuto permite comparar atributos mentais ou níveis."],
      [13,"misdirection","Desvio ardiloso",manual+"reação redireciona ataque para criatura próxima que lhe ofereça cobertura."],
      [17,"deceit","Alma da mentira",manual+"proteção contra leitura de pensamentos e coerção à verdade sem consentimento, com possibilidade de apresentar pensamentos falsos."],
    ],{},legacy,xanathar),
    reviewed("rogue","phantom","Fantasma (Phantom)",2024,latest("rogue:phantom"),[
      [3,"wails","Lamentos dos mortos",manual+"após Ataque Furtivo, fere um alvo secundário com dano necrótico equivalente à metade dos dados de Ataque Furtivo arredondados para cima; usos por Destreza (mínimo 1) por descanso longo."],
      [3,"whispers","Sussurros dos mortos",manual+"após descanso curto ou longo, escolhe proficiência temporária em perícia ou ferramenta, substituindo a escolha anterior."],
      [9,"tokens","Relíquias dos mortos",manual+"reação captura essência de criatura que morre; limite 2/3/4 nos níveis 9/13/17, repõe até 2 no descanso longo. Ter pelo menos uma relíquia concede vantagem em Constituição e testes contra morte, pode alimentar Lamentos ou conjurar Augúrio por Constituição sem componentes (ou consultar o morto conhecido)."],
      [9,"voice","Voz da morte",manual+"Falar com os Mortos sem componentes usando Destreza, uma vez por descanso curto ou longo; alternativa de consulta por relíquia."],
      [13,"ghost","Caminhada fantasmagórica",manual+"forma espectral por ação bônus, voo de 3 m (10 pés), atravessa obstáculos e dificulta ataques recebidos; descanso longo ou destruição de relíquia."],
      [17,"friend","Amigo da morte",manual+"Lamentos pode também ferir o alvo do Ataque Furtivo; recupera uma relíquia na iniciativa se estiver sem nenhuma."],
    ],{},"Revisão da geração 2024, não constitui segunda subclasse.","Ravenloft: The Horrors Within (2026)"),
  ];
  return {barbarian,fighter,monk,rogue};
}
