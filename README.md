# Gnobos VTT

Ambiente web multiplayer de RPG de mesa com exploração 2D em pixel art, voltado inicialmente à quinta edição. O mestre prepara e improvisa o mundo sem programar; os jogadores exploram, interagem e combatem com personagens personalizados.

**Estado:** fundação técnica e planejamento. Ainda não há cliente gráfico, servidor multiplayer, integração com magias nem deploy.

## Princípios

- A liberdade narrativa do mestre prevalece sobre a automação.
- Importar um mapa e configurar áreas jogáveis deve ser mais simples que desenhar paredes segmento por segmento.
- Cada jogador recebe exclusivamente o que tem permissão para ver.
- Aproveitar bibliotecas e assets de licenças compatíveis; não copiar o visual de outros VTTs.
- Interface em português brasileiro; inglês como idioma adicional previsto.

## Documentação

- [Plano de desenvolvimento](docs/ROADMAP.md)
- [Arquitetura](docs/ARCHITECTURE.md)
- [Referências e assets](docs/ASSETS.md)
- [Instruções de contribuição](AGENTS.md)
- [Changelog](CHANGELOG.md)

## Desenvolvimento (fundação)

Requer Node.js 24+ e pnpm 11. A lógica inicial de terreno é independente do motor gráfico e não possui dependências de execução.

```sh
pnpm install --frozen-lockfile
pnpm test
```

Não há `dev` ou `build` nesta etapa: serão adicionados junto ao cliente e ao servidor no primeiro protótipo. A CI inicial executa os testes da lógica pura.

O template da Infinite Lousa está preservado no histórico e na branch `archive/infinite-lousa-template`. A licença MIT original permanece; assets de terceiros terão seus próprios termos.
