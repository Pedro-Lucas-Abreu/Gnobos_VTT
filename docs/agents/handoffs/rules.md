# Handoff — RULES

- Issue: [#4](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/4)
- Branch: `work/rules/4-spells`
- PR: [#17 — draft](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/17)
- Estado: EM REVISÃO — feature isolada, não integrada
- Sessão: RULES-20261224-B LIBERADA após push final
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base main: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Primeiro checkpoint remoto: `0dea4e9d88169d2f542eb621dcad95ad2b5fe598`; preview/testes nesta revisão.
- Arquivos reservados: `packages/rules/src/`, `packages/rules/test/`, `apps/web/src/features/rules/`, docs RULES.

## Feito e decisões
- DTO v1 de magia, edição, escola/classe, componentes, resolução manual/ataque/teste, visual separado, proveniência e homebrew.
- Pesquisa por texto sem distinguir acentos, nomes PT/EN das amostras e filtros combináveis; seleção e detalhes, criação/edição persistente local.
- Adaptador Open5e V2 restringe origem a `srd-2014` (SRD 5.1; CC BY 4.0) e edição 2014, paginação com URL fixa, limite de registros, validação, cache e fallback local.
- Offline: seis resumos identificados do SRD 5.1 + quatro exemplos próprios. Não é o catálogo completo. Traduções/aliases PT/EN só da amostra inicial; catálogo online vem em idioma da API.
- UI React isolada em `apps/web/src/features/rules/preview.html`, prévias CSS originais cosméticas, sem rede da mesa. A busca funciona sem chamada externa, atualização é manual.
- Ver licença, fontes e benchmarks Roll20/Alchemy/Foundry em `packages/rules/src/SOURCES.md`. Atribuição SRD visível no detalhe.

## Testes executados
- `node --test packages/rules/test/*.test.ts`: 5/5 aprovados.
- `pnpm exec tsc -p tsconfig.json`: aprovado com preview.
- `pnpm test` e `pnpm build` aprovados no checkout de trabalho local (inclui a base CORE de testes anterior, 13/13; não é CI comprovada deste PR). Aviso Vite do tamanho do chunk Phaser preexistente.
- Build Vite separado do HTML de preview (33 módulos): aprovado.
- `CHROMIUM_PATH=/tmp/chromium node apps/web/src/features/rules/preview.smoke.mjs`, com Vite na porta 5194 no mesmo shell: aprovado. Busca/filtro, criação/edição persistente e recarga, fallback manual com rede simulada, sem erros JS; inspeção visual local.
- API real não acessível pelo ambiente: esquema conferido na documentação Open5e V2 e testes públicos upstream; testes da API usam respostas sintéticas. Sem alegação de integração live.
- E2E de mesa não foi repetido nesta entrega; nenhum arquivo de sala modificado.

## Pendências / riscos
- Cache e homebrew são dados locais sujeitos a edição/limite de storage; não usados como estado autoritativo. Nenhuma aprovação real de mestre implementada.
- Fonte online precisa de teste live em ambiente com internet e verificação de variantes do catálogo/limites antes da publicação. Importação intencionalmente falha se documento, shape ou paginação não corresponderem; preserva cache anterior.
- Modelo de mecânica textual, não motor de regra; não avalia dados, fórmulas, dano, efeitos ou custos. Visual é preview independente, não animação do jogador no mapa.
- SRD 2024, outras fontes, ficha e conjuração sincronizada são fora do escopo.

## Próximo passo exato
- Revisor independente: validar este PR, repetir testes e abrir preview pelo README local. Conferir fonte e DTO sem aceitar campos externos arbitrários.
- CORE: incluir workspace/exports e `packages/rules/test/*.test.ts` no runner (não alterar manifests sozinho), registrar créditos globais, definir vínculo de ficha, catálogo fixado por campanha, autorização do mestre para homebrew e resolução autoritativa. Abrir próxima issue conjuntamente com CHAR.
- Não fazer merge na main sem revisão.

## Transferência
- PR #17 e branch acima publicados, confirme head remoto recente e os comentários; não force push. Sessão liberada após publicação final.
