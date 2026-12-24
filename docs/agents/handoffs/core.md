# Handoff — CORE

- Issue: [#1](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/1)
- Branch: `work/core/1-integration`
- PR: ainda não aberto
- Estado: DISPONÍVEL
- Sessão: LIBERADO — nenhuma sessão iniciou esta tarefa
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base funcional: `d38eff8d2b94d164a85a5e9be809c33160f06e74`
- Checkpoint: nenhum código desta issue implementado
- Arquivos reservados: consulte [CONTRACTS](../CONTRACTS.md).

## Feito e decisões
- Frente criada; escopo, limites e primeira issue definidos.
- Base 0.1 no GitHub: mapa demo, clique para mover, servidores/salas, pausa e reconexão. Sem contar como implementados recursos novos desta frente.

## Testes executados
- Testes da base anterior: 10 Node e 1 Playwright aprovados; typecheck e build aprovados.
- Nenhum teste de feature nova ainda. Reexecute ao assumir a tarefa.

## Pendências / riscos
- Ler comentários e rever PR/branch remota antes de começar. O contrato de features futuras é proposto, não implementado; integrar com CORE.

## Próximo passo exato
- Examine main.tsx, board.tsx, table.ts e protocol/index.ts; proponha interfaces de extensão mínimas e escreva testes que preservem o fluxo 0.1. Não conflite com features isoladas.
- Use os critérios de aceite da issue; comece com entrega pequena e publique checkpoint, teste e handoff.

## Transferência
- Comece na branch inicial acima; após a main avançar, confira atualização com CORE. Se houver PR/commits novos, retome a partir deles, não deste texto inicial.
- Consulte o [workflow de transferência](../WORKFLOW.md). Atualize este arquivo na branch de trabalho a cada checkpoint.
