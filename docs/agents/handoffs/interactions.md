# Handoff — POI

- Issue: [#5](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/5)
- Branch: `work/interactions/5-poi`
- PR: [#16](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/16) (draft)
- Estado: EM REVISÃO — implementação local da issue, ainda não integrada.
- Sessão: POI-20261224-B — LIBERADO após checkpoint final
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base main confirmada: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Checkpoints: `de73fd0cd3a323f8f55204a2705ca372b32db3b9` (domínio inicial); commit atual (preview, limite estrutural e documentação).
- Arquivos reservados: `packages/world/src/interactions/**`, `packages/world/test/interactions-*.test.ts`, `apps/web/src/features/interactions/**`, handoff/changelog POI.

## Feito
- Modelo serializável V1, validação allowlist, condições AND/OR, item, flag, senha. Gatilho por clique; ações limitadas sem encadeamento automático.
- Projeção explícita esconde pontos não revelados, notas, respostas, condições, ações e inventários de outros atores. Ainda não é projeção de transporte.
- Transação pura com revisão esperada, alcance Manhattan, uso único, consumo atômico e override GM separado. Identidade/posição/papel vêm do futuro adaptador autorizado.
- Fixture original: pedestal revela baú, chave abre porta.
- Preview local React de mestre/jogador: grade por clique, dois inventários simulados, novo ponto, posição/alcance, textos, visibilidade, condição simples, ações, intervenção mestre.
- Benchmark e licença de candidato aberto XState documentados em `apps/web/src/features/interactions/README.md`; nenhuma dependência/asset de terceiros adicionado.

## Testes
- `node --test packages/world/test/interactions-engine.test.ts`: 6/6.
- `pnpm typecheck`: aprovado.
- `pnpm test`: 16/16 final (primeira execução falhou no teste legado da sala antes da inicialização de players; segunda 15/15 e última 16/16).
- `pnpm build`: aprovado (aviso já conhecido de tamanho de chunk).
- `CHROMIUM_PATH=/tmp/chromium pnpm test:e2e`: 1/1 da mesa base.
- Vite porta 5195 + `CHROMIUM_PATH=/tmp/chromium node apps/web/src/features/interactions/preview-test.mjs`: aprovado, sem page errors; senha errada/certa, revelação, coleta, inventário separado, porta, edição e ausência de notas no modo jogador.
- Não há teste multiplayer POI; a fixture local não é fronteira de segurança.

## Limites/pendências e próximo passo
- CORE + POI: aprovar projeção de transporte e adaptador autoritativo, validar comandos/rate/posições reais, serializar mutações, persistir e testar concorrência com 2 clientes, ausência de segredo no transporte e reconexão. Segredos devem residir somente no servidor real, não usar fixture pública de preview em produção.
- MAP + POI: vincular porta a bloqueio/visão autorizados, hoje abertura lógica.
- Descoberta individual, sequência/alavancas, condições compostas completas no editor, gatilhos adicionais e agenda auditável ficam para tarefas novas.
- Base compartilhada não alterada. Aguardar revisão/integração autorizada; sem merge/deploy.

## Transferência
- Retomar a branch acima e conferir head/PR, ler README da feature; repetir testes. Sessão liberada para revisor. Sem force push.
