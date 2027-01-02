/** Partner content and optional setting supplements: descriptive level milestones
 * only. No replacement class features, spell grants, proficiencies or combat
 * modifiers are injected by this registration.
 */
import type { ClassId } from "../../../protocol/src/index.ts";
import type { ReviewedBuilder, ReviewedSubclass } from "./reviewed-subclasses.ts";

const manual = "Aplicação manual: ";
const wowSource = "D&D: World of Warcraft · parceria (2026, regras 2024)";
const wowNote = "Conteúdo de parceiro, não do livro básico. Os recursos, escolhas e modificadores especiais ainda dependem da mesa.";
const wiki = (page: string) => `https://dnd2024.wikidot.com/${page}`;
const amonkhet = "https://media.wizards.com/2017/downloads/magic/plane-shift_amonkhet.pdf";
const kaladesh = "https://media.wizards.com/2017/downloads/magic/Plane-Shift_Kaladesh.pdf";
const psNote = "Suplemento experimental de cenário publicado em 2017 para as regras de 2014; exige aprovação do mestre. Características iniciais são apresentadas no nível 3 da classe de 2024. Não acumule os antigos benefícios de dano de clérigo com os Golpes Abençoados de 2024.";
const psSource = "Plane Shift: Amonkhet (2017) · suplemento experimental legado";

/**
 * Seven partner subclasses whose base class progression is compatible.
 * The omitted Ebon Blade and Demon Hunter require base-class changes before
 * subclass selection and must remain reference-only until supported.
 */
export function registerSpecialSubclasses(reviewed: ReviewedBuilder): Partial<Record<ClassId, readonly ReviewedSubclass[]>> {
  return {
    barbarian: [
      reviewed("barbarian", "path-of-the-elements", "Caminho dos Elementos (Path of the Elements)", 2024, wiki("barbarian:path-of-the-elements"), [
        [3,"raging-elements","Fúria dos elementos",manual+"escolha efeitos elementais durante a Fúria."],
        [6,"echo-elements","Eco elemental",manual+"recebe Elementalismo e acesso especial a Luz do Dia, Caminhar sobre as Águas e Muralha de Vento por meio da Fúria."],
        [10,"primordial-bond","Vínculo primordial",manual+"resistência a frio, fogo e elétrico enquanto a Fúria está ativa."],
        [14,"overload","Sobrecarga elemental",manual+"amplia os efeitos elementais escolhidos na Fúria."],
      ], {}, wowNote, wowSource),
      reviewed("barbarian", "path-of-the-spiritual-guardian", "Caminho do Guardião Espiritual (Path of the Spiritual Guardian)", 2024, wiki("barbarian:path-of-the-spiritual-guardian"), [
        [3,"spiritual-protectors","Protetores espirituais",manual+"efeitos protetores ou ofensivos dos espíritos em ataques durante a Fúria."],
        [6,"spirit-shield","Escudo dos espíritos",manual+"reação para mitigar dano sofrido por outra criatura próxima."],
        [10,"consult-spirits","Consulta aos espíritos",manual+"permite uma conjuração especial de Augúrio ou Clarividência, recuperada após descanso curto ou longo."],
        [14,"spirits-fury","Fúria espiritual",manual+"ataque adicional condicionado a uma rolagem natural de 18–20; não altera a margem de crítico."],
      ], {}, wowNote, wowSource),
    ],
    cleric: [
      reviewed("cleric", "discipline-domain", "Domínio da Disciplina (Discipline Domain)", 2024, wiki("cleric:discipline-domain"), [
        [3,"domain-spells","Magias da disciplina",manual+"consulte a lista especial de magias preparadas conforme o nível de clérigo."],
        [3,"holy-bolt","Projétil sagrado",manual+"Canalizar Divindade permite ferir e curar com um mesmo efeito."],
        [3,"atonement","Expiação",manual+"alternar magias de cura e dano pode curar os alvos marcados pela característica."],
        [6,"luminous-barrier","Barreira luminosa",manual+"Canalizar Divindade protege aliados com PV temporários e benefícios defensivos condicionais."],
        [17,"ultimate-penitence","Penitência suprema",manual+"amplia o projétil sagrado, incluindo teleporte e projéteis adicionais mediante espaços de magia."],
      ], {}, wowNote, wowSource),
      reviewed("cleric", "shadow-domain", "Domínio das Sombras (Shadow Domain)", 2024, wiki("cleric:shadow-domain"), [
        [3,"domain-spells","Magias das sombras",manual+"consulte a lista especial de magias preparadas conforme o nível de clérigo."],
        [3,"shadowform","Forma sombria",manual+"Canalizar Divindade concede benefícios de ocultação e dano sob condições específicas."],
        [3,"devouring-plague","Praga devoradora",manual+"após certas falhas em resistência, causa dano adicional e cura o clérigo; usos limitados."],
        [6,"dispersion","Dispersão",manual+"reação defensiva com resistência, voo temporário e restrições de ações."],
        [17,"vampiric-embrace","Abraço vampírico",manual+"converte dano adicional de determinadas magias sombrias em cura."],
      ], {}, wowNote, wowSource),
    ],
    monk: [
      reviewed("monk", "mystic-brews", "Guerreiro das Bebidas Místicas (Warrior of Mystic Brews)", 2024, wiki("monk:warrior-of-mystic-brews"), [
        [3,"bonus-proficiencies","Proficiências adicionais",manual+"Atuação ou outra perícia disponível do monge, além de utensílios de cervejeiro."],
        [3,"drunken-technique","Técnica cambaleante",manual+"usar Foco em Defesa Paciente concede movimento e ataque desarmado adicionais no turno."],
        [6,"tipsy-sway","Esquiva cambaleante",manual+"facilita levantar-se e permite redirecionar um ataque corpo a corpo a outra criatura."],
        [6,"mystic-brew","Bebida mística",manual+"cria uma bebida após descanso com utensílios de cervejeiro, com opções ofensivas, defensivas ou de cura."],
        [11,"wizened-brewer","Cervejeiro experiente",manual+"adiciona opções de bebidas ligadas a reações, Inspiração Heroica e Defesa Paciente."],
        [17,"master-brewer","Mestre cervejeiro",manual+"combina dois efeitos diferentes numa bebida."],
        [17,"intoxicated-frenzy","Frenesi cambaleante",manual+"Defesa Paciente pode ser seguida de movimento e ataques desarmados contra criaturas distintas, com chance de derrubá-las."],
      ], {}, wowNote, wowSource),
    ],
    paladin: [
      reviewed("paladin", "oath-of-the-holy", "Juramento do Sagrado (Oath of the Holy)", 2024, wiki("paladin:oath-of-the-holy"), [
        [3,"oath-spells","Magias do juramento",manual+"consulte as magias sempre preparadas conforme o nível de paladino."],
        [3,"beacon-of-light","Farol luminoso",manual+"Canalizar Divindade cria um vínculo de cura com um aliado."],
        [7,"lightbringer-aura","Aura luminosa",manual+"aumenta cura para criaturas protegidas pela aura em condições de ferimento grave."],
        [15,"infusion-of-light","Infusão luminosa",manual+"dano radiante pode recuperar parte da reserva de Cura pelas Mãos."],
        [20,"holy-deliverance","Libertação sagrada",manual+"amplia a aura, sua luz e seus efeitos de cura sobre aliados feridos."],
      ], {}, wowNote, wowSource),
    ],
    rogue: [
      reviewed("rogue", "swashbuckler", "Espadachim (Swashbuckler)", 2024, wiki("rogue:swashbuckler"), [
        [3,"fancy-footwork","Passos habilidosos",manual+"um alvo atacado corpo a corpo não pode fazer ataque de oportunidade contra você nesse turno."],
        [3,"rakish-audacity","Ousadia",manual+"bônus opcional de Carisma na iniciativa e condição alternativa de Ataque Furtivo ao duelar sem interferência."],
        [9,"panache","Audácia",manual+"novas opções de Golpe Ardiloso para desafiar ou influenciar o alvo."],
        [13,"dashing-strikes","Golpes audaciosos",manual+"novas opções de Golpe Ardiloso para auxiliar um aliado ou reforçar a defesa."],
        [17,"master-duelist","Mestre duelista",manual+"após Ataque Furtivo nas condições de duelo, pode desferir um ataque adicional."],
      ], {}, wowNote+" Revisão de 2026 substitui a versão anterior da mesma linhagem; o ID permanece estável.", wowSource),
    ],
  };
}

/** Deliberately separate registration: these are reference candidates, not
 * default playable choices. Integrate only behind explicit GM authorization.
 * The 2014 cleric level-8 features are mentioned as legacy-only, not granted
 * as additional benefits above the 2024 Blessed Strikes class feature.
 */
export function registerPlaneShiftCandidates(reviewed: ReviewedBuilder): Partial<Record<ClassId, readonly ReviewedSubclass[]>> {
  return {
    cleric: [
      reviewed("cleric","ambition","Domínio da Ambição (Ambition)",2014,amonkhet,[
        [3,"domain-spells","Magias da ambição",manual+"lista especial por nível na fonte de cenário."],
        [3,"warding-flare","Clarão defensivo",manual+"reação para impor desvantagem ao ataque contra o clérigo, com usos limitados."],
        [3,"invoke-duplicity","Invocar duplicidade",manual+"Canalizar Divindade cria uma cópia ilusória que distrai e permite conjurar de sua posição."],
        [6,"cloak-shadows","Manto de sombras",manual+"Canalizar Divindade permite invisibilidade breve."],
        [17,"improved-duplicity","Duplicidade aprimorada",manual+"permite criar e mover múltiplas duplicatas."],
      ],{},psNote+" A versão legada do nível 8 soma Sabedoria ao dano dos truques; não é concedida aqui em duplicidade.",psSource),
      reviewed("cleric","solidarity","Domínio da Solidariedade (Solidarity)",2014,amonkhet,[
        [3,"domain-spells","Magias da solidariedade",manual+"lista especial por nível na fonte de cenário."],
        [3,"bonus-proficiency","Proficiência adicional",manual+"treinamento em armadura pesada."],
        [3,"solidarity-action","Ação solidária",manual+"ajudar um aliado a atacar permite um ataque próprio como ação bônus, com usos limitados."],
        [3,"preserve-life","Preservar a vida",manual+"Canalizar Divindade distribui cura entre criaturas gravemente feridas até a metade de seus PV máximos."],
        [6,"oketras-blessing","Bênção de Oketra",manual+"Canalizar Divindade aumenta um ataque próximo em +10 mediante reação e antes da confirmação do resultado."],
        [17,"supreme-healing","Cura suprema",manual+"maximiza os dados de cura de suas magias."],
      ],{},psNote+" O Golpe Divino legado do nível 8 não é concedido em duplicidade.",psSource),
      reviewed("cleric","strength","Domínio da Força (Strength)",2014,amonkhet,[
        [3,"domain-spells","Magias da força",manual+"lista especial por nível na fonte de cenário."],
        [3,"bonus-proficiency","Proficiência adicional",manual+"treinamento em armadura pesada."],
        [3,"acolyte","Acólito da força",manual+"escolha de um truque de druida e uma perícia dentre as opções da fonte."],
        [3,"feat-strength","Proeza de força",manual+"Canalizar Divindade concede +10 a uma rolagem do próprio clérigo baseada em Força."],
        [6,"rhonas-blessing","Bênção de Rhonas",manual+"Canalizar Divindade e reação concedem +10 a uma rolagem próxima baseada em Força."],
        [17,"avatar-battle","Avatar de batalha",manual+"resiste a dano físico de ataques não mágicos."],
      ],{},psNote+" O Golpe Divino legado do nível 8 não é concedido em duplicidade.",psSource),
      reviewed("cleric","zeal","Domínio do Zelo (Zeal)",2014,amonkhet,[
        [3,"domain-spells","Magias do zelo",manual+"lista especial por nível na fonte de cenário; Escudo de Fogo é restrito à variante quente."],
        [3,"bonus-proficiencies","Proficiências adicionais",manual+"armaduras pesadas e armas marciais."],
        [3,"priest-zeal","Sacerdote zeloso",manual+"ataque adicional com arma usando ação bônus após a ação Atacar, com usos limitados."],
        [3,"consuming-fervor","Fervor abrasador",manual+"Canalizar Divindade maximiza dados de dano de fogo ou trovão."],
        [6,"resounding-strike","Golpe ressonante",manual+"dano trovejante pode empurrar uma criatura Grande ou menor."],
        [17,"blaze-glory","Chama gloriosa",manual+"quando cai a 0 PV por ataque de inimigo visível, permite reação ofensiva final antes da queda."],
      ],{},psNote+" O Golpe Divino legado do nível 8 não é concedido em duplicidade.",psSource),
    ],
    sorcerer: [
      reviewed("sorcerer","pyromancy","Piromancia (Pyromancy)",2014,kaladesh,[
        [3,"heart-fire","Coração de fogo",manual+"ao iniciar uma magia de fogo de nível 1 ou superior, provoca dano de fogo em alvos próximos escolhidos."],
        [6,"fire-veins","Fogo nas veias",manual+"resistência a fogo e magias próprias ignoram resistência ao fogo."],
        [14,"pyromancer-fury","Fúria do piromante",manual+"reação para ferir com fogo o agressor que acertou um ataque corpo a corpo."],
        [18,"fiery-soul","Alma flamejante",manual+"imunidade a fogo; efeitos próprios de fogo ignoram resistência e tratam imunidade como resistência."],
      ],{},"Suplemento experimental de cenário publicado em 2017 para as regras de 2014; exige aprovação do mestre. Característica inicial apresentada no nível 3 da classe de 2024.","Plane Shift: Kaladesh (2017) · suplemento experimental legado"),
    ],
  };
}
