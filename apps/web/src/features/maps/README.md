# MAP-01 — Editor local de mapas

Protótipo independente para a primeira entrega MAP. Não altera o lobby, servidor, board compartilhado nem manifestos/lockfile. Utiliza React e Canvas 2D, regras de terreno do pacote world e o mapa demo original do projeto.

## Abrir agora

A partir da raiz da branch `work/maps/2-editor`:
```sh
pnpm install --frozen-lockfile
pnpm --filter @gnobos/web dev
```
Abra **http://127.0.0.1:5173/src/features/maps/preview.html**.
Não é necessário subir o servidor Colyseus.

Ou compile a prévia independente:
```sh
pnpm --filter @gnobos/web exec vite build --config src/features/maps/vite.preview.config.ts
```
Os arquivos saem em `apps/web/dist/map-preview`. Sirva essa pasta estaticamente e abra `preview.html`. Não requer deploy. O build principal do jogo continua separado; o editor ainda não foi incorporado ao shell.

## Fluxo do mestre
1. Abra o mapa de exemplo ou importe PNG/JPG/WebP (botão, arraste arquivo ou cole imagem no editor).
2. Defina pixels por célula e origem X/Y. Só células completas participam; alinhar de novo limpa as colisões, com aviso e undo. A imagem é preservada.
3. Escolha Parede completa (ambos), Movimento (vermelho) ou Visão (azul).
4. Pincel contínuo, retângulo e preenchimento editam áreas. Borracha ou “Remover bloqueio” limpa apenas a camada selecionada. Cada arraste é uma ação de histórico (até 40), não centenas. Desfazer/refazer também recupera uma mudança de grade. A imagem não é editada.
5. Entrada define uma célula livre para o aventureiro. Testar esconde máscaras de edição e permite clicar para mover. A rota contorna paredes em quatro direções e anima a cada passo; bloqueios de visão **não** são bloqueios de movimento.
6. Salvar projeto exporta `*.gnobos-map.json` com imagem embutida, grade e ponto de entrada. Abra o JSON para recuperar. Não é armazenamento persistente automático; confirmação ao substituir um mapa editado não exportado.

Apenas imagens locais PNG/JPEG/WebP: até 8 MiB, 8–4096 px por lado e grade de até 65.536 células. A fonte raster respeita proporções e dimensão intrínseca; MIME e assinatura são verificadas, depois o navegador decodifica e confere a resolução real. Não há upload nem transmissão a terceiros.

## Contrato MAP / CORE

`packages/world/src/maps/document.ts` exporta **MapDocumentV1**: schemaVersion, id, title, image (demo ou raster com MIME, dimensões e dataUrl), alignment (cellSize/originX/originY), grid (width, height, cells row-major de máscara 0–3), spawn (célula livre ou null). `validateDocument` cria cópia validada, `serializeMap` e `restoreMap` roundtrip JSON. `createRasterMap` gera grade inicial aberta. `realign` reinicia máscara de grade com nova geometria. `editor.ts` tem comandos puros e histórico.

`MapEditor({initialDocument?, onDocumentChange?})` recebe documento já validado e notifica alterações **confirmadas**. Nenhuma dependência de Colyseus; não exporta estado em progresso ou o histórico a outros componentes. Inicial é lido na montagem; para trocar de cena controlada, use uma key por ID/revisão. Entrada e imagem são parte do domínio MAP. O editor importa domínio diretamente por caminho relativo até o CORE aprovar novo export do workspace; não modificamos package.json.

### Integração posterior
CORE #1/#8 entrega SceneViewV1 e Board/slots, e está em revisão em outra branch. Após merge, o CORE/MAP precisa:
- aprovar export `@gnobos/world/maps` ou equivalente sem duplicar domínio; criar PR de integração;
- inserir editor no slot de mestre com autorização real; cliente envia ação de publicação, **servidor** valida papel, schema, imagem e limites e atualiza cena/revisão. Gerenciar imagem como asset autorizado, não como dado retransmitido a cada patch;
- projetar somente o mapa ativo autorizado para a sessão de jogador, separando imagem e informação de colisão/visão que puder ser exposta. Nunca enviar mapa não publicado. Adaptar Board para render de imagem, geometria de alinhamento e navegação válida;
- validar movimento pelo servidor usando máscara dinâmica, mapas com spawn/limites e atualização concorrente; testar dois navegadores e que jogador não consegue publicar alterações;
- integrar fog individual e portas em tarefas futuras.

O preview não tem login, persistência no servidor ou fog; camada de visão é apenas a máscara editável. Mapas gerados/importados Tiled/UVTT, polígono e pincel com espessura ajustável ficam para etapas posteriores. Nenhum asset de terceiros incorporado.

## Testes reproduzíveis
```sh
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
# Em outro terminal com Vite dev ativo:
node apps/web/src/features/maps/preview-test.mjs
```
O teste de preview usa Playwright, gera PNG/JPEG/WebP originais em canvas, checa pintura, máscaras, histórico, preenchimento, movimento, exportação/restauração, importação e alinhamento. Para servir o build, defina MAP_PREVIEW_URL para a URL estática de preview.html. Para Chromium alternativo, defina CHROMIUM_PATH. MAP_SCREENSHOT (opcional) salva uma captura local; nenhuma captura ou imagem enviada ao repo.
