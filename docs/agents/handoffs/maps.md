# Handoff — MAP

- Issue: [#10](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/10) MAP-02
- Branch: `work/maps/10-generator`
- PR: [#11](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/11), base `work/maps/2-editor` (PR #9)
- Estado: EM REVISÃO — entrega MAP-02 implementada; ainda não integrada na main.
- Sessão: LIBERADO (MAP-20261224-B encerrada)
- Base: `6b44a63be164531fe2543b722f7912f0474b29be` (MAP-01, PR #9 em revisão). Main consultada: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`.
- Checkpoint anterior: `4aa008fb03f2ad6f498690d21a02ab61d5e3a31b` (gerador de domínio); este commit (UI / raster / testes / documentação).
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Arquivos: packages/world/src/maps/{generator,document}.ts, packages/world/test/maps-generator.test.ts, apps/web/src/features/maps, guia/handoff/fragmento MAP.

## Feito
- MAP-01 está preservado na branch anterior; editor local com importação, ferramentas, alinhamento, histórico, teste por clique, export/restore.
- MAP-02: gerador puro BSP + conexões ortogonais, seed versionada, 3 presets e dimensões customizadas, meta de salas, corredor de 1–3 células, mapa vazio. Paredes fecham movimento e visão, todas as células livres conectadas.
- Diálogo Gerar mapa com preview, paletas originais de pixel art; PNG criado no navegador e documento no editor. Metadado opcional generation sobre origem, independente da máscara editada.
- [Guia de execução e testes](../../../apps/web/src/features/maps/README.md) e [changelog da issue](../changes/10-maps-generator.md). Nenhuma nova dependência.

## Testes finais (local)
- pnpm typecheck: aprovado.
- pnpm test: **20/20** (10 base, 6 MAP-01, 4 MAP-02; 45 configurações do gerador verificadas quanto à conectividade/perímetro).
- pnpm build: aprovado jogo base, aviso preexistente de chunk Phaser/SDK >500 kB, sem falha.
- pnpm --filter @gnobos/web exec vite build --config src/features/maps/vite.preview.config.ts: aprovado (standalone).
- CHROMIUM_PATH=/tmp/chromium pnpm test:e2e: **1/1**, dois clientes.
- CHROMIUM_PATH=/tmp/chromium node apps/web/src/features/maps/generator-test.mjs: aprovado no Vite dev e preview estático via MAP_PREVIEW_URL. Repetição de seed confirma PNG e máscara idênticos, click route, edição/blank/save/restore.
- CHROMIUM_PATH=/tmp/chromium node apps/web/src/features/maps/preview-test.mjs: aprovado no build estático; regressão do editor MAP-01.
- Inspeção visual local do diálogo e mapa; Chromium temporário e screenshots não incorporados ao projeto. CI remoto e revisão independente pendentes.

## Pendências / riscos
- #11 é empilhado sobre #9 por dependência; não fazer merge automático. CORE #8 e MAP #9 aguardavam revisão, não alterar essas branches. Após #9 integrado, reavaliar base/diff de #11 para revisão sem duplicar commits.
- Meta de salas pode ficar menor que o alvo quando o tamanho não comporta; a prévia informa a quantidade. Em dimensões mínimas a masmorra pode ser rejeitada. Mapa vazio não tem perímetro de parede por definição.
- Colisões editáveis; desenho raster gerado não é um editor de arte. Nenhum fog real, porta, Tiled/UVTT, multiplayer de mapas, persistência ou deploy. Metadados descrevem a geração original; edições posteriores não são refeitas pela seed.
- Contrato futuro CORE/MAP não exige regenerar ao carregar: utilizar grade validada e PNG fornecido, metadado opcional de proveniência.

## Próximo passo exato
1. Revisar e integrar PRs #8 e #9 via mantenedor autorizado, repetir CI e testes locais; revisar/rebase coordenado (não force-push) de #11 ou ajustar base após #9, verificar diff, depois integrar.
2. Próxima tarefa compartilhada CORE/MAP: registrar documento validado e export do pacote world, adaptar SceneViewV1/asset e render de imagem/alinhamento, publicação com autorização de mestre, servidor usando grade dinâmica, dois clientes, teste de sigilo.
3. Tiled/UVTT, portas e neblina individual ficam em tarefas próprias. Se a revisão de CORE/MAP continuar pendente, importador local pode ser desenvolvido em branch empilhada própria.

## Transferência
Código publicado nesta branch e PR #11. Leia head, diff, CI e comentários recentes; não repetir a parte já concluída. Ver [workflow](../WORKFLOW.md).

## MAP-04 — Universal VTT (#14)
- Branch: `work/maps/14-uvtt` sobre MAP-02 (#11); [PR #18](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/18) draft, sessão MAP-20261224-D LIBERADA, EM REVISÃO.
- Checkpoint inicial `ea815b71caa786cc82f2df215701deb4eb12bd32`; este commit registra testes/guia.
- Domínio importa .uvtt/.dd2vtt/.df2vtt, raster PNG/WebP, resolução/origem, paredes/objetos/portais fechados; converte segmentos para máscara editável. Paredes em bordas de células interiores aproximadas para o lado positivo, bordas externas já são bloqueadas. Portais abertos não pintados; luzes ignoradas. Sem contrato de arestas/portas dinâmicas.
- Editor aceita botão/arrastar arquivo, valida dimensões reais da imagem; alinhamento por dois cruzamentos adjacentes, reset com confirmação e undo.
- Testes locais finais: `pnpm typecheck` aprovado; `pnpm test` 24/24 (4 novos); `pnpm build` aprovado (alerta preexistente de chunk); build Vite preview independente aprovado. `CHROMIUM_PATH=/tmp/chromium pnpm test:e2e` 1/1. Preview browser: uvtt-test.mjs, preview-test.mjs, generator-test.mjs todos aprovados (servido localmente por HTTP). Chromium temporário fora do repo; nenhuma dependência nova.
- Limitações: conversão de segmentos para células não é fiel aos bloqueios por aresta; revise corredores e portais; portas abertas sobre paredes contínuas não removem essas paredes automaticamente. Não valida fontes reais de todos os exportadores, fixture original; PNG/WebP <=8 MiB, dimensão <=4096 px, até 65.536 células. Não importa luzes/Tiled nem oferece fog/persistência. Integração de publicação depende de #13 ainda em revisão.
- Próximo passo: revisão independente do #18 e dependências #9/#11; reexecutar testes e revisar rasterização de paredes/corredores. Depois integrar CORE-MAP #13 e #18 de modo coordenado (não force-push). Planejar bloqueios por aresta e portas com CORE/POI e import Tiled em issues separadas.
- Como retomar: [guia do editor](../../../apps/web/src/features/maps/README.md), [fragmento changelog](../changes/14-maps-uvtt.md). Não alterar main sem revisão.

## MAP-05 — área jogável e navegação (#27)
- Branch `work/maps/27-area-editor` sobre MAP-04 `73cb726` (#18). Estado EM REVISÃO; sessão MAP-20261224-AREA LIBERADA após publicação. Checkpoint: head da branch, veja o PR da issue #27.
- Adaptação original de benchmark Atlas: bloquear tudo da camada escolhida e escavar pisos, brush/erase de 1/3/5/7 células, retângulo, polígono de centros por cliques com prévia e confirmação, inverter/liberar tudo. Preserva máscara de visão/movimento, MapDocumentV1, undo e entrada válida.
- Pan com ferramenta ou mouse central, zoom sob o cursor até 400%, enquadrar e opacidade visual. Sem dependências novas, sem código/assets do Atlas, sem alterações CORE/POI/CHAR/RULES.
- Testes locais: pnpm typecheck, pnpm test 29/29, pnpm build (aviso chunk Phaser), pnpm test:e2e --workers=1 1/1 (mesa da base) e build Vite de preview. Preview de área e regressões MAP-01/gerador/UVTT em Chromium 158. Uma asserção de teste inicial contava incorretamente a largura do pincel, corrigida com contagem da região; outra esperava restauração de spawn após uma pintura/borracha, corrigida para verificar grade e spawn válido (undo é que restaura spawn).
- Limites: polígonos em células (não paredes por aresta); espessuras quadradas; sem autodetecção de paredes/grade, sem portas reais, fog ou persistência na rede. Modo de desenho não precisa teclado; teste realizado por mouse em desktop. 
- Próximo: CORE incorporar este PR à candidata #19 quando sessão ativa liberar; validar editor na mesa com dois clientes, publicação e UVTT. MAP/CORE definir contrato de arestas/portas (para corredor estreito e luz/visão) antes de implementar. Explorar detecção de grade com fontes originais e confirmação/ajuste manual. Ler [README do editor](../../../apps/web/src/features/maps/README.md) e [changelog](../changes/27-map-area.md).

## MAP-06 — iluminação dinâmica e neblina (#29)
- Branch `work/maps/29-light-fog` sobre #27/#28 `bb769f8`. Sessão MAP-20261224-LIGHT LIBERADA após publicação, estado EM REVISÃO.
- Novo domínio `lighting.ts`: raio supercover, distância, oclusão pela máscara sight, luz estática cacheável, tocha, ambient day/dusk/dark, alcance e darkvision, memória por observador. Até 32 fontes, radius 24, sight 32, sem novas dependências.
- Campo opcional lighting versionado validado no MapDocumentV1, preserva compatibilidade de mapas antigos e save/restore; realinhamento limpa coordenadas de luz. Sem estado de exploração no arquivo. Editor permite adicionar/selecionar/cor/raio/ligar/remover e ver prévia de mestre/um jogador, controles de edição escondidos na prévia.
- Testes locais: typecheck, pnpm test 34/34, build (aviso preexistente Phaser), pnpm test:e2e --workers=1 1/1 da mesa base, build Vite dedicado, smoke iluminação e quatro previews de regressão; Chromium 158. Teste inicial de UI precisava aguardar o efeito de reset de memória; espera corrigida, sem alteração da regra.
- Limites: fog simulado localmente, não segurança de transporte, sem sombra por arestas/altura/ray tracing, efeitos de D&D, fog manual ou sincronização. CORE #19 em sessão concorrente — não tocar caminhos compartilhados até liberar. Campo opcional precisa de integração ao prepareScene e publicação; não alegar que light/fog é autoridade na rede. 
- Próximo passo: CORE implemente projeção por observador (rasters recortados no servidor, nenhuma imagem integral/grade/POI escondido no schema público), persistência e teste dois jogadores com visões distintas / reconexão; detalhes em README da feature. Revisar #29/#28/#18 e incorporar de modo coordenado.

## MAP — Neblina manual e portas (#31)
- Branch `work/maps/31-fog-doors` sobre #30, base `4fa2678e6a798f0edd9cc58b882c306c54290068`. Main consultada `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`; não alterada.
- Sessão MAP-20261225-FOGDOORS; LIBERADA após publicação do checkpoint. EM REVISÃO, não integrada. Alterações apenas em caminhos MAP.
- Domínio `scene-controls.ts`: portas validadas, grade efetiva, neblina manual e precedência sobre memória. UI: pincel de fog + operações globais, porta por célula com orientação e clique adjacente no modo jogador, tremulação cosmética da tocha e luz selecionada. Documento v1 retrocompatível, histórico e alinhamento. O estado da porta no teste não altera o documento.
- Limites: representação por célula; imagem da porta desenhada não é reconstruída; memória local não é proteção multiplayer. UVTT ainda converte portais em máscara estática. Visão de grupo e servidor dependem de CORE; não editar candidata concorrente sem transferência.
- Próximo passo: CORE + MAP em PR de integração própria, após revisão dos PRs empilhados. Implementar visão por destinatário (individual/grupo escolhidos pelo mestre), atualização autoritativa de portas com ocupação, recorte do raster/grade e filtragem de POIs por autorização, teste de ausência de segredos no transporte com dois clientes. Contrato proposto no README MAP. Não usar overlay de cliente como segurança.
- Testes finais locais: typecheck aprovado, 38/38 Node, build e build isolado aprovados (aviso de chunk grande preexistente), E2E base 1/1, seis smokes de mapas (scene-controls, lighting, area, preview, generator e uvtt) aprovados em Chromium. Teste específico comprova porta bloqueando luz e visão, abertura por clique, fog manual, export e isolamento do estado de teste.

## MAP #33 — visão de grupo e projeções
- Branch `work/maps/33-party-vision` sobre #32, base `4375240527fa39a9f820b16d63e1cd15aa3a3562`. Main consultada `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`. Sessão MAP-20261225-PARTY LIBERADA após publicação. EM REVISÃO; não integrada.
- Domínio `party-vision.ts`: luz física dos emissores, FOV por observador, união explícita por IDs autorizados, memória por identidade de imagem/cena/alinhamento, DTOs de célula/porta atual visível, iterable de tiles RGBA recortados com regiões lembradas estáticas. Nenhum envio real de rede.
- UI: dois personagens locais com troca de controle e perfil, união reversível de visão/memória, porta exige proximidade e visão individual, impede fechar se o outro ocupa célula. Não exporta estado do teste.
- Testes de domínio: perspectiva individual/grupo, luz cruzada e parede, ocultar manual, memória não compartilhada, revisionamento, nenhuma exposição de pixels/margens/porta desconhecida. Typecheck, build, preview build, E2E base 1/1 e sete smokes Chromium (party-vision + seis anteriores) aprovados. Falha intermitente conhecida no teste CORE table.test.ts:24:113 ocorreu em execução do pnpm test (não é teste MAP; ver PR #21 na candidata).
- Limites: captura por célula, máximo 16 observadores no domínio/dois na prévia. A API pura exige identidade e IDs escolhidos pelo servidor; não é autenticação, não é camada de transporte. Nenhum dado de POI é projetado aqui. O recorte da região lembrada deve usar raster imutável da mesma revisão. Não publicar documento GM, raster integral, campos crus ou máscaras integrais. 
- Próximo passo: CORE #19 ainda em sessão concorrente, não alterar candidata. Após liberação/revisão das branches MAP empilhadas, integrar `party-vision.ts` no servidor: imagens decodificadas/validadas, memória por cena e personagem, recortes codificados com limites e autorização por destinatário, atualização e remoção de entidades com sigilo, dois clientes reais vendo áreas diferentes. Detalhes no README MAP. 

## MAP #35 — biblioteca de cenas e autosave local
- Branch `work/maps/35-scene-library` sobre #34, base `6df08103e4734daace66402cb3c87f3b0548a2c9`. Sessão MAP-20261225-LIBRARY liberada após publicação; EM REVISÃO. Somente arquivos MAP e domínio world; main e candidata CORE intactas.
- Formato AdventureV1 validado com multiplicidade de cenas, seleção, cópia independente, nome, exclusão, export/import. Persistência IndexedDB CAS, autosave coalescido e alerta de erro/conflito. Imagens importadas conferidas antes de substituir. UI no preview independente; editor individual continua disponível.
- Testes: typecheck e build completo/standalone aprovados; pnpm test 44/44 (2 novos). QA manual no browser: criar, nomear, alternar, recarregar, duplicar e conflito duas abas. Novo smoke automatizado presente, mas não executado com sucesso: Chromium local indisponível e download bloqueado 403. Import/export completo coberto no domínio, não verificado manualmente no browser.
- Limites: uma aventura local (até 24 cenas, 48 Mi caracteres), sem sincronização, backup remoto ou integração CORE. Undo e estado de teste/exploração não persistem na troca. Recomenda-se exportar backup.
- Próximo agente: não repetir CORE #19. Após liberação/revisão, integrar formato de cenas ao servidor com comandos GM, troca de cena autorizada, revisão por cena, assets validados e projeções específicas por jogador; relacionar POIs a cenas e planejar transições. Enquanto CORE ocupado, selecionar outra frente livre na matriz de trabalho. Leia README MAP e changelog #35.
