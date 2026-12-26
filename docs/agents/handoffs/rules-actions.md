# Handoff RULES #45 — Ações guiadas

- Issue: https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/45
- Branch: work/rules/45-actions
- Sessão: RULES-20261225-ACTIONS — LIBERADA após publicação.
- Estado: EM REVISÃO. Data: 2026-12-25 America/Sao_Paulo.
- Base #44: f0650448645cdbe20e258254bf2cab0c66197fc2. Sem mudança na branch de origem, main, CORE ou CHAR.
- Escopo: packages/rules/src/combat/actions.ts, packages/rules/test/combat-actions.test.ts, ActionPanel/actionDemo/actions.css, CombatPanel e smoke, prop opcional singleUse em DiceTray, docs próprias.

## Feito
Plano derivado de fichas: golpe original, ataque mágico de demonstração e salvamentos de Destreza de metade/zero. Natural 1 e 20 automáticos só em ataque; vantagem usa dado mantido; crítico dobra dados e mantém bônus; salvamento compara total e CD; metade antes de resistência/vulnerabilidade. Intenção local reserva IDs da etapa e ação via marcadores de consumo no Demo, cobra ação uma vez ao lançar o teste e mantém proteção fora do undo. Dano só após confirmação GM; leitura das duas rolagens no ledger e rederivação do resultado; roladas não disponíveis no seletor genérico. UI bloqueia avanço/undo/comandos manuais com pendência; pode jogar, descartar e corrigir manualmente depois. Atores/efeitos de fixture, não catálogo. Alcance/LOS, ações extras, slots, concentração, condições, alvo múltiplo e escolha do jogador para salvar contra ação adversária ficam pendentes. Histórico usa visibilidade e log público simplificado; não há segurança de rede.

## Testes
- node --test packages/rules/test/*.test.ts: 36/36 (5 novos testes abrangendo natural, crítico, CA/CD, mitigação, custo, permissão, replay e undo).
- pnpm test: 13/13; typecheck e builds geral/isolado aprovados (aviso preexistente de chunk).
- Smoke integrado expandido (ataque crítico determinístico, uma etapa/vez, confirmação GM, ausência da rolagem vinculada no seletor avulso). Chromium wrapper sem binário real, não iniciado. Revisão visual pendente.

## Próximo passo
1. QA: executar smoke com Chromium funcional e testar ataque mágico/salvamentos, mobile e teclado. Revisar resultado público/privado e bloqueio de ações.
2. RULES: espaços de magia e concentração, descansos, regras de morte; começar domínio de recursos separados de aparência, fixar edição e custos, depois integrar às intenções de ataque/magia. Catálogo #17 ainda não ligado a efeitos mecânicos de ações; converter apenas campos/effects declarativos autorizados, sem avaliar texto do SRD.
3. CORE: candidato empilhado #39/#40/#42/#44/#46; revisar sequência e retarget. Implementar intenção armazenada com revisão de ficha/estado, autorizar ator/alvo/gatilho e rederivar efeitos, publicar somente projeções autorizadas. Transação de custo + rolagem + estágio + reserva de ID, replay idempotente de comando e resultado, confirmação de dano atômica. Marcadores locais não são contrato de rede. Validar dois jogadores/GM, desconexões, autorização, alcance e linha de visão. Integrar suíte RULES ao CI.

Retomar branch e verificar PR/issue, não force-push.
