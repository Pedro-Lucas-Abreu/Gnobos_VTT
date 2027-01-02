# Handoff — CHAR
- Issue: [#3](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/3)
- Branch: `work/char/3-level-up`, a partir de `work/core/19-candidate` @ `d2b56f2`
- PR: ainda não aberto (a sessão não tinha permissão de escrita no repositório)
- Estado: EM REVISÃO
- Sessão: LIBERADO
- Atualizado: 2026-12-28 (UTC)
- Checkpoint: head desta branch.
- Arquivos: `packages/rules/src/progression`, `packages/rules/src/data`, `scripts/import-srd-progression.py`, `apps/web/src/features/characters`, testes e documentação CHAR.
- Caminhos reservados ao CORE tocados a pedido do usuário: `packages/protocol/src/{index,sheet}.ts`, `apps/server/src/{access,combat,features,table}.ts`, `apps/web/src/core/{sheet-screen,character-sheet}.tsx`. Precisam de revisão do CORE.

## Feito e decisões
- Subida de nível guiada das 12 classes e criação de personagem em 8 etapas (ver `docs/agents/changes/3-level-up.md` e `3-character-wizard.md`).
- Um motor só (`Run` em `choices.ts`): o navegador usa para mostrar a prévia e o servidor para montar a ficha. O cliente envia escolhas, nunca valores.
- PV, CA, espaços e magias sempre preparadas são calculados, nunca gravados. `Sheet.hero` é opcional: fichas antigas continuam abrindo.
- Fichas digitadas à mão podem completar escolhas antigas ao subir de nível; só as do nível novo são obrigatórias.
- Catálogos em `packages/rules/src/data` estavam ignorados pelo `.gitignore` e faltavam num clone limpo. Agora são versionados; quem os regenerar precisa de `git add -f`.

## Testes executados (Node 22.24; o projeto pede 24)
- `pnpm typecheck` e `pnpm build`: aprovados (aviso de chunk grande já existente).
- `pnpm test`: 161/161. Inclui as 12 classes do nível 1 ao 20 e 432 combinações de classe, espécie e antecedente.
- `pnpm test:e2e`: 18/18, com subida de nível e criação em tela de 390x844.

## Pendências / riscos
- O formulário manual ainda deixa o jogador mudar nível e atributos sem validação, como antes.
- Estilo Arquearia (+2 no ataque) não entra sozinho nos ataques: `SheetAttack.bonus` também soma no dano.
- Atributo de conjuração e truque extra de talentos não rolam sozinhos na ficha.
- Os limites do fragmento de criação.

## Próximo passo exato
- CORE: revisar o protocolo e os ganchos do servidor. QA: revisar regras por classe contra o SRD.
- CHAR depois disso: tradução dos nomes de magias, compra de equipamento e trocas de descanso longo.

## Transferência
- Retome na branch acima. Sem merge na main.

---

# Entrega anterior (editor de aparência)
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
- A candidata #19 (`b8505b8`) já inclui o CHAR e mostra a aparência modular na mesa. Sprites importados não são compartilháveis.
- Último ajuste CHAR: prop `statusText` no editor, para o texto de estado na mesa.
- A revisão do QA não cobre este checkpoint.

## Próximo passo exato
- QA: revisar `c6223da..head` e a integração na #19.
- CHAR depois disso: item 4 do guia (efeitos visuais) com RULES e CORE; ainda não iniciado.

## Transferência
- Retome na branch acima e confira a head no GitHub. Sem merge na main.
