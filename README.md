# Gnobos VTT

Ambiente web multiplayer de RPG de mesa com exploração 2D em pixel art, voltado inicialmente à quinta edição. O mestre prepara e improvisa o mundo sem programar; os jogadores exploram, interagem e combatem com personagens personalizados.

**Estado:** protótipo 0.1 de exploração multiplayer (em desenvolvimento). Mapa demonstrativo, salas efêmeras, interfaces de mestre e jogador e movimentação por clique. Sem persistência, contas, importação de mapas, magias ou deploy.

## Princípios

- A liberdade narrativa do mestre prevalece sobre a automação.
- Importar um mapa e configurar áreas jogáveis deve ser mais simples que desenhar paredes segmento por segmento.
- Cada jogador recebe exclusivamente o que tem permissão para ver.
- Aproveitar bibliotecas e assets de licenças compatíveis; não copiar o visual de outros VTTs.
- Interface em português brasileiro; inglês como idioma adicional previsto.

## Trabalhar no projeto com vários agentes

A [central de desenvolvimento paralelo](docs/agents/README.md) contém sete frentes, tarefas reais no GitHub, branches e handoffs. Comece por ela em qualquer nova sessão. Consulte as [issues](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues) e [PRs](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pulls) para acompanhar o progresso.

## Documentação

- [Plano de desenvolvimento](docs/ROADMAP.md)
- [Arquitetura](docs/ARCHITECTURE.md)
- [Referências e assets](docs/ASSETS.md)
- [Instruções de contribuição](AGENTS.md)
- [Changelog](CHANGELOG.md)

## Desenvolvimento local

Requer Node.js 24+ e pnpm 11. A lógica de terreno e rotas é independente do motor gráfico.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
pnpm dev
```

Abra http://127.0.0.1:5173 em dois navegadores/abas. Crie uma mesa, copie o código e entre na segunda aba como jogador. Clique em células livres para movimentar seu personagem; a rota contorna paredes. O mestre controla a pausa. O servidor local usa a porta 2567.

Para executar os testes de navegador:

```sh
pnpm exec playwright install chromium
pnpm test:e2e
```

O servidor atribui o papel de mestre ao criador e valida cada passo; a sala é efêmera e não é indicada para sessões reais ainda. A desconexão possui janela de 30 segundos para reconexão automática, sem recuperação após reiniciar o servidor. O desenvolvimento local não fica exposto à internet. Configure `VITE_SERVER_URL` antes de um futuro build para hospedagem.

O template da Infinite Lousa está preservado no histórico e na branch `archive/infinite-lousa-template`. A licença MIT original permanece; assets de terceiros terão seus próprios termos.
