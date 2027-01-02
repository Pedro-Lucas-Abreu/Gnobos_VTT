# Handoff — CORE

- Issue: [#1](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/1)
- Branch: `work/core/1-integration`
- PR: [#8](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/8)
- Estado: EM REVISÃO — implementação concluída, não integrada na main.
- Sessão: LIBERADO (CORE-20261224-A encerrada)
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base da main no início: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Checkpoints: `4cd77c7de2e757063d004b518a63aa53d5f811f6` (protocolo/servidor); este commit (UI, projeção explícita e documentação).
- Arquivos: main.tsx, board.tsx, apps/web/src/core/*, apps/server/src/{access,table}.ts, teste core-contracts, packages/protocol, documentação CORE.

## Feito e decisões
- DTOs v1 e validadores de cena/comandos, autorização central por sessão real; preparação privada GM por unicast, nunca em TableState. ID é efêmero, não credencial.
- Entry point mínimo; lobby, hook de conexão/rota e TableShell separados. Board recebe cena pública estável e pontos de renderização de terreno/avatar/overlay; slots de UI por papel.
- Projeção explícita de cena remove campos alheios e copia células. Não é controle de acesso à cena: servidor deve validar antes de projetar.
- Documentação [INTEGRATION_V1](../INTEGRATION_V1.md), fronteiras e [changelog de issue](../changes/1-core.md).
- Sem dependências ou mudanças de lockfile.

## Testes executados (final)
- `pnpm typecheck`: aprovado.
- `pnpm test`: 13/13 aprovados (10 existentes + 3 CORE). Comando forjado, versão/grade, projeção sem campos secretos e transporte com 3 clientes.
- `pnpm build`: aprovado; aviso de chunk Vite > 500 kB (Phaser/SDK), sem regressão funcional.
- `CHROMIUM_PATH=/tmp/chromium pnpm test:e2e`: 1/1 aprovado. Chromium temporário via pacote @sparticuz/chromium, não incorporado às dependências do projeto; duas sessões, clique e pausa, rota contornando parede.
- Os resultados acima são locais; consulte CI do PR para resultados remotos.

## Pendências / riscos
- PR ainda precisa de revisor e integração autorizada na main. Base continua funcional.
- Cena demo permanece local e pública; não há mapa dinâmico na rede, fog individual, autenticação persistente, sprites reais, puzzles/magias ou estado privado de feature. O canal GM é a fundação, não implementação geral de sigilo.
- As referências CHAR/RULES/POI são DTOs mínimos, não APIs de rede. Adapters Graphics não carregam spritesheet/texture ainda.

## Próximo passo exato
- Revisão CORE/QA: consultar PR #8, head/CI e diff; repetir typecheck/test/build/e2e; revisar segurança e inexistência de mudanças em outros domínios.
- Após merge autorizado: abrir tarefa CORE-02 junto de MAP #2 para adaptar documento de mapa validado ao servidor, cena autorizada e grade dinâmica, com controle exclusivo do mestre e teste real de dois clientes. Não avançar integração até MAP entregar o modelo.
- CHAR #3, RULES #4, POI #5 e UX #6 podem continuar em paralelo com fixtures, consumirão contrato após integração.

## Transferência
- Código publicado na branch remota e PR de revisão. Retome a mesma branch; confira o head recente e o diff antes de editar. Não faça force-push nem merge sem revisão. Veja [workflow](../WORKFLOW.md).

## Integração CORE-MAP — #12

- Branch: `work/core/12-map-publication`; [PR #13 (draft)](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/13).
- Estado: EM REVISÃO (sessão CORE-MAP-20261224-C LIBERADA após push).
- Base: CORE #8 e MAP #11 (que depende do #9), sem alterar branches de origem nem a main. Checkpoint inicial `878517fe620357669348e98633180a2fe2fa241e`; testes e ajustes neste commit.
- Editor acoplado à mesa: preparação local, publicação do raster e máscara pelo mestre, revisão de cena, reposicionamento na entrada/região acessível, sincronização de recém-chegados e reconexão. Reenvio de passos com contador esperado evita duplicação; consulta de cena limitada por sessão.
- Contrato atualizado em [INTEGRATION_V1](../INTEGRATION_V1.md); fragmento [#12](../changes/12-map-publication.md).

### Testes finais locais
- `pnpm typecheck`: aprovado.
- `pnpm test`: 25/25, incluindo dimensão/entrada inválida, player não publica, isolamento de salas, rejeição de revisão anterior e passo duplicado, movimento/parede, entrada tardia e reconexão com cena ativa.
- `pnpm build`: aprovado; aviso de tamanho de chunk Phaser/SDK.
- `CHROMIUM_PATH=/tmp/chromium pnpm test:e2e`: 2/2 aprovados; regresso da mesa anterior e dois clientes com mapa gerado, edição da máscara e PNG importado. Uma rodada anterior teve timeout intermitente de movimento; reenvio idempotente foi adicionado e rodada final passou. Chromium local temporário, não incluído no repositório.
- Inspeção visual da captura local do mapa publicado confirma raster e sprites. CI remoto e revisão independente pendentes.

### Limites e próxima tarefa
- O mapa ativo completo (imagem e máscara) é público para todos da sala; não há fog ou segredos dentro da cena publicada. Sem persistência, armazenagem de arquivos, troca entre várias cenas salvas, portas ou POI real; PNG normalizado <=8 MiB, servidor verifica assinatura/dimensões mas não decodifica os pixels por completo. Revalidar payload máximo e rate limits antes de deploy.
- **Revisor:** conferir PR #13 a partir de sua base e os PRs #8/#9/#11; repetir os quatro comandos, revisar segurança, races de revisão e limites da imagem. Retarget do #13 para main após integração autorizada de dependências. Não fazer auto-merge.
- **MAP seguinte:** importador UVTT/Tiled com máscara/segmentos de parede e arquivo local validado; comparar referência Dungeondraft/Foundry/Owlbear (licença e formato antes de usar). CORE seguinte: cenas persistidas/biblioteca e projeção de fog; POI/CHAR/RULES podem avançar em módulos isolados.
- Para retomar, confira head remoto, issue #12, PR #13, diff e CI; não faça force-push. Sessão do código liberada para revisão.

## CORE-06 — validação PNG (#22)
- Branch `work/core/22-png-validation` empilhada sobre #13 `fa31e1c`, dedicada aos achados QA; sessão CORE-20261224-PNG LIBERADA após checkpoint; não altera PR #13.
- Parser PNG restrito ao RGB/RGBA 8-bit, não interlaçado, valida assinatura, IHDR, tipo, CRC de chunks, IDAT contíguo, IEND, zlib com tamanho máximo calculado e filtros de linha; descarta metadata exceto sRGB válido. Não muda a cena/revisão se inválido. Usa Node zlib (sem dependência).
- Cooldown proporcional ao tamanho serializado do PNG: mínimo 500ms, aproximadamente 2 MiB/s por sessão/consulta ou publicação repetida, não é quota de banda global. Corrige polling do novo teste de publicação. A espera do teste base está no PR #21 separado.
- Testes locais finais: typecheck, 26/26 Node, build (aviso chunk), 2/2 E2E Chromium. Rodada E2E intermediária expôs rate limit indevidamente longo para mapa pequeno; corrigida fórmula e rodada final reaprovada.
- Limites: formatos PNG distintos devem ser re-renderizados no cliente; processamento síncrono limitado pelo tamanho, sem quota global por usuário/IP e sem armazenamento dedicado. Antes de deploy revisar limites de payload, paralelismo/custo memória e implementação em navegadores além do Chromium.
- Próximo: reviewer confirma bug original rejeitado e regressões, integra #21 e #13 + esta branch em sequência autorizada. Não fechar #22 antes de merge. Nenhuma mudança main/deploy.

## Candidata #19 — aparência na mesa
- Branch `work/core/19-candidate`; PR #25. Sessão CORE-20261224-INTEGRATE LIBERADA após push.
- Incorporado CHAR (head de `work/characters/3-creator`) e ligado `appearance:set` ao avatar da sessão. Ver INTEGRATION_V1 e changes/19-appearance.md.
- Testes (Node 24): `pnpm typecheck`, `pnpm test` 49/49, `pnpm build` e `pnpm test:e2e --workers=1` 3/3 aprovados.
- Pendências: QA independente; `packages/rules/test` fora do `pnpm test`; grimório (RULES) e POI ainda não ligados à mesa; teste `core-map-uvtt.spec.ts` do comentário na #19 ainda não adicionado; sem persistência; editor oculto continua animando em segundo plano; rótulos de nomes se sobrepõem em casas vizinhas.
- Próximo passo exato: adicionar `tests/core-map-uvtt.spec.ts` e incluir `packages/rules/test/*.test.ts` no script `test`; depois integrar POI com projeção no servidor.

## Recursos na mesa — 25/12/2026
- Branch `work/core/19-candidate`, PR #25. Sessão CORE-20261224-FINISH LIBERADA após push.
- Feito: rótulos sem sobreposição, aparência salva no navegador, sprites PNG, grimório (efeito cosmético), pontos de interesse com projeção no servidor. Pequenas mudanças nas branches CHAR, RULES e POI, incorporadas aqui. `packages/rules/test` entrou no `pnpm test`.
- Revisão por agente separado (sobre 5b1f6c8); os seis achados principais foram corrigidos. As correções não passaram por nova revisão independente.
- Testes (Node 24): typecheck, `pnpm test` 55/55, build e `pnpm test:e2e --workers=1` 4/4.
- Pendências: `tests/core-map-uvtt.spec.ts` não adicionado; sem persistência no servidor; porta aberta não muda colisão; `poi:save` sem revisão (edições muito rápidas podem se sobrepor); teste em celular real não feito.

## Dados na mesa — 25/12/2026
- PR #40 (19a8ce7) incorporado e ligado à sala (`dice:roll`, `dice:get`). Sessão CORE-20261225-DICE LIBERADA após push.
- Testes (Node 24): typecheck, `pnpm test` 64/64, build e e2e 5/5. Sem revisão independente nesta etapa; arraste do dado em toque não testado.
- Prontos para integrar e ainda fora da candidata: combate #39, MAP #28–#36, UX #26.
- Próximo passo exato: revisar e incorporar o combate (#39) usando o mesmo `RollLedger`, com turno, recursos e inimigos privados validados no servidor.

## Persistência e hospedagem — 25/12/2026
- Sessão CORE-20261225-HOSTING LIBERADA após push. Ver changes/19-persistence.md e README ("Jogar com amigos").
- Testes (Node 24): typecheck, `pnpm test` 66/66, build, e2e 6/6, `pnpm start` local respondeu. Docker sem daemon no ambiente: imagem não construída. Nenhum deploy feito.
- **Revisão de segurança independente PENDENTE** (o agente revisor parou por limite de uso). Fazer antes de expor a mesa publicamente por longo prazo: identidade/GM, projeção após retomada, abuso anônimo.
- Próximo: revisão acima; escolha de hospedagem pelo Pedro (precisa de disco persistente); depois combate #39, MAP #28–#36, UX #26.

## Correções da revisão de segurança — 25/12/2026
- Revisão por agente separado sobre 1d1bf19 feita. Corrigido: recarregar devolve o lugar ao dono; `TABLE_PASSWORD` para criar mesas; recusa criação com armazenamento cheio; membro ausente mais antigo dá lugar a novo; pausa preservada; arquivo danificado não vaza texto; fsync e nova tentativa de gravação.
- Limites restantes: sem limite por IP (com senha definida, só quem a tem cria mesas); mesas antigas não são apagadas automaticamente; as correções não passaram por nova revisão.
- Testes: typecheck, `pnpm test` 67/67, build, e2e 6/6.

## Neblina de guerra e portas — 26/12/2026

- Merge da pilha MAP #27–#35; servidor em `apps/server/src/world.ts`, contrato em `packages/protocol/src/map.ts`, cliente em `core/map-memory.ts`.
- Visão é do grupo (todos os personagens que não são do mestre), alcance 12, tocha 6 em cena escura ou ao entardecer.
- Testes locais: typecheck, `pnpm test` 88/88, build, e2e 7/7. Revisão independente feita; os achados foram corrigidos e as correções não passaram por nova revisão.
- Limites: posição do token do mestre e das magias continua visível a todos; reenvio completo de mapas grandes (4096 px) ainda pode levar segundos na primeira vez; publicar de novo zera a área explorada; biblioteca de cenas não integrada à mesa.
- Próximo passo: combate, fichas e conjuração (RULES #39–#48); depois UX #26.

## Combate na mesa — 26/12/2026

- Merge da pilha RULES #38–#47; `onCast` restaurado em `SpellCatalog`. Servidor em `apps/server/src/combat.ts`, contrato em `packages/protocol/src/combat.ts`, interface em `core/combat-panel.tsx`.
- Testes locais: typecheck, `pnpm test` 119/119, build, e2e 8/8.
- **Revisão independente do combate não concluída** (limite de uso). Fazer antes de tirar o PR de rascunho.
- Limites: ficha simples própria (não usa as fichas, ações guiadas nem o grimório de RULES #43–#47); dano sempre do tipo cortante, sem resistências; um ataque por ação; magias seguem só visuais.
- Próximo passo: revisão independente; depois ligar fichas e magias ao combate, ou UX #26.

## Revisão do combate, bestiário e sons — 26/12/2026

- Revisão independente de 75cc767 concluída; corrigidos: cura pela ficha, turno após remoção, turnos de ausentes, sondagem de inimigo oculto, caminho através de inimigo, entrada sobre inimigo, fantasmas após reinício, IDs sequenciais.
- Bestiário (`core/bestiary.ts`, números do SRD 5.1) e sons sintetizados (`core/sound.ts`, sem arquivos).
- As correções e as novidades não passaram por nova revisão. Ficha própria continua sendo definida pelo jogador, como ficha de papel.
- Próximo passo: avaliar a pesquisa de assets (sprites de monstros, efeitos, sons) com conferência de licença; ligar fichas e magias ao combate.


## Magias no combate — 26/12/2026

- Lista fechada em `packages/protocol/src/combat.ts`; resolução em `combat.ts`. Testes locais: typecheck, 121/121, build, e2e 8/8. Sem revisão independente.
- Simplificações: qualquer personagem pode conjurar; salvamento usa o bônus de iniciativa como Destreza; dano de magia sem tipo/resistência; cura +3 fixa; não usa o grimório nem as fichas completas de RULES.

## Biblioteca de cenas na mesa — 27/12/2026

- A preparação usa `AdventureLibrary` (IndexedDB do navegador do mestre) no lugar do editor solto; portas/neblina mudadas em jogo são aplicadas só à cena publicada.
- Teste: `tests/library.spec.ts`. `tests/fog.spec.ts` falhou uma vez com dois canvases no tabuleiro e passou nas execuções seguintes (observar).
- Limite: a biblioteca não é sincronizada entre aparelhos; use "Exportar aventura".
- Próximo passo: ensaio no Windows com `iniciar-mesa.bat`; depois ligar fichas/grimório completos ao combate.

## Imagem importada à noite — 27/12/2026

- `tests/night.spec.ts`: imagem importada, parede, escuridão e jogador com neblina. Capturas conferidas: tocha de 6 células e sombra atrás da parede; o marcador do mestre não revela mapa. O teste não verifica os pixels automaticamente.
- Observado: a área iluminada à noite tem a mesma cor do dia; a entrada de uma imagem importada começa no canto superior esquerdo (o mestre ajusta com "Entrada").

## Grimório local SRD 5.2 — 27/12/2026

- Fonte e licença em `packages/rules/src/SOURCES.md`; regenerar com `scripts/import-srd-spells.py`.
- A tela não chama mais o Open5e (`open5e.ts` permanece com seus testes). `preview.smoke.mjs` do grimório antigo não foi executado.
- Verificado: typecheck, 122 testes, build, 11 e2e (inclui `tests/grimoire.spec.ts`).
- Próximo: talentos e classes do SRD 5.2 (mesma fonte); "meu conteúdo" para talentos/subclasses próprias.

## Compêndio de classes e talentos — 27/12/2026

- Dados gerados por `scripts/import-srd-options.py` (mesma fonte do grimório).
- A transcrição da fonte tem defeitos pontuais (ex.: frase repetida em Wizard · Spellcasting). Conferir contra o PDF oficial antes de tratar como texto definitivo.
- Verificado: typecheck, 123 testes, build, 12 e2e. Os botões da barra lateral se movem enquanto a mesa carrega; `tests/compendium.spec.ts` espera antes de clicar.
- Próximo: conteúdo próprio de talentos/subclasses no navegador; ligar classe e nível à ficha.

## Bestiário SRD 5.2 — 27/12/2026

- Gerado por `scripts/import-srd-monsters.py`; substitui a lista de 15 (SRD 5.1). Orc não existe como monstro no SRD 5.2.
- O combate usa um só ataque (o primeiro corpo a corpo); Multiataque, dano extra, resistências e habilidades são lidos na ficha e resolvidos pelo mestre. 20 criaturas sem ataque simples recebem 1d4-2 e um aviso.
- Verificado: typecheck, 124 testes, build, 13 e2e.

## Ficha por classe e nível — 27/12/2026

- `op: "stats"` aceita `build {classId, level, casting}`; o servidor confere magias, espaços, dano de truques e modificador de cura. Sem classe, o comportamento antigo permanece.
- Simplificações: os espaços são uma reserva única (não por nível de magia); CA ignora armadura; sem Ataque Extra, perícias ou subclasses no combate; Força/Destreza/Constituição não são salvas (só servem ao cálculo).
- Testes e2e agora usam `DATA_DIR` temporário (mesas de teste enchiam o limite de 200). Atenção: o limite de 200 mesas salvas vale também no uso real e não há como apagar pela tela.
- Verificado: typecheck, 125 testes, build, 14 e2e. Sem revisão independente.

## Ficha de D&D (rolagem em um toque)

Regras em `packages/protocol/src/sheet.ts`; armazenamento e rolagem em `apps/server/src/features.ts`; tela em `apps/web/src/core/sheet-screen.tsx`.
Verificado: typecheck, 129 testes unitários, build, 14 e2e existentes e `tests/dnd-sheet.spec.ts`. Sem revisão independente.
Próximo passo: ensaio real com amigos; depois a rolagem já aparece sobre o mapa (roll-toast.tsx).

## Fichas do grupo para o mestre

`sheet:party` vai somente ao anfitrião (`features.ts`, `sendParty`); o e2e da ficha confere que o jogador não o recebe. Só lista jogadores conectados.
Também: a lousa antiga é retirada na hora ao remontar (antes apareciam dois canvas por um quadro em `fog.spec`).
Verificado: typecheck, 129 unitários, build, 15 e2e.

## 2026-12-28

Entregues depois das fichas do grupo: sons e números de dano, visão de inimigos pelo mestre, régua/áreas/ping, chat, inventário, condições do SRD 5.2, diário e pontos de interesse com foto e tesouro (ver `docs/agents/changes/19-*.md`).
Próximo passo: testar `iniciar-mesa.bat` no Windows (depende do usuário, cerca de 9 de janeiro).

Juntada a frente CHAR (PR #50): criação de personagem e subida de nível guiadas. 167 unitários e 25 e2e passando em Node 24.

## 2026-12-29: table backup

Added download/restore of the table (see `docs/agents/changes/19-backup.md`); token images, selling, tabs and audio are described in their own fragments. Checked: typecheck, unit 168/168, build, e2e 28/28 (Linux only, no real phone, no Windows or Tailscale).
Next concrete step: run `iniciar-mesa.bat` on the master's Windows PC (about January 9) and play a short session, including a backup and restore.

## 2026-12-29: hexagonal maps

The group usually plays on hexes (pointy top). Added as a per-map option (`docs/agents/changes/19-hex-grid.md`). Checked: typecheck, unit 170/170, build, e2e 29/29 (Linux only).
Next concrete step unchanged: first run on the master's Windows PC, and try one of the group's real hex maps to check alignment.

## 2026-12-31 — visual novo e rede de lugares
- Feito: tema novo (`theme.css`) e rede de lugares (`docs/agents/changes/19-places.md`). 172 unitários e 31 e2e passando.
- Próximo passo concreto: esperar o teste do usuário com seus mapas; depois miniaturas na rede e revisar ficha/inventário.

## Turno e dano (2027-01-01)
Ver `docs/agents/changes/19-turn-and-damage.md`. Próximo passo concreto: testar uma luta numa mesa real; depois, decidir sobre avisos automáticos de reação.

## Sprites LPC (2027-01-01)
A folha completa do gerador LPC é recortada no envio (linhas de caminhada, 576x768) e o quadro de 64 px é desenhado maior no mapa. Testado com folha sintética em `tests/appearance.spec.ts`, não com arte real. Próximo passo: sprites de monstros para o bestiário, conferindo a licença de cada arquivo.

## Sprites de monstros (2027-01-01)
301 das 341 entradas do bestiário têm tile CC0 do Dungeon Crawl (`apps/web/public/monsters`, créditos em CREDITS.txt; gerar de novo com `scripts/import-monster-sprites.py`). As outras usam o token simples; a foto escolhida pelo mestre tem prioridade. Várias são aproximações e todas ocupam uma casa.

## Criaturas grandes (2027-01-01)
Grande, Enorme e Imenso ocupam 2x2, 3x3 e 4x4 casas (em hexágonos: 3, 7 e 19). Vale para colisão, alcance, linha de visão e visibilidade. O tamanho vem do bestiário e o mestre pode alterar no formulário. Heróis continuam com uma casa.

## Animações de magia (2027-01-01)
`apps/web/src/core/spell-fx.ts`: carga no conjurador, voo e impacto, com um desenho por elemento (a cor da magia define o elemento). Em criaturas grandes, mira o meio delas. Conferido em quadros renderizados num canvas e numa captura da Bola de Fogo no mapa. O efeito não representa a área da magia.

## Magias de área (2027-01-01)
`spellArea` lê a área dos dados ou do texto (inglês e português) e `spellCells` calcula as casas; o grimório mostra a prévia no primeiro toque e conjura no segundo. É só visual: paredes não cortam a área, não há lista de atingidos nem dano automático.

## 2027-01-01: área cortada por paredes, lista de atingidos e dano

- Áreas param em paredes (`reachedCells`, a partir do ponto de explosão ou do conjurador).
- Ao conjurar uma magia de área, o mestre recebe no painel de combate a lista de quem foi pego e aplica o dano (`op: "blast"`): uma rolagem, salvaguarda por alvo, resistências, Resistência Lendária e Evasão.
- Salvaguardas de monstros vêm dos atributos do bestiário, sem proficiência em salvaguardas.
- Limites: não confere alcance nem linha de visão até o ponto alvo.
- Próximo passo: testar numa mesa real com jogadores; áudios quando o usuário pedir.
- Atualização: magia conjurada pelo grimório por um jogador gasta ação/ação bônus/reação (em combate) e o menor espaço livre do nível da magia ou acima; nível e tempo vêm do servidor. O mestre não é cobrado. Falta: magias desconhecidas do servidor (Open5e) usam o nível informado pelo cliente e contam como ação.
- Nível do espaço: escolhido na barra de mira; o servidor soma o dado extra lendo o texto de `upcast` (`upcastDice`, PT e EN) quando o tamanho do dado é o mesmo. Raios/alvos extras (Chain Lightning, Scorching Ray) não são automáticos. Os botões de magia rápida do painel não têm escolha de nível.
- Hex e Hunter's Mark (pelo grimório, tocando no inimigo): +1d6 em ataques no marcado, troca de alvo caído só com ação bônus. Concentração de personagens: uma por vez, salvaguarda de CON ao sofrer dano, cai a 0 PV ou incapacitado. O mestre marca a concentração de monstros no painel do alvo; há botão para largar. Hex pede o atributo: a desvantagem vale sozinha na iniciativa (DEX) e aparece como lembrete no alvo para os testes rolados à mão. Outras magias de concentração não removem seus efeitos sozinhas.
- Áudios (2027-01-02): sons de magia e de mesa refeitos em `apps/web/src/core/sfx.ts` (síntese em camadas, com reverb, impacto em 0,35 s). Ainda não aprovados de ouvido pelo usuário. Música, ambiente e soundpad (`tracks.ts`) não mudaram.
- Sons de combate: passos quando um token visível anda; flecha (acerto e erro), corte, perfuração e concussão escolhidos pelo servidor em `CombatImpact.strike`.
- Trovão, veneno e psíquico ganharam animação e som próprios; magias criadas na cor padrão pegam a cor do tipo de dano citado (`damageColor`).

## Death saving throws

- Server tracks saves per hero (`death` in the combat snapshot); ops `death:save` and `death:stabilize` (GM). Damage at 0 HP counts failures, massive damage kills, only the GM's HP heal revives the dead. Table rules: natural 20 = two successes, no automatic 1 HP; heroes have negative HP (`debt`), healing pays it first and keeps the saves until HP is above 0, and reaching -max HP kills.
- `CombatViewV1.toll` drives six synthesized sounds in `sfx.ts`. Not yet heard by the user; buttons not covered by e2e.
- Next: user feedback on the sounds.

## 2027-01-02: integration with PRs #56-#60 (branch work/core/61-integration)

Merged `work/core/55-multi-target-spells` into the core candidate. Their spell engine, slots, concentration, monster casting and strike animations replaced the core versions (grimoire charging, manual concentration, cosmetic-cast areas). Kept from core: death saves, negative HP, Large footprints, area animations and sounds, master blast panel (now for manual map casts). Hex and Hunter's Mark die ported to their concentration.

Restored afterwards: Hex ability (reminder on the mark, initiative for Dexterity), Shield giving concentration back, area preview and blast panel for grimoire casts. Map casts aim at a Large creature's anchor cell for single targets.

Next: play-test; other agents are working on classes, subclasses and feats, so rebase their work on this branch.
