# CORE-01 — fronteiras de integração v1

Contrato implementado no PR da issue #1. As áreas podem usar estes pontos após a revisão/integração do CORE ou continuar isoladas no próprio domínio até lá. Não são contratos de armazenamento completos: nenhum editor de mapa, sprite importado, POI ou magia foi integrado ao multiplayer.

## Entrada e composição

- `apps/web/src/main.tsx`: entrypoint mínimo, compõe `useTableSession(DEMO_SCENE)`, `Lobby` e `TableShell`.
- `core/session.ts`: único dono do SDK Colyseus no frontend; conecta/cria/junta, gerencia perda/reconexão, rota por clique, confirmação de passos, pausa, convite e saída. Não passar a sala SDK para features.
- `core/lobby.tsx`: formulário de entrada; `core/table-shell.tsx`: HUD e composição de features. `TableSlots` aceita ReactNode em master, player e roster. A etapa inicial não injeta nenhum painel novo.
- `core/scene.ts`: fixture pública e autorizada do mapa demonstrativo; não confundir com dados dinâmicos da rede. `SceneViewV1` descreve cena pública e grade; mantenha identidade estável da cena durante patches de jogadores (novo objeto apenas em mudança de revisão/scene).

### Integração de componentes (UX, MAP, CHAR, RULES, POI)

Exemplo ilustrativo de composição, **não** código de uma feature já pronta:
```tsx
<TableShell
  session={session}
  scene={DEMO_SCENE}
  slots={{
    master: <MyMapTools />,
    player: <MyCharacterPanel />,
    roster: <MyPublicLog />,
  }}
  renderers={myRenderers}
/>
```
`master` ou `player` é selecionado conforme papel recebido do servidor; não é autorização. Não construir props/JSX contendo segredo no bundle/estado de um jogador. Recursos confidenciais só vêm de mensagem autorizada e estado local do mestre, descartado na saída da sala. CORE faz wiring, features não importam clientes/Room internos.

## Phaser

`Board` recebe `scene: SceneViewV1`, `view: TableView`, `ownId`, destino e handler. Ele usa a grade da mesma cena da sessão para dimensionar a câmera e interpretar o clique, mantendo escala visual de 32px/célula no protótipo. A rota e o servidor continuam em coordenadas inteiras de célula. A grade é pública somente para a cena de demonstração; visão individual exigirá projeções e regras de movimento específicas.

`BoardRenderers` permite três callbacks opcionais exclusivamente visuais:
- `terrain(graphics, scene)`: desenha a grade/cena na camada estática. CORE mantém o default de desenho original.
- `avatar(graphics, avatar, x, y, bob)`: desenho de avatar nas coordenadas de pixel interpoladas; labels, seleção e sombra permanecem CORE. CHAR poderá propor adapter de spritesheet/Phaser texture em PR posterior; esta interface recebe Graphics, não carrega texturas ou assets de rede.
- `overlay(graphics, view, scene)`: camada separada, limpa a cada frame; future POI/VFX públicos. Não passar entidade secreta ou efeito de regras privado.

Os callbacks devem ser estáveis e limitados ao desenho; não enviar comandos de rede nem alterar view. A câmera e o click-to-move não pertencem ao renderer.

## Contratos de dados

Exportados de `@gnobos/protocol` (packages/protocol/src/integration.ts):
| Tipo | Dados expostos | Estado |
|---|---|---|
| SceneViewV1 | schemaVersion=1, id, title, grid={width,height,cells} | Usado localmente pelo shell e Board; validação em isSceneView e cópia de campos explícita em projectSceneView |
| AppearanceRefV1 | schemaVersion=1, appearanceId | Ponto de referência; CHAR define manifesto, licença, sprites e animações |
| RulesRefV1 | schemaVersion=1, rulesetId, sheetId | Referência; RULES define modelo, edição e validações |
| PublicPoiViewV1 | schemaVersion=1, id, x, y, label | Projeção mínima, só para POIs autorizados; POI mantém estado privado e regras no domínio |
| GmContextV1 | schemaVersion=1, preparationId | Canal exclusivo existente e testado; ID efêmero sem valor de credencial |

Apenas SceneViewV1 tem validador de formato no momento. As referências de CHAR, RULES e POI não são validadas/recebidas pela rede e não devem ser introduzidas em TableState ainda. Não incluir segredo, mapa não publicado, descrição de puzzle ou ficha privada em payload público. `projectSceneView` **não decide autorização**: valide acesso à cena antes de construir a projeção. Nunca espalhe um objeto de domínio com campos privados. Versão desconhecida rejeitada; alteração incompatível requer versão nova/migração.

## Servidor e mensagens

- `parseTableCommand(type,payload)`: allowlist, move exige exclusivamente direction; pause exige boolean; gm:context:get exige null/undefined. Nenhuma identidade/papel/destino autoritativo vem do cliente.
- `access.ts::mayExecute`: sessão admitida e conectada; só o host real pode pausar/consultar contexto privado. TableRoom continua validando taxa, limites do mapa, colisão e pausa a cada passo.
- `gm:context:get` → resposta `gm:context` **unicast** ao cliente identificado como host. Contexto de preparação gerado no servidor, efêmero, fora de TableState. Teste usa 3 clientes reais e confirma que o ID não aparece na state de jogadores ou em mensagens alheias. Não é conta, segredo de autenticação, nota de jogador nem persistência.
- `TableState` continua público (avatares + pausa); não colocar dados privados em schema compartilhado. Futuras mensagens exclusivas devem validar a sessão e projetar campos explicitamente; segredo precisa de teste com valores sentinela reais no transporte e na projeção. Não confiar em esconder um componente.
- Não existem Fog of War, edição de mapas sincronizada, contas ou inventário nesta entrega.

## Como as próximas frentes se encaixam

1. MAP: editor local produz documento próprio. Depois, adapter aprovado para SceneViewV1 com controle de acesso, servidor adota grade ativa e sincroniza revisão. Nunca confiar na rota do cliente.
2. CHAR: catálogo validado e renderer de aparência; link de AppearanceRefV1 ao avatar autorizado, sem alterar regra de equipamento.
3. RULES: tipos e fixtures puros em packages/rules; combinar manifest/export/lockfile com CORE. Homebrew validado, nenhuma execução de scripts externos.
4. POI: entidades, projeções, gatilhos e validadores separados; overlays só recebem PublicPoiViewV1 quando autorizado; comandos de interação passam pelo servidor (alcance, sessão, concorrência etc.).
5. UX: componentes isolados; CORE injeta os slots. QA revisará regras de rede e regressões, com `pnpm test` e `pnpm test:e2e`.

Não houve mudança de dependências ou lockfile. As outras branches podem desenvolver normalmente com fixtures e integrar por PR depois.
