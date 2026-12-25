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

## MAP-02 — geração procedural de cenários

Na branch `work/maps/10-generator`, clique em **Gerar mapa** na barra superior. Escolha:
- **Masmorra** ou **Mapa vazio**;
- Pequena (30×22), Média (44×32), Grande (64×44), ou dimensões personalizadas de 12–96 × 12–80 células;
- meta de 2–24 salas e corredores com 1–3 células de largura na masmorra;
- Cripta de pedra, Ruínas com musgo ou Templo de arenito; a paleta é exclusivamente visual;
- semente de até 64 caracteres (botão ↻ gera outra).

A prévia informa quantas salas couberam. Em mapas menores a meta pode não caber; aumente a área ou diminua o número de salas. O gerador rejeita uma área incapaz de comportar duas salas. **Usar este mapa** converte o resultado em um PNG original e um documento com grade, colisões e entrada inicial. O mestre pode pintar colisões e usar Testar/Salvar projeto / Abrir projeto normalmente. Não edita a arte raster.

A lógica pura está em `packages/world/src/maps/generator.ts`: algoritmo v1 FNV-1a/Mulberry32, partições BSP e conexões ortogonais por árvore geradora mínima. O mapa vazio tem piso livre; nas masmorras, perímetro é fechado, parede bloqueia movimento e visão, todas as salas e células livres são conectadas. Nenhuma dependência adicional: sem necessidade de ROT.js para esta versão. Os parâmetros semente, versão, geometria original, meta de salas e corredores/paleta ficam no campo opcional `generation` de MapDocumentV1. Metadados são origem, não substituem o grid editado. Realinhar ou pintar preserva o documento original gerado; regenerar deliberadamente descarta edições mediante confirmação se não exportadas. O mesmo algoritmo/configuração reproduz o raster e o grid inicial. Sem garantia de resultado idêntico após futura mudança de versão de algoritmo.

Arte feita em Canvas original (generated-art.ts), sem assets externos ou chamada a IA/serviço. A saída respeita os limites já adotados no editor (PNG de até 8 MiB, 4096 px por lado, 32px/célula); imagens novas usam ID exclusivo para documentos.

### Teste do gerador
```sh
# Com Vite dev ativo, ou MAP_PREVIEW_URL apontando para o preview estático compilado:
node apps/web/src/features/maps/generator-test.mjs
```
Testa presets, validação da semente, reprodução do grid e PNG, avatar por clique, pintura, mapa vazio, exportação/restauração. A suite Node testa 45 combinações de sementes/geometria/corredores, BFS de conectividade e máscaras. MAP_GENERATOR_SCREENSHOT e MAP_GENERATED_SCREENSHOT opcionais salvam screenshots locais; nenhuma captura no repositório.

Esta PR é empilhada sobre MAP-01 (#9), esperando revisão do editor. CORE (#8) também está em revisão. Nenhuma alteração de servidor, manifestos, shell ou main. A integração do mapa na mesa e importação Tiled/UVTT permanecem tarefas posteriores.

## MAP-04 — importar mapas Universal VTT
Clique em **Importar UVTT** ou arraste um arquivo .uvtt, .dd2vtt ou .df2vtt. A aplicação lê a imagem base64 PNG/WebP, escala, origem e segmentos de paredes/objetos. As portas fechadas pintam a máscara; portas abertas não pintam. Paredes no limite da imagem não consomem células; paredes exatamente sobre linhas da grade interna pintam um dos lados. A importação é uma aproximação: revise as células coloridas e use o pincel/borracha e Testar antes de publicar. Uma porta aberta não apaga outra parede sobreposta. Luzes e portais dinâmicos não são importados como entidades. Arquivos fora dos limites ou ilegíveis não substituem o documento atual. A arte pertence ao arquivo fornecido pelo mestre; nenhum pacote externo incluído.

Use **Alinhar com o mouse** para mapas com grade desenhada. Clique num cruzamento e depois no cruzamento imediatamente vizinho, na mesma direção horizontal ou vertical. A posição da grade é calculada a partir da escala e da âncora. Se houver colisões, confirme o reinício da máscara; Desfazer recupera a versão anterior. O modo de alinhamento oculta temporariamente a máscara e a grade do editor para facilitar a escolha. Também é possível inserir valores manualmente.

Teste: com a versão local de preview em execução, `CHROMIUM_PATH=/tmp/chromium node apps/web/src/features/maps/uvtt-test.mjs`. Para preview estático, `MAP_PREVIEW_URL` pode apontar para preview.html servido por HTTP. Fixture original com origem não-zero, raster, parede, verificação de colisão, rejeição de arquivo inválido, export, alinhamento, undo e restore.

[Formato UVTT documentado por Arkenforge](https://arkenforge.com/universal-vtt-files/), [Foundry](https://foundryvtt.com/packages/dd-import/) e [Roll20](https://help.roll20.net/hc/en-us/articles/360039243994-Sizing-and-Aligning-Maps) como referências de fluxos. Sem copiar código ou interface desses produtos.

## MAP-05 — máscara rápida de terreno e benchmark Atlas

O fluxo prioriza marcar a área que se pode explorar, em vez de redesenhar todos os contornos.

1. Importe imagem ou UVTT. Se necessário, alinhe a grade **antes** de marcar piso.
2. Escolha a camada: parede completa (movimento + visão), movimento ou visão.
3. Clique **Bloquear tudo e escavar** e confirme. Apenas a camada escolhida é preenchida; o editor já seleciona Retângulo + Liberar.
4. Arraste para liberar quartos e corredores. Pincel e Borracha têm espessura de 1, 3, 5 ou 7 células; o traço interpola posições e recorta nas bordas.
5. Para contorno irregular, escolha **Polígono**, clique nos centros dos quadrados, feche no ponto inicial ou use Aplicar polígono. Há prévia, remoção do último vértice e cancelamento. Polígonos degenerados, repetidos ou com auto-interseções são rejeitados sem modificar o mapa. Clique Bloquear para repor obstáculos.
6. Ajuste opacidade das colisões para ver o raster; navegue com **Mover mapa** (ou botão central) e roda do mouse, com ponto de zoom sob o cursor. Enquadrar retorna à visão geral. Nenhuma tecla obrigatória.
7. Teste o caminho com o avatar, corrija e salve. Bloquear/liberar/inverter toda a camada e cada forma/traço completo são um único undo. Entrada é realocada para primeira célula livre quando bloqueada; volta integralmente ao documentar histórico por undo. Se não houver nenhuma célula livre, a entrada fica nula.

O documento mantém a versão 1, a imagem original e máscaras de célula independentes. Não há mudança no contrato de publicação; CORE apenas precisa incorporar este PR. A UI continua como editor local/rastreamento de rascunho; fog, portas dinâmicas e paredes por aresta são tarefas futuras. O limite de 64 vértices por polígono evita custo excessivo.

### Benchmark funcional (24/12/2026)
- [Atlas: paredes e portas](https://atlas-vtt.dev/docs/guides/walls-and-doors): o modo de preparação por recorte de pisos, formas retangulares/irregulares, alternância e histórico inspira o novo fluxo. Gnobos pinta células livres/bloqueadas em vez de gerar segmentos vetoriais.
- [Atlas: importar mapa](https://atlas-vtt.dev/docs/guides/map-files) e [alinhar cena](https://atlas-vtt.dev/docs/start/scene-from-map): UX com importação de metadados e alinhamento visual. Gnobos já permite UVTT e dois pontos na imagem; detecção automática de tamanho/origem da grade é próximo experimento, com confirmação antes de alterar a máscara.
- [Atlas: licença](https://github.com/atlas-vtt/atlas-vtt/blob/main/README.md): o projeto declara AGPL-3.0-only; não reutilizamos código, assets, identidade visual ou algoritmos particulares do Atlas. Todo o código deste PR é original e preserva o MIT do Gnobos.
- Próximos benchmarks: polígonos por aresta e portas que atualizam caminho e oclusão; biblioteca de cenas com navegação rápida; autoalinhamento com estimativa/confiança e opção manual. Essas alterações exigem CORE/POI e validação de visibilidade (não publicar dados de segredos a todos).

### Teste do fluxo de área
Com Vite ativo, execute:
```sh
node apps/web/src/features/maps/area-test.mjs
```
Verifica camada cheia, escavação, espessura, polígono, desfazer/refazer, cancelamento, inversão de camada, rota contornando bloqueios, zoom/pan sem alterações e opacidade visual. Os três previews anteriores continuam separados.

## MAP-06 — iluminação dinâmica e neblina
Benchmark: [Atlas — visão de tokens e memória](https://atlas-vtt.dev/docs/guides/vision), [luzes e escuridão](https://atlas-vtt.dev/docs/guides/lights). A implementação é original e usa a máscara de visão de Gnobos, sem código/arte do Atlas ou nova dependência.

1. Abra o editor, escolha **Luzes** e clique numa célula que permita visão para criar uma fonte. Clique no marcador ou na lista para selecionar.
2. Configure alcance (1–24 células), cor, acesa/apagada; remova a fonte e desfaça se necessário. Há até 32 fontes por cena.
3. Defina Dia, Penumbra ou Escuridão (luz ambiente) e se a exploração será lembrada; alterne a prévia de iluminação no modo mestre. A prévia do mestre mantém o mapa visível, com áreas escuras atenuadas.
4. Clique **Visão do jogador**; os controles de edição são ocultados. Configure alcance visual (até 32 células), visão no escuro e tocha portátil. Clique em células visíveis para explorar, ou em Mover mapa para navegar sem movimentar o avatar.
5. O mapa exibe áreas visíveis conforme distância, luz e linha de visão; áreas antes visitadas ficam escurecidas; áreas desconhecidas permanecem opacas. Use Esquecer exploração para reiniciar a memória e Voltar à visão do mestre para editar.
6. Salve o projeto: o documento contém a configuração de iluminação (campo opcional versionado, validado) e fontes de luz, mas não a memória do personagem de teste. Mapas antigos continuam válidos. Realinhar a grade remove posições das luzes, preservando ambiente e preferência de memória; undo recupera o estado anterior.

### Algoritmo e limites
- `packages/world/src/maps/lighting.ts`: raio supercover na grade, oclusão pela máscara de visão (uma parede terminal é visível, outra atrás não; dois bloqueios laterais impedem vazamento diagonal). Movimento e visão continuam independentes. A posição de origem opaca não propaga visão/luz; coloque tochas em células livres de visão. Alcance circular, nível luminoso decai da região interna até a borda; luz mais forte vence, sem mistura física de RGB. Luz ambiente de dia cobre o raster; visão noturna simulada não aplica regras D&D automáticas.
- Campo estático é reutilizado enquanto o mapa/configuração não muda; luz do token e visão recalculadas na posição do personagem. O render trabalha por células e não faz ray tracing, penumbras suaves, sombras de altura ou oclusão por arestas. 
- Memória local e isolável para cada observador no domínio; a UI demonstra um personagem. A prévia só é simulação, não autorização. O mestre tem o raster completo no navegador; não use este preview para ocultar segredos de jogadores reais.
- Sem fog manual por desenho, luzes UVTT importadas, visão compartilhada de grupo, neblina persistente de sala, portas ou iluminação no multiplayer neste PR.
- Smoke: `node apps/web/src/features/maps/lighting-test.mjs` com Vite ativo (MAP_PREVIEW_URL opcional). Testa luz, oclusão, tocha, visão no escuro, memória, UI, exportação/importação e undo.

### Contrato proposto ao CORE (não implementado)
1. Armazenar mapa/iluminação no servidor, validar e projetar exclusivamente dados públicos. Maestro ajusta configuração e fontes por comandos versionados/autorizados; jogador não controla o alcance/posição de outros. Resolver ficha, efeito e alcance no servidor e limitar fontes/consultas.
2. Manter máscaras de visibilidade e memória por ID de personagem e revisão da cena; em cada movimento/alteração de luz/parede, calcular visão autoritativa. A memória não deve ser compartilhada por acidente e deve persistir por identidade/revisão quando a persistência existir. Entrada tardia e reconexão recebem apenas estado autorizado.
3. Não colocar imagem integral, grade completa, fontes não descobertas ou segredos dentro do schema público. Dividir o raster em células/blocos no servidor com recortes que **não** incluam pixels ocultos (inclusive bordas/margens); enviar somente pixels, máscara e entidades visíveis/exploradas permitidos. Um overlay opaco aplicado a uma imagem integral no cliente não é privacidade.
4. Comandos de movimento devem evitar servir como oráculo de terreno oculto. Servidor rejeita destinos não autorizados e não retorna motivo que revele parede/inimigo desconhecido; cliente recebe apenas rotas/posições permitidas. Exploração individual é default; compartilhar visão exige política explícita do mestre.
5. Testar dois observadores com áreas vistas distintas, terceiro fora da sala, reconexão, mudança de revisão, replay de comandos, ausência de bytes/entidades secretas no transporte. Depois adaptar Phaser e usar os mesmos testes de domínio. A publicação atual não transmite a configuração de luz nem protege a cena: atualizar CORE antes de oferecer modo fog em multiplayer.

### MAP #31 — Neblina manual e portas

- **Neblina:** selecione Ocultar (roxo), Revelar (verde) ou Automático e arraste o pincel. Também é possível aplicar a cena inteira; cada gesto é uma operação de histórico. Ocultar prevalece sobre visão e memória; Revelar mostra explicitamente a célula mesmo na escuridão ou atrás de parede; Automático volta a usar a visão normal. A memória ocultada é descartada.
- **Portas:** clique numa célula para criar uma porta fechada. Selecione a existente e ajuste estado e orientação. Cada porta substitui os dois bits da célula (fechada = 3, aberta = 0); remover restaura a máscara pintada. É uma aproximação por célula, não um segmento, e a arte raster de uma parede não é redesenhada.
- **Visão do jogador:** clique em uma porta visível, ortogonalmente adjacente, para alternar o estado; clique além da porta aberta para atravessar. O estado de teste é uma cópia local, não altera o documento do mestre. Ao sair e entrar, as portas voltam ao estado configurado.
- **Luzes:** opção Tremulação de chama por fonte; tocha portátil também pulsa suavemente. Alteração apenas visual, não altera alcance, detecção ou memória. Respeita preferência de movimento reduzido inicial do navegador.
- JSON v1: `doors?: Door[]` (máx. 256; IDs e células únicos), `fog?: {schemaVersion:1,cells: (0|1|2)[]}`, `lighting.lights[].flicker?: boolean`. Realinhar apaga metadados posicionais, com undo. Projetos antigos continuam legíveis.
- CORE: derive `effectiveGrid` no servidor antes de movimento, iluminação e visão; valide comandos e proximidade sob autoridade, inclusive portas ocupadas por outros avatares. Aplique `applyManualFog` e `maskHiddenMemory` antes de projetar dados por destinatário. Revelação manual nunca autoriza POIs secretos por si só. Não enviar documento GM, raster integral ou máscara bruta ao jogador. A importação UVTT ainda aproxima portas como máscara estática; conversão de portal em porta interativa requer revisão de geometria. O servidor e compartilhamento entre personagens não estão integrados nesta entrega.
- Smoke extra: `CHROMIUM_PATH=/caminho/chromium MAP_PREVIEW_URL=http://127.0.0.1:5173/src/features/maps/preview.html node apps/web/src/features/maps/scene-controls-test.mjs`.

### MAP #33 — Grupo de teste e projeções para CORE

Na **Visão do jogador**, adicione um segundo aventureiro, escolha **Alternar personagem** para controlar cada um por clique e marque **Compartilhar visão do grupo** para observar a união das perspectivas. Os perfis (alcance, darkvision, tocha), posições e memórias são independentes; a tocha de qualquer um ilumina fisicamente regiões alcançáveis. Desmarcar compartilhamento volta à memória própria, sem copiar a exploração alheia. Interagir com portas exige a visão individual e proximidade, não apenas a visão emprestada. A porta não fecha se o segundo personagem ocupa sua célula. A prévia não afeta o mapa salvo, nem representa sessões remotas. Dois personagens de teste; domínio até 16 emissores por cena.

**Contrato interno (não é protocolo público):**
1. O servidor deriva a grade efetiva e seleciona participantes autorizados da cena, incluindo emissores físicos válidos. `computePartyVision(grid, staticLight, observers, fog)` retorna campos privados por personagem; o campo de iluminação contém dados da cena inteira. Nunca serialize esses campos para jogadores.
2. `updateSceneExploration(identity, frames, previous, remember, fog)` mantém uma máscara por ID estável de personagem. A identidade inclui ID da cena, revisão imutável da imagem, alinhamento e dimensões. Trocar imagem/cena/alinhamento reinicia a memória mesmo quando a grade tem tamanho igual. A chave e a máscara vêm do servidor; não de mensagens do cliente.
3. `partyPerspective(frames, exploration.memory, idsAutorizados)` deriva a união temporária de visão e memória. A lista é decidida pelo servidor (um personagem próprio, ou grupo autorizado pelo mestre); não aceitar IDs fornecidos pelo jogador sem validação. A união não modifica as máscaras.
4. `projectSceneCells(grid, perspective, doors)` constrói objetos explícitos apenas para células **atualmente visíveis** e portas visíveis, sem dados dinâmicos de regiões lembradas. Não inclui IDs de portas secretas se fora da visão. Regras de portas secretas e POIs exigem filtro adicional de autorização antes desta função.
5. `projectRasterTiles(decodedRGBA, grid, alignment, perspective)` é um iterable de recortes exatos das células visíveis ou lembradas, sem margem, imagem original ou pixels desconhecidos. A imagem deve ser imutável na revisão da identidade; caso seja substituída, reiniciar memória antes de recortar. Nunca use um recorte bruto em JSON como transporte final; codifique PNG/WebP no servidor em batches com limites de bytes, cache por revisão e destinatário, e descarte assets não autorizados. Imagens decodificadas até 4096 px, células completas. O cálculo não é autorização de acesso geral: ainda validar sessão, papel, ownership, grupos e cenas no servidor.
6. Integração depende do CORE: retirar o raster integral e máscara integral de qualquer schema/URL público quando a neblina estiver habilitada; mudanças de grupo não revogam bytes já recebidos pelo cliente. Usar projeções separadas mestre/jogador, validar ausência de pixels/POIs/IDs secretos no transporte, inclusive reconexão e troca de cena.

Teste de navegador: `CHROMIUM_PATH=/caminho/chromium MAP_PREVIEW_URL=http://127.0.0.1:5173/src/features/maps/preview.html node apps/web/src/features/maps/party-vision-test.mjs`.

### MAP #35 — Biblioteca de cenas locais

No editor independente, clique em **Cenas** para criar, renomear, duplicar, excluir ou alternar mapas. Cada cena possui documento próprio e mantém imagem, colisões, portas, fog e iluminação. O mapa selecionado é restaurado ao reabrir o navegador. Aventura v1: até 24 cenas e 48 Mi caracteres JSON; o arquivo de mapa individual continua compatível.

O autosave usa IndexedDB da origem atual. Uma revisão persistida e transação compare-and-swap impedem sobrescrita silenciosa por uma aba antiga; em conflito, exporte sua cópia e recarregue. Exporte a aventura para backup e importe novamente com confirmação de substituição. A importação verifica também as dimensões reais das imagens. O estado dos personagens de teste, exploração e histórico de undo não é persistido por cena. Não é sincronização de campanha, não é backup remoto e limpar dados do navegador apaga o armazenamento.

Domínio em `packages/world/src/maps/adventure.ts`; persistência em `adventure-storage.ts`; integração no standalone via `AdventureLibrary.tsx`. CORE pode reaproveitar o formato validado, mas deve associar cenas à sala, aplicar ACL e revisão autoritativa, não enviar documento GM aos players. Nenhuma alteração em CORE neste PR.

Smoke: `CHROMIUM_PATH=/caminho/chromium MAP_PREVIEW_URL=http://127.0.0.1:5173/src/features/maps/preview.html node apps/web/src/features/maps/library-test.mjs`.
