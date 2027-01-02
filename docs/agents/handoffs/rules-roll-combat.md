# Handoff RULES #41 — Dados e combate

- Issue: https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/41
- Branch: work/rules/41-roll-combat
- Sessão: RULES-20261225-ROLLCOMBAT — LIBERADA após publicação.
- Estado: EM REVISÃO. Data: 2026-12-25 America/Sao_Paulo.
- Heads de origem: #39 208be3f38a89fe06d37bfc835f58510f34af877f; #40 19a8ce74b4f151ea5480bc2ee225bf4e66d48018.
- Checkpoint de composição: ef52bd6da600f96877c499f5074a1f6f9199771a (dois pais; blobs de #40 sem alterações).
- PRs de origem preservados; coordenar a sequência com CORE: integrar ambos antes de retarget da candidata para a base integrada, ou revisar a candidata contendo ambos. Não duplicar o motor; não merge automático.
- Escopo: apps/web/src/features/rules/combat e packages/rules/test/combat-roll-effects.test.ts, documentação da própria issue.

## Entrega
A UI chama a DiceTray e o RollLedger já existentes. Seleção de perspectiva local usa o mesmo identificador de perfil da prévia de dados (aren/gm), portanto compartilha preferência persistida; os ledgers das páginas isoladas não são compartilhados. Mestre confirma efeito de dano/cura com ID, alvo e tipo. Adaptador rollEffects.ts busca registro válido no ledger, aplica motor existente, protege contra replay por ID e registra fórmula/ID apenas no log GM. Undo restaura PV sem permitir reaplicar a rolagem; UI reset limpa ledger. Testes cobrem resistência, PV temporários, cura limitada, privados, rejeição de comandos e replay.

## Validação
- node --test packages/rules/test/*.test.ts: 26/26.
- pnpm test: 13/13, inclusive transporte CORE preexistente, não integração de RULES.
- pnpm typecheck e pnpm build: aprovados; aviso de chunk grande do Phaser preexistente.
- Vite build separado do HTML combate: 39 módulos, aprovado.
- Smoke integrado incluído em preview.smoke.mjs: não iniciou; /usr/bin/chromium é wrapper sem /usr/lib/chromium/chromium. Repetir com Chromium funcional, validar abertura do diálogo, lançamento instantâneo/virtual, histórico oculto, confirmação, undo e layout mobile. Não declarar teste visual aprovado.
- Nenhum contrato CORE alterado. Sem autorização de rede, persistência ou multiplayer de RULES.

## Próximo passo
1. Revisor: smoke abaixo e testes unitários, revisão de acessibilidade do diálogo, seleção do resultado, exposição de log.
2. CORE: uma instância de ledger por sala com identidade real e transação atômica de aplicação por ID + revisão de encontro; custo e acerto não inferidos de rolagem avulsa. Projetar somente dados autorizados por cliente. Testar GM + dois jogadores, retries e reconnect. Reutilizar UI sem fixture e integrar suite RULES no CI.
3. RULES: ficha mecânica mínima, ataques/salvamentos e conjuração declarativa; vincular a intent autorizada, slot/concentração e efeitos visuais. Não automatizar consequências de ataque apenas pelo contexto escolhido pelo usuário.
   
Retomar a branch publicada e verificar PR/issue. Para smoke: Vite na porta 5173, CHROMIUM_PATH apontando para binário real; node apps/web/src/features/rules/combat/preview.smoke.mjs. Para testes: node --test packages/rules/test/*.test.ts.
