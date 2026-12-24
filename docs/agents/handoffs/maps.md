# Handoff — MAP

- Issue: [#2](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/2)
- Branch: `work/maps/2-editor`
- PR: [#9](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/9)
- Estado: EM REVISÃO — implementação inicial concluída, não integrada na main.
- Sessão: LIBERADO (MAP-20261224-A encerrada)
- Base da main no início: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Checkpoint anterior: `ac9bfe17e483c44644f264e391843077d02556a0` (domínio); este commit (editor, validação adicional, preview/testes, documentação).
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Arquivos alterados: packages/world/src/maps, packages/world/test/maps-editor.test.ts, apps/web/src/features/maps, guia/handoff/fragmento MAP.

## Feito
- MapDocumentV1 serializável, máscara independente, alinhamento, entrada, importação/validação, pintura interpolada, retângulo, região, borracha, histórico.
- MapEditor React isolado; importação raster local, zoom, grade, desfazer/refazer, entrada e tester animado por clique. JSON exporta/abre imagem e colisões; sem serviço de storage. Preview dev e build próprio.
- Veja [guia de execução e integração](../../../apps/web/src/features/maps/README.md) e [changelog](../changes/2-maps.md).

## Testes finais (local)
- pnpm typecheck: aprovado.
- pnpm test: **16/16** (10 da base desta branch + 6 MAP).
- pnpm build: aprovado do jogo base; aviso preexistente do chunk grande, sem falha.
- pnpm --filter @gnobos/web exec vite build --config src/features/maps/vite.preview.config.ts: aprovado (editor independente).
- CHROMIUM_PATH=/tmp/chromium pnpm test:e2e: **1/1** multiplayer base aprovado.
- CHROMIUM_PATH=/tmp/chromium node apps/web/src/features/maps/preview-test.mjs: aprovado no Vite dev e build estático via MAP_PREVIEW_URL. Fluxo de mouse, camadas, histórico, preenchimento, rota, JSON, PNG/JPEG/WebP, alinhamento e rejeição de arquivos; sem page errors. Chromium temporário não é dependência nova.
- Revisão visual realizada no screenshot local; nenhum screenshot/arquivo do usuário publicado.

## Pendências / riscos
- PR precisa revisão independente e CI remoto; sem merge automático. Editor não aparece no lobby do jogo até integração CORE: abra preview.html conforme guia.
- O preview não possui segurança/conta/servidor; arquivos não são enviados a jogadores. Visão apenas editável, fog ainda futuro. Teste é movimento local. Realinhamento reinicia máscara deliberadamente e permite undo. Histórico limitado a 40 ações; imagem máx. 8 MiB/4096px. Drag/colar implementados, testados programaticamente pelo upload de arquivo, não por gesto de clipboard real.
- Não existe Tiled/UVTT, geração procedural, portas ou polígonos nesta tarefa.

## Próximo passo exato
1. QA/CORE: revisar PR #9, conferir head e CI, repetir testes acima e verificar se branch CORE #8 foi integrada. Aprovar e integrar via maintainers; não fazer merge direto.
2. Abrir próxima issue compartilhada MAP/CORE: aprovar export do domínio, adaptar documento permitido à projeção SceneViewV1; integrar render de imagem/alinhamento no Board e editor no painel mestre.
3. Criar publicação de mapa no servidor com validação e autorização do host, armazenamento da imagem, versão e máscara; teste real de dois clientes, jogador não publica e mapas ocultos não são transmitidos.
4. Continuar com importadores Tiled/UVTT, geração procedural, portas e visão/neblina individual após integração da base.

## Transferência
Push confirmado nesta branch ao finalizar; PR #9 contém os checkpoints. Leia o diff/head remoto antes de editar e siga [WORKFLOW](../WORKFLOW.md). A branch parte da main de base; não depende de unir código do CORE ainda.
