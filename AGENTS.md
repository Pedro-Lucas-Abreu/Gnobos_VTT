# Instruções do Gnobos VTT

- Leia README.md, docs/ROADMAP.md, docs/ARCHITECTURE.md, docs/ASSETS.md e **docs/agents/README.md** antes de desenvolver.
- **Trabalho paralelo obrigatório:** escolha uma frente/issue; leia docs/agents/WORKFLOW.md, CONTRACTS.md, guia e handoff na branch da tarefa. Registre sessão ativa, use branch exclusiva, publique checkpoints e PR em rascunho. Não edite caminhos reservados por outra frente nem faça merge direto na main. CORE integra mudanças compartilhadas após revisão.
- Antes de encerrar ou transferir contexto, faça push do trabalho, atualize o handoff da frente e indique o próximo passo concreto; informe se não conseguiu publicar. As regras de colaboração também se aplicam a novos agentes que retomem o trabalho.
- Trabalhe em etapas pequenas; implemente os critérios de aceite, teste, registre alterações em PT-BR em docs/agents/changes/<issue>-<slug>.md; CORE consolida no CHANGELOG.md. Não marque etapas como concluídas sem evidência.
- Interface em português do Brasil. Código, nomes internos e comentários técnicos em inglês.
- Stack proposta: React/TypeScript, Phaser no navegador, Colyseus/Node no servidor, SQLite/Drizzle inicialmente para persistência (PostgreSQL se necessário), armazenamento de arquivos separado. Valide versões e compatibilidade antes de instalar.
- Multiplayer autêntico: nunca atribua papel administrativo a partir de parâmetro fornecido pelo cliente. O servidor valida identidade, propriedade, movimento, alcance, recursos, turnos e comandos.
- Dados privados (respostas, notas do mestre, itens ocultos e mapas ainda não descobertos) não são enviados ao jogador. Teste a ausência de informação no transporte, não apenas na interface.
- Lógica de domínio pura e testável; mantenha-a separada do Phaser e do React. Cada regra, importador e mudança de estado deve ter testes unitários. Adicione testes multiplayer e Playwright depois do primeiro cliente.
- Movimentação padrão por clique no mapa, sem exigir teclado. Priorize UX: pincel contínuo, retângulo, preenchimento, desfazer/refazer, camadas de movimento/visão e modo de teste. Não desenvolver editor gráfico completo nesta etapa.
- Assets de terceiros: confirme licença de código e de cada arquivo, preserve créditos, fontes e versões. Não incluir recursos sem autorização nem adicionar cópias de conteúdo comercial.
- Não comprometa chaves, tokens, dados pessoais ou segredos. Não faça deploy antes de confirmar ambiente e testes.
- Preserve a branch de referência da lousa. Não alterar o repositório Infinite Lousa.
