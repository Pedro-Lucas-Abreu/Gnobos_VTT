# Arquitetura técnica proposta

## Organização atual e futura

- `apps/web`: React + TypeScript, menus e HUD; Phaser renderiza mapas/tokens/efeitos em canvas. Uma aplicação, rotas e controles por papel.
- `apps/server`: Colyseus + Node.js; salas, autenticação, comandos validados, sincronização seletiva.
- `packages/world`: dados e regras puras compartilhadas; lógica inicial de grade já existe.
- `packages/rules`: adaptadores de regras (5e primeiro), fichas, dados e economia de ações.
- `packages/protocol`: comandos, eventos e projeções tipadas com validação de esquema.
- Sem banco de dados durante o protótipo: salas em memória. SQLite + Drizzle é a proposta inicial para a persistência na etapa 3; PostgreSQL poderá ser adotado se necessário. Arquivos/imagens em armazenamento separado (produção). Sem infraestrutura contratada nesta etapa.

O frontend pode ser distribuído estaticamente; o servidor de jogo não. GitHub Pages não é deploy suficiente para multiplayer. O deploy só será ligado depois da implementação e dos testes.

## Protótipo 0.1

Monorepo pnpm com Node 24+, TypeScript, React, Phaser e Colyseus, versões fixadas no lockfile. Mapa demonstrativo original de 26×17 células; atores provisórios desenhados em pixel art. O usuário clica no destino, o cliente calcula uma rota em quatro direções e envia o próximo passo após a confirmação do anterior. O servidor verifica a própria sessão, tipo do comando, intervalo mínimo, pausa e colisões. Não aceita coordenadas ou ID do personagem. A pausa só pode ser comandada pelo mestre. Não há segredos, névoa de guerra ou mapas privados no protótipo.

## Mundo

Campanha contém mapas/cenas, entidades, personagens, inventários, pontos de interesse, permissões, flags e registro. Mapas têm dimensões, escala, imagem/tiles, ponto de entrada, células/layers lógicas. A mesma coordenada canônica alimenta edição, colisão, visão e combate. Escala visual não é regra; a dimensão do tile é configurável. Grade inicial de 32 px é referência, não imposição.

Movimento e oclusão são independentes. A grade inicial usa máscara de 2 bits; paredes podem ser representadas futuramente por polígonos/segmentos ou células. Portas associam estado às duas propriedades. Os importadores convertem dados Tiled/UVTT em modelo interno; PNG não traz obstáculos confiáveis. Ferramentas de área e desfazer/refazer editam a máscara, e teste de caminhada é imediato. Campo de visão deve ser calculado e autorizado no servidor.

## Multiplayer e segurança

Servidor autoritativo: o cliente pede ações; o servidor valida papel, ownership, sessão, distância e estado. Nenhuma informação privada é enviada por padrão. Estado mestre não é estado jogador: use projeções explícitas e filtragem por cliente em Colyseus; não confiar apenas em fog visual. No protótipo, o código de sala privada permite entrar enquanto ela existe; o primeiro participante recebe do servidor o papel de mestre. Convites com expiração, contas e autorização persistente virão depois. Operações concorrentes (baú, inventário, puzzle, turno) são atômicas; comandos críticos idempotentes. Reconnect recupera estado autorizado, sem confiar no cache local. Persistência com snapshots/eventos, versionamento e backup.

## Pontos de interesse e eventos

POI tem posição, aparência, visibilidade, raio de interação, texto público, segredo do mestre e estado. Gatilhos (entrar, interagir, usar item, teste, ação manual), condições (flags, itens, teste, sequência, AND/OR) e ações enumeradas (revelar, conceder item, texto, abrir porta, mudar cena, disparar encontro/efeito) são dados declarativos validados, não código arbitrário executável. Servidor avalia; limite de encadeamento e prevenção de ciclos. Puzzles são combinações reutilizáveis. Mestre pode intervir; mudanças auditáveis.

## Arte e catálogo

Phaser usa renderização pixel-perfect; spritesheet importada possui manifesto de frames/direções/animações. Aparência modular mantém camadas e proveniência; equipamento mecânico separado do visual. Cache de sprites gerados para evitar recomposição constante.
Open5e V2 alimenta catálogo com IDs, edição, fonte e licença; versão armazenada por campanha, sem consultar API externa durante cada ação. Homebrew tem identificadores locais e controle do mestre. Efeitos visuais são independentes de resolução de regras.

## Testes e critérios

Testes puros de grade e geometria com Node nesta fundação. Após bootstrap, adicionar TypeScript typecheck, testes unitários, integração com sessões reais (permissões, concorrência, reconexão, sigilo), Playwright para mestre/jogador e regressões de importação. Fixar versões e lockfile. CI deve falhar com regressão. Alterações de arquitetura ficam documentadas; nunca declarar multiplayer testado antes de executar testes reais.
