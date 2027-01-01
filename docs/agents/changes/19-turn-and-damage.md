# Issue #19: turno, resistências e reações

## O que entrou
- Ataque Extra: a ação de ataque rende os ataques da classe (ou o campo "Ataques por ação" da criatura).
- Surto de Ação: guerreiro 2+, uma ação a mais, uma vez por turno; não permite uma segunda magia de ação.
- Tipos de dano em armas, magias e criaturas; resistência, imunidade e vulnerabilidade aplicadas pelo servidor.
- Resistência Lendária gasta sozinha quando a criatura falha num teste (3 por descanso no bestiário).
- Reações fora do turno: Escudo, Esquiva Sobrenatural, atacar, conjurar ou anunciar qualquer outra.

## Limites
- Nada interrompe o jogo para perguntar: o Escudo e a Esquiva são usados depois do golpe e o desfazem.
- Ataque de oportunidade não é detectado; usa-se "Atacar como reação".
- Resistências de espécie (anão, tiefling) não vêm da ficha: marcar no formulário de combate.
- A única salvaguarda automática é a da Chama Sagrada.
- Escudo e Esquiva dependem da classe escolhida; não conferem a lista de magias do grimório.

## Verificação
`pnpm typecheck`, `pnpm test` (181), `pnpm build` e `pnpm test:e2e --workers=1`.
Sem teste em celular real. Escudo, Surto de Ação e o formulário de resistências não foram exercitados no navegador.
