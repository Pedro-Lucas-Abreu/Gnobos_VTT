/** Portuguese names and summaries for species and backgrounds, written for this project from the SRD 5.2.1 (CC BY 4.0). */
type Text = readonly [name: string, summary: string];

export const SPECIES_TEXT: Readonly<Record<string, Text>> = {
  dragonborn: ["Draconato", "Sopro elemental, resistência ao seu elemento e, no nível 5, asas."],
  dwarf: ["Anão", "Mais PV a cada nível, resistência a veneno e visão no escuro longa."],
  elf: ["Elfo", "Uma perícia de sentidos aguçados, magia de linhagem e descanso em transe."],
  gnome: ["Gnomo", "Vantagem contra efeitos mentais e um pouco de magia."],
  goliath: ["Golias", "Mais rápido e forte, com um dom dos gigantes."],
  halfling: ["Halfling", "Sorte: role de novo os resultados 1. Corajoso e difícil de ver."],
  human: ["Humano", "Uma perícia e um talento de origem a mais. Boa primeira escolha."],
  orc: ["Orc", "Corrida em ação bônus e fôlego para ficar de pé com 1 PV."],
  tiefling: ["Tiefling", "Resistência e magias de uma herança infernal."],
};
export const LINEAGE_TEXT: Readonly<Record<string, Text>> = {
  "draconic-ancestor-black": ["Dragão negro", "Sopro e resistência: ácido."], "draconic-ancestor-blue": ["Dragão azul", "Sopro e resistência: elétrico."],
  "draconic-ancestor-brass": ["Dragão de latão", "Sopro e resistência: fogo."], "draconic-ancestor-bronze": ["Dragão de bronze", "Sopro e resistência: elétrico."],
  "draconic-ancestor-copper": ["Dragão de cobre", "Sopro e resistência: ácido."], "draconic-ancestor-gold": ["Dragão de ouro", "Sopro e resistência: fogo."],
  "draconic-ancestor-green": ["Dragão verde", "Sopro e resistência: veneno."], "draconic-ancestor-red": ["Dragão vermelho", "Sopro e resistência: fogo."],
  "draconic-ancestor-silver": ["Dragão de prata", "Sopro e resistência: frio."], "draconic-ancestor-white": ["Dragão branco", "Sopro e resistência: frio."],
  "elven-lineage-drow": ["Drow", "Visão no escuro de 36 m e Dancing Lights; depois, Faerie Fire e Darkness."],
  "elven-lineage-high-elf": ["Alto elfo", "Prestidigitation, que pode ser trocado; depois, Detect Magic e Misty Step."],
  "elven-lineage-wood-elf": ["Elfo da floresta", "Deslocamento maior e Druidcraft; depois, Longstrider e Pass without Trace."],
  "gnomish-lineage-forest-gnome": ["Gnomo da floresta", "Minor Illusion e Speak with Animals."],
  "gnomish-lineage-rock-gnome": ["Gnomo das rochas", "Mending, Prestidigitation e pequenos engenhos mecânicos."],
  "giant-ancestry-clouds-jaunt": ["Salto da Nuvem", "Teleporte até 9 m com ação bônus."],
  "giant-ancestry-fires-burn": ["Queimadura do Fogo", "+1d10 de fogo ao acertar."],
  "giant-ancestry-frosts-chill": ["Frio do Gelo", "+1d6 de frio ao acertar, e o alvo fica mais lento."],
  "giant-ancestry-hills-tumble": ["Tombo da Colina", "Derrube quem você acertar, até o tamanho Grande."],
  "giant-ancestry-stones-endurance": ["Resistência da Pedra", "Com a reação, reduza o dano em 1d12 + Constituição."],
  "giant-ancestry-storms-thunder": ["Trovão da Tempestade", "Com a reação, 1d8 de trovão em quem feriu você."],
  "fiendish-legacy-abyssal": ["Abissal", "Resistência a veneno e Poison Spray; depois, Ray of Sickness e Hold Person."],
  "fiendish-legacy-chthonic": ["Ctônico", "Resistência necrótica e Chill Touch; depois, False Life e Ray of Enfeeblement."],
  "fiendish-legacy-infernal": ["Infernal", "Resistência a fogo e Fire Bolt; depois, Hellish Rebuke e Darkness."],
};
/** How each species calls its lineage. */
export const LINEAGE_TITLE: Readonly<Record<string, string>> = { dragonborn: "Ancestral dracônico", elf: "Linhagem élfica", gnome: "Linhagem gnômica", goliath: "Ancestralidade gigante", tiefling: "Herança infernal" };
export const SIZE_NAMES: Readonly<Record<string, string>> = { Small: "Pequeno", Medium: "Médio" };
export const BACKGROUND_NAMES: Readonly<Record<string, string>> = { acolyte: "Acólito", criminal: "Criminoso", sage: "Sábio", soldier: "Soldado" };

/** By trait id; lineage traits are already told by their lineage above. */
export const TRAIT_TEXT: Readonly<Record<string, Text>> = {
  "darkvision-60": ["Visão no Escuro", "Enxergue no escuro até 18 m."], "darkvision-120": ["Visão no Escuro", "Enxergue no escuro até 36 m."],
  "draconic-flight": ["Voo Dracônico", "Asas por 10 minutos, uma vez por descanso longo."],
  "dwarven-resilience": ["Resiliência Anã", "Resistência a veneno e vantagem contra envenenamento."], "dwarven-toughness": ["Tenacidade Anã", "+1 PV por nível."],
  stonecunning: ["Afinidade com Pedra", "Sinta vibrações na pedra a até 18 m."],
  "fey-ancestry": ["Ancestralidade Feérica", "Vantagem contra encantamento."], "keen-senses": ["Sentidos Aguçados", "Uma perícia entre Intuição, Percepção e Sobrevivência."],
  trance: ["Transe", "Descanso longo em 4 horas; magia não faz você dormir."],
  "gnomish-cunning": ["Astúcia Gnômica", "Vantagem em resistências de Inteligência, Sabedoria e Carisma."],
  "large-form": ["Forma Grande", "Cresça por 10 minutos: vantagem em Força e mais deslocamento."],
  "powerful-build": ["Porte Poderoso", "Escape de agarrões com vantagem e carregue mais peso."],
  brave: ["Bravura", "Vantagem contra medo."], "halfling-nimbleness": ["Agilidade Halfling", "Passe pelo espaço de criaturas maiores."],
  luck: ["Sorte", "Tirou 1 no d20? Role de novo."], "naturally-stealthy": ["Furtividade Natural", "Esconda-se atrás de criaturas maiores que você."],
  resourceful: ["Engenhoso", "Inspiração Heroica a cada descanso longo."], skillful: ["Habilidoso", "Uma perícia a mais."], versatile: ["Versátil", "Um talento de origem a mais."],
  "adrenaline-rush": ["Surto de Adrenalina", "Correr com ação bônus, ganhando PV temporários."], "relentless-endurance": ["Vigor Implacável", "Uma vez por descanso longo, fique com 1 PV em vez de cair."],
  "otherworldly-presence": ["Presença Sobrenatural", "Você conhece Thaumaturgy."],
};
export const CLASS_BLURBS: Readonly<Record<string, string>> = {
  artificer: "Engenhos, ferramentas e magia arcana baseada em Inteligência (Eberron 2025).",
  "blood-hunter": "Caçador marcial com hemocraft; conteúdo parceiro de Matt Mercer, com efeitos especiais adjudicados pela mesa.",
  barbarian: "Linha de frente. Aguenta muito e bate forte em Fúria. Simples de jogar.", bard: "Magia e lábia. Ajuda o grupo e faz um pouco de tudo.",
  cleric: "Magia divina: cura, protege e luta de perto.", druid: "Magia da natureza e transformação em animais.",
  fighter: "Mestre das armas. Sempre útil e fácil de aprender.", monk: "Rápido, luta desarmado com golpes em sequência.",
  paladin: "Armadura pesada, golpes sagrados e cura.", ranger: "Explorador que une arco ou lâminas à magia da natureza.",
  rogue: "Furtivo e habilidoso, com um golpe certeiro por turno.", sorcerer: "Magia inata, moldada com pontos de feitiçaria.",
  warlock: "Poucos espaços de magia que voltam rápido, e poderes de um pacto.", wizard: "A maior variedade de magias, guardada num grimório. Pede mais leitura.",
};
