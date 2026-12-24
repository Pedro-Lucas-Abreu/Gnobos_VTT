# Handoff — CORE

- Issue: [#1](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/1)
- Branch: `work/core/1-integration`
- PR: abrir após este checkpoint
- Estado: EM ANDAMENTO
- Sessão: CORE-20261224-A
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base da main: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Checkpoint: este commit — protocolo, autorização e projeção exclusiva
- Arquivos reservados: apps/web/src/core, main.tsx, board.tsx, apps/server/src, testes CORE, packages/protocol e documentação CORE.

## Feito
- DTOs de integração v1: cena pública, referências de aparência/regras, POI público e contexto exclusivo de preparação; validação de cena e comandos.
- Servidor usa identidade da sessão e autorização central; contexto de preparação exclusivo por unicast ao mestre, nunca no estado compartilhado.
- Teste real de transporte com mestre, jogador e outra mesa; solicitações forjadas não recebem dados privados.

## Testes
- pnpm typecheck: aprovado.
- pnpm test: 13/13 aprovados (10 originais + 3 CORE).

## Pendências e próximo passo
- Separar hook de conexão/movimento da UI; parametrizar Board com cena pública local e pontos de extensão de render/paineis. Manter mapa demo, clique, controles e layout atuais.
- Documentar contratos e exemplos; rodar typecheck, test, build e e2e. Não integrar feature de outra frente nem fazer merge na main.
