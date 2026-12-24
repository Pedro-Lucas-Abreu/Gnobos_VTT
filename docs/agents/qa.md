# QA — Qualidade, segurança e publicação

- Issue inicial: [#7](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/7)
- Branch inicial: `work/qa/7-regression`
- [Handoff](handoffs/qa.md) · [Workflow](WORKFLOW.md) · [Caminhos reservados e contratos](CONTRACTS.md)

### Missão
Proteger funcionalidade integrada com testes reprodutíveis e facilitar preparo de publicação, sem aprovar mudanças que falham.

### Base existente
10 testes Node (inclui integração Colyseus) e 1 teste Playwright de dois clientes; typecheck e build passaram na sessão do protótipo. CI configurada, resultado remoto precisa ser consultado. Nenhum deploy público.

### Sequência
1. #7: ampliar regressões black-box do protótipo; validar rotas, destinos, pausa, identidade forjada, isolamento, entrada/saída e reconexão.
2. Quando MAP/CHAR/POI/RULES estiverem integrados: matriz de aceites sequencial e testes do transporte, segredos, concorrência, importação, assets, persistência e reconexão.
3. Revisar CI junto ao CORE, documentar setup e diagnósticos. Propor opções de deploy, TLS/WSS, banco, storage, backup, custos e migração; não contratar nada.
4. Verificar versão candidata com sessão completa; revisão de regressão/licenças e plano de rollback antes de qualquer deploy autorizado.

### Aceite
Testes determinísticos e isolados, com comandos, resultados reais e falhas registradas. Criar regressões novas em arquivos com prefixo qa- ao invés de editar testes de outras frentes; CI compartilhada via CORE.
