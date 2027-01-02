/** Reviewed class-level features for the 2024 PHB arcane subclasses.
 * IDs follow the existing deduplicated catalog. Spell tables add only reviewed
 * always-prepared grants; situational effects are intentionally descriptive. */
import type { ClassId } from "../../../protocol/src/index.ts";
import type { ReviewedBuilder, ReviewedSubclass } from "./reviewed-subclasses.ts";

const source = (name: string) => `https://roll20.net/compendium/dnd5e/Subclasses%3A${encodeURIComponent(name)}?expansion=32231`;
const spells = (...ids: string[]) => ids.map(id => [id, id] as const);
const spell = (id: string, name: string) => [id, name] as const;
const manual = "Aplicação manual: ";
const realmsSource = "https://www.dndbeyond.com/posts/2082-weave-your-tale-in-the-forgotten-realms-with-8";
const horrorSource = "https://www.dndbeyond.com/posts/2169-everything-you-need-to-know-about-ravenloft-the";
const arcanaSource = "https://www.dndbeyond.com/posts/2209-harness-magical-might-with-these-8-arcana";
const realms = "Forgotten Realms: Heroes of Faerûn (2025)";
const horror = "Ravenloft: The Horrors Within (2026)";
const arcana = "Arcana Unleashed (2026)";
// Catalog edition 2024 identifies the rules generation; actual release year appears in source.
// Release previews were cross-checked with the reference record per subclass, not UA drafts.


export function registerArcaneSubclasses(reviewed: ReviewedBuilder): Partial<Record<ClassId, readonly ReviewedSubclass[]>> {
  const bard = [
    reviewed("bard","college-of-dance","Colégio da Dança (College of Dance)",2024,source("College of Dance"),[
      [3,"footwork","Passos deslumbrantes","CA sem armadura ou escudo: 10 + Destreza + Carisma. Dano desarmado, atuação durante dança e golpes de Inspiração ainda exigem aplicação manual."],
      [6,"movement","Movimento inspirador",manual+"reação de deslocamento ao fim do turno de adversário próximo, usando Inspiração de Bardo."],
      [6,"tandem","Passos em conjunto",manual+"gaste Inspiração de Bardo para favorecer a iniciativa do grupo."],
      [14,"evasion","Evasão compartilhada",manual+"redução de dano de testes de resistência de Destreza, extensível a aliados adjacentes."],
    ],{},"A defesa depende de estar sem armadura e sem escudo."),
    reviewed("bard","glamour","Colégio do Encanto (College of Glamour)",2024,source("College of Glamour"),[
      [3,"beguiling","Magia sedutora",manual+"encantar ou amedrontar após uma magia de encantamento ou ilusão, recarregável com Inspiração de Bardo."],
      [3,"inspiration","Manto inspirador",manual+"gaste Inspiração de Bardo para conceder PV temporários e permitir o deslocamento reativo de aliados."],
      [6,"majesty","Manto majestoso",manual+"estado com concentração que permite lançar Comando repetidamente sem gastar espaços."],
      [14,"unbreakable","Majestade inabalável",manual+"estado que exige resistência de Carisma do primeiro agressor que acertar em cada turno."],
    ],{3:spells("charm-person","mirror-image"),6:spells("command")}),
    reviewed("bard","valor","Colégio do Valor (College of Valor)",2024,source("College of Valor"),[
      [3,"combat-inspiration","Inspiração de combate",manual+"o aliado inspirado pode gastar seu dado para defesa ou dano de um ataque."],
      [3,"martial-training","Treinamento marcial","Treinamento com armadura média, escudos e armas marciais; uso das armas como foco de conjuração a conferir com o mestre."],
      [6,"extra-attack","Ataque extra","Dois ataques na ação Atacar. A substituição de um ataque por truque com tempo de uma ação é manual."],
      [14,"battle-magic","Magia de batalha",manual+"um ataque armado como ação bônus depois de conjurar uma magia com tempo de uma ação."],
    ],{},"Treinamento marcial e Ataque Extra são benefícios próprios desta subclasse."),
    reviewed("bard","college-of-the-moon","Colégio da Lua (College of the Moon)",2024,realmsSource,[
      [3,"inspiration","Inspiração lunar",manual+"teleporte e invisibilidade ao inspirar aliados; Inspiração de Bardo pode ampliar cura e deslocamento."],
      [3,"lore","Saber primal",manual+"aprenda Druídico, um truque de druida adicional e uma perícia da lista da subclasse."],
      [6,"moonlight","Bênção do luar",manual+"uma conjuração especial de Raio Lunar regenera aliados quando inimigos falham na resistência."],
      [14,"splendor","Esplendor do anoitecer",manual+"o aliado também pode se teleportar; cura lunar tem alternativa sem gastar Inspiração."],
    ],{6:spells("moonbeam")},"",realms),
    reviewed("bard","spirits","Colégio dos Espíritos (College of Spirits)",2024,horrorSource,[
      [3,"channeler","Canalizador",manual+"proficiência em cartas de jogo e focos alternativos; ampliação do alcance de Orientação."],
      [3,"spirits","Espíritos do além",manual+"canalização aleatória ou escolhida com Inspiração de Bardo, liberada em alvo conforme a tabela."],
      [6,"empowered","Canalização fortalecida",manual+"melhora dano ou cura de magia de bardo; Guardiões Espirituais pode ser conjurada gratuitamente e receber variante defensiva."],
      [14,"connection","Conexão mística",manual+"duas rolagens na tabela de espíritos, escolhendo o resultado; valores iguais liberam qualquer efeito."],
    ],{3:spells("guidance"),6:spells("spirit-guardians")},"",horror),
  ];
  const warlock = [
    reviewed("warlock","archfey","Patrono Arquifada (Archfey Patron)",2024,source("Archfey Patron"),[
      [3,"steps","Passos feéricos",manual+"usos de Passo Nebuloso sem espaço conforme Carisma (mínimo 1), recuperados em descanso longo; opções protetora e provocadora."],
      [6,"misty-escape","Fuga nebulosa",manual+"Passo Nebuloso como reação ao dano, com novas escolhas de invisibilidade ou dano psíquico."],
      [10,"defenses","Defesas feéricas",manual+"imunidade ao encanto e reação que atenua e pode devolver dano psíquico."],
      [14,"magic","Magia enfeitiçante",manual+"teleporte gratuito após conjuração de encantamento ou ilusão usando ação e espaço."],
    ],{3:spells("calm-emotions","faerie-fire","misty-step","phantasmal-force","sleep"),5:spells("blink","plant-growth"),7:spells("dominate-beast","greater-invisibility"),9:spells("dominate-person","seeming")}),
    reviewed("warlock","celestial","Patrono Celestial (Celestial Patron)",2024,source("Celestial Patron"),[
      [3,"healing-light","Luz curativa",manual+"reserva de d6 igual ao nível de bruxo + 1 para curar a distância como ação bônus."],
      [6,"radiant-soul","Alma radiante","Resistência a dano radiante. Bônus de Carisma ao dano radiante ou ígneo de uma magia contra um alvo, uma vez por turno, ainda manual."],
      [10,"resilience","Resiliência celestial",manual+"PV temporários pessoais e de até cinco aliados após descanso ou Astúcia Mágica."],
      [14,"vengeance","Vingança abrasadora",manual+"cura e possível levantamento de criatura prestes a fazer resistência contra a morte, com efeito radiante sobre inimigos próximos."],
    ],{3:spells("aid","cure-wounds","guiding-bolt","lesser-restoration","light","sacred-flame"),5:spells("daylight","revivify"),7:spells("guardian-of-faith","wall-of-fire"),9:[spell("greater-restoration","Restauração Maior"),spell("summon-celestial","Summon Celestial")]}),
    reviewed("warlock","great-old-one","Patrono Grande Antigo (Great Old One Patron)",2024,source("Great Old One Patron"),[
      [3,"mind","Mente desperta",manual+"elo telepático temporário com uma criatura, limitado pela distância e duração."],
      [3,"psychic-spells","Magias psíquicas",manual+"opção de substituir o dano de magias de bruxo por psíquico e dispensar componentes verbais e somáticos de encantamentos e ilusões."],
      [6,"combatant","Combatente clarividente",manual+"o alvo do elo telepático pode sofrer desvantagem contra você e conceder vantagem aos seus ataques."],
      [10,"eldritch-hex","Maldição mística",manual+"Hex impõe também desvantagem às resistências do atributo escolhido."],
      [10,"thought-shield","Escudo mental","Resistência ao dano psíquico. Bloqueio de leitura de pensamentos e reflexo de dano psíquico ao causador ainda manuais."],
      [14,"thrall","Criar servo",manual+"conjuração alterada de Summon Aberration, com duração menor, PV temporários e sinergia com Hex."],
    ],{3:spells("detect-thoughts","dissonant-whispers","phantasmal-force","hideous-laughter"),5:[spell("clairvoyance","Clarividência"),spell("hunger-of-hadar","Hunger of Hadar")],7:[spell("confusion","Confusão"),spell("summon-aberration","Summon Aberration")],9:spells("modify-memory","telekinesis"),10:spells("hex")}),
    reviewed("warlock","undead","Patrono Morto-vivo (Undead Patron)",2024,horrorSource,[
      [3,"form","Forma de pavor",manual+"transformação temporária que concede PV temporários, imunidade ao medo e opção de amedrontar alvos atingidos."],
      [6,"grave","Toque da tumba",manual+"opção de dano necrótico, ignorando resistência em efeitos da classe; dano adicional durante transformação e resistência ao desgaste vital."],
      [10,"husk","Casca necrótica","Resistência permanente a dano necrótico. Imunidade durante a transformação e ressurgimento a 0 PV ainda manuais."],
      [14,"superior","Pavor superior",manual+"durante a transformação, resistência a danos físicos, voo e conjuração profana com componentes reduzidos."],
    ],{3:spells("bane","blindness-deafness","phantasmal-force","ray-of-sickness"),5:[spell("speak-with-dead","Falar com os Mortos"),spell("summon-undead","Summon Undead")],7:spells("greater-invisibility","phantasmal-killer"),9:spells("antilife-shell","cloudkill")},"",horror),
    reviewed("warlock","vestige-patron","Patrono Vestígio (Vestige Patron)",2024,arcanaSource,[
      [3,"companion","Companheiro vestigial",manual+"entidade companheira com forma escolhida, atributos escaláveis e ação própria; comando e ações especiais dependem do mestre."],
      [3,"domain","Domínio do vestígio",manual+"selecione um domínio de clérigo entre Vida, Luz, Enganação e Guerra para definir magias sempre preparadas próprias de bruxo."],
      [6,"power","Poder vestigial",manual+"mais oportunidades de recarregar poderes do companheiro e resistência compartilhada quando próximo."],
      [10,"recovery","Recuperação vestigial",manual+"reação e espaço de Pacto para restaurar o companheiro à vida e teleportá-lo."],
      [14,"semblance","Semblante de vida",manual+"transformação temporária em espírito mais poderoso, com estatísticas e PV temporários próprios."],
    ],{},"A escolha de domínio não é aplicada automaticamente.",arcana),
  ];
  const wizard = [
    reviewed("wizard","abjurer","Abjurador (Abjurer)",2024,source("Abjurer"),[
      [3,"savant","Sábio da Abjuração","Escolha guiada de duas magias da escola de abjuração de até 2º círculo no grimório; outra a cada novo círculo de mago."],
      [3,"ward","Proteção arcana",manual+"crie e recupere uma reserva de proteção ao conjurar abjurações usando espaços."],
      [6,"projected","Proteção projetada",manual+"reação para usar a reserva protetora contra dano a outra criatura."],
      [10,"spell-breaker","Quebra-magia",manual+"conjuração de Dissipar Magia como ação bônus e devolução de espaço se certas magias de interrupção falharem."],
      [14,"spell-resistance","Resistência a magias",manual+"vantagem em resistências contra magias e resistência ao dano causado por magias."],
    ],{10:spells("counterspell","dispel-magic")}),
    reviewed("wizard","diviner","Adivinho (Diviner)",2024,source("Diviner"),[
      [3,"savant","Sábio da Adivinhação","Escolha guiada de duas magias da escola de adivinhação de até 2º círculo no grimório; outra a cada novo círculo de mago."],
      [3,"portent","Presságio",manual+"registre dois d20 ao fim do descanso longo; substitua testes antes da rolagem conforme os limites."],
      [6,"expert","Adivinhação perita",manual+"conjure adivinhação de 2º círculo ou maior para recuperar um espaço de círculo inferior, limitado ao 5º."],
      [10,"third-eye","Terceiro olho",manual+"escolha de visão no escuro, leitura de línguas ou acesso gratuito a Ver Invisibilidade até o descanso seguinte."],
      [14,"greater-portent","Presságio ampliado",manual+"registre três resultados de Presságio em vez de dois."],
    ]),
    reviewed("wizard","illusionist","Ilusionista (Illusionist)",2024,source("Illusionist"),[
      [3,"savant","Sábio da Ilusão","Escolha guiada de duas magias da escola de ilusão de até 2º círculo no grimório; outra a cada novo círculo de mago."],
      [3,"improved","Ilusões aprimoradas",manual+"truque Ilusão Menor ou outro truque se já o conhece; ilusões podem dispensar a voz e ampliar seu alcance."],
      [6,"phantasmal","Criaturas fantasmagóricas",manual+"invocações em versão ilusória, com opção gratuita que reduz os PV da criatura."],
      [10,"self","Eu ilusório",manual+"reação para fazer um ataque acertado errar; recuperável por descanso ou gasto de espaço."],
      [14,"reality","Realidade ilusória",manual+"transformação breve de um objeto da ilusão em objeto real, sem dano ou condições."],
    ],{6:[spell("summon-beast","Summon Beast"),spell("summon-fey","Summon Fey")]}),
    reviewed("wizard","bladesinger","Cantor das Lâminas (Bladesinger)",2024,realmsSource,[
      [3,"bladesong","Canção da lâmina",manual+"estado sem armadura ou escudo que melhora defesa, movimento, concentração e permite usar Inteligência nos ataques com armas aptas."],
      [3,"training","Treinamento em guerra e canto",manual+"proficiência em armas marciais corpo a corpo sem as propriedades Pesada ou Duas Mãos; escolha uma perícia apropriada."],
      [6,"extra-attack","Ataque extra","Dois ataques na ação Atacar. A substituição de um ataque por truque de mago com tempo de uma ação permanece manual."],
      [10,"defense","Canção de defesa",manual+"reação durante a canção para mitigar dano gastando espaço de magia."],
      [14,"victory","Canção da vitória",manual+"um ataque armado como ação bônus após conjurar uma magia de uma ação."],
    ],{},"",realms),
    reviewed("wizard","conjurer","Conjurador (Conjurer)",2024,arcanaSource,[
      [3,"savant","Sábio da Conjuração","Escolha guiada de duas magias de conjuração de até 2º círculo no grimório; outra a cada novo círculo de mago."],
      [3,"transposition","Transposição benigna",manual+"teleporte curto que também permite trocar de lugar com criatura disposta."],
      [6,"distant","Transposição distante",manual+"alcance maior e recarga da transposição com espaço de 3º círculo ou superior."],
      [6,"durable","Invocações duráveis",manual+"criaturas conjuradas recebem PV temporários e várias resistências enquanto os tiverem."],
      [10,"focused","Conjuração focada",manual+"o dano recebido não interrompe a concentração em magias de conjuração."],
      [14,"splintered","Invocações duplicadas",manual+"conjure duas criaturas de certos feitiços em vez de uma, dividindo seus PV."],
    ],{},"",arcana),
    reviewed("wizard","enchanter","Encantador (Enchanter)",2024,arcanaSource,[
      [3,"conversationalist","Conversador encantador",manual+"escolha Enganação, Intimidação ou Persuasão para ganhar proficiência e bônus de Inteligência naquela perícia (mínimo +1)."],
      [3,"savant","Sábio do Encantamento","Escolha guiada de duas magias de encantamento de até 2º círculo no grimório; outra a cada novo círculo de mago."],
      [3,"presence","Presença hipnótica",manual+"criatura próxima pode ser enfeitiçada e incapacitada por um período sob certas condições."],
      [6,"split","Encantamento dividido",manual+"ampliação do círculo efetivo de certas magias de encantamento com alvo adicional."],
      [10,"instinct","Encanto instintivo",manual+"reação para evitar, ou redirecionar, um ataque de adversário após uma resistência."],
      [14,"memories","Alterar memórias",manual+"oculte a influência de encantamento e apague memórias de uma criatura sob certas condições."],
    ],{},"",arcana),
    reviewed("wizard","necromancer","Necromante (Necromancer)",2024,arcanaSource,[
      [3,"savant","Sábio da Necromancia","Escolha guiada de duas magias de necromancia de até 2º círculo no grimório; outra a cada novo círculo de mago."],
      [3,"spellbook","Grimório necromântico","Resistência permanente a dano necrótico. Familiar morto-vivo, adição de Encontrar Familiar ao grimório e cura de mortos-vivos ainda manuais."],
      [6,"grave-power","Poder da tumba",manual+"redução de exaustão com Recuperação Arcana e dano de mago que ignora resistência necrótica enquanto segura o grimório."],
      [6,"thralls","Servos mortos-vivos",manual+"Animar Mortos gratuito e aprimorado, além de bônus para invocações e seus ataques enquanto segura o grimório."],
      [10,"harvest","Colheita de mortos-vivos",manual+"sacrifício reativo de um servo morto-vivo para recuperar vida ao ficar ensanguentado."],
      [14,"master","Mestre da morte",manual+"proteja mortos-vivos controlados ou desencadeie explosão necrótica ao serem destruídos."],
    ],{6:spells("animate-dead")},"",arcana),
    reviewed("wizard","transmuter","Transmutador (Transmuter)",2024,arcanaSource,[
      [3,"savant","Sábio da Transmutação","Escolha guiada de duas magias de transmutação de até 2º círculo no grimório; outra a cada novo círculo de mago."],
      [3,"stone","Pedra do transmutador",manual+"ao descansar, crie pedra mágica conferindo proficiência em resistência de Constituição e benefício escolhido ao portador."],
      [3,"alteration","Alteração maravilhosa",manual+"uma conjuração gratuita de Alterar-se e melhorias de suas formas alternativas."],
      [6,"empowered","Transmutação fortalecida",manual+"eleve o círculo efetivo de certas transmutações que não exigem ataque ou resistência do alvo."],
      [10,"potent","Pedra potente",manual+"a pedra oferece duas vantagens simultâneas e novas opções."],
      [10,"shape","Metamorfo",manual+"uma conjuração gratuita de Metamorfose e variante que conserva faculdades mentais e parte da conjuração."],
      [14,"master","Mestre transmutador",manual+"consuma a pedra ou espaço elevado para transformação de matéria, restauração ou rejuvenescimento."],
    ],{3:spells("alter-self"),10:spells("polymorph")},"",arcana),
  ];
  return { bard, warlock, wizard };
}
