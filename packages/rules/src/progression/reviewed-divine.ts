/** Reviewed level gates and SRD grants for the remaining official divine/nature
 * and sorcerous subclasses. Newer versions supersede legacy versions by lineage.
 * Complex active effects remain explicitly delegated to the table. */
import type { ClassId } from "../../../protocol/src/index.ts";
import type { ReviewedBuilder, ReviewedSubclass } from "./reviewed-subclasses.ts";

const manual = "Aplicação manual: ";
const names: Readonly<Record<string,string>>={
  "elemental-weapon":"Arma Elemental", "grasping-vine":"Vinha Agarradora",
  "destructive-wave":"Onda Destrutiva", "aura-of-purity":"Aura de Pureza",
  "aura-of-vitality":"Aura de Vitalidade", "circle-of-power":"Círculo de Poder",
  "synaptic-static":"Estática Sináptica", "conjure-vermin":"Conjurar Vermes",
  "yolandes-regal-presence":"Presença Régia de Yolande", "armor-of-agathys":"Armadura de Agathys",
  "compelled-duel":"Duelo Compelido", "crown-of-madness":"Coroa da Loucura",
  "thunderous-smite":"Destruição Trovejante", "summon-elemental":"Invocar Elemental",
  "banishing-smite":"Destruição Banidora", "wrathful-smite":"Destruição Irada",
  "steel-wind-strike":"Golpe do Vento de Aço", "hunger-of-hadar":"Fome de Hadar",
};
const s = (...ids: string[]): readonly (readonly [string,string])[] => ids.map(id => [id, names[id]??id.replace(/-/g," ")] as const);
const X = "Xanathar's Guide to Everything";
const T = "Tasha's Cauldron of Everything";
const P = "Player's Handbook";
const FR = "Forgotten Realms - Heroes of Faerun";
const RV = "Ravenloft - The Horrors Within";
const SC = "Sword Coast Adventurer's Guide";
const DMG = "Dungeon Master's Guide";
type Stage = readonly [number,string,string,string];
type Table = Readonly<Record<number, readonly (readonly [string,string])[]>>;

export function registerDivineSubclasses(reviewed:ReviewedBuilder):Partial<Record<ClassId,readonly ReviewedSubclass[]>> {
  const legacy=(classId:ClassId,lineage:string,name:string,source:string,stages:readonly Stage[],table:Table={},note="")=>
    reviewed(classId,lineage,name,2014,`https://dnd5e.wikidot.com/${classId}:${lineage==="lunar"?"lunar-sorcery":lineage}`,stages,table,
      ["Compatibilidade com classe de 2024: benefícios dos níveis 1/2 passam ao nível 3.", classId==="cleric"?"Golpe Divino/Conjuração Potente legados não se acumulam com Golpes Abençoados da classe.":"",note].filter(Boolean).join(" "),source);
  const modern=(classId:ClassId,lineage:string,path:string,name:string,source:string,stages:readonly Stage[],table:Table={},note="")=>
    reviewed(classId,lineage,name,2024,`https://dnd2024.wikidot.com/${classId}:${path}`,stages,table,note,source);
  const cleric:ReviewedSubclass[]=[
    legacy("cleric","death","Domínio da Morte (Death)",DMG,[
      [3,"training","Treinamento marcial","Proficiência com armas marciais."],
      [3,"reaper","Ceifador",manual+"escolhe um truque de necromancia e pode atingir dois alvos próximos com ele."],
      [3,"touch","Toque da morte",manual+"Canalizar Divindade acrescenta dano necrótico após um acerto corpo a corpo."],
      [6,"inescapable","Destruição inevitável",manual+"dano necrótico de magias de clérigo e Canalizar Divindade ignora resistência."],
      [17,"improved-reaper","Ceifador aprimorado",manual+"certas magias de necromancia podem atingir dois alvos."],
    ],{3:s("false-life","ray-of-sickness","blindness-deafness","ray-of-enfeeblement"),5:s("animate-dead","vampiric-touch"),7:s("blight","death-ward"),9:s("antilife-shell","cloudkill")},"Opção vilanesca do Guia do Mestre; uso depende da autorização do mestre."),
    legacy("cleric","forge","Domínio da Forja (Forge)",X,[
      [3,"training","Ofício da forja","Treinamento em armaduras pesadas e ferramentas de ferreiro."],
      [3,"blessing","Bênção da forja",manual+"imbui uma arma ou armadura comum com bônus mágico após descanso longo."],
      [3,"artisan","Bênção do artesão",manual+"Canalizar Divindade transforma metal de valor equivalente em um objeto."],
      [6,"soul","Alma da forja","Resistência ao fogo e +1 à CA usando armadura pesada reconhecida na ficha."],
      [17,"saint","Santo da forja","Imunidade a fogo; resistência a golpes físicos não mágicos com armadura pesada permanece manual."],
    ],{3:s("identify","searing-smite","heat-metal","magic-weapon"),5:s("elemental-weapon","protection-from-energy"),7:s("fabricate","wall-of-fire"),9:s("animate-objects","creation")}),
    legacy("cleric","nature","Domínio da Natureza (Nature)",P,[
      [3,"acolyte","Acólito natural","Escolha guiada de uma perícia natural. Truque adicional de druida ainda manual."],
      [3,"armor","Treinamento pesado","Treinamento em armadura pesada."],
      [3,"charm","Encantar feras e plantas",manual+"Canalizar Divindade pode enfeitiçar animais e plantas."],
      [6,"dampen","Amortecer elementos",manual+"reação reduz uma ocorrência de dano elemental contra alguém."],
      [17,"master","Mestre da natureza",manual+"comanda as criaturas encantadas pela subclasse."],
    ],{3:s("animal-friendship","speak-with-animals","barkskin","spike-growth"),5:s("plant-growth","wind-wall"),7:s("dominate-beast","grasping-vine"),9:s("insect-plague","tree-stride")}),
    legacy("cleric","order","Domínio da Ordem (Order)",T,[
      [3,"training","Treinamento da ordem","Treinamento em armaduras pesadas e escolha guiada de Intimidação ou Persuasão."],
      [3,"voice","Voz de autoridade",manual+"aliado beneficiado por magia com espaço pode atacar usando reação."],
      [3,"demand","Exigência da ordem",manual+"Canalizar Divindade encanta e pode forçar o abandono de objetos."],
      [6,"law","Personificação da lei",manual+"acelera determinadas magias de encantamento para ação bônus, com usos limitados."],
      [17,"wrath","Ira da ordem",manual+"maldição ligada ao golpe divino acrescenta dano ao próximo ataque aliado."],
    ],{3:s("command","heroism","hold-person","zone-of-truth"),5:s("mass-healing-word","slow"),7:s("compulsion","locate-creature"),9:s("commune","dominate-person")},"Confirme a adaptação do poder de nível 17 aos Golpes Abençoados."),
    legacy("cleric","peace","Domínio da Paz (Peace)",T,[
      [3,"implement","Instrumento da paz","Escolha guiada de Intuição, Atuação ou Persuasão."],
      [3,"bond","Laço encorajador",manual+"vínculo temporário permite um d4 em testes selecionados na proximidade dos aliados vinculados."],
      [3,"balm","Bálsamo da paz",manual+"Canalizar Divindade permite deslocamento que cura aliados no caminho."],
      [6,"protective","Laço protetor",manual+"vinculado pode teleportar e receber dano em lugar de outro."],
      [17,"expansive","Laço expansivo",manual+"aumenta alcance dos vínculos e reduz dano transferido."],
    ],{3:s("heroism","sanctuary","aid","warding-bond"),5:s("beacon-of-hope","sending"),7:s("aura-of-purity","resilient-sphere"),9:s("greater-restoration","telepathic-bond")}),
    legacy("cleric","tempest","Domínio da Tempestade (Tempest)",P,[
      [3,"training","Treinamento da tempestade","Treinamento em armaduras pesadas e armas marciais."],
      [3,"wrath","Ira da tempestade",manual+"reação causa dano elétrico ou trovejante contra agressor próximo."],
      [3,"destructive","Ira destrutiva",manual+"Canalizar Divindade maximiza uma rolagem de dano elétrico/trovejante."],
      [6,"thunderbolt","Golpe trovejante",manual+"dano elétrico pode empurrar o alvo de porte adequado."],
      [17,"stormborn","Nascido das tempestades",manual+"voo quando não estiver no interior ou subterrâneo."],
    ],{3:s("fog-cloud","thunderwave","gust-of-wind","shatter"),5:s("call-lightning","sleet-storm"),7:s("control-water","ice-storm"),9:s("destructive-wave","insect-plague")}),
    legacy("cleric","twilight","Domínio do Crepúsculo (Twilight)",T,[
      [3,"training","Treinamento do crepúsculo","Treinamento em armaduras pesadas e armas marciais."],
      [3,"eyes","Olhos noturnos",manual+"visão no escuro de 300 pés, compartilhável temporariamente."],
      [3,"vigilance","Bênção vigilante",manual+"concede vantagem em uma próxima iniciativa."],
      [3,"sanctuary","Santuário do crepúsculo",manual+"Canalizar Divindade cria área que oferece PV temporários ou remove medo/encanto."],
      [6,"night","Passos noturnos",manual+"voo temporário sob penumbra ou escuridão."],
      [17,"shroud","Manto do crepúsculo",manual+"meia cobertura dentro do santuário."],
    ],{3:s("faerie-fire","sleep","moonbeam","see-invisibility"),5:s("aura-of-vitality","tiny-hut"),7:s("aura-of-life","greater-invisibility"),9:s("circle-of-power","mislead")}),
    modern("cleric","arcana","arcana-domain","Domínio Arcano (Arcana Domain)","Arcana Unleashed",[
      [3,"modify","Modificar magia",manual+"Canalizar Divindade fortalece o alvo ou dificulta a resistência a uma magia."],
      [3,"student","Estudante arcano",manual+"escolhe perícia e dois truques de mago."],
      [6,"dispelling","Recuperação dissipadora",manual+"após certas conjurações de cura, conjura Dissipar Magia gratuitamente."],
      [17,"mastery","Maestria mágica",manual+"escolhe quatro magias de mago, uma de cada círculo do 6º ao 9º."],
    ],{3:s("detect-magic","magic-missile","magic-weapon","arcanists-magic-aura"),5:s("counterspell","dispel-magic"),7:s("arcane-eye","secret-chest"),9:s("arcane-hand","teleportation-circle")}),
    modern("cleric","grave","grave-domain","Domínio da Sepultura (Grave Domain)",RV,[
      [3,"mortality","Círculo da mortalidade",manual+"cura máxima em alvos a zero PV, Estabilizar como ação bônus e dano extra contra alvos feridos."],
      [3,"path","Caminho para a sepultura",manual+"Canalizar Divindade impõe desvantagem em ataques e resistências; maldição pode ser consumida para dano adicional."],
      [6,"sentinel","Sentinela da morte",manual+"reação reduz dano em si ou aliado ensanguentado e cancela efeitos de crítico."],
      [17,"reaper","Ceifador divino",manual+"Canalizar Divindade concede segundo alvo em certas magias; morte de inimigo pode recuperar PV de aliados."],
    ],{3:s("detect-evil-and-good","false-life","gentle-repose","ray-of-enfeeblement","spare-the-dying"),5:s("revivify","vampiric-touch"),7:s("blight","death-ward"),9:s("dispel-evil-and-good","raise-dead")}),
    modern("cleric","knowledge","knowledge-domain","Domínio do Conhecimento (Knowledge Domain)",FR,[
      [3,"blessings","Bênçãos do conhecimento",manual+"escolhe ferramenta de artesão e duas perícias de conhecimento com especialização."],
      [3,"mind","Magia da mente",manual+"Canalizar Divindade conjura determinada magia de adivinhação de domínio sem espaço."],
      [6,"unfettered","Mente livre","Proficiência em resistência de Inteligência (ou outra se já treinada). Telepatia permanece manual."],
      [17,"foreknowledge","Presciência divina",manual+"vantagem temporária nos testes de d20."],
    ],{3:s("command","comprehend-languages","detect-magic","detect-thoughts","identify","mind-spike"),5:s("dispel-magic","nondetection","tongues"),7:s("arcane-eye","banishment","confusion"),9:s("legend-lore","scrying","synaptic-static")}),
  ];
  const druid:ReviewedSubclass[]=[
    legacy("druid","dreams","Círculo dos Sonhos (Dreams)",X,[
      [3,"balm","Bálsamo feérico",manual+"reserva de d6 por nível de druida para curar e conceder PV temporários."],
      [6,"hearth","Refúgio lunar",manual+"protege a área de descanso por magia feérica."],
      [10,"paths","Caminhos ocultos",manual+"teleporte de si ou aliado com reserva de usos."],
      [14,"walker","Viajante nos sonhos",manual+"após descanso curto pode conjurar uma magia específica de sonho, observação ou viagem."],
    ]),
    legacy("druid","shepherd","Círculo do Pastor (Shepherd)",X,[
      [3,"speech","Fala do pastor",manual+"idioma silvestre e comunicação com animais."],
      [3,"totem","Totem espiritual",manual+"invoca aura de urso, falcão ou unicórnio para apoiar aliados."],
      [6,"summoner","Invocador poderoso",manual+"feras e fadas invocadas têm PV extras e ataques aprimorados."],
      [10,"guardian","Espírito guardião",manual+"invocações próximas do totem podem recuperar PV."],
      [14,"faithful","Invocações fiéis",manual+"ao cair incapacitado ou a zero PV, pode chamar feras protetoras."],
    ],{},"Algumas invocações mudaram em 2024 e não têm blocos de criaturas compatíveis; mestre arbitra."),
    legacy("druid","spores","Círculo dos Esporos (Spores)",T,[
      [3,"halo","Halo de esporos",manual+"reação causa dano necrótico após resistência de Constituição; escala com o nível."],
      [3,"symbiotic","Entidade simbiótica",manual+"gasta Forma Selvagem para obter PV temporários e reforço de dano."],
      [6,"infestation","Infestação fúngica",manual+"anima temporariamente criatura recém-morta."],
      [10,"spreading","Esporos dispersos",manual+"projeta os esporos para uma área quando a simbiose estiver ativa."],
      [14,"fungal","Corpo fúngico",manual+"imune a cegueira, surdez, medo e envenenamento; críticos recebidos podem virar acertos normais."],
    ],{3:s("chill-touch","blindness-deafness","gentle-repose"),5:s("animate-dead","gaseous-form"),7:s("blight","confusion"),9:s("cloudkill","contagion")}),
    modern("druid","circle-of-vermin","circle-of-vermin","Círculo dos Vermes (Circle of Vermin)","D&D Beyond Drops - December 2026",[
      [3,"companions","Companheiros rastejantes",manual+"pode conjurar familiar em forma de enxame, com dano e terreno difícil."],
      [6,"strengthened","Enxame fortalecido",manual+"melhora defesa e dano do familiar; escalada depende da presença dele."],
      [10,"protectors","Protetores rastejantes",manual+"aura temporária permite corrida e desengajar, além de efeitos de infestação."],
      [14,"dominion","Domínio dos vermes",manual+"familiar pode derrubar alvos; resistência física depende da aura ativa."],
    ],{3:s("animal-friendship","animal-messenger","expeditious-retreat","pass-without-trace"),5:s("conjure-animals","fear"),7:s("conjure-vermin","phantasmal-killer"),9:s("insect-plague","yolandes-regal-presence")}),
  ];
  const paladin:ReviewedSubclass[]=[
    legacy("paladin","conquest","Juramento da Conquista (Conquest)",X,[
      [3,"presence","Presença conquistadora",manual+"Canalizar Divindade aterroriza criaturas próximas."],
      [3,"guided","Golpe guiado",manual+"Canalizar Divindade acrescenta bônus de ataque."],
      [7,"aura","Aura de conquista",manual+"imobiliza quem teme o paladino e causa dano psíquico."],
      [15,"rebuke","Repreensão desdenhosa",manual+"dano psíquico contra agressores quando não estiver incapacitado."],
      [20,"invincible","Conquistador invencível",manual+"transformação temporária melhora ataque, crítico e resistências."],
    ],{3:s("armor-of-agathys","command"),5:s("hold-person","spiritual-weapon"),9:s("bestow-curse","fear"),13:s("dominate-beast","stoneskin"),17:s("cloudkill","dominate-person")}),
    legacy("paladin","crown","Juramento da Coroa (Crown)",SC,[
      [3,"challenge","Desafio do campeão",manual+"Canalizar Divindade limita o afastamento de criaturas."],
      [3,"tide","Virar a maré",manual+"Canalizar Divindade cura aliados com PV abaixo da metade."],
      [7,"allegiance","Lealdade divina",manual+"reação recebe dano no lugar de aliado adjacente."],
      [15,"spirit","Espírito inflexível",manual+"vantagem contra paralisia e atordoamento."],
      [20,"champion","Campeão exaltado",manual+"durante transformação protege a si e aliados."],
    ],{3:s("command","compelled-duel"),5:s("warding-bond","zone-of-truth"),9:s("aura-of-vitality","spirit-guardians"),13:s("banishment","guardian-of-faith"),17:s("circle-of-power","geas")}),
    legacy("paladin","oathbreaker","Quebrador de Juramento (Oathbreaker)",DMG,[
      [3,"control","Controle de mortos-vivos",manual+"Canalizar Divindade permite submeter certos mortos-vivos."],
      [3,"dreadful","Aspecto aterrador",manual+"Canalizar Divindade amedronta criaturas próximas."],
      [7,"hate","Aura de ódio",manual+"reforça ataques corpo a corpo de certos mortos-vivos e corruptores próximos e do paladino."],
      [15,"resistance","Resistência sobrenatural",manual+"resiste a dano contundente, perfurante e cortante de armas não mágicas."],
      [20,"dread","Senhor do pavor",manual+"cria aura sombria temporária que pune inimigos amedrontados."],
    ],{3:s("hellish-rebuke","inflict-wounds"),5:s("crown-of-madness","darkness"),9:s("animate-dead","bestow-curse"),13:s("blight","confusion"),17:s("contagion","dominate-person")},"Opção vilanesca do Guia do Mestre; uso depende da autorização do mestre."),
    legacy("paladin","redemption","Juramento da Redenção (Redemption)",X,[
      [3,"emissary","Emissário da paz",manual+"Canalizar Divindade aprimora Persuasão por período limitado."],
      [3,"rebuke","Repreender violência",manual+"Canalizar Divindade devolve dano radiante ao agressor."],
      [7,"guardian","Aura do guardião",manual+"reação absorve o dano de um aliado na aura."],
      [15,"protective","Espírito protetor",manual+"cura ao final do turno abaixo da metade dos PV e em condição adequada."],
      [20,"emissary-redemption","Emissário da redenção",manual+"resistência e reflexo de dano, perdidos individualmente ao atacar ou lesar uma criatura."],
    ],{3:s("sanctuary","sleep"),5:s("calm-emotions","hold-person"),9:s("counterspell","hypnotic-pattern"),13:s("resilient-sphere","stoneskin"),17:s("hold-monster","wall-of-force")}),
    legacy("paladin","watchers","Juramento dos Vigilantes (Watchers)",T,[
      [3,"will","Vontade vigilante",manual+"Canalizar Divindade concede vantagem temporária nas resistências mentais."],
      [3,"abjure","Abjuração extraplanar",manual+"Canalizar Divindade repele criaturas extraplanares."],
      [7,"sentinel","Aura da sentinela",manual+"bônus de proficiência nas iniciativas do paladino e aliados escolhidos na aura."],
      [15,"rebuke","Repreensão vigilante",manual+"reação causa dano de força quando aliado resiste a efeito mental."],
      [20,"bulwark","Baluarte mortal",manual+"forma temporária aprimora percepção, ataques extraplanares e banimento."],
    ],{3:s("alarm","detect-magic"),5:s("moonbeam","see-invisibility"),9:s("counterspell","nondetection"),13:s("aura-of-purity","banishment"),17:s("hold-monster","scrying")}),
    modern("paladin","oath-of-the-noble-genies","oath-of-the-noble-genies","Juramento dos Gênios Nobres (Oath of the Noble Genies)",FR,[
      [3,"smite","Destruição elemental",manual+"Canalizar Divindade adiciona efeito elemental após Destruição Divina."],
      [3,"splendor","Esplendor dos gênios","CA sem armadura usa Destreza e Carisma, inclusive com escudo. Escolha de perícia ainda manual."],
      [7,"shielding","Aura de escudo elemental",manual+"escolhe resistência elemental para a Aura de Proteção, alterável por turno."],
      [15,"rebuke","Repreensão elemental",manual+"reação reduz dano recebido e pode ferir o agressor."],
      [20,"scion","Herdeiro nobre",manual+"voo e intervenção em testes falhos durante forma temporária."],
    ],{3:s("chromatic-orb","elementalism","thunderous-smite"),5:s("mirror-image","phantasmal-force"),9:s("fly","gaseous-form"),13:s("conjure-minor-elementals","summon-elemental"),17:s("banishing-smite","contact-other-plane")}),
  ];
  const ranger:ReviewedSubclass[]=[
    modern("ranger","beast-master","beast-master","Mestre das Feras (Beast Master)",P,[
      [3,"companion","Companheiro primitivo",manual+"escolhe companheiro da terra, do ar ou da água e comanda suas ações."],
      [7,"training","Treinamento excepcional",manual+"melhora opções de ação do companheiro e dano de força."],
      [11,"fury","Fúria bestial",manual+"companheiro recebe ataque extra e interage com Marca do Caçador."],
      [15,"share","Compartilhar magias",manual+"certas magias pessoais também podem afetar o companheiro."],
    ]),
    legacy("ranger","drakewarden","Guardião dos Dracos (Drakewarden)","Fizban's Treasury of Dragons",[
      [3,"gift","Dádiva dracônica",manual+"idioma dracônico ou outro permitido."],
      [3,"companion","Companheiro draco",manual+"invoca draco com essência elemental escolhida e ações próprias."],
      [7,"bond","Vínculo das presas e escamas",manual+"reforça draco, montaria e resistência da essência enquanto invocado."],
      [11,"breath","Sopro do draco",manual+"sopro em cone de dano elemental; usos e espaços conforme a regra."],
      [15,"perfected","Vínculo perfeito",manual+"draco maior, montaria voadora e defesa reativa."],
    ],{3:s("thaumaturgy")}),
    legacy("ranger","horizon-walker","Andarilho do Horizonte (Horizon Walker)",X,[
      [3,"portal","Detectar portal",manual+"detecta portal planar, com recuperação por descanso."],
      [3,"warrior","Guerreiro planar",manual+"marca alvo, altera dano de arma para força e adiciona dado."],
      [7,"ethereal","Passo etéreo",manual+"entrada breve no plano etéreo."],
      [11,"distant","Golpe distante",manual+"teleporte entre ataques e ataque adicional contra alvo distinto."],
      [15,"defense","Defesa espectral",manual+"reação resiste ao dano de um ataque."],
    ],{3:s("protection-from-evil-and-good"),5:s("misty-step"),9:s("haste"),13:s("banishment"),17:s("teleportation-circle")}),
    legacy("ranger","monster-slayer","Matador de Monstros (Monster Slayer)",X,[
      [3,"sense","Sentido do caçador",manual+"identifica defesas e vulnerabilidades de criatura."],
      [3,"prey","Presa do matador",manual+"escolhe presa para receber dano adicional uma vez por turno."],
      [7,"defense","Defesa sobrenatural",manual+"dado extra ao resistir à presa marcada."],
      [11,"nemesis","Nêmesis do usuário de magia",manual+"reação pode impedir conjuração ou teleporte."],
      [15,"counter","Contra-ataque do matador",manual+"reação ataca presa e, se acertar, garante resistência bem-sucedida."],
    ],{3:s("protection-from-evil-and-good"),5:s("zone-of-truth"),9:s("magic-circle"),13:s("banishment"),17:s("hold-monster")}),
    legacy("ranger","swarmkeeper","Guardião do Enxame (Swarmkeeper)",T,[
      [3,"gathered","Enxame reunido",manual+"após acertar, escolhe dano extra ou deslocamento de alvo ou personagem."],
      [7,"tide","Maré rastejante",manual+"voo breve com usos limitados."],
      [11,"mighty","Enxame poderoso",manual+"aprimora dano, movimento e proteção do enxame."],
      [15,"dispersal","Dispersão do enxame",manual+"reação reduz dano e permite teleporte."],
    ],{3:s("faerie-fire","mage-hand"),5:s("web"),9:s("gaseous-form"),13:s("arcane-eye"),17:s("insect-plague")}),
    modern("ranger","winter-walker","winter-walker","Andarilho do Inverno (Winter Walker)",FR,[
      [3,"frigid","Explorador gélido","Resistência ao frio. Ignorar resistência adversária e dano polar adicional dependem do ataque."],
      [3,"rime","Geada do caçador",manual+"Marca do Caçador concede PV temporários e impede Desengajar da presa."],
      [7,"fortifying","Alma fortalecedora",manual+"cura escolhidos e concede proteção temporária contra medo."],
      [11,"retribution","Retaliação congelante",manual+"reação pode atordoar agressor."],
      [15,"haunt","Assombração congelada",manual+"forma associada à marca oferece imunidades e dano de frio em área."],
    ],{3:s("ice-knife"),5:s("hold-person"),9:s("remove-curse"),13:s("ice-storm"),17:s("cone-of-cold")}),
    modern("ranger","hollow-warden","hollow-warden","Guardião do Vazio (Hollow Warden)",RV,[
      [3,"wrath","Ira da natureza",manual+"gasta Inimigo Favorecido para transformação com defesa, reação e medo em área."],
      [7,"hunger","Poder faminto",manual+"amplia benefícios da transformação."],
      [11,"rot","Putrefação e violência",manual+"reforça a forma sobrenatural e capacidade ofensiva."],
      [15,"ancient","Poder ancestral",manual+"dano adicional contra amedrontados, sobrevivência na forma e imunidade à exaustão."],
    ],{3:s("wrathful-smite"),5:s("alter-self"),9:s("phantom-steed"),13:s("dominate-beast"),17:s("steel-wind-strike")}),
  ];
  const sorcerer:ReviewedSubclass[]=[
    legacy("sorcerer","divine-soul","Alma Divina (Divine Soul)",X,[
      [3,"magic","Magia divina",manual+"amplia as escolhas para a lista de clérigo e concede magia extra de afinidade selecionada."],
      [3,"favored","Favorecido pelos deuses",manual+"pode somar 2d4 a um ataque ou resistência falhos; recupera por descanso."],
      [6,"healing","Cura potencializada",manual+"gasta ponto de feitiçaria para repetir dados de cura de magia."],
      [14,"angelic","Forma angelical",manual+"manifesta asas e voo."],
      [18,"recovery","Recuperação sobrenatural",manual+"cura grande parcela dos PV quando estiver abaixo da metade, com uso limitado."],
    ],{},"Acessar as duas listas e selecionar a magia de afinidade exige escolha de classe adicional, ainda manual."),
    legacy("sorcerer","lunar","Feitiçaria Lunar (Lunar Sorcery)","Dragonlance: Shadow of the Dragon Queen",[
      [3,"embodiment","Encarnação lunar",manual+"escolhe fase após descanso; as três listas de magias extras permanecem disponíveis, mas a conjuração gratuita depende da fase."],
      [3,"moonfire","Fogo da lua",manual+"Chama Sagrada pode atingir dois alvos próximos."],
      [6,"boons","Dádivas lunares",manual+"escolas ligadas à fase reduzem custo de metamagia com usos limitados."],
      [6,"waxing","Crescente e minguante",manual+"gasta ponto para mudar fase e amplia usos gratuitos por fase."],
      [14,"empowerment","Poder lunar",manual+"benefícios defensivos ou de percepção conforme fase."],
      [18,"phenomenon","Fenômeno lunar",manual+"ativa efeito potente conforme fase, com usos e custos."],
    ],{3:s("sacred-flame","shield","ray-of-sickness","color-spray","lesser-restoration","blindness-deafness","alter-self"),5:s("dispel-magic","vampiric-touch","phantom-steed"),7:s("death-ward","confusion","hallucinatory-terrain"),9:s("telepathic-bond","hold-monster","mislead")}),
    legacy("sorcerer","storm-sorcery","Feitiçaria da Tempestade (Storm Sorcery)",X,[
      [3,"speaker","Falante do vento",manual+"aprende Primordial."],
      [3,"tempestuous","Magia tempestuosa",manual+"voo breve antes/depois de conjuração de círculo."],
      [6,"heart","Coração da tempestade","Resistência a dano elétrico e trovejante; explosão elemental na conjuração depende do contexto."],
      [6,"guide","Guia das tempestades",manual+"controla discretamente chuva e vento."],
      [14,"fury","Fúria da tempestade",manual+"reação causa dano elétrico e empurra atacante corpo a corpo."],
      [18,"soul","Alma do vento","Imunidade a dano elétrico e trovejante; voo e compartilhamento dependem do controle de movimento."],
    ]),
    modern("sorcerer","shadow","shadow-sorcery","Feitiçaria das Sombras (Shadow Sorcery)",RV,[
      [3,"power","Poder das sombras",manual+"visão no escuro e às cegas, visão pela própria Escuridão e resistência de Carisma para evitar cair a zero PV."],
      [6,"beasts","Feras de mau agouro",manual+"invoca fera sombria gastando pontos; inimigos próximos têm desvantagem em resistências contra suas magias."],
      [14,"walk","Passo sombrio",manual+"teleporte entre áreas de iluminação adequada."],
      [18,"umbral","Forma umbral",manual+"transformação com resistências, movimento especial e duração limitada."],
    ],{3:s("bane","darkness","inflict-wounds","pass-without-trace"),5:s("hunger-of-hadar","nondetection"),7:s("greater-invisibility","phantasmal-killer"),9:s("contagion","creation")}),
    modern("sorcerer","spellfire-sorcery","spellfire-sorcery","Feitiçaria do Fogo Arcano (Spellfire Sorcery)",FR,[
      [3,"burst","Explosão de fogo arcano",manual+"gasto elegível de pontos gera PV temporários ou dano radiante/fogo."],
      [6,"absorb","Absorver magias",manual+"Contramágica bem-sucedida pode recuperar pontos de feitiçaria."],
      [14,"honed","Fogo arcano refinado",manual+"melhora dano e PV temporários da explosão."],
      [18,"crown","Coroa de fogo arcano",manual+"Feitiçaria Inata aprimorada permite voo, redução de dano e melhores resistências."],
    ],{3:s("cure-wounds","guiding-bolt","lesser-restoration","scorching-ray"),5:s("aura-of-vitality","dispel-magic"),6:s("counterspell"),7:s("fire-shield","wall-of-fire"),9:s("greater-restoration","flame-strike")}),
    modern("sorcerer","wild-magic","wild-magic-sorcery","Feitiçaria da Magia Selvagem (Wild Magic Sorcery)",P,[
      [3,"surge","Surto de magia selvagem",manual+"certas conjurações provocam teste e resultado aleatório de magia instável."],
      [3,"tides","Marés do caos",manual+"obtém vantagem em teste e recarrega conforme as condições da subclasse."],
      [6,"bend","Distorcer a sorte",manual+"gasta pontos e reação para ajustar teste de outra criatura."],
      [14,"controlled","Caos controlado",manual+"escolhe entre dois resultados rolados no surto."],
      [18,"tamed","Surto domado",manual+"seleciona determinado efeito do surto com uso limitado."],
    ]),
  ];
  return {cleric,druid,paladin,ranger,sorcerer};
}
