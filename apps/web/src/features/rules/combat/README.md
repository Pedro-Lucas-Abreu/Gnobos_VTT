# Prévia do combate (RULES #38)

No dev server Vite, abra `/src/features/rules/combat/preview.html`. O componente `CombatPanel.tsx` usa o motor de regras existente e o adaptador local `demo.ts`. Nenhuma mudança no board CORE, contratos de rede, dados globais #37 ou catálogo de magia.

- Mestre: selecione combatente pelo token/lista; insira dano já resolvido, tipo, cura ou PV temporários. Aplique/remova condições (duração 0 = manual; N = fins do turno próprio) e resolva consumíveis. Desfazer restaura snapshot, incluindo posições/recursos/log, até 40 operações. Pausar impede ações/turnos; GM ainda pode corrigir estado.
- Atores: turno ordenado; clique no chão para mover o personagem ativo. Route usa `findPath` da world, máscara de paredes/ocupação e 5 pés por passo; prévia verde/vermelha por alcance. Não são pixels nem distância em linha reta. Disparada usa ação; reação pode ocorrer fora do turno (gatilho ainda manual). Ação/bonus/reação são recursos, não ataques automáticos. Todos os cliques operam sem teclado.
- Jogador simulado controla Aren, vê seus PV/recursos/inventário e somente indicação de vida dos demais, sem botões de mestre. Os dados privados ainda existem no processo local; não é ACL, não é multiplayer nem seguro para campanha real.
- Consumíveis: poção com valor de cura e custo de bônus configurados na fixture (convenção demonstrativa, não regra obrigatória), pergaminho manual só resolução GM. Nenhuma rolagem implementada aqui; serviço global #37 independente.
- Condições: marca/contagem; efeitos parciais no domínio (ex.: atordoado bloqueia ações, agarrado bloqueia movimento). Envenenado registra marcador, desvantagem depende do motor de rolagem futuro. Não calcula alcance de ataque, salvamento, concentração, morte ou terreno difícil.
- Três participantes fixos, arte original simples via CSS, layout responsivo. Sem persistência; reiniciar/recarregar a página reseta a fixture.
- Smoke: `COMBAT_PREVIEW_URL=http://127.0.0.1:5173/src/features/rules/combat/preview.html node apps/web/src/features/rules/combat/preview.smoke.mjs` (CHROMIUM_PATH opcional). Testes do adaptador: `node --test packages/rules/test/combat-demo.test.ts`.
- Integração: CORE deve separar projeções de mestre/jogador, calcular rota autoritativa (custos e passos), validar propriedade, turno e efeitos, resolver dados globalmente (#37), associar fichas/itens reais, deduplicar comandos e persistir log. O adaptador da fixture não é substituto do servidor.

