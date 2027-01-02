# Handoff RULES #43 — Ficha mecânica

- Issue: https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/43
- Branch: work/rules/43-sheets
- Sessão: RULES-20261225-SHEET — LIBERADA após publicação.
- Estado: EM REVISÃO. Data: 2026-12-25 America/Sao_Paulo.
- Base candidata #42: efb501fdd09522c4f5d0562fecbceae680089323; sem alterar o PR de origem, a main ou CORE/CHAR.
- Arquivos: packages/rules/src/sheets/, packages/rules/test/sheets-mechanics.test.ts, apps/web/src/features/rules/sheets/, integração local CombatPanel e smoke, prop opcional lockedContext em DiceTray, changelog/handoff #43.

## Entrega
DTO v1 validado estritamente: nível, seis atributos, perícias (rank 0/1/2), seis salvamentos, CA manual, bônus adicional de iniciativa, conjuração opcional. Derivação pura de modificadores, proficiência, testes, iniciativa, percepção passiva, ataque e CD de magia. Painel acessível pela ficha do personagem selecionado no combate, proprietário simulado ou GM. Fichas de fixtures mantidas entre perspectivas e reinicializadas com encontro. UI dispara DiceTray com fórmula/finalidade fixadas e mesmo ledger; vantagem/desvantagem e modo por perfil independentes. Ficha e arte CHAR separadas. Nome de perícia específico exibido na bandeja, não registrado no ledger nesta fase.

## Testes e limites
- node --test packages/rules/test/*.test.ts: 31/31.
- pnpm test: 13/13, inclusive transporte CORE preexistente.
- pnpm typecheck, pnpm build e Vite build separado do HTML de combate aprovados (aviso preexistente de tamanho de chunk).
- Smoke integrado ampliado; Chromium disponível apenas como wrapper sem binário real, teste visual e mobile não executado.
- Prévia local, sem segurança real de rede. Sem persistência, regras especiais por classe/edição, slots, concentração, automação de acerto, dano, iniciativa ou vantagem por condição. Não confundir campos editáveis da fixture com autorização do servidor.

## Próximo passo
1. Revisor: confirmar smoke com Chromium funcional (COMBAT_PREVIEW_URL e CHROMIUM_PATH conforme README de combate), inclusive edição, perícia e fórmula bloqueada, alteração de perspectiva, mobile.
2. RULES: próximo PR após #43 para ataque e salvamento declarativos. Gerar intenção imutável a partir da ficha, alvo e CA/CD; resultado natural d20 (crítico/falha somente ataques), decisão do mestre, aplicar dano via #41 sem duplicidade. Não inferir ataque de rolagem genérica; preservar resolução manual. Depois slots, concentrações, descansos e testes de morte.
3. CORE: revisar ordem/retarget de #39/#40/#42 e esta candidata. Integrar DTO à ficha/identidade persistida, ACL por registro, revisão/validação de mudanças e derivação autoritativa. Nunca enviar ficha oculta nem aceitar modificador calculado pelo cliente como verdade. Associar ID da intenção e personagem ao registro de dados, efeitos e custos atomicamente. Testar dois clientes + GM e integrar suite RULES à CI.

Retomar a branch publicada e confirmar o head do PR/issue; não force-push.
