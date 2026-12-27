# Gnobos VTT

Ambiente web multiplayer de RPG de mesa com exploração 2D em pixel art, voltado inicialmente à quinta edição. O mestre prepara e improvisa o mundo sem programar; os jogadores exploram, interagem e combatem com personagens personalizados.

**Estado:** protótipo 0.1 de exploração multiplayer (em desenvolvimento). Mapas, personagens, pontos de interesse, dados e mesas salvas em disco. Sem contas e sem deploy público ainda.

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

## Jogar com amigos

Um único processo serve o site e o multiplayer na mesma porta.

**No seu computador, com um túnel** (grátis, só funciona enquanto o computador estiver ligado). Instale Node.js 24, pnpm 11 e o [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/):

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
# em outro terminal
cloudflared tunnel --url http://localhost:2567
```

Envie aos amigos o endereço `https://….trycloudflare.com` e o código da mesa. O endereço muda a cada execução, e a lista “suas mesas” do navegador é por endereço: com um endereço novo, quem criou a mesa não consegue retomá-la como mestre. Para campanhas longas, use um endereço fixo.

**No Windows, com endereço fixo (recomendado).** Instale o [Node.js 24](https://nodejs.org) e o [Tailscale](https://tailscale.com/download), entre na sua conta do Tailscale e clique em `iniciar-mesa.bat` com o botão direito e escolha **Executar como administrador** (o Funnel exige isso no Windows). Na primeira vez, abra o link que o Tailscale mostrar para liberar o Funnel. Envie aos amigos o endereço `https://….ts.net`. As mesas ficam em `GnobosMesas`, na sua pasta de usuário. Para encerrar, feche as duas janelas.

**Em um servidor.** O `Dockerfile` na raiz gera a imagem. Variáveis: `PORT`, `HOST`, `DATA_DIR`, `TABLE_PASSWORD` (defina em qualquer servidor público ou túnel, para estranhos não criarem mesas). Monte um volume persistente em `DATA_DIR`; sem ele as mesas somem quando o servidor é recriado. Rode uma única instância e use HTTPS.

**Mesas salvas.** Mapa, pontos de interesse, personagens, posições, itens e rolagens são gravados em `data/`. A identidade de cada pessoa é uma chave guardada no navegador dela: quem limpa os dados do navegador ou troca de aparelho entra como jogador novo, inclusive o mestre. Quem já participa pode reabrir uma mesa fechada.

**Neblina de guerra.** Ao publicar um mapa, deixe **Neblina de guerra** marcada para os jogadores verem só o que o grupo explorou. Portas criadas no editor abrem e fecham na mesa, e o mestre pode revelar ou esconder áreas durante o jogo.

**Combate.** O mestre cria inimigos em **Novo inimigo**, escolhe a casa no mapa e toca em **Iniciar combate**. O servidor rola a iniciativa e os ataques, controla o movimento de cada turno e desconta os pontos de vida. Cada jogador preenche a **Minha ficha de combate** antes da luta.

Para deixar várias masmorras prontas, abra **Preparar mapa → Cenas**. As cenas ficam salvas no navegador do mestre; use **Exportar aventura** como cópia de segurança.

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

O servidor atribui o papel de mestre ao criador e valida cada passo; a desconexão tem janela de 30 segundos para reconexão automática. O desenvolvimento local não fica exposto à internet. `VITE_SERVER_URL` só é necessário se o site for hospedado separado do servidor.

O template da Infinite Lousa está preservado no histórico e na branch `archive/infinite-lousa-template`. A licença MIT original permanece; assets de terceiros terão seus próprios termos.
