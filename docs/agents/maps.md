# MAP — Mapas, colisões e visão

- Issue inicial: [#2](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/2)
- Branch inicial: `work/maps/2-editor`
- [Handoff](handoffs/maps.md) · [Workflow](WORKFLOW.md) · [Caminhos reservados e contratos](CONTRACTS.md)

### Missão
Preparar mapas mais facilmente que um editor de paredes segmento a segmento. Preservar clique para andar. Editor não é editor de arte completo.

### Base existente
`packages/world/src/terrain.ts` já possui grade, máscara de movimento/visão, pintura, retângulo e preenchimento; `navigation.ts` calcula caminho. Demo fixo, sem importação ou histórico de editor.

### Sequência
1. #2: editor isolado; importar imagem PNG/JPG/WebP e validar dimensões, origem e escala; pincel, retângulo, preenchimento, borracha, undo/redo; modo testar rota por clique e salvar/restaurar documento local. Priorize pincel/retângulo antes de polígono.
2. Abrir issue de integração do mapa validado no servidor com CORE, não editar table.ts/board.tsx diretamente. Testar jogador não poder editar.
3. Importar Tiled/UVTT preservando metadados, gerar mapa procedural (investigar ROT.js), templates, portas, polígonos e modo sem colisões.
4. Visão/oclusão e neblina individual em conjunto com CORE; sigilo autorizado no servidor, não mera camada visual.

### Aceite
Imagem importada e grade alinhada; edição em áreas rápida; mover personagem por clique e observar bloqueios; undo/redo sem corromper máscara independente. Testes de validação, coordenadas e histórico. Exportar documento versionado. Finalizar protótipo local antes de declarar sincronização.

### Entrega MAP-01
Implementação isolada e testada na branch da issue #2. [Guia do editor, execução e contrato](../../apps/web/src/features/maps/README.md). Não integrado ao servidor ou à main. Após revisão, coordene CORE e MAP para registro/publicação do documento autorizado.
