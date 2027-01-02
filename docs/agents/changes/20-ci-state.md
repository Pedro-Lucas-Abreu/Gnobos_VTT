# #20 — Estado inicial dos clientes no teste multiplayer
- Sessão CORE-20261224-QA-FIX LIBERADA; branch `work/core/20-ci-state` sobre main, sem alterar os PRs concorrentes.
- Aguardar presença de participantes nos três estados antes de acessar players; predicados de polling toleram estado temporariamente indefinido, inclusive reconexão. Asserções de autoridade, pausa e colisão preservadas.
- Repetição 3/3 do teste `node --test apps/server/test/table.test.ts` e typecheck em cópia local da integração CORE-MAP; CI do PR da main ainda pendente. Não declara aprovação remota.
- Próximo passo: revisão breve e integrar fix na main com autorização, propagar para branches por merge coordenado, depois rodar CI novamente. Não fazer force-push nem modificar PRs em revisão.