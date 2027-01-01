# #55 — Progressão multiclasse, talentos e grimório (CORE)

- Seleção de classe por avanço; requisitos e limite total de 20 níveis validados no servidor. Histórico de classe, subclasse, listas e recursos por classe; proficiência pelo nível total, pontos de vida por dados de vida de cada classe.
- Conteúdo jogável do SRD 5.2.1: 12 classes, 12 subclasses e 17 talentos. ASI, talentos condicionados, estilos, opções, magias e grimório com prévia de alterações. O compêndio importa JSON de opções suplementares; a seleção de subclasse e talentos admite referências da mesa com identidade de linhagem, preferindo a edição mais recente. Importar novamente uma edição anterior não sobrescreve a edição mais nova do mesmo registro.
- Conjuração multiclasse: níveis efetivos de conjurador e Pacto separados. Os círculos conhecidos/preparados seguem o nível individual da classe. Ledger de espaços por círculo/pool, persistência, uso em combate e conjuração livre com decisão explícita; descanso curto recupera Pacto, longo recupera ambos.
- Interface: nomes e resumos originais em PT-BR, alcances em metros/pés, componentes V/S/M e materiais; regra integral licenciada acessível em inglês. Grimório pessoal vs catálogo geral.
- Componentes: foco/bolsa quando aplicáveis, conferência e proposta de materiais com denominação exata, aviso sem veto rígido; consumo opt-in com revisão de inventário no servidor. Sem débito de ouro implícito. A conjuração livre desenha efeito e registra recursos; dano/cura ficam com o mestre salvo sete magias automatizadas no combate.
- Talentos: efeitos de proficiência, iniciativa, CA, estilos, Ataque Selvagem, Ofensiva Irresistível; requisitos e escolhas por classe. Demais efeitos situacionais explicam adjudicação.
- Testes unitários e multiplayer: exemplo de 15 níveis (Druida 5/Clérigo 3/Bruxo 2/Bárbaro 5) e 4/3/3/2 espaços normais + 2 Pacto, seleção, consumo, recuperação, privacidade e tentativa de repetir revisão.

Limites: os 166 candidatos de subclasses da investigação #53/#54 são metadados, não 166 regras jogáveis. A lista deduplicada fornecida pode importar 144 referências manuais adicionais para as 12 classes suportadas (total de 156 com as 12 SRD); 10 opções de Artífice/Caçador de Sangue ficam fora, 12 duplicatas SRD são ignoradas. As opções de teste são sinalizadas. Sem redistribuir descrições comerciais não autorizadas. Subclasses conjuradoras de 1/3 não estão na base SRD implementada. Em conjuração com fontes múltiplas, o jogador seleciona a origem e o atributo correspondente. Regras situacionais e efeitos não verificados são manuais. Migração de gastos antigos agregados conserva a quantidade, atribuindo-os a espaços normais mais baixos primeiro, depois Pacto. Descanso curto não automatiza outros recursos/Dados de Vida. 

## Segunda etapa

- Escolha explícita de fontes de conjuração; Iniciado em Magia possui um uso gratuito por lista, persistente e recuperado no descanso longo. A regra de gasto máximo de um espaço por turno vale nas fichas guiadas; truques e usos gratuitos não gastam esse espaço. Surto de Ação não concede uma Ação Mágica.
- Importação de catálogo atômica com validação, limites e referências HTTPS; opções adicionais são manuais, sem efeitos executáveis.
- Catálogo de magias SRD com 339 entradas, nomes e resumos em português. Compêndio e listas de evolução localizados; fontes em inglês ficam acessíveis quando necessário.

## Terceira etapa
- As 144 referências deduplicadas de subclasses são carregadas em mesas novas e em backups antigos que não tinham o campo de subclasses; uma lista explicitamente vazia é respeitada. Traduções de referência PT-BR conservam o nome original para busca; a origem e a aplicação manual ficam visíveis.
- Origens adicionais de conjuração sem espaço: linhagens de elfo/tiefling/gnomo, Arcano Místico, Maestria em Magias e Magia Assinatura, cada uma com os próprios limites e recuperação. Rituais fora de combate registram o tempo adicional sem gastar espaço; magos podem usar rituais do grimório não preparados.
- Lembrete de talentos e estilos na ficha: efeitos verificados separados dos manuais.
- Validação: 216 testes unitários/servidor aprovados; sete cenários E2E aprovados (seis na bateria e um na reexecução após correção do seletor); nova bateria com catálogo padrão em andamento.

## Quarta etapa — talentos
- Catálogo padrão: 277 talentos/ASI no compêndio, sendo 17 do SRD, cinco procedimentos adicionais revisados e 255 referências suplementares deduplicadas. 81 referências de seleção especial/exótica são exclusivamente consultivas por padrão; o mestre pode verificar os requisitos e habilitá-las. 174 referências manuais ficam disponíveis no avanço conforme categoria e mínimo; pré-requisitos específicos não verificados são explicitamente manuais.
- Durão, Resiliente, Especialista em Perícias, Veloz e Dádiva da Perícia passaram a aplicar automaticamente PV, atributos, proficiências, especialização ou velocidade conforme o caso; Veloz mantém os efeitos situacionais de movimento como manuais.
- Metadados de nomes, categorias e edição de regras (famílias 2014/2024, não necessariamente ano de publicação específico) consultados nos índices https://dnd2024.wikidot.com/feat:all e https://dnd5e.wikidot.com/; não foram copiadas descrições comerciais. Nomes oficiais em inglês permanecem pesquisáveis, alguns nomes exóticos ainda não traduzidos.
- Validação: 219 testes de domínio e servidor aprovados; typecheck aprovado. Testes de navegador do catálogo ampliado pendentes.
