import type {Spell} from "./spells.ts";
import {cleanSpellRange,rangePt} from "./spell-components.ts";

/**
 * Gnobos's original PT-BR names and concise reading aids derived from the licensed
 * SRD 5.2.1 snapshot (CC BY 4.0; SOURCES.md). These are not official translations
 * or a substitute for the complete reference. Do not replace the English rules
 * or treat the prose as an executable effect.
 */
const ROWS = `
acid-arrow|Flecha Ácida|Dispara uma flecha de ácido; causa dano imediato e adicional no próximo turno do alvo.
acid-splash|Rajada Ácida|Explode ácido numa esfera de 1,5 m / 5 pés de raio. Salvamento de Destreza; falha causa 1d6 de ácido.
aid|Auxílio|Aumenta os PV atuais e máximos em 5 de até três criaturas durante a magia.
alarm|Alarme|Vigia uma área ou entrada e alerta se alguém não autorizado entrar.
alter-self|Alterar-se|Adapta o corpo para respirar na água, mudar de aparência ou ganhar armas naturais.
animal-friendship|Amizade Animal|Tenta encantar uma besta; o efeito termina se ela for ferida.
animal-messenger|Mensageiro Animal|Envia uma pequena besta para entregar uma mensagem a alguém em determinado local.
animal-shapes|Formas Animais|Transforma criaturas voluntárias em bestas, com possibilidade de mudar a forma durante a magia.
animate-dead|Animar Mortos|Cria servos mortos-vivos a partir de restos mortais e permite comandá-los.
animate-objects|Animar Objetos|Dá movimento a objetos não mágicos, transformando-os temporariamente em construtos sob seu comando.
antilife-shell|Cúpula Antivida|Cria uma emanação que bloqueia a passagem da maioria das criaturas, mas permite ataques à distância.
antimagic-field|Campo Antimagia|Suprime magias e outros efeitos mágicos dentro de uma emanação ao redor do conjurador.
antipathy-sympathy|Antipatia/Simpatia|Faz um alvo atrair ou repelir criaturas de um tipo escolhido.
arcane-eye|Olho Arcano|Cria um sensor invisível móvel para observar áreas distantes.
arcane-hand|Mão Arcana|Cria uma mão mágica gigante capaz de atacar, empurrar, agarrar ou proteger.
arcane-lock|Tranca Arcana|Protege uma entrada ou recipiente fechado contra abertura não autorizada.
arcane-sword|Espada Arcana|Cria uma espada de energia que ataca e pode ser movida durante o combate.
arcanists-magic-aura|Aura Mágica do Arcanista|Altera a assinatura mágica percebida de um objeto ou o tipo de uma criatura para efeitos de detecção.
astral-projection|Projeção Astral|Projeta o grupo no Plano Astral, deixando seus corpos físicos para trás.
augury|Augúrio|Consulta presságios sobre as consequências de uma ação planejada em breve.
aura-of-life|Aura de Vida|Protege aliados próximos contra dano necrótico e redução de PV máximos e ajuda os caídos.
awaken|Despertar|Concede inteligência e comunicação a uma besta ou planta elegível.
bane|Perdição|Inimigos que falham no salvamento subtraem um dado de ataques e salvamentos.
banishment|Banimento|Envia temporariamente um alvo para outro plano; certas criaturas podem não retornar.
barkskin|Pele de Casca|Fortalece a pele do alvo, garantindo uma CA mínima.
beacon-of-hope|Farol de Esperança|Melhora salvamentos específicos e maximiza a cura recebida pelos alvos.
befuddlement|Confusão Mental|Causa dano psíquico intenso e pode impedir o alvo de conjurar ou realizar ações mágicas.
bestow-curse|Rogar Maldição|Aplica uma maldição com um efeito escolhido que prejudica o alvo.
black-tentacles|Tentáculos Negros|Cria uma área de terreno difícil com tentáculos que causam dano e podem restringir criaturas.
blade-barrier|Barreira de Lâminas|Ergue uma parede de lâminas giratórias que fere criaturas que a atravessam ou ocupam.
bless|Bênção|Até três criaturas somam 1d4 aos ataques e salvamentos enquanto a magia durar.
blight|Definhar|Drena vitalidade de uma criatura com dano necrótico, com efeito especial sobre plantas.
blindness-deafness|Cegueira/Surdez|Pode cegar ou ensurdecer um alvo que falhe no salvamento.
blink|Piscar|O conjurador pode desaparecer temporariamente para o Plano Etéreo e retornar.
blur|Turvar|Distorce a imagem do conjurador, dificultando ataques contra ele.
burning-hands|Mãos Flamejantes|Projeta chamas em cone. Salvamento de Destreza; falha causa 3d6 de fogo, sucesso metade. Inflama objetos soltos.
call-lightning|Convocar Relâmpagos|Cria uma tempestade que permite lançar raios repetidamente durante sua duração.
calm-emotions|Acalmar Emoções|Suprime medo ou encanto, ou torna indiferentes temporariamente certas criaturas.
chain-lightning|Corrente de Relâmpagos|Atinge um alvo com eletricidade e salta para outros alvos próximos.
charm-monster|Enfeitiçar Monstro|Tenta encantar uma criatura, tornando-a amigável enquanto durar o efeito.
charm-person|Enfeitiçar Pessoa|Tenta encantar um humanoide; ele reconhece o encanto ao terminar.
chill-touch|Toque Arrepiante|Fere com dano necrótico e impede o alvo de recuperar PV por breve período.
chromatic-orb|Orbe Cromático|Lança uma esfera de energia de tipo escolhido, que pode saltar a outros alvos.
circle-of-death|Círculo da Morte|Uma explosão de energia necrótica atinge criaturas em uma grande esfera.
clairvoyance|Clarividência|Cria um sensor remoto para observar ou ouvir em um lugar conhecido ou evidente.
clone|Clonar|Cultiva um corpo de reserva para que a alma possa retornar após a morte.
cloudkill|Névoa Mortal|Cria uma nuvem venenosa móvel que causa dano e obscurece a visão.
color-spray|Leque Cromático|Projeta cores ofuscantes em cone que podem cegar criaturas temporariamente.
command|Comando|Pronuncia uma ordem curta que o alvo pode ser obrigado a cumprir em seu próximo turno.
commune|Comunhão|Consulta uma divindade ou representante espiritual com perguntas de resposta breve.
commune-with-nature|Comunhão com a Natureza|Obtém informações sobre elementos do ambiente natural próximo.
comprehend-languages|Compreender Idiomas|Permite entender o significado literal de idiomas falados ou escritos.
compulsion|Compulsão|Induz criaturas afetadas a se moverem na direção escolhida pelo conjurador.
cone-of-cold|Cone de Frio|Uma onda congelante causa dano de frio em área.
confusion|Confusão|Desorienta criaturas, podendo alterar ou impedir suas ações.
conjure-animals|Conjurar Animais|Convoca uma matilha espectral móvel que ameaça inimigos próximos.
conjure-celestial|Conjurar Celestial|Cria um pilar de luz móvel que pode curar aliados ou causar dano radiante.
conjure-elemental|Conjurar Elemental|Manifesta um espírito elemental que pode ferir e restringir uma criatura.
conjure-fey|Conjurar Feérico|Cria um espírito feérico que ataca, causa dano psíquico e pode amedrontar.
conjure-minor-elementals|Conjurar Elementais Menores|Espíritos rodeiam o conjurador, reforçando ataques e dificultando a movimentação inimiga.
conjure-woodland-beings|Conjurar Seres da Floresta|Espíritos naturais ferem inimigos próximos e facilitam o desengajamento.
contact-other-plane|Contato Extraplanar|Faz perguntas a uma entidade extraplanar, com risco para a mente do conjurador.
contagion|Contágio|Infecta o alvo com uma doença mágica que enfraquece e causa dano.
contingency|Contingência|Armazena uma magia elegível para disparar automaticamente sob uma condição definida.
continual-flame|Chama Contínua|Cria uma chama luminosa duradoura que não produz calor nem consome combustível.
control-water|Controlar Água|Altera correntes, divide água, cria redemoinhos ou produz inundações localizadas.
control-weather|Controlar Clima|Muda gradualmente a precipitação, temperatura e ventos de uma grande região.
counterspell|Contrafeitiço|Tenta interromper uma conjuração percebida. O conjurador alvo faz salvamento de Constituição; na falha perde a ação usada, mas não o espaço.
create-food-and-water|Criar Alimentos e Água|Produz água e alimento suficiente para sustentar um grupo.
create-or-destroy-water|Criar ou Destruir Água|Cria água, chuva ou remove água ou névoa numa área.
create-undead|Criar Mortos-Vivos|Anima cadáveres como mortos-vivos mais poderosos que podem ser comandados.
creation|Criação|Materializa temporariamente objetos não vivos com matéria sombria.
cure-wounds|Curar Ferimentos|Ao tocar uma criatura, recupera 2d8 + modificador do atributo de conjuração em PV. Cada espaço superior ao nível 1 acrescenta 2d8 de cura.
dancing-lights|Luzes Dançantes|Cria luzes flutuantes que podem ser movimentadas.
darkness|Escuridão|Preenche uma área com escuridão mágica que a visão comum não atravessa.
darkvision|Visão no Escuro|Concede visão no escuro temporária.
daylight|Luz do Dia|Cria uma fonte intensa de luz solar que pode dissipar escuridão mágica inferior.
death-ward|Proteção contra a Morte|Protege uma criatura de cair a zero PV ou de um efeito que a mataria instantaneamente, uma vez.
delayed-blast-fireball|Bola de Fogo Retardada|Cria uma esfera explosiva cujo dano cresce quanto mais tempo permanece antes da detonação.
demiplane|Semiplano|Abre uma porta para uma pequena dimensão de armazenamento ou refúgio.
detect-evil-and-good|Detectar Bem e Mal|Percebe certos tipos sobrenaturais de criatura e consagrações ou profanações.
detect-magic|Detectar Magia|Percebe efeitos mágicos próximos e pode identificar a escola de magia.
detect-poison-and-disease|Detectar Veneno e Doença|Percebe fontes de veneno, criaturas venenosas e doenças próximas.
detect-thoughts|Detectar Pensamentos|Percebe criaturas pensantes e investiga pensamentos superficiais ou profundos.
dimension-door|Porta Dimensional|Teleporta o conjurador e um acompanhante elegível para um destino dentro do alcance.
disguise-self|Disfarçar-se|Altera ilusoriamente a aparência do conjurador e de seu equipamento.
disintegrate|Desintegrar|Um raio desintegra ou causa dano intenso; pode destruir certos objetos.
dispel-evil-and-good|Dissipar Bem e Mal|Protege contra entidades sobrenaturais e permite remover certas possessões ou banir criaturas.
dispel-magic|Dissipar Magia|Encerra magias de nível 3 ou inferior no alvo. Para cada magia mais alta, teste o atributo de conjuração contra CD 10 + nível da magia.
dissonant-whispers|Sussurros Dissonantes|Causa dor psíquica e pode forçar o alvo a se afastar.
divination|Adivinhação|Consulta forças divinas sobre uma questão relativa ao futuro próximo.
divine-favor|Favor Divino|Reforça ataques com dano radiante adicional.
divine-smite|Golpe Divino|Acrescenta dano radiante após acertar um ataque corpo a corpo.
divine-word|Palavra Divina|Uma palavra de poder impõe efeitos diferentes conforme os PV atuais dos alvos, podendo banir certos seres.
dominate-beast|Dominar Besta|Permite controlar a mente e ações de uma besta afetada.
dominate-monster|Dominar Monstro|Permite controlar a mente e ações de uma criatura afetada.
dominate-person|Dominar Pessoa|Permite controlar a mente e ações de um humanoide afetado.
dragons-breath|Sopro de Dragão|Concede ao alvo uma arma de sopro elemental que ele pode usar durante a duração.
dream|Sonho|Permite entrar no sonho de alguém para conversar ou causar pesadelos.
druidcraft|Druidismo|Realiza pequenos efeitos naturais, como sinais climáticos, flores ou chamas.
earthquake|Terremoto|Provoca tremores, terreno difícil, fissuras e danos a estruturas.
eldritch-blast|Rajada Mística|Ataque mágico à distância: cada raio causa 1d10 de energia. São dois raios no nível 5 do personagem, três no 11 e quatro no 17; cada um tem seu próprio ataque.
elementalism|Elementalismo|Manipula pequenas quantidades de ar, terra, fogo ou água para efeitos utilitários.
enhance-ability|Aprimorar Atributo|Concede vantagem em testes de um atributo escolhido.
enlarge-reduce|Aumentar/Reduzir|Muda o tamanho de uma criatura ou objeto e afeta características físicas correspondentes.
ensnaring-strike|Golpe Enredante|Após um acerto, tenta prender e ferir o alvo com vinhas mágicas.
entangle|Enredar|Plantas cobrem uma área, criando terreno difícil e restringindo quem falha no salvamento.
enthrall|Cativar|Distrai criaturas, prejudicando sua capacidade de perceber outras pessoas.
etherealness|Eterealidade|Leva o conjurador ao Plano Etéreo, permitindo atravessar obstáculos do plano material.
expeditious-retreat|Retirada Expedita|Permite realizar a ação Correr usando uma ação bônus.
eyebite|Mau-Olhado|Pode adormecer, amedrontar ou debilitar criaturas com o olhar.
fabricate|Fabricar|Transforma matérias-primas em objetos da mesma composição.
faerie-fire|Fogo Feérico|Contorna alvos com luz, facilitando ataques contra eles e revelando invisíveis.
faithful-hound|Cão Fiel|Cria um cão fantasmagórico que vigia, late e ataca intrusos.
false-life|Vitalidade Falsa|Concede 2d4 + 4 PV temporários ao conjurador.
fear|Medo|Projeta uma visão aterradora que pode amedrontar e forçar a fuga dos alvos.
feather-fall|Queda Suave|Retarda a queda de criaturas para evitar dano de aterrissagem.
find-familiar|Encontrar Familiar|Invoca um espírito em forma de animal que auxilia e compartilha sentidos.
find-steed|Encontrar Montaria|Invoca uma montaria sobrenatural que auxilia o conjurador.
find-the-path|Encontrar o Caminho|Indica uma rota física direta para um destino conhecido.
find-traps|Encontrar Armadilhas|Revela a presença de armadilhas perceptíveis magicamente, sem indicar necessariamente sua localização exata.
finger-of-death|Dedo da Morte|Causa dano necrótico intenso e pode transformar um humanoide morto em servo.
fireball|Bola de Fogo|Explosão numa esfera de 6 m / 20 pés de raio. Salvamento de Destreza; falha causa 8d6 de fogo, sucesso metade. Incendeia objetos inflamáveis soltos.
fire-bolt|Raio de Fogo|Ataque mágico à distância contra criatura ou objeto, causando 1d10 de fogo; objetos inflamáveis soltos podem pegar fogo. O dano cresce nos níveis 5, 11 e 17.
fire-shield|Escudo de Fogo|Concede proteção elemental e fere agressores corpo a corpo.
fire-storm|Tempestade de Fogo|Preenche múltiplas áreas escolhidas com chamas intensas.
flame-blade|Lâmina Flamejante|Cria uma lâmina de fogo que o conjurador pode usar para atacar.
flame-strike|Coluna de Chamas|Uma coluna divina causa dano de fogo e radiante em uma área.
flaming-sphere|Esfera Flamejante|Cria uma esfera de fogo móvel que pode atingir e queimar inimigos.
flesh-to-stone|Carne em Pedra|Tenta petrificar uma criatura progressivamente por salvamentos sucessivos.
floating-disk|Disco Flutuante|Cria um disco de força que transporta uma carga e segue o conjurador.
fly|Voar|Concede deslocamento de voo temporário.
fog-cloud|Névoa Obscurecente|Cria uma nuvem densa que bloqueia a visão.
forbiddance|Proibição|Protege uma área contra viagens mágicas e pode ferir criaturas de tipos escolhidos.
forcecage|Jaula de Força|Aprisiona criaturas numa estrutura de força invisível.
foresight|Presciência|Concede percepção antecipada do perigo e vantagem em vários testes, dificultando ataques inimigos.
freedom-of-movement|Liberdade de Movimento|Evita impedimentos mágicos de movimento e facilita escapar de restrições físicas.
freezing-sphere|Esfera Congelante|Cria uma esfera de frio explosiva que pode ser guardada por breve tempo.
gaseous-form|Forma Gasosa|Transforma uma criatura em névoa que pode passar por pequenas aberturas.
gate|Portal|Abre passagem para outro plano ou atrai uma criatura específica para o portal.
geas|Missão|Impõe uma ordem duradoura cuja desobediência causa punição psíquica.
gentle-repose|Repouso Tranquilo|Preserva um cadáver contra decomposição e prolonga o prazo para certos efeitos de ressurreição.
giant-insect|Inseto Gigante|Manifesta um espírito de inseto gigante que combate sob seu comando.
glibness|Eloquência|Melhora testes de Carisma e dificulta detecção mágica de mentiras.
globe-of-invulnerability|Globo de Invulnerabilidade|Cria uma barreira que bloqueia magias de níveis inferiores.
glyph-of-warding|Glifo de Proteção|Inscreve uma armadilha mágica que detona ou ativa uma magia armazenada sob condições definidas.
goodberry|Frutas Divinas|Cria frutos que curam pequenas quantidades de PV e fornecem alimento.
grease|Área Escorregadia|Cobre o terreno com gordura, dificultando a movimentação e podendo derrubar criaturas.
greater-invisibility|Invisibilidade Maior|Torna o alvo invisível mesmo quando ataca ou conjura.
greater-restoration|Restauração Maior|Pelo toque, remove um nível de exaustão, enfeitiçamento, petrificação, uma maldição ou uma redução de atributo ou PV máximos.
guardian-of-faith|Guardião da Fé|Invoca um guardião espiritual que fere inimigos que se aproximam.
guards-and-wards|Guardas e Proteções|Protege uma construção com múltiplas defesas, neblina, teias e ilusões.
guidance|Orientação|Ao tocar criatura voluntária, escolha uma perícia. Ela soma 1d4 aos testes dessa perícia enquanto durar.
guiding-bolt|Raio Guiador|Ataque mágico à distância: causa 4d6 de dano radiante no acerto e concede vantagem ao próximo ataque feito contra o alvo antes do final do próximo turno.
gust-of-wind|Lufada de Vento|Cria uma corrente de vento que empurra criaturas e dispersa certas névoas.
hallow|Consagrar|Consagra uma área, protege contra entidades específicas e permite um efeito adicional.
hallucinatory-terrain|Terreno Alucinatório|Faz um terreno natural parecer outro diferente sem mudar sua natureza física.
harm|Ferir|Causa grande dano necrótico e pode reduzir os PV máximos do alvo.
haste|Velocidade|Aumenta movimento, CA e capacidade de agir; ao terminar, causa uma breve letargia.
heal|Cura|Recupera muitos PV e remove certas condições do alvo.
healing-word|Palavra Curativa|Cura uma criatura visível à distância usando uma ação bônus: 2d4 + modificador do atributo de conjuração.
heat-metal|Esquentar Metal|Aquece um objeto metálico manufaturado, ferindo quem o toca ou veste.
hellish-rebuke|Repreensão Infernal|Revida contra um agressor percebido usando chamas.
heroes-feast|Banquete dos Heróis|Concede benefícios duradouros de resistência, saúde e proteção ao grupo que come o banquete.
heroism|Heroísmo|A criatura voluntária fica imune a amedrontado; no início de cada turno ganha PV temporários iguais ao modificador do atributo de conjuração.
hex|Maldição|Marca um alvo: seus acertos nele causam 1d6 necrótico adicional, e ele sofre desvantagem em testes de um atributo escolhido. Ao cair a 0 PV, pode transferir a maldição.
hideous-laughter|Riso Incontrolável|Pode derrubar e incapacitar um alvo com gargalhadas mágicas.
hold-monster|Imobilizar Monstro|Tenta paralisar uma criatura elegível.
hold-person|Imobilizar Pessoa|Tenta paralisar um humanoide.
holy-aura|Aura Sagrada|Protege aliados com vantagens defensivas e pode cegar certos agressores sobrenaturais.
hunters-mark|Marca do Caçador|Marca uma criatura para reforçar acertos e auxiliar no rastreamento.
hypnotic-pattern|Padrão Hipnótico|Um padrão visual pode encantar, incapacitar e imobilizar criaturas em área.
ice-knife|Faca de Gelo|Projeta uma lâmina de gelo que explode em frio próximo ao alvo.
ice-storm|Tempestade de Gelo|Granizo causa dano em área e deixa o terreno difícil temporariamente.
identify|Identificar|Descobre propriedades mágicas de objetos ou magias que afetam uma criatura.
illusory-script|Escrita Ilusória|Oculta uma mensagem real sob uma escrita enganosa.
imprisonment|Aprisionamento|Aprisiona uma criatura de forma duradoura por um método escolhido.
incendiary-cloud|Nuvem Incendiária|Cria uma nuvem móvel de brasas e fumaça que causa dano de fogo.
inflict-wounds|Infligir Ferimentos|Inflige dano necrótico com um toque.
insect-plague|Praga de Insetos|Cria uma nuvem de insetos que fere, obscurece e dificulta movimento.
instant-summons|Convocação Instantânea|Marca um objeto elegível para poder convocá-lo magicamente mais tarde.
irresistible-dance|Dança Irresistível|Força uma criatura a dançar, limitando sua movimentação e ações defensivas.
invisibility|Invisibilidade|Torna uma criatura invisível até atacar, causar dano ou conjurar, conforme a regra.
jump|Salto|Aumenta a distância que uma criatura pode saltar.
knock|Arrombar|Destranca ou abre magicamente uma entrada ou objeto fechado, produzindo ruído.
legend-lore|Conhecimento Lendário|Revela informações sobre uma pessoa, lugar ou objeto de importância lendária.
lesser-restoration|Restauração Menor|Remove uma condição debilitante elegível.
levitate|Levitação|Suspende e desloca verticalmente uma criatura ou objeto.
light|Luz|Faz um objeto emitir luz clara e penumbra.
lightning-bolt|Relâmpago|Eletricidade numa linha de 30 m / 100 pés, de 1,5 m / 5 pés de largura. Salvamento de Destreza: 8d6 de dano elétrico, ou metade no sucesso.
locate-animals-or-plants|Localizar Animais ou Plantas|Indica a direção e distância do exemplar mais próximo de um tipo escolhido.
locate-creature|Localizar Criatura|Indica a direção de uma criatura conhecida ou de um tipo específico próximo.
locate-object|Localizar Objeto|Indica a direção de um objeto específico ou de um tipo conhecido.
longstrider|Passos Longos|Aumenta o deslocamento de uma criatura.
mage-armor|Armadura Arcana|Protege criatura voluntária sem armadura: CA passa a ser 13 + modificador de Destreza. Termina se vestir armadura.
mage-hand|Mãos Mágicas|Cria uma mão espectral que manipula pequenos objetos à distância.
magic-circle|Círculo Mágico|Cria uma proteção que restringe a passagem e certas ações de criaturas sobrenaturais.
magic-jar|Recipiente Mágico|Desloca a alma do conjurador para um recipiente e permite tentar possuir um humanoide.
magic-missile|Mísseis Mágicos|Cria três projéteis de energia, cada um causando 1d4 + 1 de dano sem jogada de ataque. Podem ir para o mesmo alvo ou alvos diferentes.
magic-mouth|Boca Mágica|Faz um objeto pronunciar uma mensagem quando a condição definida acontece.
magic-weapon|Arma Mágica|Encanta temporariamente uma arma, melhorando seus ataques e dano.
magnificent-mansion|Mansão Magnífica|Cria um refúgio extradimensional confortável com alimento e serviços.
major-image|Imagem Maior|Cria uma ilusão sensorial elaborada que pode ser movimentada.
mass-cure-wounds|Curar Ferimentos em Massa|Escolha até seis criaturas numa esfera de 9 m / 30 pés de raio. Cada uma recupera 5d8 + modificador de conjuração em PV.
mass-heal|Cura em Massa|Distribui uma grande quantidade de recuperação de PV entre criaturas.
mass-healing-word|Palavra Curativa em Massa|Até seis criaturas visíveis recuperam 2d4 + modificador de conjuração em PV; usa ação bônus.
mass-suggestion|Sugestão em Massa|Induz várias criaturas a seguir uma orientação razoável durante o efeito.
maze|Labirinto|Transporta a criatura para um labirinto extradimensional até escapar ou o efeito terminar.
meld-into-stone|Mesclar-se à Pedra|Permite ao conjurador entrar em pedra e permanecer oculto dentro dela.
mending|Reparar|Conserta uma quebra ou rasgo pequeno em um objeto.
message|Mensagem|Envia um sussurro mágico a um alvo e permite resposta.
meteor-swarm|Chuva de Meteoros|Faz meteoros atingirem várias áreas, causando dano imenso de fogo e contundente.
mind-blank|Mente Vazia|Protege a mente contra dano psíquico, leitura de pensamentos e certos efeitos mentais.
mind-spike|Espinho Mental|Causa dano psíquico e ajuda a acompanhar a localização do alvo.
minor-illusion|Ilusão Menor|Cria um som ou imagem simples em uma área pequena.
mirage-arcane|Miragem Arcana|Transforma ilusoriamente a aparência e certas qualidades sensoriais de uma grande região.
mirror-image|Imagem Espelhada|Cria duplicatas que podem interceptar ataques direcionados ao conjurador.
mislead|Desorientar|Torna o conjurador invisível e cria uma duplicata ilusória controlável.
misty-step|Passo Nebuloso|Ação bônus: teleporta o conjurador até 9 m / 30 pés para um espaço livre que possa ver.
modify-memory|Modificar Memória|Tenta alterar a lembrança de um evento vivido por uma criatura.
moonbeam|Raio Lunar|Cria um feixe de luz lunar móvel que causa dano radiante.
move-earth|Mover Terra|Remodela grandes porções de terra ou areia gradualmente.
nondetection|Indetectabilidade|Dificulta a localização do alvo por adivinhação e sensores mágicos.
passwall|Criar Passagem|Abre temporariamente uma passagem em uma superfície sólida elegível.
pass-without-trace|Passos sem Rastros|Facilita furtividade e dificulta rastrear os participantes.
phantasmal-force|Força Fantasmagórica|Cria uma ilusão na mente do alvo que ele pode perceber como real e que pode causar dano psíquico.
phantasmal-killer|Assassino Fantasmagórico|Manifesta os temores do alvo e causa dano psíquico.
phantom-steed|Montaria Fantasmagórica|Cria uma montaria espectral rápida por tempo limitado.
planar-ally|Aliado Extraplanar|Solicita a ajuda de uma entidade extraplanar, que pode negociar pagamento ou condições.
planar-binding|Vínculo Extraplanar|Tenta obrigar um ser extraplanar elegível a prestar serviço.
plane-shift|Viagem Planar|Transporta criaturas para outro plano com um foco correspondente.
plant-growth|Crescimento de Plantas|Faz vegetação crescer intensamente ou melhora a produtividade de terras cultivadas.
poison-spray|Borrifo Venenoso|Projeta veneno contra um alvo, causando dano tóxico.
polymorph|Polimorfia|Transforma uma criatura em uma besta temporariamente.
power-word-heal|Palavra de Poder: Curar|Restaura totalmente os PV de um alvo e encerra determinados efeitos debilitantes.
power-word-kill|Palavra de Poder: Matar|Criatura visível com até 100 PV morre; se tiver mais, sofre 12d12 de dano psíquico.
power-word-stun|Palavra de Poder: Atordoar|Atordoa alvos com PV abaixo do limiar ou prejudica temporariamente seu movimento.
prayer-of-healing|Prece de Cura|Até cinco criaturas presentes durante toda a conjuração recebem os benefícios de descanso curto e 2d8 PV. Só podem beneficiar-se novamente após descanso longo.
prestidigitation|Prestidigitação|Realiza pequenos truques mágicos de limpeza, sinais, sabor, temperatura e efeitos sensoriais.
prismatic-spray|Rajada Prismática|Dispara raios coloridos com efeitos e danos variados em cone.
prismatic-wall|Muralha Prismática|Cria uma parede de camadas coloridas com efeitos mágicos diferentes.
private-sanctum|Santuário Privado|Protege uma área contra observação, som ou transporte mágico conforme opções escolhidas.
produce-flame|Produzir Chama|Cria luz na mão e permite arremessar uma chama contra um alvo.
programmed-illusion|Ilusão Programada|Cria uma ilusão elaborada que se ativa conforme uma condição definida.
project-image|Projetar Imagem|Cria uma duplicata ilusória distante que transmite visão e audição ao conjurador.
protection-from-energy|Proteção contra Energia|Concede resistência a um tipo de dano elemental escolhido.
protection-from-evil-and-good|Proteção contra Bem e Mal|Protege uma criatura contra ataques e influência de entidades sobrenaturais específicas.
protection-from-poison|Proteção contra Veneno|Neutraliza veneno e auxilia o alvo contra novos efeitos venenosos.
purify-food-and-drink|Purificar Alimentos e Bebidas|Torna alimentos e bebidas comuns seguros contra venenos e doenças.
raise-dead|Reviver Mortos|Revive criatura falecida há até 10 dias, com 1 PV, se elegível. Retorno impõe –4 aos testes de d20, reduzido em 1 por descanso longo.
ray-of-enfeeblement|Raio de Enfraquecimento|Salvamento de Constituição: sucesso prejudica o próximo ataque. Falha dá desvantagem em testes de d20 de Força e reduz todas as rolagens de dano em 1d8; pode repetir o salvamento.
ray-of-frost|Raio de Gelo|Ataque mágico à distância: no acerto causa 1d8 de frio e reduz o deslocamento em 3 m / 10 pés até o início do próximo turno do conjurador.
regenerate|Regenerar|Restaura PV ao longo do tempo e permite regenerar partes perdidas do corpo.
ray-of-sickness|Raio de Doença|Causa dano venenoso e pode envenenar temporariamente o alvo.
reincarnate|Reencarnar|Cria um novo corpo para a alma de um humanoide morto elegível.
remove-curse|Remover Maldição|Encerra maldições que afetam uma criatura ou objeto elegível.
resilient-sphere|Esfera Resiliente|Enclausura uma criatura ou objeto numa esfera de força resistente.
resistance|Resistência|Escolha um tipo de dano físico ou elemental elegível. Ao sofrer esse tipo, a criatura tocada reduz em 1d4 o dano uma vez por turno.
resurrection|Ressurreição|Restaura a vida de uma criatura morta dentro das limitações da magia.
reverse-gravity|Inverter Gravidade|Inverte a gravidade em uma área, fazendo criaturas e objetos caírem para cima.
revivify|Revivificar|Retorna à vida com 1 PV uma criatura morta no último minuto; não reverte morte por idade nem restaura partes do corpo.
rope-trick|Truque de Corda|Cria um espaço extradimensional temporário acessado por uma corda.
sacred-flame|Chama Sagrada|Provoca dano radiante descendente mediante salvamento de Destreza.
sanctuary|Santuário|Protege uma criatura contra ataques e efeitos hostis direcionados.
scorching-ray|Raio Ardente|Dispara três raios de fogo, cada um com um ataque mágico à distância; cada acerto causa 2d6 de fogo.
scrying|Vidência|Cria um sensor mágico para observar uma criatura ou lugar distante.
searing-smite|Golpe Cauterizante|Reforça um acerto corpo a corpo com fogo e pode causar dano continuado.
secret-chest|Baú Secreto|Oculta um baú no Plano Etéreo e permite recuperá-lo magicamente.
see-invisibility|Ver Invisibilidade|Permite perceber criaturas e objetos invisíveis e certos seres etéreos.
seeming|Semelhança|Altera ilusoriamente a aparência de várias criaturas.
sending|Enviar Mensagem|Transmite uma mensagem breve a alguém distante e permite resposta.
sequester|Sequestrar|Oculta magicamente um objeto ou criatura contra observação e adivinhação.
shapechange|Mudar de Forma|Permite assumir formas diferentes de criaturas poderosas, respeitando as restrições.
shatter|Despedaçar|Uma explosão sonora causa dano trovejante em uma área.
shield|Escudo Arcano|Reação: recebe +5 na CA até o início do próximo turno, inclusive contra o ataque que disparou a reação, e não sofre dano de Mísseis Mágicos.
shield-of-faith|Escudo da Fé|Concede +2 na CA a uma criatura escolhida durante a concentração.
shillelagh|Bordão Místico|Encanta um bastão ou clava para atacar usando o atributo de conjuração.
shining-smite|Golpe Brilhante|Reforça um acerto com dano radiante e revela o alvo, facilitando ataques posteriores.
shocking-grasp|Toque Chocante|Ataque mágico corpo a corpo: no acerto causa 1d8 de dano elétrico e impede ataques de oportunidade até o início do turno seguinte do alvo.
silence|Silêncio|Cria uma área em que o som não se propaga e componentes verbais não funcionam normalmente.
silent-image|Imagem Silenciosa|Cria uma ilusão visual móvel sem sons ou outros estímulos.
simulacrum|Simulacro|Cria uma duplicata parcialmente real de uma criatura elegível, com recursos limitados.
sleep|Sono|Pode incapacitar e depois adormecer criaturas que falham em salvamentos sucessivos.
sleet-storm|Tempestade de Granizo|Cria uma área gelada, escorregadia e obscurecida que pode quebrar concentração.
slow|Lentidão|Pode reduzir deslocamento, capacidade de agir e defesas de várias criaturas.
sorcerous-burst|Surto Feiticeiro|Lança energia elemental à escolha; dados máximos podem ampliar o dano.
spare-the-dying|Poupar os Moribundos|Estabiliza uma criatura viva com zero pontos de vida.
speak-with-animals|Falar com Animais|Permite comunicação simples com bestas.
speak-with-dead|Falar com os Mortos|Anima brevemente um cadáver para responder perguntas sobre o que sabia.
speak-with-plants|Falar com Plantas|Permite conversar com plantas e influenciar vegetação próxima.
spider-climb|Patas de Aranha|Permite escalar superfícies verticais e tetos.
spike-growth|Crescimento de Espinhos|Cria terreno espinhoso que dificulta e fere criaturas ao atravessá-lo.
spirit-guardians|Guardiões Espirituais|Espíritos rodeiam o conjurador, ferem inimigos próximos e dificultam sua movimentação.
spiritual-weapon|Arma Espiritual|Cria uma arma de força móvel que o conjurador pode usar para atacar.
starry-wisp|Centelha Estelar|Causa dano radiante e revela temporariamente a posição de uma criatura invisível.
stinking-cloud|Nuvem Fétida|Cria uma nuvem nauseante que obscurece e pode limitar as ações das criaturas.
stone-shape|Moldar Pedra|Remodela uma porção de pedra conforme a forma desejada.
stoneskin|Pele de Pedra|Criatura voluntária tocada ganha resistência a dano contundente, perfurante e cortante enquanto a magia durar.
storm-of-vengeance|Tempestade de Vingança|Cria uma tempestade devastadora com diferentes efeitos ao longo dos turnos.
suggestion|Sugestão|Induz uma criatura afetada a seguir uma orientação razoável.
summon-dragon|Invocar Dragão|Invoca um espírito dracônico aliado que combate sob seu comando.
sunbeam|Raio Solar|Cria um feixe de luz que causa dano radiante e pode cegar; pode repetir o ataque.
sunburst|Explosão Solar|Uma explosão de luz intensa causa dano radiante e pode cegar.
symbol|Símbolo|Inscreve um glifo que libera um efeito perigoso quando a condição definida acontece.
telekinesis|Telecinese|Move criaturas ou objetos por força mental e pode restringir um alvo.
telepathic-bond|Vínculo Telepático|Conecta mentes voluntárias para que conversem telepaticamente.
teleport|Teletransporte|Transporta instantaneamente criaturas ou um objeto para um destino conhecido, com risco de desvio.
teleportation-circle|Círculo de Teletransporte|Abre passagem para um círculo de destino cuja sequência de símbolos é conhecida.
thaumaturgy|Taumaturgia|Realiza pequenos efeitos impressionantes, como sons, mudanças de chama ou tremores.
thunderwave|Onda Trovejante|Uma onda sonora causa dano e pode empurrar criaturas próximas.
time-stop|Parar o Tempo|Suspende brevemente o tempo para os demais enquanto o conjurador age.
tiny-hut|Cabana Minúscula|Cria uma cúpula mágica de proteção temporária para o grupo.
tongues|Idiomas|Permite compreender idiomas falados e comunicar-se com criaturas que conhecem um idioma.
transport-via-plants|Transporte por Plantas|Abre passagem mágica entre plantas grandes elegíveis.
tree-stride|Caminhar entre Árvores|Permite entrar numa árvore e viajar magicamente para outra semelhante.
true-polymorph|Polimorfia Verdadeira|Transforma criaturas ou objetos em outras formas, com possibilidade de transformação duradoura.
true-resurrection|Ressurreição Verdadeira|Retorna à vida uma criatura morta dentro das limitações, podendo restaurar o corpo.
true-seeing|Visão Verdadeira|Concede percepção de formas reais, invisíveis, ilusões e criaturas etéreas.
true-strike|Ataque Verdadeiro|Realiza um ataque com arma usando o atributo de conjuração e pode causar dano radiante.
tsunami|Tsunami|Cria uma onda gigantesca de água que avança e fere criaturas.
unseen-servant|Servo Invisível|Cria uma força invisível que realiza tarefas simples.
vampiric-touch|Toque Vampírico|Causa dano necrótico em combate próximo e recupera PV ao conjurador.
vicious-mockery|Zombaria Viciosa|Causa dano psíquico e prejudica a próxima jogada de ataque do alvo.
vitriolic-sphere|Esfera Vitriólica|Detona ácido em área e pode causar dano adicional mais tarde.
wall-of-fire|Muralha de Fogo|Cria uma parede flamejante que causa dano e limita a passagem.
wall-of-force|Muralha de Força|Cria uma barreira de força invisível resistente a danos comuns.
wall-of-ice|Muralha de Gelo|Cria uma parede de gelo que causa dano de frio e dificulta a passagem.
wall-of-stone|Muralha de Pedra|Ergue uma parede de pedra moldável que pode se tornar permanente.
wall-of-thorns|Muralha de Espinhos|Ergue uma parede de vegetação espinhosa que fere quem a atravessa.
warding-bond|Vínculo Protetor|Protege um alvo e divide parte das consequências do dano com o conjurador.
water-breathing|Respirar na Água|Permite a várias criaturas respirar debaixo d'água.
water-walk|Caminhar sobre a Água|Permite caminhar sobre superfícies líquidas.
web|Teia|Cria teias que obscurecem, dificultam movimento e podem restringir criaturas.
weird|Pesadelo Coletivo|Manifesta temores em várias criaturas, causando medo e dano psíquico.
wind-walk|Caminhar no Vento|Transforma aliados em nuvens velozes para viajar.
wind-wall|Muralha de Vento|Cria uma barreira de vento que fere e impede certas criaturas e projéteis de passar.
wish|Desejo|Reproduz magias elegíveis ou tenta realizar um desejo, sujeito a riscos e adjudicação.
word-of-recall|Palavra de Retorno|Transporta o conjurador e aliados próximos para um santuário previamente designado.
zone-of-truth|Zona da Verdade|Cria uma área na qual criaturas afetadas não conseguem mentir deliberadamente.
`.trim().split("\n");
const PT = new Map(ROWS.map(row => {
  const [id,name,summary] = row.split("|");
  return [id!,{name:name!,summary:summary!}] as const;
}));

export function spellPt(spell: Pick<Spell,"source"|"name"|"aliases"> & Partial<Pick<Spell,"description">>): {name:string;summary?:string} {
  if (spell.source.kind === "supplement") return {name: spell.aliases[0] ?? spell.name, summary: spell.description};
  if (spell.source.kind === "srd" && spell.source.document === "srd-2024")
    return PT.get(spell.source.recordKey) ?? {name:spell.aliases[0]??spell.name};
  return {name:spell.name};
}

/** Preserve canonical English names in the DTO for integrations and existing saves. */
export function localSpellAliases(spell: Spell): Spell {
  const name = spellPt(spell).name;
  return name === spell.name ? spell : {...spell,aliases:[...new Set([name,...spell.aliases])]};
}
export function formatSpellRange(raw:string):string {
  const range=cleanSpellRange(raw);
  const ft=range.match(/^(\d+(?:\.\d+)?)\s*(?:feet|foot|ft\.?|pés|pé)$/i);
  if(ft)return rangePt(Number(ft[1]));
  const miles=range.match(/^(\d+(?:\.\d+)?)\s*miles?$/i);
  if(miles) return rangePt(Number(miles[1])*5280);
  return ({self:"Pessoal",touch:"Toque",sight:"À vista",unlimited:"Ilimitado",special:"Especial"} as Record<string,string>)[range.toLowerCase()]??range;
}
const UNIT:Record<string,string>={minute:"minuto",minutes:"minutos",hour:"hora",hours:"horas",round:"rodada",rounds:"rodadas",day:"dia",days:"dias",second:"segundo",seconds:"segundos"};
function simpleTime(text:string):string|undefined {
  const m=text.match(/^(up to\s+)?(\d+)\s+(minute|minutes|hour|hours|round|rounds|day|days|second|seconds)$/i);
  if(m)return `${m[1]?"até ":""}${m[2]} ${UNIT[m[3]!.toLowerCase()]}`;
}
export function formatSpellTime(text:string):string {
  return simpleTime(text)??({
    "1 action":"1 ação","1 bonus action":"1 ação bônus","1 reaction":"1 reação",instantaneous:"Instantânea","until dispelled":"Até ser dissipada","until dispelled or triggered":"Até ser dissipada ou ativada",special:"Especial",
    "concentration up to 10 minutes":"Até 10 minutos (concentração)",
    "bonus action, which you take immediately after hitting a target with a melee weapon or an unarmed strike":"Ação bônus após acertar com arma corpo a corpo ou ataque desarmado",
    "bonus action, which you take immediately after hitting a creature with a weapon":"Ação bônus após acertar uma criatura com arma",
    "bonus action, which you take immediately after hitting a creature with a melee weapon or an unarmed strike":"Ação bônus após acertar uma criatura com arma corpo a corpo ou ataque desarmado",
    "reaction, which you take when you see a creature within 60 feet of yourself casting a spell with verbal, somatic, or material components":"Reação ao ver uma criatura conjurar com componentes a até 18 m / 60 pés",
    "reaction, which you take when you or a creature you can see within 60 feet of you falls":"Reação quando você ou uma criatura que vê a até 18 m / 60 pés começa a cair",
    "reaction, which you take in response to taking damage from a creature that you can see within 60 feet of yourself":"Reação ao sofrer dano de uma criatura que vê a até 18 m / 60 pés",
    "reaction, which you take when you are hit by an attack roll or targeted by the magic missile spell":"Reação ao sofrer um acerto ou ser alvo de Mísseis Mágicos",
    "action (overgrowth) or 8 hours (enrichment)":"Ação (vegetação) ou 8 horas (fertilização)"
  } as Record<string,string>)[text.toLowerCase()]??text;
}
export function formatSpellArea(area:string):string {
  const m=area.match(/^(\d+)-foot(?:-(radius|long))?\s+(Sphere|Cube|Cone|Cylinder|Emanation|Line)$/i);
  if(!m)return area;
  const shape=({sphere:"Esfera",cube:"Cubo",cone:"Cone",cylinder:"Cilindro",emanation:"Emanação",line:"Linha"} as Record<string,string>)[m[3]!.toLowerCase()];
  return `${shape} · ${rangePt(Number(m[1]))}${m[2]==="radius"?" de raio":m[2]==="long"?" de comprimento":""}`;
}
export function formatSpellDamage(text:string):string {
  const kinds:Record<string,string>={acid:"ácido",bludgeoning:"contundente",cold:"frio",fire:"fogo",force:"energia",lightning:"elétrico",necrotic:"necrótico",piercing:"perfurante",poison:"veneno",psychic:"psíquico",radiant:"radiante",slashing:"cortante",thunder:"trovejante"};
  return text.replace(/\b(acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder)\b/gi,x=>kinds[x.toLowerCase()]!);
}

const UPCAST_PT:Record<string,string>={
  "acid-arrow":"O dano inicial e o posterior aumentam em 1d4 por nível de espaço acima de 2.",
  aid:"Cada alvo recebe +5 PV por nível de espaço acima de 2.",
  "animal-messenger":"A duração aumenta em 48 horas por nível de espaço acima de 2.",
  "animate-dead":"Controle ou anime dois mortos-vivos adicionais que venham de restos distintos, por nível acima de 3.",
  "animate-objects":"Cada nível acima de 5 aumenta o dano do ataque: +1d4 (Médio ou menor), +1d6 (Grande) ou +1d12 (Enorme). A ficha integral está na referência.",
  "arcane-hand":"Por nível acima de 5, aumenta 2d8 no dano do punho e 2d6 no dano da mão que agarra.",
  "bestow-curse":"Espaço 4: concentração até 10 min. Espaço 5–6: 8 h, sem concentração; 7–8: 24 h, sem concentração; 9: até dissipar.",
  "chain-lightning":"Um raio adicional pode saltar a outro alvo por nível acima de 6.",
  "chromatic-orb":"Aumenta 1d8 de dano por nível acima de 1. O número máximo de saltos é o nível do espaço usado; não pode repetir um alvo.",
  "confusion":"O raio da esfera aumenta em 1,5 m / 5 pés por nível acima de 4.",
  "conjure-celestial":"Cura e dano aumentam 1d12 por nível acima de 7.",
  "create-or-destroy-water":"Mais 10 galões de água ou +1,5 m / 5 pés no lado do cubo por nível acima de 1.",
  "create-undead":"Espaço 7: quatro carniçais. 8: cinco carniçais ou dois lívidos/espectros. 9: seis carniçais, três lívidos/espectros ou duas múmias. Consulte fichas na referência.",
  "creation":"Cada nível acima de 5 acrescenta 1,5 m / 5 pés ao lado do cubo.",
  "cure-wounds":"A cura aumenta em 2d8 por nível acima de 1.",
  "delayed-blast-fireball":"O dano básico aumenta 1d6 por nível acima de 7.",
  "dispel-magic":"Encerra automaticamente magias de nível igual ou menor que o espaço empregado.",
  "dominate-beast":"Concentração mais longa: espaço 5 até 10 min; 6 até 1 h; 7+ até 8 h.",
  "dominate-monster":"Espaço 9 permite concentração por até 8 horas.",
  "dominate-person":"Concentração: espaço 6 até 10 min; 7 até 1 h; 8+ até 8 h.",
  "enhance-ability":"Um alvo adicional por nível acima de 2; pode escolher atributos diferentes.",
  "etherealness":"Até três criaturas voluntárias por nível acima de 7, incluindo o conjurador; devem estar a até 3 m / 10 pés.",
  "false-life":"Mais 5 PV temporários por nível acima de 1.",
  "find-steed":"Use o nível do espaço empregado para calcular a ficha da montaria, incluindo PV, CA e dano; consulte a ficha integral.",
  "flame-strike":"O dano de fogo e o radiante aumentam em 1d6 cada por nível acima de 5.",
  "fog-cloud":"O raio aumenta em 6 m / 20 pés por nível acima de 1.",
  "geas":"Espaços 7–8: 365 dias. Espaço 9: dura até ser encerrada por uma das magias indicadas na regra.",
  "giant-insect":"Use o nível do espaço empregado na ficha da criatura, com PV, CA e número de ataques conforme a referência.",
  "globe-of-invulnerability":"A barreira bloqueia magias um nível mais alto por nível de espaço acima de 6.",
  "glyph-of-warding":"Dano da runa explosiva: +1d8 por nível acima de 3. O glifo de magia pode guardar magia até o nível do espaço empregado.",
  "hex":"Concentração: espaço 2 até 4 h; 3–4 até 8 h; 5+ até 24 h.",
  "hunters-mark":"Concentração: espaço 3–4 até 8 h; 5+ até 24 h.",
  "ice-knife":"O dano de frio aumenta em 1d6 por nível acima de 1.",
  "ice-storm":"O dano contundente aumenta 1d10 por nível acima de 4.",
  "magic-circle":"A duração aumenta em uma hora por nível acima de 3.",
  "magic-missile":"Um projétil adicional por nível acima de 1.",
  "magic-weapon":"O bônus aumenta para +2 com espaços 3–5, ou +3 com espaços 6+.",
  "major-image":"Com espaço 4+, dura até dissipar, sem concentração.",
  "mass-suggestion":"Espaço 7: 10 dias; 8: 30 dias; 9: 366 dias.",
  "modify-memory":"Altera lembranças de até 7 dias atrás no espaço 6, 30 dias no 7, 365 dias no 8 ou qualquer momento anterior no 9.",
  "planar-binding":"Espaço 6: 10 dias; 7: 30 dias; 8: 180 dias; 9: 366 dias.",
  "prayer-of-healing":"Cura adicional de 1d8 por nível acima de 2.",
  "private-sanctum":"O lado do cubo pode aumentar em 30 m / 100 pés por nível acima de 4.",
  "scorching-ray":"Um raio adicional por nível acima de 2.",
  "searing-smite":"Cada dano aumenta em 1d6 por nível acima de 1.",
  "spiritual-weapon":"O dano aumenta em 1d8 por nível acima de 2.",
  "summon-dragon":"Use o nível do espaço empregado na ficha do espírito dracônico para PV, CA, dano e número de ataques. Consulte a ficha integral.",
  "vitriolic-sphere":"O dano inicial aumenta em 2d4 por nível acima de 4.",
  "wall-of-ice":"Por nível acima de 6, +2d6 de dano na criação e +1d6 ao atravessar a lâmina de ar gélido.",
  "wall-of-thorns":"Ambos os tipos de dano aumentam em 1d8 por nível acima de 6.",
};
export function spellUpcastPt(spell:Pick<Spell,"source"|"upcast">):string|undefined {
  if (spell.source.kind === "supplement") return spell.upcast || undefined;
  if(spell.source.kind!=="srd"||spell.source.document!=="srd-2024")return;
  const mapped=UPCAST_PT[spell.source.recordKey];if(mapped)return mapped;
  const text=spell.upcast;
  let m=text.match(/^The (damage|healing) increases by (\d+(?:d\d+)?) for each spell slot level above (\d+)\.$/);
  if(m)return `A ${m[1]==="damage"?"rolagem de dano":"cura"} aumenta em ${m[2]} por nível de espaço acima de ${m[3]}.`;
  m=text.match(/^You can (?:target|affect) one additional (creature|Beast|Humanoid) for each spell slot level above (\d+)\.$/);
  if(m)return `Pode escolher mais ${m[1]==="Beast"?"uma Besta":m[1]==="Humanoid"?"um Humanoide":"uma criatura"} por nível de espaço acima de ${m[2]}.`;
  return text?"Há alterações ao usar espaços superiores. Confira a regra integral.":undefined;
}
