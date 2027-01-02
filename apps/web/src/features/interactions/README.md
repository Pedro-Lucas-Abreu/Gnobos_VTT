# POI — prévia local

Esta página demonstra o motor de interações e o editor simples para mestre, em uma grade de 8 × 6 sem colisão de terrenos. **Não é multiplayer**, não carrega mapas da mesa e não é uma fronteira de segurança: toda a fixture (inclusive dados privados) está no bundle desta página de desenvolvimento. Não use como rota para jogadores de uma sala real. A interface de jogador recebe apenas a projeção pública para validar o contrato de componentes.

## Rodar

Na raiz, `pnpm install --frozen-lockfile`. Em um terminal:

```sh
pnpm --filter @gnobos/web exec vite --host 127.0.0.1 --port 5195 --strictPort
```

Abra `http://127.0.0.1:5195/src/features/interactions/preview.html`. No modo Jogador, clique no pedestal, tente a senha **lua**, mova a ficha para uma célula vazia vizinha do baú e colete a chave. Depois aproxime-se da porta. Simule outro jogador e observe o inventário independente. No modo Mestre, edite nome/posição/alcance, texto público, visibilidade, notas privadas, condição simples, ações enumeradas e uso único; salvar reinicia o teste. Crie um ponto em célula vazia ou revele/abra/feche existentes por override. AND/OR compostos são suportados no domínio, mas o editor simples apenas preserva expressões compostas carregadas. A resposta exata é comparada (sem normalização). O apoio a todos os tipos de puzzle ficará para tarefas posteriores.

```sh
node --test packages/world/test/interactions-engine.test.ts
# em outro terminal, com Vite 5195 ativo; chromium instalado pelo Playwright ou CHROMIUM_PATH informado:
node apps/web/src/features/interactions/preview-test.mjs
```

## Contrato e próximos passos

- `validatePoiScene` aceita declaração v1 e copia apenas os campos conhecidos, com limites de tamanho/recursão/IDs. O domínio não executa código de usuário. Ações modificam os dados sem disparar novas interações (cadeias/ciclos de execução não existem nesta versão); gatilho é por clique. Revelação e marcadores são globais à sala em memória. Itens são IDs únicos por ator, não pilhas/quantidades.
- `initialPoiState`, `interact`, `overridePoi`, `projectPoi` são funções puras. A ação é aplicada em lote ou rejeitada sem alteração; coletar recompensa de uso único exige estado corrente e revisão esperada. **O adaptador CORE deve serializar comandos por sala, recuperar ator/posição/papel da sessão, validar payload/rate limits, mapear erros de maneira que não revelem condições, validar colisão/linha de visão, e persistir/emitir apenas a projeção autorizada por cliente.** Não usar estado ou papel trazidos pelo cliente. A igualdade da revisão não substitui uma transação autoritativa se existir persistência concorrente.
- `messages` é destinado ao ator autorizado que realizou a interação; não enviar dados privados ao jogador. Notas, condições e ações não estão na projeção. Inventários de terceiros não são projetados. O override de mestre não concede recompensas nem aceita reset de pontos com ação de recompensa; integração futura deve registrar auditoria.
- Abrir porta atualiza apenas o estado POI, sem modificar a grade física. A integração com MAP/CORE deve sincronizar obstáculos e visão. Não há sigilo real sem teste de transporte; a próxima integração deve testar dois clientes reais, disputa pela coleta, reconexão e ausência de resposta/nota/ID secreto nas mensagens do jogador.

## Referências de UX, não código incorporado

Consultadas em 24/12/2026:
- [Roll20 — Foreground Layer](https://pages.roll20.net/foreground-layer): separa surpresa/nota do mestre de apresentação do jogador, e possui objetos de interação. Gnobos utiliza projeções explícitas e classe de visibilidade; não copia interface.
- [Foundry — Scene Regions](https://foundryvtt.com/article/scene-regions/): eventos e comportamentos configuráveis. Inspira expansão futura de gatilhos sem código.
- [Alchemy — Gamemaster Orientation](https://help.alchemyrpg.com/en/articles/9714185-gamemaster-orientation): notas de cena privadas, ações do mestre e prévia antes de enviar. O editor separa preparação de simulação.
- [XState — licença MIT](https://github.com/statelyai/xstate/blob/main/LICENSE): candidato aberto para statecharts complexos. Nesta primeira fase não foi adicionado porque as regras enumeradas são pequenas, puras e auditáveis; reavaliar quando chegarem eventos encadeados, sem importar macros executáveis.

Nenhum asset, trecho de código ou dado de terceiros incorporado. Fixture textual, formas e estilos originais. Sem novas dependências.
