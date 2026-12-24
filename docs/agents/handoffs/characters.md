# Handoff — CHAR
- Issue: [#3](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/3)
- Branch: `work/characters/3-creator`
- PR: [#15](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/15) (rascunho, revisão independente pendente)
- Estado: EM REVISÃO
- Sessão: CHAR-20261224-C / LIBERADO após checkpoint desta etapa
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Checkpoint inicial remoto: `c3b96f3f7b0114ea71ca068a047ec29f25e671b0`; novo checkpoint de UI/testes é a head desta branch.
- Arquivos: packages/world/src/characters, packages/world/test/characters-appearance.test.ts, apps/web/src/features/characters, documentação CHAR.

## Feito
- Aparência cosmética versionada, seis espécies visuais, quatro cabelos, quatro vestimentas, cinco armas, quatro acessórios, quatro cores. Composição original determinística 32x32 e idle/walk em quatro direções.
- Manifesto de PNG estático ou grade; template de linhas e LPC clássico; valida estrutura PNG, dimensões, quadros/FPS e créditos. Decodificação real no browser. Exportação/restore JSON.
- React/Canvas isolado com prévia animada, controles PT-BR e importação. Inventário de origem em README da feature; catálogo original MIT, ligação ao LPC externo com créditos sem incorporação de código/arte de terceiros.
- Não há sincronização, persistência ou efeito mecânico de equipamentos.

## Testes executados
- `node --test packages/world/test/characters-appearance.test.ts`: 7/7 aprovados.
- `pnpm test`: 20/20 locais (scratch continha também 3 testes CORE de trabalho anterior; estes arquivos CORE não foram publicados no PR CHAR; artefato do CHAR tem 7 testes novos).
- `pnpm typecheck`: aprovado; `pnpm build`: aprovado (aviso de tamanho de chunk já existente).
- `pnpm --filter @gnobos/web exec vite build --config src/features/characters/vite.preview.config.ts`: aprovado.
- Vite local 5191 + `CHROMIUM_PATH=/tmp/chromium node apps/web/src/features/characters/preview-test.mjs`: aprovado, preview renderizado, espécie/arma exportadas, restauração JSON, PNG real, créditos e rejeição de PNG inválido, sem erros de página. Primeiro ensaio falhou pela ausência do executável Chromium; o CORE recuperou o binário temporário e um teste revelou label não exata, corrigida antes da verificação bem-sucedida.
- `pnpm test:e2e` da mesa: não executado neste checkpoint isolado; Playwright independente do CHAR executado. Revisor deve rodar CI/E2E completo na branch exata.

## Pendências / riscos
- Prévia não é entrada da mesa: não há integração de avatar com Colyseus/Phaser. Domínio permite importar dados PNG de usuário, não os autoriza/licencia; preservar créditos e responsabilidade por direitos de uso. Servidor futuro deve validar tipo real e dimensões/limites e limitar armazenamento.
- LPC clássico limitado a quadros 64×64 e direção idle a quadro inicial; folhas não padronizadas exigem preparação externa. Nenhum sprite LPC bundled e nenhuma garantia de toda a variedade externa.

## Próximo passo exato
- Revisão independente por QA em PR #15: conferir diff e CI; rodar pnpm install/test/typecheck/build, prévia e script Playwright conforme README, e E2E de mesa. Depois abrir tarefa de integração CORE-CHAR usando AppearanceRef e identidade autenticada, publicar apenas aparência autorizada no estado da sala e renderizar animado sem alterar regras. CORE será responsável pela ligação a avatares.

## Transferência
- Retome na branch acima e consulte a head no GitHub. A sessão anterior foi interrompida, checkpoint local recuperado e publicado pela sessão C. Session slot liberado após publicação. Sem merge em main.
