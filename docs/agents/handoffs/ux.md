# Handoff — UX
- Issue: [#6](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/6)
- Branch: `work/ux/6-components`
- Estado: EM REVISÃO — componentes isolados; integração pendente.
- Sessão: UX-20261224-A LIBERADA após publicação.
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base remota: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`.
- Checkpoint: head desta branch; consulte o PR da issue #6.
- Arquivos: apps/web/src/features/ui/ e documentação UX.

## Feito e decisões
- Componentes controlados ToolBar, SectionNav, Panel, ActionButton, Feedback, EmptyState e ConfirmDialog, CSS escopado .gv-ui. Sem dependência extra.
- Prévia original responsiva com fixtures, modo mestre/jogador e grade clicável. Simulação local, sem autoridade, pathfinding ou dados reais.
- Diálogo nativo com Cancelar em foco, Escape e restauração de foco; controles principais de 44px, foco visível, textos de feedback; estados por papel não são autorização.
- README da feature ensina integração sem tocar no shell compartilhado.

## Testes executados
- No checkout de teste local que já continha CORE anterior: `pnpm typecheck` aprovado, `pnpm test` 13/13, `pnpm build` aprovado com aviso de chunk Phaser, `CHROMIUM_PATH=/tmp/chromium pnpm test:e2e --workers=1` 1/1 aprovado. Não equivalem ao CI do PR; a feature não depende do CORE.
- Build Vite dedicado da prévia aprovado em 30 módulos.
- Smoke da prévia com Vite na mesma sessão e Chromium 158: aprovado, seleção, bloqueio, confirmação/escape/foco, troca de papel, descoberta simulada, 390px sem overflow, ausência de erros JS. Inspeção visual do screenshot mobile.
- Um teste inicial da prévia falhou por servidor em processo isolado (connection refused); reexecução com servidor no mesmo shell aprovada.

## Limites e próximo passo
- QA revisar componentes e testar acessibilidade com leitores de tela e toque físico. Rótulos de ferramentas e seleção são controlados pelo consumidor; ele deve resetar ferramenta/seção ao trocar papel.
- CORE, depois que finalizar a integração ativa da candidata #19: importar os componentes e adaptar slots/painéis da mesa, preservando autorizações, handlers e renderização Phaser; testar em duas sessões e viewport móvel. Não reaproveitar a fixture como lógica de produção.
- UX sequência posterior: avaliar editor MAP (pincel, retângulo, zoom/pan, desfazer), sem editar arquivos reservados. 
- Sem merge na main; código publicado separadamente para não competir com CORE/CHAR/RULES/POI do Claude.
