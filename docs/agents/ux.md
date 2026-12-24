# UX — Interface de mestre, jogador e design system

- Issue inicial: [#6](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/6)
- Branch inicial: `work/ux/6-components`
- [Handoff](handoffs/ux.md) · [Workflow](WORKFLOW.md) · [Caminhos reservados e contratos](CONTRACTS.md)

### Missão
Interface original e clara em PT-BR; preparar aventura sem esforço e jogar em um mapa de aparência 2D pixel art. Desktop primeiro, mouse e toque, sem exigir teclado.

### Base existente
HUD inicial do mestre/jogador, mapa em Phaser e lobby React. CSS global e shell atuais são reservados ao CORE.

### Sequência
1. #6: pequenos componentes isolados (toolbar, modal, seleção, botão, painel, estados vazio/erro, confirmação); CSS escopado e exemplos usando dados simulados. Contraste, feedback e acessibilidade.
2. Revisar fluxo do editor MAP — importação, grade, pincel, testar e desfazer; componentes de ferramenta compartilhados sem editar editor alheio.
3. Revisar CHAR (preview e escolhas), RULES (busca/filtros) e POI (puzzle/descoberta). Propor ajustes via issue/PR com responsáveis.
4. CORE incorpora shell, abas e controles por papel. Avaliar desktop/touch, zoom e teclado opcional; sem exigir WASD.

### Aceite
Componentes com estados testáveis e props explícitas; player não vê controles administrativos na UI, servidor permanece autoridade. Não criar cópia visual do Atlas. Entregar exemplos de composição; integrar via CORE.
