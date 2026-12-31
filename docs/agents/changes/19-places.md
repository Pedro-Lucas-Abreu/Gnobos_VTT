# 19 — Rede de lugares

- Uma mesa guarda até 24 mapas ligados entre si (botão "Lugares"). Só o mestre leva o grupo de um para outro; o grupo vai todo junto.
- Criar: "Novo lugar" (ou "Preparar mapa") e "Guardar como novo lugar". O lugar nasce ligado ao atual e ninguém é movido.
- Cada lugar mantém neblina, portas, luz, inimigos (com PV e condições), pontos de interesse e lojas. Personagens levam PV, inventário e fichas.
- Jogadores recebem só lugares visitados e as ligações entre eles.
- Servidor: `places.ts`; um arquivo por lugar deixado para trás em `<dados>/places/`, incluído no backup.
- Viajar encerra o combate em andamento. "Publicar mapa" continua substituindo o lugar atual.
- Testes: `apps/server/test/places.test.ts` (sigilo, inimigos, reabertura, backup) e `tests/places.spec.ts`.
- Falta: miniaturas na rede e restaurar backup com vários mapas pelo navegador não foi testado de ponta a ponta.
