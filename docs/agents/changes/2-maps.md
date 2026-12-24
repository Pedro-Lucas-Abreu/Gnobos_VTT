# MAP-01 — editor local de mapa e colisões

- Documento versionado com imagem, alinhamento em pixels, máscara de movimento/visão e ponto de entrada.
- Editor de mapa independente em React/Canvas: importação local de PNG, JPEG e WebP, arrastar/colar, zoom, grade, pincel, retângulo, preenchimento, borracha, desfazer/refazer, teste de movimento por clique.
- Exportação/restauração JSON autocontida; validação de limites, assinatura, resolução e versão; confirmação antes de substituir mapa editado.
- Seis testes de domínio/validação/rotas; teste real do editor e regressão do multiplayer.
- Sem alterações nos manifestos, shell, estado compartilhado, servidor ou main. Integração autoritativa, portas e visão individual pendentes.
