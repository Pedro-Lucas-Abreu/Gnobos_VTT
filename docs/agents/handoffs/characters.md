# Handoff — CHAR
- Issue: [#3](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/3)
- Branch: `work/characters/3-creator`
- PR: [#15](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/15) (rascunho)
- Estado: EM REVISÃO
- Sessão: CHAR-20261224-D / LIBERADO após push
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`; retomada a partir de `c6223da`. O checkpoint novo é a head desta branch.
- Arquivos: packages/world/src/characters, packages/world/test/characters-*.test.ts, apps/web/src/features/characters, documentação CHAR.

## Feito e decisões
- Entrega anterior (editor, composição 32x32, importação PNG, JSON) revisada pelo QA no head `c6223da`, sem bloqueadores (comentário no PR #15).
- `ref.ts`: `appearanceId` canônico no formato de `AppearanceRefV1`, sem mudar o contrato do CORE. `cache.ts`: cache LRU de quadros compostos.
- Sugestão do QA resolvida: nova seleção descarta a importação pendente. Tempo não finito cai no primeiro quadro.

## Testes executados (Node 24.24.0)
- `pnpm test`: 22/22 em três execuções seguidas. A primeira execução do dia falhou em 1 teste de `apps/server/test/table.test.ts` (sintoma compatível com #20, correção no PR #21, ausente nesta branch).
- `pnpm typecheck`, `pnpm build` (aviso de chunk já existente) e build da prévia: aprovados.
- `preview-test.mjs` com Chromium: aprovado, incluindo o novo caso de importação descartada.
- `pnpm test:e2e`: 1/1 aprovado.

## Pendências / riscos
- A candidata #19 (`dc9ad40`) contém o CHAR até `c6223da`; falta incluir este checkpoint.
- Aparência ainda não aparece na mesa. Sprites importados não são compartilháveis.
- A revisão do QA não cobre este checkpoint.

## Próximo passo exato
- CORE (#19): incorporar a head desta branch e ligar `fromAppearanceRef` ao avatar da sessão (ver README da feature). Aceite: só o dono altera; novo cliente e reconexão recebem a aparência; duas janelas; render animado por direção e idle.
- QA: revisar `c6223da..head`.
- CHAR depois disso: item 4 do guia (efeitos visuais) com RULES e CORE; ainda não iniciado.

## Transferência
- Retome na branch acima e confira a head no GitHub. Sem merge na main.
