# Venda, abas e som

- Venda: o jogador oferece um item a um NPC já conhecido e próximo; o mestre dá o preço na hora; o jogador aceita ou não. Ofertas não são salvas entre sessões.
- Tela: painel direito em abas (Mesa, Combate, Pontos, Som) e menu esquerdo em duas colunas.
- Som: 5 músicas, 3 ambientes e 10 efeitos sintetizados; fila com ordem aleatória; soundpad; até 20 áudios próprios de 5 MB, gravados em `data/audio/`.
- A fila só avança enquanto o navegador do mestre está aberto. Ninguém ouviu os sons sintetizados ainda: os testes medem apenas que não são mudos nem estouram.
- Testes: typecheck, 167 unitários, build e 27 e2e (26 na suíte completa, o de som em seguida) em 2026-12-28.
