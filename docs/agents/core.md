# CORE — Arquitetura, multiplayer e integração

- Issue inicial: [#1](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/1)
- Branch inicial: `work/core/1-integration`
- [Handoff](handoffs/core.md) · [Workflow](WORKFLOW.md) · [Caminhos reservados e contratos](CONTRACTS.md)

### Missão
Manter um jogo único, modular e seguro. Manter a main integrável; analisar PRs, compatibilidade de contratos, validação de servidor e adição de dependências. Não implementar as áreas em paralelo no mesmo arquivo.

### Base existente
Colyseus com sala privada em memória, sessão atribuída, mestre, movimento validado, pausa e reconexão. React/Phaser já renderiza mapa demo. Falta persistência, mapas dinâmicos, estrutura de features e projeção seletiva de novos dados.

### Sequência
1. #1: documentar contratos aprovados e preparar shell/board com pontos de extensão mínimos. Preservar UX por clique, testes e separação cliente/servidor.
2. Após MAP-01: integrar documento de mapa, troca e publicação controlada pelo mestre, colisão sempre autoritativa.
3. Após CHAR-01: vincular aparência a ownership e validar assets. Após POI-01: projeções seletivas e validação concorrente das ações.
4. Após RULES-01: autorizar ficha, magias, recursos e turnos; coordenar eventos visuais, sem aceitar resultados arbitrários do cliente.
5. Persistência: SQLite/Drizzle como hipótese inicial, contas/convites e snapshots, storage de imagens, backup e migrações. Planejar testes de concorrência/segredos com QA.
6. Consolidar changelog de PRs aceitas, atualizar roadmap com evidência e abrir cada nova issue.

### Aceite
Testes existentes passam e nenhuma mudança destrutiva ao protocolo. Revisar os limites em CONTRACTS.md; validar permissões no servidor e evitar enviar dados privados. Toda integração tem teste real com dois clientes e caminho de migração se necessário.
