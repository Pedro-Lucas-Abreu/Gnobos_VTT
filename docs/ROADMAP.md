# Plano de desenvolvimento

## Objetivo e experiência

VTT para RPG de mesa, visual top-down em pixel art, jogável no navegador. Mestre e jogadores têm interfaces distintas. Mestre prepara e altera mundos durante a sessão; jogadores controlam o próprio personagem por clique do mouse, descobrem pontos de interesse e interagem. Exploração em tempo real, combate tático por turnos quando o mestre iniciar iniciativa. Sempre oferecer resolução manual.

## Coordenação

O roadmap define a evolução do produto. A [central de agentes](agents/README.md) organiza as entregas em frentes paralelas, com issues, branches, fronteiras e passagem de contexto. Etapas dependentes continuam sendo integradas em sequência; protótipos isolados não equivalem a recursos publicados.

## Etapas (implementação incremental)

### 0. Fundação
- [x] Isolar o template da Infinite Lousa e retirar funcionalidades de aula.
- [x] Documentar requisitos, arquitetura e inventário de referências.
- [x] Iniciar lógica pura de terreno e testes.
- [x] Validar releases de Phaser e Colyseus e montar monorepo com cliente e servidor.
- [ ] Testar LPC, ROT.js e efeitos visuais em uma cena com pixel art coerente.

### 1. Protótipo multiplayer
- [x] Sala efêmera, código de convite, papéis atribuídos pelo servidor. Autenticação persistente fica para etapa 3.
- [x] Duas interfaces iniciais, câmera/zoom, clique do mouse, sprites provisórios e sincronização real.
- [x] Validar reconexão e teste de duas sessões reais no navegador.
- [ ] Refinar animações e UX.
- [x] Pausa de exploração pelo mestre.
- [ ] Importação de imagem PNG/JPG/WebP, ajuste de escala/grade e movimentação manual pelo mestre.
- Aceite: dois navegadores independentes veem movimentos sincronizados; jogador não controla personagem alheio nem envia comandos de mestre.

### 2. Mapas fáceis
- Importar imagem, arrastar/colar arquivos; templates prontos; mapas Tiled/Universal VTT com metadados; geração de masmorras com ROT.js.
- Editor de colisões com pincel contínuo, retângulo, polígono, preenchimento conectado, borracha, zoom, undo/redo, modo testar. Camadas independentes de movimento e visão; portas abertas/fechadas. Modo sem colisões.
- Não construir editor completo de arte: foco em preparação da sessão. Detecção automática de paredes de PNG é melhoria experimental; não depender dela.
- Aceite: preparar uma imagem sem desenhar cada parede; testar com personagem e corrigir regiões durante o jogo. Importações com metadados preservam colisões verificadas.

### 3. Interações e persistência
- Pontos visíveis, secretos, descobertos por teste ou revelados pelo mestre; baús, inventário, livros, NPCs, armadilhas, portas e mudanças de cena. Campos públicos e privados.
- Motor de gatilhos, condições e ações configurável sem código. Interações por proximidade, testes de habilidade, uso de item, mudanças de estado; suporte a decisão manual.
- Puzzles: sequência, senha, alavancas, placas, combinação de itens, enigmas; condições AND/OR e ações encadeadas. Mestre pode resolver/ignorar.
- Salvamento, restauração, exportação, registro de eventos, concorrência e reconexão.
- Aceite: criar um baú com chave que abre uma passagem após puzzle; duas pessoas não conseguem coletar a mesma recompensa indevidamente; retomar sessão sem perder estado.

### 4. Personagens e magias
- Criador modular com sprites autorizados LPC; espécies, corpos, tons, cabelos, roupas, armaduras, armas, escudos e acessórios. Catálogo cresce conforme cobertura/licenças. Recolorização consistente.
- Importação de PNG e spritesheets (frames, tamanho, direções, FPS e animações); primeira versão: idle/walk e opcionais ataque/conjuração/dano. Não exigir todos os estados.
- Ficha e grimório pesquisável PT/EN, filtros por edição, classe, nível, escola, concentração, ritual. Open5e V2 como fonte proposta, cache offline e proveniência por item; homebrew editável (com aprovação do mestre).
- Editor de magia: nome, nível, alcance, área, alvo, teste, dano/cura, duração, concentração e recursos. Animações simples de projétil, raio, círculo e explosão, com cor/tamanho/velocidade configuráveis, reuso de spritesheets. Mecânicas e apresentação separadas.
- Aceite: criar e importar personagem, selecionar magia conhecida, personalizar outra, visualizar área e sincronizar efeito. Mestre pode adjudicar manualmente.

### 5. Partida completa
- Visão individual e neblina explorada, iluminação simples, mapas conectados e grupos em cenas diferentes.
- Ficha, rolagens públicas/privadas, inventário, iniciativa, grade/alcance, turnos e controle de criaturas. Regras 5e moduláveis (edição fixada por campanha); não automatizar todos os casos especiais.
- Aceite: mestre + quatro jogadores realizam sessão de exploração e combate e retomam a campanha. Testes de permissões, reconexão e concorrência.

### 6. Publicação
- Docker, armazenamento, HTTPS/WSS, backup/restauração, CI com testes de unidade, integração e navegador, revisão de licenças e segurança.
- Interface desktop primeiro; tablet adaptado depois. Obsidian Markdown, biblioteca comunitária, editor avançado, geração de vilas e efeitos adicionais são melhorias posteriores.

Nenhum prazo ou custo de hospedagem foi fechado. Preferir entregas verticais jogáveis.
