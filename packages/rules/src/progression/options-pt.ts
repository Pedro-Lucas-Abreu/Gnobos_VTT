/**
 * Metamagic and Eldritch Invocations. The project's data source leaves both lists out, so ids, levels
 * and prerequisites were read from the SRD 5.2.1 text itself (CC BY 4.0, see ../SOURCES.md); the
 * Portuguese names and summaries are this project's own.
 */
type Text = readonly [name: string, summary: string];

export const METAMAGIC: Readonly<Record<string, Text>> = {
  "careful-spell": ["Magia Cuidadosa", "1 ponto: aliados passam na resistência da sua magia."],
  "distant-spell": ["Magia Distante", "1 ponto: dobre o alcance, ou leve uma magia de toque a 9 m."],
  "empowered-spell": ["Magia Potencializada", "1 ponto: role de novo alguns dados de dano."],
  "extended-spell": ["Magia Estendida", "1 ponto: dobre a duração, com vantagem na concentração."],
  "heightened-spell": ["Magia Elevada", "2 pontos: um alvo resiste com desvantagem."],
  "quickened-spell": ["Magia Acelerada", "2 pontos: conjure com ação bônus em vez de ação."],
  "seeking-spell": ["Magia Perseguidora", "1 ponto: errou o ataque mágico? Role o d20 de novo."],
  "subtle-spell": ["Magia Sutil", "1 ponto: conjure sem palavras nem gestos."],
  "transmuted-spell": ["Magia Transmutada", "1 ponto: troque o tipo de dano por outro elemental."],
  "twinned-spell": ["Magia Duplicada", "1 ponto: magias que ganham alvos com espaço maior atingem mais um."],
};

export type Invocation = Readonly<{
  text: Text; level: number; needs?: string;
  /** Repeatable ones ask which cantrip or feat they apply to. */
  target?: "damage" | "ranged" | "attack" | "feat";
}>;
export const INVOCATIONS: Readonly<Record<string, Invocation>> = {
  "agonizing-blast": { level: 2, target: "damage", text: ["Explosão Agonizante", "Some Carisma ao dano de um truque de bruxo."] },
  "armor-of-shadows": { level: 1, text: ["Armadura de Sombras", "Mage Armor em você à vontade."] },
  "ascendant-step": { level: 5, text: ["Passo Ascendente", "Levitate em você à vontade."] },
  "devils-sight": { level: 2, text: ["Visão do Diabo", "Enxergue na penumbra e na escuridão, até a mágica, a 36 m."] },
  "devouring-blade": { level: 12, needs: "thirsting-blade", text: ["Lâmina Devoradora", "Mais um ataque extra com a arma do pacto."] },
  "eldritch-mind": { level: 1, text: ["Mente Mística", "Vantagem para manter a concentração."] },
  "eldritch-smite": { level: 5, needs: "pact-of-the-blade", text: ["Destruição Mística", "Gaste um espaço ao acertar com a arma do pacto: dano extra e alvo caído."] },
  "eldritch-spear": { level: 2, target: "ranged", text: ["Lança Mística", "Aumente muito o alcance de um truque de dano."] },
  "fiendish-vigor": { level: 2, text: ["Vigor Infernal", "False Life em você à vontade, sempre com o máximo."] },
  "gaze-of-two-minds": { level: 5, text: ["Olhar de Duas Mentes", "Perceba o mundo pelos sentidos de um aliado voluntário."] },
  "gift-of-the-depths": { level: 5, text: ["Dádiva das Profundezas", "Respire e nade debaixo d'água."] },
  "gift-of-the-protectors": { level: 9, needs: "pact-of-the-tome", text: ["Dádiva dos Protetores", "Aliados com o nome no seu livro ficam com 1 PV em vez de cair."] },
  "investment-of-the-chain-master": { level: 5, needs: "pact-of-the-chain", text: ["Investidura do Mestre da Corrente", "Seu familiar fica mais forte e obedece mais rápido."] },
  "lessons-of-the-first-ones": { level: 2, target: "feat", text: ["Lições dos Primeiros", "Um talento de origem à sua escolha."] },
  "lifedrinker": { level: 9, needs: "pact-of-the-blade", text: ["Sorvedor de Vida", "Uma vez por turno, a arma do pacto causa +1d6 e pode curar você."] },
  "mask-of-many-faces": { level: 2, text: ["Máscara de Muitas Faces", "Disguise Self à vontade."] },
  "master-of-myriad-forms": { level: 5, text: ["Mestre das Mil Formas", "Alter Self à vontade."] },
  "misty-visions": { level: 2, text: ["Visões Enevoadas", "Silent Image à vontade."] },
  "one-with-shadows": { level: 5, text: ["Um com as Sombras", "Na penumbra ou no escuro, Invisibility em você à vontade."] },
  "otherworldly-leap": { level: 2, text: ["Salto Sobrenatural", "Jump em você à vontade."] },
  "pact-of-the-blade": { level: 1, text: ["Pacto da Lâmina", "Crie uma arma mágica que pode atacar com Carisma."] },
  "pact-of-the-chain": { level: 1, text: ["Pacto da Corrente", "Um familiar especial a seu serviço."] },
  "pact-of-the-tome": { level: 1, text: ["Pacto do Tomo", "Um livro com três truques e dois rituais de qualquer classe."] },
  "repelling-blast": { level: 2, target: "attack", text: ["Explosão Repulsora", "Empurre 3 m quem for atingido por um truque de ataque."] },
  "thirsting-blade": { level: 5, needs: "pact-of-the-blade", text: ["Lâmina Sedenta", "Dois ataques com a arma do pacto na ação de Atacar."] },
  "visions-of-distant-realms": { level: 9, text: ["Visões de Reinos Distantes", "Arcane Eye à vontade."] },
  "whispers-of-the-grave": { level: 7, text: ["Sussurros do Túmulo", "Speak with Dead à vontade."] },
  "witch-sight": { level: 15, text: ["Visão da Bruxa", "Visão verdadeira de 9 m."] },
};
/** Warlock cantrips that fit each kind of target. */
export const TARGETS = {
  damage: ["chill-touch", "eldritch-blast", "poison-spray", "true-strike"],
  ranged: ["eldritch-blast", "poison-spray"],
  attack: ["chill-touch", "eldritch-blast", "poison-spray", "true-strike"],
} as const;
