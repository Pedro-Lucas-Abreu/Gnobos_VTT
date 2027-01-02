/** PHB 2024 martial subclass progression, expressed as short original notes.
 * Context-sensitive actions are marked manual. Neither focus/psionic spells
 * nor ritual-only grants are ordinary Spellcasting class preparations. */
import type { ClassId } from "../../../protocol/src/index.ts";
import type { ReviewedBuilder, ReviewedSubclass } from "./reviewed-subclasses.ts";

const roll20 = (name:string) => `https://roll20.net/compendium/dnd5e/Subclasses%3A${encodeURIComponent(name)}?expansion=32231`;
const manual = "Aplicação manual: ";

export function registerMartialSubclasses(reviewed:ReviewedBuilder):Partial<Record<ClassId,readonly ReviewedSubclass[]>> {
  const barbarian=[
    reviewed("barbarian","path-of-the-world-tree","Caminho da Árvore do Mundo (Path of the World Tree)",2024,roll20("Path of the World Tree"),[
      [3,"vitality","Vitalidade da árvore",manual+"Fúria gera PV temporários pessoais e permite amparar outra criatura a cada turno."],
      [6,"branches","Ramos da árvore",manual+"reação teletransporta uma criatura próxima sujeita a resistência de Força e pode impedir seu deslocamento."],
      [10,"roots","Raízes de impacto",manual+"alcance adicional com armas corpo a corpo pesadas ou versáteis no próprio turno; combinação de maestrias."],
      [14,"travel","Viagem pela árvore",manual+"teleporte durante a Fúria, com uma viagem ampliada por Fúria que pode transportar aliados."],
    ]),
    reviewed("barbarian","wild-heart","Caminho do Coração Selvagem (Path of the Wild Heart)",2024,roll20("Path of the Wild Heart"),[
      [3,"animal-speaker","Voz dos animais",manual+"Sentido Bestial e Falar com Animais como rituais de Sabedoria, sem conjuração normal."],
      [3,"wild-rage","Fúria animal",manual+"escolha Urso, Águia ou Lobo ao ativar a Fúria, alterando resistências, mobilidade ou ataques aliados."],
      [6,"aspect","Aspecto selvagem",manual+"escolha visão noturna, escalada ou natação; pode trocar após descanso longo."],
      [10,"nature-speaker","Voz da natureza",manual+"Comunhão com a Natureza exclusivamente como ritual de Sabedoria."],
      [14,"wild-power","Poder selvagem",manual+"escolha Falcão, Leão ou Carneiro ao ativar a Fúria, condicionando voo, defesa de aliados ou derrubada."],
    ]),
    reviewed("barbarian","zealot","Caminho do Fanático (Path of the Zealot)",2024,roll20("Path of the Zealot"),[
      [3,"divine-fury","Fúria divina",manual+"dano radiante ou necrótico no primeiro acerto de cada turno em Fúria, com escala de nível de Bárbaro."],
      [3,"warrior-gods","Guerreiro dos deuses","Reserva de dados d12 de autocura pelo botão de ação bônus; gasto e recuperação no descanso longo controlados pelo servidor."],
      [6,"fanatical-focus","Foco fanático",manual+"repetição de uma resistência mal sucedida por Fúria, somando bônus de dano da Fúria."],
      [10,"presence","Presença fanática",manual+"brado fortalece temporariamente ataques e resistências de aliados, com uso limitado ou recarga por Fúria."],
      [14,"rage-gods","Fúria dos deuses",manual+"transformação temporária na ativação da Fúria, com voo, resistências específicas e proteção reativa contra queda a 0 PV."],
    ]),
    reviewed("barbarian","ancestral-guardian","Guardião Ancestral (Ancestral Guardian)",2014,"https://dnd5e.wikidot.com/barbarian:ancestral-guardian",[
      [3,"protectors","Protetores ancestrais",manual+"primeiro alvo atingido na Fúria sofre penalidades ao atacar aliados."],
      [6,"shield","Escudo espiritual",manual+"reação de proteção durante Fúria reduz dano de criatura próxima; escala nos níveis 10 e 14."],
      [10,"consult","Consulta aos espíritos",manual+"Augúrio ou Clarividência sem espaço, por Sabedoria, uma vez por descanso curto ou longo."],
      [14,"vengeful","Ancestrais vingativos",manual+"Escudo Espiritual pode devolver o dano impedido ao agressor."],
    ],{},"Versão legada da subclasse, sobre o Bárbaro de 2024.","Xanathar’s Guide to Everything · edição legada"),
    reviewed("barbarian","beast","Fera (Beast)",2014,"https://dnd5e.wikidot.com/barbarian:beast",[
      [3,"form","Forma da fera",manual+"escolha uma arma natural ao ativar a Fúria, com propriedades próprias de cura, ataque ou defesa."],
      [6,"soul","Alma bestial",manual+"armas naturais superam certas defesas não mágicas; escolha mobilidade animal após descanso."],
      [10,"infectious","Fúria contagiosa",manual+"acerto com arma natural em Fúria pode forçar ataque de reação ou causar dano psíquico."],
      [14,"hunt","Chamado da caçada",manual+"ao ativar a Fúria, escolha aliados para fortalecer dano e receber PV temporários."],
    ],{},"Versão legada da subclasse, sobre o Bárbaro de 2024.","Tasha’s Cauldron of Everything · edição legada"),
  ];
  const fighter=[
    reviewed("fighter","battle-master","Mestre de Batalha (Battle Master)",2024,roll20("Battle Master"),[
      [3,"superiority","Superioridade de combate","Escolha três manobras inicialmente e mais duas nos níveis 7, 10 e 15. A ficha exibe a capacidade de dados; o combate registra gasto e rolagem do dado, enquanto a resolução da manobra e seu custo de ação/reação são manuais."],
      [3,"student","Estudante da guerra","O avanço permite escolher proficiência em ferramenta de artesão e uma perícia da lista inicial de Guerreiro."],
      [7,"enemy","Conheça o inimigo",manual+"investiga defesas de criatura próxima; pode recuperar o uso gastando dado de superioridade."],
      [10,"improved-superiority","Superioridade aprimorada","Dados de superioridade passam a d10."],
      [15,"relentless","Implacável",manual+"uma manobra a cada turno pode usar d8 em vez de consumir dado da reserva."],
      [18,"ultimate-superiority","Superioridade suprema","Dados de superioridade passam a d12."],
    ]),
    reviewed("fighter","psi-warrior","Guerreiro Psiônico (Psi Warrior)",2024,roll20("Psi Warrior"),[
      [3,"psionic-power","Poder psiônico","Reserva exclusiva com gasto, rolagem e recuperação automática. Golpe Psiônico opcional após acerto de arma; proteção e movimento telecinético manuais."],
      [7,"adept","Adepto telecinético",manual+"salto com deslocamento aéreo temporário e controle adicional após golpe psiônico."],
      [10,"guarded-mind","Mente protegida","Resistência psíquica permanente; gasto de dado psiônico para encerrar medo ou encanto permanece manual."],
      [15,"bulwark","Baluarte de energia",manual+"proteção telecinética fornece meia cobertura temporária a criaturas escolhidas."],
      [18,"master","Mestre telecinético",manual+"Telecinese por Inteligência, uso gratuito ou recarga psiônica, com ataques bônus durante concentração."],
    ]),
    reviewed("fighter","banneret","Porta-estandarte (Banneret)",2024,"https://dnd2024.wikidot.com/fighter:banneret",[
      [3,"envoy","Emissário cavaleiresco","Escolha guiada de uma perícia social e um idioma; compreensão de outros idiomas e troca no descanso ainda manuais."],
      [3,"recovery","Recuperação coletiva",manual+"Retomar o Fôlego pode curar aliados próximos, limitado pelo Carisma e por descanso."],
      [7,"tactics","Táticas de equipe",manual+"Recuperação Coletiva fortalece brevemente os testes dos aliados escolhidos."],
      [10,"surge","Surto de liderança",manual+"Surto de Ação permite aos aliados usar reação para atacar ou se mover."],
      [15,"resilience","Resiliência compartilhada",manual+"reação transfere benefício de Indomável para um aliado que falhou em resistência."],
      [18,"commander","Comandante inspirador",manual+"amplia áreas dos poderes coletivos; imunidade a encanto e medo."],
    ],{},"Edição publicada em 2025, da geração de regras 2024.","Forgotten Realms: Heroes of Faerûn (2025)"),
    reviewed("fighter","echo-knight","Cavaleiro do Eco (Echo Knight)",2014,"https://www.dndbeyond.com/posts/1152-fighter-101-a-guide-to-the-echo-knight-from",[
      [3,"manifest","Manifestar eco",manual+"invoca eco com corpo e posição próprios, permitindo atacar ou trocar de lugar com ele."],
      [3,"incarnation","Encarnação liberada",manual+"ataque adicional por meio do eco usando reserva ligada à Constituição."],
      [7,"avatar","Avatar do eco",manual+"transfere sentidos ao eco por tempo limitado."],
      [10,"martyr","Mártir das sombras",manual+"eco intercepta ataque direcionado a outra criatura mediante reação."],
      [15,"potential","Recuperar potencial",manual+"eco destruído pode fornecer PV temporários, se já não houver alguns."],
      [18,"legion","Legião de um",manual+"manifesta dois ecos e recupera uso de Encarnação na iniciativa quando esgotada."],
    ],{},"Versão legada da subclasse, sobre o Guerreiro de 2024.","Explorer’s Guide to Wildemount · edição legada"),
    reviewed("fighter","rune-knight","Cavaleiro Rúnico (Rune Knight)",2014,"https://www.dndbeyond.com/posts/1530-rune-knight-fighter-guide-features-how-to-build",[
      [3,"proficiencies","Treinamento rúnico","Proficiência em ferramentas de ferreiro e idioma Gigante."],
      [3,"carver","Gravador de runas",manual+"escolha e grave runas conhecidas em equipamento; aprende novas nos níveis 7, 10 e 15."],
      [3,"might","Poder do gigante",manual+"transformação por ação bônus com ampliação de tamanho, vantagem física e dano extra."],
      [7,"shield","Escudo rúnico",manual+"reação força nova rolagem de ataque que acertou outro personagem."],
      [10,"stature","Grande estatura",manual+"aumenta estatura e dado de dano do Poder do Gigante."],
      [15,"master","Mestre das runas",manual+"cada runa pode ser invocada duas vezes por descanso curto ou longo."],
      [18,"juggernaut","Colosso rúnico",manual+"dano ampliado e tamanho Enorme com alcance adicional durante transformação."],
    ],{},"Versão legada da subclasse, sobre o Guerreiro de 2024.","Tasha’s Cauldron of Everything · edição legada"),
    reviewed("fighter","samurai","Samurai",2014,"https://dnd5e.wikidot.com/fighter:samurai",[
      [3,"proficiency","Treinamento adicional","Escolha guiada de perícia entre História, Intuição, Atuação ou Persuasão, ou idioma."],
      [3,"spirit","Espírito de combate",manual+"ação bônus melhora ataques do turno e concede PV temporários; três usos por descanso longo."],
      [7,"courtier","Cortesão elegante","Adiciona Sabedoria à Persuasão e proficiência em resistência de Sabedoria ou substituta."],
      [10,"tireless","Espírito incansável",manual+"recupera uso de Espírito de Combate ao rolar iniciativa com a reserva vazia."],
      [15,"rapid","Golpe rápido",manual+"troca vantagem de um ataque por ataque adicional, uma vez por turno."],
      [18,"strength","Força antes da morte",manual+"reação adia inconsciência ao cair a zero PV e permite um turno adicional."],
    ],{},"Versão legada da subclasse, sobre o Guerreiro de 2024.","Xanathar’s Guide to Everything · edição legada"),
  ];
  const monk=[
    reviewed("monk","elements","Guerreiro dos Elementos (Warrior of the Elements)",2024,roll20("Warrior of the Elements"),[
      [3,"attunement","Sintonia elemental",manual+"gaste Foco para ampliar alcance dos golpes desarmados e alterar dano e posição de alvos."],
      [3,"manipulate","Manipulação elemental",manual+"concede o truque Elementalismo por Sabedoria; fonte de conjuração própria da subclasse."],
      [6,"burst","Explosão elemental",manual+"dois pontos de Foco produzem dano elemental em área, com resistência de Destreza."],
      [11,"stride","Passada elemental",manual+"voo e natação enquanto a Sintonia Elemental estiver ativa."],
      [17,"epitome","Ápice elemental",manual+"resistência selecionável, deslocamento destrutivo e dano adicional durante Sintonia."],
    ]),
    reviewed("monk","mercy","Guerreiro da Misericórdia (Warrior of Mercy)",2024,roll20("Warrior of Mercy"),[
      [3,"harm","Mão de dano",manual+"um ponto de Foco para acrescentar dano necrótico a golpe desarmado uma vez por turno."],
      [3,"healing","Mão de cura",manual+"cura por toque usando o dado marcial e Sabedoria; pode substituir golpe da Rajada."],
      [3,"implements","Instrumentos de misericórdia","Concede automaticamente proficiência em Intuição, Medicina e kit de herbalismo."],
      [6,"physician","Toque do médico",manual+"mão de dano pode envenenar; mão de cura pode remover determinadas condições."],
      [11,"flurry","Rajada de cura e dano",manual+"benefícios gratuitos adicionais na Rajada de Golpes, limitados pela Sabedoria por descanso longo."],
      [17,"ultimate","Misericórdia suprema",manual+"cinco pontos de Foco para devolver a vida a criatura morta recentemente, uma vez por descanso longo."],
    ]),
    reviewed("monk","shadow","Guerreiro das Sombras (Warrior of Shadow)",2024,roll20("Warrior of Shadow"),[
      [3,"arts","Artes sombrias",manual+"Escuridão por Foco, visão noturna ampliada e truque Ilusão Menor por Sabedoria."],
      [6,"step","Passo sombrio",manual+"teleporte por ação bônus entre áreas de pouca luz ou escuridão, favorecendo o próximo ataque corpo a corpo."],
      [11,"improved-step","Passo sombrio aprimorado",manual+"Foco remove a restrição de iluminação do teleporte e permite ataque desarmado."],
      [17,"cloak","Manto das sombras",manual+"Foco concede transformação temporária em sombra, invisibilidade, passagem e Rajada sem custo adicional."],
    ]),
    reviewed("monk","drunken-master","Mestre Bêbado (Drunken Master)",2014,"https://dnd5e.wikidot.com/monk:drunken-master",[
      [3,"proficiencies","Treinamento do mestre","Proficiência em Atuação e ferramentas de cervejeiro."],
      [3,"technique","Técnica cambaleante",manual+"Rajada de Golpes permite desengajar e amplia deslocamento no turno."],
      [6,"sway","Balanço evasivo",manual+"levanta-se com movimento reduzido e pode redirecionar ataque errado usando Foco."],
      [11,"luck","Sorte do bêbado",manual+"dois pontos de Foco neutralizam desvantagem no próprio teste."],
      [17,"frenzy","Frenesi embriagado",manual+"Rajada de Golpes com ataques contra alvos distintos; limite legado e interação com a Rajada 2024 exigem adjudicação."],
    ],{},"Versão legada; Ki corresponde ao Foco de 2024. A Rajada no nível 10 de 2024 requer decisão da mesa.","Xanathar’s Guide to Everything · edição legada"),
  ];
  const rogue=[
    reviewed("rogue","assassin","Assassino (Assassin)",2024,roll20("Assassin"),[
      [3,"assassinate","Assassinar","Vantagem em iniciativa. Vantagem nos ataques da primeira rodada contra alvos que ainda não agiram; dano extra de Ataque Furtivo permanece manual."],
      [3,"tools","Ferramentas do assassino","Concede automaticamente proficiência nos kits de disfarce e venenos. Adicione os itens ao inventário manualmente."],
      [9,"infiltration","Especialista em infiltração",manual+"imitação de fala e escrita e movimento permitido junto da Mira Firme."],
      [13,"envenom","Armas envenenadas",manual+"amplia o dano da opção Venenosa do Golpe Ardiloso, se alvo falhar na resistência."],
      [17,"death-strike","Golpe mortal",manual+"ataque furtivo na primeira rodada pode dobrar dano se alvo falhar na resistência de Constituição."],
    ]),
    reviewed("rogue","soulknife","Lâmina da Alma (Soulknife)",2024,roll20("Soulknife"),[
      [3,"psionic-power","Poder psiônico","Reserva própria com gasto, rolagem e recuperação automática. Testes condicionais e conexão telepática ficam manuais; registre o gasto apenas quando aplicável."],
      [3,"psychic-blades","Lâminas psíquicas",manual+"armas manifestadas de energia psíquica com propriedades próprias e opção de segundo ataque por ação bônus."],
      [9,"soul-blades","Lâminas da alma",manual+"dado psiônico pode corrigir ataque errado ou alimentar teleporte."],
      [13,"veil","Véu psíquico",manual+"invisibilidade temporária; gasto de dado psiônico pode recuperar o uso."],
      [17,"rend-mind","Ruptura mental",manual+"ataque furtivo da lâmina pode atordoar mediante resistência de Sabedoria; três dados recuperam o uso."],
    ]),
    reviewed("rogue","scion-of-the-three","Herdeiro dos Três (Scion of the Three)",2024,"https://www.dndbeyond.com/posts/2082-weave-your-tale-in-the-forgotten-realms-with-8",[
      [3,"bloodthirst","Sede de sangue",manual+"reação de teleporte e ataque contra criatura que acaba de ficar ferida."],
      [3,"allegiance","Aliança terrível",manual+"escolhe patrono entre os Três Mortos, recebe resistência e truque próprio; pode trocar no descanso longo."],
      [9,"fear","Golpe de terror",manual+"nova forma de Golpe Ardiloso pode amedrontar o alvo."],
      [13,"aura","Aura de malevolência",manual+"dano em área acompanha uso de Sede de Sangue."],
      [17,"incarnate","Terror encarnado",manual+"descanso curto recupera uso de Sede de Sangue; dados de Ataque Furtivo obtêm piso de 3."],
    ],{},"Revisão publicada em 2025, da geração de regras 2024; a versão de teste UA não foi usada.","Forgotten Realms: Heroes of Faerûn (2025)"),
    reviewed("rogue","scout","Batedor (Scout)",2014,"https://dnd5e.wikidot.com/rogue:scout",[
      [3,"skirmish","Escaramuçador",manual+"reação de deslocamento quando inimigo termina o turno adjacente."],
      [3,"survivalist","Sobrevivencialista","Proficiência e especialização em Natureza e Sobrevivência."],
      [9,"mobility","Mobilidade superior","Aumenta a caminhada em 3 m / 10 pés. Escalada e natação, quando presentes, são manuais."],
      [13,"ambush","Mestre da emboscada","Vantagem na iniciativa. Marcação do alvo pelo primeiro acerto da rodada inicial fica manual."],
      [17,"sudden","Golpe súbito",manual+"ataque adicional por ação bônus pode aplicar Ataque Furtivo contra alvo distinto."],
    ],{},"Versão legada da subclasse, sobre o Ladino de 2024.","Xanathar’s Guide to Everything · edição legada"),
  ];
  return {barbarian,fighter,monk,rogue};
}

/** Class-local capacities. These are maxima, not mutable spend counters. */
export const superiorityDice=(fighterLevel:number):{count:number;faces:number} => ({
  count:fighterLevel<3?0:fighterLevel<7?4:fighterLevel<15?5:6,
  faces:fighterLevel<3?0:fighterLevel<10?8:fighterLevel<18?10:12,
});
export const psionicDice=(classLevel:number):{count:number;faces:number} => ({
  count:classLevel<3?0:classLevel<5?4:classLevel<9?6:classLevel<13?8:classLevel<17?10:12,
  faces:classLevel<3?0:classLevel<5?6:classLevel<11?8:classLevel<17?10:12,
});
export const zealotHealingDice=(barbarianLevel:number):number =>
  barbarianLevel<3?0:barbarianLevel<6?4:barbarianLevel<12?5:barbarianLevel<17?6:7;
export const battleMasterManeuversKnown=(fighterLevel:number):number =>
  fighterLevel<3?0:fighterLevel<7?3:fighterLevel<10?5:fighterLevel<15?7:9;

/** Choices for the level-up interface; mechanics are not yet resolved automatically. */
export const BATTLE_MASTER_MANEUVERS = [
  {id:"ambush",name:"Emboscada",summary:"Melhora Furtividade ou iniciativa."},
  {id:"bait-and-switch",name:"Troca tática",summary:"Troca posição e protege um participante."},
  {id:"commanders-strike",name:"Golpe do comandante",summary:"Cede ataque a um aliado."},
  {id:"commanding-presence",name:"Presença de comando",summary:"Favorece testes sociais."},
  {id:"disarming-attack",name:"Ataque desarmante",summary:"Pode derrubar objeto empunhado."},
  {id:"distracting-strike",name:"Golpe distrativo",summary:"Cria oportunidade de ataque aliado."},
  {id:"evasive-footwork",name:"Passos evasivos",summary:"Desengajar e proteção temporária."},
  {id:"feinting-attack",name:"Ataque de finta",summary:"Favorece próximo ataque contra alvo."},
  {id:"goading-attack",name:"Ataque provocador",summary:"Dificulta ataques contra outros alvos."},
  {id:"lunging-attack",name:"Ataque de investida",summary:"Auxilia movimento e ataque."},
  {id:"maneuvering-attack",name:"Ataque de manobra",summary:"Permite movimento reativo de aliado."},
  {id:"menacing-attack",name:"Ataque ameaçador",summary:"Pode impor medo."},
  {id:"parry",name:"Aparar",summary:"Atenua dano corpo a corpo recebido."},
  {id:"precision-attack",name:"Ataque preciso",summary:"Pode corrigir um ataque errado."},
  {id:"pushing-attack",name:"Ataque de empurrão",summary:"Pode deslocar o alvo."},
  {id:"rally",name:"Reagrupar",summary:"Concede PV temporários a aliado."},
  {id:"riposte",name:"Contra-ataque",summary:"Reação contra ataque corpo a corpo errado."},
  {id:"sweeping-attack",name:"Ataque de varredura",summary:"Pode ferir uma segunda criatura."},
  {id:"tactical-assessment",name:"Avaliação tática",summary:"Auxilia certos testes de investigação."},
] as const;
