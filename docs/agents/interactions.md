# POI — Pontos de interesse, puzzles e eventos

- Issue inicial: [#5](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/5)
- Branch inicial: `work/interactions/5-poi`
- [Handoff](handoffs/interactions.md) · [Workflow](WORKFLOW.md) · [Caminhos reservados e contratos](CONTRACTS.md)

### Missão
Permitir mestre criar itens, NPCs, baús e puzzles sem programar; jogador descobre e interage por clique/proximidade.

### Base existente
Nenhuma interação além de movimento. Ainda não existem estado privado/projeções de POI nem persistência.

### Sequência
1. #5: modelo de POI, posição/alcance, projeção pública e estado privado; gatilhos, condições AND/OR e ações enumeradas; puzzle de chave/porta, senha ou sequência com fixture. Editor isolado.
2. Idempotência, corrida de coleta, limites de encadeamento e prevenção de ciclos; ações inválidas recusadas, override do mestre previsto. Sem eval, JS de usuário ou scripts executáveis.
3. Integrar comandos e projeções com CORE + MAP: servidor valida alcance, identidade, visibilidade, autoriza estado, guarda respostas/itens ocultos fora do cliente. Testes com clientes concorrentes.
4. NPCs, diálogos, armadilhas, inventário/recompensas e mudança de cenas. Coordenar efeito mecânico com RULES e persistência CORE.

### Aceite
Exemplo reproducível de puzzle e baú; teste de segredo ausente da projeção pública e de coleta dupla; editor mostra campos mestre/jogador distintos. Integração real só após teste de transporte.
