# MAP-02 — geração procedural

- Gerador local original de masmorras determinísticas: semente, tamanho, meta de salas, corredores, spawn e paredes com movimento/visão bloqueados. Salas conectadas, perímetro fechado.
- Mapa vazio e três paletas visuais; prévia no editor, arte raster pixel art em Canvas e arquivo PNG autocontido.
- Metadado opcional generation (algoritmo v1) em MapDocumentV1; geração reproduzível e compatível com exportação/restauração. Colisões editáveis, arte raster não editável.
- Quatro testes Node novos, incluindo 45 configurações de conectividade, e teste browser de geração, movimento, edição e roundtrip.
- Sem dependência nova, alteração de shell/servidor ou integração multiplayer. PR empilhada sobre MAP-01.
