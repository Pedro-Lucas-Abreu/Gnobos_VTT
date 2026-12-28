# Pontos de interesse: foto, tesouro e mensagens

- Mestre coloca um ponto tocando no mapa e anexa foto, itens e ouro.
- Jogador toca no marcador e abre um cartão; itens e ouro entram no inventário, uma única vez.
- A foto e o conteúdo só chegam a quem examinou ou a quem o mestre mostrou (verificado no transporte em `tests/poi-handout.spec.ts`).
- Fotos viram JPEG pequeno no navegador; limite de 12 por mesa.
- Testes: typecheck, 137 unitários, build e 20 e2e passando em 2026-12-28.
- Não testado: celular real, Windows/Tailscale.
