# RULES / CORE — catálogo de magias da edição de 2024

- Integração #55, base do PR #56 em `1703d95dbdada25deba0431e68ada900c84d15db`.
- Branch de trabalho `work/rules/55-spell-catalog`. Sessão RULES-CATALOG-20270101 liberada em 01/01/2027.
- Código em `5ddd9f6a5acbafe84d6aea9f1181011509586780`. Rascunho para revisão sobre `work/core/55-levelup-integration` (#56).
- Foram revisados em conjunto os dados de regras, a progressão, a interface de personagem e grimório, a leitura no servidor e os testes. A lista e as fontes estão em `docs/agents/changes/55-spell-catalog.md` e `packages/rules/src/SOURCES.md`.

## Validação

- A comparação com as 411 entradas de Spells Data confirmou uma única ficha para cada nome, com o mesmo círculo, escola, classes, alcance, duração, componentes V/S/M, ritual e concentração. A comparação usa também o tempo de conjuração para identificar rituais.
- `pnpm test` passou em 259 testes. Inclui cobertura dos 10 círculos, consistência das chaves de progressão, custos e uso de espaço para Raio de Bruxa no servidor.
- `pnpm typecheck` e `pnpm build` passaram. O Vite avisou que o pacote principal excede 500 kB.
- Treze cenários Playwright em Chromium passaram, com uma fila de execução. Arquivos em `tests/` com sufixo `.spec.ts` — grimoire, level-up, spell-import, character-wizard, rest-preparation, arcane-subclasses e reviewed-feats.

## Integração

Revisar o diff sobre o PR #56, sobretudo os pontos de integração CORE e CHAR. Repetir as verificações acima na revisão candidata antes do merge. A lista de Artífice permite consulta e filtro, com a criação de personagem limitada às classes disponíveis no projeto. Usar adjudicação manual para efeitos específicos e materiais complexos.
