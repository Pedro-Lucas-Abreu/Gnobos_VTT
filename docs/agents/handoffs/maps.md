# Handoff — MAP

- Issue: [#2](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/2)
- Branch: `work/maps/2-editor`
- PR: abrir após checkpoint
- Estado: EM ANDAMENTO
- Sessão: MAP-20261224-A
- Base: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Checkpoint: este commit (domínio de mapa, validação e histórico)
- Arquivos reservados: packages/world/src/maps, packages/world/test/maps-*, apps/web/src/features/maps, handoff/fragmento MAP.

## Feito
- Documento versionado com imagem demo/importada, alinhamento, grade de colisão/visão e spawn. Limites de formato, dimensões, tamanho, versão e terreno.
- Coordenadas de pixel ↔ célula; importação/exportação JSON; pintura interpolada, retângulo, preenchimento, borracha, histórico imutável e rota por clique.
- Alteração de alinhamento reinicia máscara e é reversível via undo. Imagem não é editada.

## Testes
- pnpm typecheck aprovado.
- pnpm test: 16/16 aprovados na base MAP (10 existentes + 6 novos).

## Próximo passo
- Criar editor React isolado, preview HTML sob features/maps, canvas, importação raster com decode, download/abrir JSON, zoom e modo testar. Testar navegador real sem modificar main.tsx/board.tsx nem manifestos. Documentar integração com CORE.
