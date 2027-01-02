# CORE — Conjuração no mapa

- Integração #55 sobre o catálogo do PR #57 em `3f1af3e8e958e948d08cc9c88828906eee22162d`.
- Branch `work/core/55-monster-casting`, [PR #58](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/58) em revisão. Sessão CORE-MAGIC-20270102 liberada em 02/01/2027 às 08h02 ET.
- Primeiro ponto de revisão publicado em `37103f43f078a59fceb9b7a62b2f37bd794faceb`. O segundo commit `d7b26bdcaa3c328e8d3a1a07bc6e512f7f13a1b5` amplia as regras e os testes. O último ajuste isola a seleção do ponto em edição durante a confirmação pelo servidor.
- Alterações em protocolo de combate, regras de área e bestiário, servidor de mesa e combate, interface do grimório, mapa e painel de combate. Consulte `docs/agents/changes/55-monster-casting.md` para a lista de perfis e limites.

## Decisões

- O servidor determina posição, custo, CD, dano, duração e efeitos. A prévia compartilha geometria e alcance com o servidor. A mesa filtra efeitos pela visão antes de enviar os dados. Uma referência temporária de concentração manual só é entregue ao mestre e perde a validade ao trocar ou encerrar a magia.
- O estado antigo é aceito sem campos adicionais. As condições mágicas ficam separadas das manuais e são reunidas na visão dos combatentes. Um salvamento no meio do encontro preserva efeitos e recargas. Encerrar o combate limpa as condições de magias.
- O mestre confere a disponibilidade de magias dos monstros e os materiais. Os bônus de resistência partem dos atributos disponíveis no bestiário e podem ser corrigidos na ficha. As automações de personagem usam o círculo básico ou um uso gratuito e validam a preparação. A conjuração visual livre continua separada.

## Verificação

- `pnpm test` passou em 276 testes, incluindo transporte com neblina, 23 perfis de magia, 41 sopros e casos de concentração simultânea, interrupção e retomada. `pnpm typecheck` e `pnpm build` passaram. O Vite avisou que há pacotes maiores que 500 kB.
- Cenários Playwright com Chromium confirmaram Medo com dois clientes e o sopro de um dragão do bestiário. O primeiro CI passou em 45 de 47 cenários de navegador. Inventário e entrega de um ponto de interesse excederam o tempo de espera.
- Na execução local completa houve estouros de tempo em ficha e neblina durante a recompilação. Os cenários de ficha, neblina e grade hexagonal passaram em novas execuções. Uma verificação adicional com dois clientes confirmou Teia, resistência de Destreza e remoção da condição vinculada. Consulte o CI associado ao último commit para o resultado da suíte final.

- O segundo CI passou nos 276 testes e em 47 de 48 cenários de navegador. A entrega da Carta rasgada voltou a falhar. O editor agora aguarda o ponto selecionado e o teste espera a atualização da lista em vez de uma pausa fixa, além de verificar que a Arca antiga foi preservada.
- A simulação pelo protocolo do servidor cobriu as 411 magias fora de combate, as 355 com tempo de conjuração compatível com o turno, os 23 perfis automáticos e as 41 fichas com sopro de dano.

## Próximo passo

Conferir os testes no commit atual e revisar a integração de CORE, em especial a projeção por cliente e os comandos de combate, após a revisão do catálogo #57. Para reproduzir, use Node 24 e as versões do repositório, `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm exec playwright install chromium` e `pnpm test:e2e`. A integração cabe ao mantenedor.
