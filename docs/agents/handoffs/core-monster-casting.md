# CORE — Conjuração no mapa

- Integração #55 sobre o catálogo do PR #57 em `3f1af3e8e958e948d08cc9c88828906eee22162d`.
- Branch `work/core/55-monster-casting`. Sessão CORE-MAGIC-20270102 em andamento, 02/01/2027 (ET).
- Escopo reservado nesta branch em protocolo de combate, regras de área e bestiário, servidor de mesa e combate, integração do grimório e testes.
- Em validação de origem, autorização, duração de efeitos e gasto de recursos. Próximo passo é conferir a conjuração com dois clientes e revisar a privacidade no transporte.

## Primeiro ponto de revisão

- `node --test apps/server/test/{monster-casting,combat}.test.ts` passou nos 18 cenários, incluindo o transporte com neblina.
- `CHROMIUM_PATH=/tmp/chromium pnpm exec playwright test tests/monster-casting.spec.ts --workers=1` passou com mestre e jogador. O teste conjurou Medo, conferiu o gasto da ação e encerrou a concentração.
- Próximas verificações incluem a prévia de alcance, regras adicionais do catálogo e regressão completa.
