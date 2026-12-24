# Handoff — POI

- Issue: [#5](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/5)
- Branch: `work/interactions/5-poi`
- PR: abrir após este checkpoint
- Estado: EM ANDAMENTO
- Sessão: POI-20261224-B (retomada autorizada)
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base main confirmada: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Checkpoint: este commit — regras puras e testes.
- Arquivos reservados: `packages/world/src/interactions/**`, `packages/world/test/interactions-*.test.ts`, `apps/web/src/features/interactions/**`, handoff/changelog POI.

## Feito
- Modelo serializável V1, validação por allowlist e condições AND/OR, item, flag, senha. Gatilho por clique; ações limitadas e sem encadeamento implícito.
- Projeção explícita esconde pontos não revelados, notas, respostas, condições, ações e inventários de outros atores. Ainda não é projeção de transporte.
- Transação pura com revisão esperada, alcance Manhattan, uso único, consumo atômico e override GM separado. Identidade/posição/papel vêm do futuro adaptador autorizado.
- Fixture original: pedestal revela baú, chave abre porta.

## Testes
- `node --test packages/world/test/interactions-engine.test.ts`: 5/5 aprovados.

## Pendências
- Preview/editor local; typecheck e build gerais; revisão independente. Sem transporte, integração de colisão de portas, visão individual, persistência nem multiplayer POI.
- Próximo: preview React isolado com fluxo GM/jogador em fixture; repetir testes e registrar limitações. CORE integra por PR posterior.
