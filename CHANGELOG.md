# Histórico de alterações

## Não lançado — 2026-12-24

- Inicialização independente do Gnobos VTT e registro dos requisitos.
- Remoção da aplicação de lousa, funções acadêmicas, PWA, scripts e workflow de GitHub Pages obsoletos; referência preservada em branch e no histórico original.
- Registro das decisões de arquitetura, sequência de entregas e fontes de assets para validação.
- Fundação da grade de terreno, com bloqueios independentes de movimentação e visão, edição retangular e preenchimento conectado; testes automatizados com Node.
- CI inicial de testes.

## Protótipo 0.1 — 2026-12-24

- Monorepo com React, Phaser, Colyseus, TypeScript e dependências com versões fixadas.
- Tela para criar mesa ou entrar por código; HUD distinto para mestre e jogadores.
- Mapa demonstrativo em pixel art e avatares provisórios com movimento interpolado.
- Movimentação por clique com rota de quatro direções que contorna paredes; servidor valida cada passo, propriedade, pausa e colisões.
- Salas privadas e efêmeras de até oito participantes; reconexão automática durante 30 segundos.
- Testes de integração com clientes reais, unidade de rotas e teste Playwright adicionado.
- Ainda sem editor de mapas, persistência, sprites importados, puzzles e magias; sem deploy.

## Coordenação paralela — 2026-12-24

- Central de agentes com áreas reservadas, issues iniciais, branches por tarefa, handoffs, contratos propostos, templates de PR e issue e regras de revisão. Sem alteração das funcionalidades do protótipo.

## Integração em revisão — progressão (#55)

- Progressão guiada multiclasse, talentos e atributos por classe; grimório pessoal em português e espaços de conjuração/Pacto por círculo.
- Conferência de componentes e consumo opcional de materiais com revisão no servidor; status de automações de talentos.
- Compêndio localizado, importação deduplicada de talentos e subclasses da mesa, seleção de origem e uso gratuito de magia; validação de recursos por turno.
- Rituais sem espaços, recuperação de magias de linhagem e de classe de alto nível; catálogo padrão de referências de subclasses e lembrete de talentos.
- 277 talentos/ASI deduplicados, referências especiais consultivas e cinco procedimentos adicionais automatizados; migração de mesas antigas sem perder conteúdo próprio.
- Preparação por classe no descanso longo com autorização privada; restrições de troca, grimório e magias sempre preparadas. Conjuração de Cavaleiro Arcano e Trapaceiro Arcano revisada, sem duplicar registros.
- Conjurador de Guerra, Tocado pelas Fadas e Tocado pelas Sombras com escolhas e efeitos revisados; teste de concentração e usos gratuitos independentes, além de melhoria dos seletores da progressão.
- Mestre de Armas Grandes, Observador e Mente Aguçada; correções de preservação de gastos de Pacto e Arcano Místico por círculo, e recuperação de Magias Assinatura após descanso curto.
- Importação/exportação de magias próprias autorizadas via JSON, com revisão antes de salvar e deduplicação por edição; Atleta, Ator, Durável e Matador de Magos ganham requisitos e atributos revisados.
- Consulta compacta de detalhes das magias durante criação e avanço, com resumo em português, alcance, componentes e custos antes de selecionar.
- Ver [detalhes e limites](docs/agents/changes/55-levelup-integration.md).
- Artífice (2025) e Caçador de Sangue (2022, parceiro/homebrew) passam a integrar criação e avanço multiclasse; catálogo com 14 classes e 166 subclasses únicas. Seis especializações de Artífice, quatro ordens do Caçador e 14 subclasses adicionais recebem progressão estruturada, escolhas e/ou benefícios revisados, mantendo efeitos especiais explícitos como manuais.
- Mais 70 subclasses com progressão estruturada em português, preservando 166 identidades únicas. Escolhas de manobras, treinamento, resistências/imunidades, vantagens, ataques extras e escolas de magia; Forma Selvagem da Lua com ND por nível de druida e troca de uma forma no descanso longo.
- Mais 35 subclasses estruturadas, totalizando 143 de 166; edição de Espadachim atualizada para a publicação de 2026 sem duplicação. Monge das Artes Místicas usa conjuração de um terço e Sabedoria; novos bônus de iniciativa, resistências, escolhas de classe e críticos do Campeão. As 23 opções experimentais ou incompatíveis com a classe-base permanecem referências manuais identificadas.
- Recursos de Guerreiro e Bárbaro em combate: cura de Retomar o Fôlego, cargas recuperadas no descanso curto, reserva persistente de dados do Mestre de Batalha com rolagem no servidor e regeneração de Sobrevivente do Campeão. Resolução de manobras e poderes situacionais ainda manual.
- Reservas reais de Paladino, Monge e Feiticeiro; Cura pelas Mãos, Rajada de Golpes, Defesa Paciente, Passo do Vento, conversão de pontos/espaços, recuperação em descansos. Reservas psiônicas independentes, Golpe Psiônico, autocura do Fanático e Aparar/Implacável do Mestre de Batalha; adjudicações restantes explícitas.

### Monge e Feiticeiro — décima quinta etapa (#55)
- Ataques desarmados da ação e ação bônus, Golpe Atordoante com duração e resistência de Constituição e reação Desviar Ataques (redução do último golpe).
- Feitiçaria Inata com cargas e duração no combate, bônus por origem da magia e reativação por pontos; Metamagias Distante, Acelerada, Elevada e Perseguidora nas magias de combate.
- 305 testes Node, typecheck, build e dois cenários de navegador aprovados. Redirecionamento, demais metamagias e combinações ainda manuais.
