# #22 — Publicação PNG validada
- Servidor restringe raster publicado ao PNG normalizado RGB/RGBA 8-bit sem entrelaçamento, valida CRC, sequência de chunks, tamanho/descompressão e filtros; remove metadados desnecessários antes de retransmitir. Rejeita PNG sem IDAT e fluxos forjados sem alterar a revisão.
- Limite de frequência de consulta/publicação proporcional ao tamanho da imagem (mínimo 500 ms; não equivale a quota global).
- Teste real confirma mapa anterior preservado após PNG inválido, unidade verifica CRC, filtro, saída excessiva, stream extra, metadata e cooldown. Corrige espera de estado inicial do novo teste.
- Sem novas dependências. Verificações locais: 26/26 Node, typecheck, build e 2/2 E2E (rodada intermediária expôs cooldown longo em imagens pequenas; fórmula ajustada).
