# #12 — Publicação de mapa na mesa
- Mestre prepara/importa/gera mapa usando o editor existente, sem transmitir rascunho; publica o mapa a todos os participantes.
- Servidor controla revisão, entrada e movimento; cliente antigo não move na revisão nova sem informar a revisão.
- Publicação normaliza a arte em PNG (até 8 MiB), não incorpora marcadores do editor.
- Estado temporário da sala; persistência, biblioteca de cenas, fog of war e POIs ficam para outras issues.
- Reconexão e entrada tardia recuperam cena ativa. Revisão e contador esperado protegem reenvios; limite de frequência em consultas da cena.
- Testes finais locais: 25 unitários/servidor, 2 E2E, typecheck e build aprovados. PR #13 aguarda revisão/CI.
