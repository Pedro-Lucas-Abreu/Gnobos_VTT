# CHAR-01 — Criador de personagens (issue #3)
- Modelo visual versionado com catálogo original 32 × 32, seleção de seis espécies, cabelos, roupas, armas e acessórios, quatro cores; composição animada idle/walk nas quatro direções.
- Editor React/Canvas isolado em features/characters, prévia local, importação de PNG estático ou spritesheet com grade e preset LPC clássico, exportação e restauração JSON, créditos preservados.
- Limites de arquivo, validação estrutural de PNG/manifesto e decodificação pelo navegador; teste de domínio e script de teste de prévia Playwright.
- Catálogo original MIT; referência e link para gerador LPC externo, sem incorporar código ou assets. Sem integração na mesa, ficha, sincronização e regras mecânicas nesta tarefa.
- Referência de aparência modular (`appearanceId`) compatível com `AppearanceRefV1` e cache limitado de composição, para integração pelo CORE; sprites importados ainda não são compartilháveis.
- Correção sugerida pelo QA: nova seleção de arquivo descarta a importação pendente anterior, mesmo quando a nova falha.
- Tempo de animação não finito passa a usar o primeiro quadro, sem gerar coordenadas inválidas.
