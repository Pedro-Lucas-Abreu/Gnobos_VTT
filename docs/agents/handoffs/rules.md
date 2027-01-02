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


## RULES-03 #38 — combate, primeiro checkpoint
- Branch `work/rules/38-combat` sobre PR #17, base `8cca69338bb37b1bb2456e2880ca38fe5b12a963`. Sessão RULES-20261225-COMBAT, LIBERADA após publicação; EM REVISÃO. CORE #19 e dados globais #37 independentes.
- Domínio `packages/rules/src/combat/encounter.ts`: PV/temporários, mitigação por tipo, cura, Bloodied, iniciativa, turnos, recursos, condições com imunidade/expiração e consumíveis. Sem RNG próprio; custos/efeitos já resolvidos e validados pelo chamador.
- Ver README do domínio e changelog #38 para fronteiras e critérios. Esta entrega não implementa ficha completa, barras no mapa, dano autoritativo, replay, concentração, salvamentos, regras especiais ou estado de morte. Não é multiplayer.
- Testes: `node --test packages/rules/test/*.test.ts` 11/11 (6 combate); typecheck e build aprovados (aviso preexistente de chunk); pnpm test raiz 13/13. A suíte raiz ainda não inclui RULES; CORE atualizará runner. Sem E2E de UI nova (não há UI nesta etapa).
- Próxima sessão: implementar painel local de combate com fixtures, usando esse domínio, exibindo vida/recursos/condições/consumíveis, ajustes GM e logs. Dados #37 têm paths distintos e preferência global, coordenar integração no CORE só depois da revisão. Não repetir motor.


### RULES #38 — checkpoint UI (continuação de PR #39)
- Sessão RULES-20261225-COMBAT-UI LIBERADA após publicação; branch mantida, base do checkpoint `de743d7107162f148263791a1fbcb377b49c773e`. CORE não alterado.
- Painel independente em `apps/web/src/features/rules/combat/preview.html`: iniciativa, mapa tático 12×9 próprio, prévia de caminho, cobrança de 5 pés por passo com pathfinder world (paredes e ocupados), PV, resistência/dano/cura, condições, consumíveis, ações/reação/disparada, rodada, pausa, desfazer e log. Papéis locais demonstrativos, não autorização. Registros de dano de NPC sem números na perspectiva player; não transmitir o snapshot bruto em rede.
- Validação local: RULES 14/14 (3 novos testes de fixture/reducer), suíte raiz 13/13, typecheck, build e preview isolado OK. QA manual no navegador: rota 25 pés e saldo 5, fogo 8 reduzido a 4, perspectiva player sem PV exato de NPC, poção consome quantidade e cura, terminar turno bloqueia controles, condição/undo/pausa/reset. Smoke automatizado preparado, lançamento impossibilitado pela falta do Chromium; mobile não validado automaticamente. Nenhuma UI CORE/mesa alterada.
- Limitações: mapa/atores fixos, dados ainda manuais, sem persistência/servidor. Próximo passo RULES #37: serviço global de rolagens instantânea e virtual, sem refazer combate. CORE/CHAR: integrar painel com fichas e tokens reais usando autorização e projeções por destinatário, custos de rota e log idempotente. Não confundir fixture com D&D completo.

## RULES #55 · Ampliação dos talentos de 2024

- Branch `work/rules/55-feat-automation`, baseada no PR #59.
- Sessão RULES-20270102-FEATS. Escopo em progressão, catálogo e combate autoritativo.
- Consulte [as mudanças](../changes/55-feat-automation.md) e os testes de catálogo, efeitos e concentração.
- Próximo passo. Modelar confirmação de benefícios opcionais e controle de usos, com precedência dos talentos de 2024.
