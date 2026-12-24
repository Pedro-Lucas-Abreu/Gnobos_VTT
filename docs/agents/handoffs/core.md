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
- Branch exclusiva: `work/core/12-map-publication`; sessão CORE-MAP-20261224-C, EM ANDAMENTO.
- Base de integração: CORE #8 e MAP #11 (que depende do #9), sem alterar branches de origem nem a main.
- Editor acoplado à mesa, publicação autorizada, revisão de cena, raster PNG, entrada e máscara no servidor. Typecheck aprovado; testes de transporte e browser ainda pendentes.
- Próximo checkpoint: testar permissão, isolamento, reconexão, publicação e deslocamento. Não integrar à main antes da revisão das dependências.
