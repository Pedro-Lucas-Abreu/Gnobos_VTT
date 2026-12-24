# Handoff — RULES

- Issue: [#4](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/4)
- Branch: `work/rules/4-spells`
- PR: abrir junto ao primeiro checkpoint
- Estado: EM ANDAMENTO
- Sessão: RULES-20261224-B (retomada autorizada)
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base main: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Checkpoint: domínio, adaptador, fixtures e testes neste commit.
- Arquivos reservados: `packages/rules/src/`, `packages/rules/test/`, `apps/web/src/features/rules/`, docs RULES.

## Feito e decisões
- DTO v1 de magia, edição, escola/classe, componentes, resolução manual/ataque/teste, visual separado, proveniência e homebrew.
- Pesquisa por texto sem distinguir acentos, nomes PT/EN das amostras e filtros combináveis.
- Adaptador Open5e V2 restringe a origem a `srd-2014` (SRD 5.1; CC BY 4.0) e edição 2014, com paginação reconstruída de URL fixa, limite de registros, validação, cache e fallback local.
- Offline: seis resumos curtos identificados do SRD 5.1 + quatro exemplos próprios. Não é o catálogo completo; efeitos narrativos continuam decididos pelo mestre.
- Ver licença e limites em `packages/rules/src/SOURCES.md`.

## Testes
- `node --test packages/rules/test/*.test.ts`: 5/5 aprovados.
- `pnpm typecheck`: aprovado.
- API real não acessível pelo ambiente; esquema conferido na documentação Open5e V2 e testes públicos upstream. Testes da API usam respostas sintéticas. Sem alegação de integração live.
- Próximo checkpoint: editor/consulta React isolado, testes completos do protótipo.

## Próximo passo exato
- Criar preview React isolado em `apps/web/src/features/rules/` que usa o catálogo e homebrew, sem modificar entrypoints/manifestos comuns. Verificar build separado e teste visual.
- CORE deve adicionar export do pacote/runner glob na integração, registrar créditos globais e definir vínculo ficha, permissão/aprovação mestre, catálogo fixado por campanha e resolução autoritativa em outra issue.
- Não fazer merge da main: pedir revisão independente de limite de payload, validação e atribuição de fontes.

## Transferência
- Retomar branch exata acima e confirmar o head remoto. Não usar outro branch nem force push.
