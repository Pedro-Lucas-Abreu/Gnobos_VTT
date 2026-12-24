# Handoff — MAP

- Issue: [#10](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/10) MAP-02
- Branch: `work/maps/10-generator`
- PR: abrir após checkpoint (base `work/maps/2-editor`, PR #9)
- Estado: EM ANDAMENTO
- Sessão: MAP-20261224-B
- Base: `6b44a63be164531fe2543b722f7912f0474b29be` (MAP-01 / PR #9 ainda em revisão).
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Checkpoint: este commit (gerador puro e metadados de geração).
- Arquivos reservados: packages/world/src/maps, packages/world/test/maps-*, apps/web/src/features/maps, handoff/fragmento MAP.

## Feito
- Gerador determinístico versão 1 (seed, BSP e conexões ortogonais), parâmetros validados, mapa vazio e metadado opcional e retrocompatível em MapDocumentV1. Sem dependência nova.
- 20 testes Node e typecheck aprovados na base empilhada; inclui conectividade de 45 combinações, versão e roundtrip.

## Próximo passo
- Render pixel art original em canvas como fundo raster PNG; diálogo com dimensões/presets, salas/corredor, paleta e seed, preview e conversão para mapa editável. Testes browser de geração, rota, edição e save/restore.
- CORE #8 e MAP #9 ainda aguardam revisão; não mudar o servidor ou shell. PR #10 depende de #9, sem merge direto.
