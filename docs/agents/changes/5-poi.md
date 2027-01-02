# #5 — Pontos de interesse
- Adicionado motor declarativo V1 com validação de entradas, segredo privado, projeção pública, pontos ocultos, alcance Manhattan e ações por clique.
- Exemplo original de senha, baú, chave e porta; uso único, rejeição de revisões antigas e transação sem efeito parcial. Override do mestre separado da interação comum.
- Domínio puro, ainda sem transporte multiplayer nem integração de paredes/portas do mapa. 5 testes Node iniciais aprovados.
- Preview React isolado: editor de mestre, simulação de dois jogadores, criação/edição de pontos, respostas e overrides; sem modificar shell ou board compartilhados.
- Limite de profundidade/número de condições, teste AND/OR e rejeição de ação de disparo arbitrária. 6 testes de domínio (mais smoke browser da feature); benchmark e limitações no README POI.
