# CORE-01 — integração v1
- Entrada web refatorada sem alterar a interface visual do protótipo: lobby, sessão, shell e cena pública separados.
- Board recebe cena pública versionada e renderers opcionais de terreno, avatar e overlay; slots distintos de interface para mestre e jogador.
- Comandos de movimento/pausa e contexto privado validados por sessão; contexto exclusivo do mestre enviado por unicast, fora do estado compartilhado.
- DTOs de referência de aparência, regras e POI, contrato de cena e documentação de integração.
- Testes novos de validação e transporte com isolamento de mesas. Sem banco, mapas importados, personagens personalizados ou magias integradas ainda.
