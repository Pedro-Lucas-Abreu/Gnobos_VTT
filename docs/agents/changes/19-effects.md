# 19 — Efeitos automáticos no ataque

- Arquearia (+2 acerto à distância), Duelismo (+2 dano), Armas Grandes (1 e 2 valem 3) e Fúria (botão: bônus de dano em ataque de Força e resistência).
- Para somar outro: uma entrada em `EFFECTS` (`packages/rules/src/effects.ts`) e um teste. Campos: `attack`, `damage`, `minDie`, `resist`, `toggle`.
- Vale o primeiro ataque da ficha (o que a mesa rola). Arma versátil conta como duas mãos se o personagem tem Armas Grandes e não usa escudo.
- Fúria gasta ação bônus, tem usos até o descanso e é encerrada à mão; não expira sozinha por turno. Todo ataque com arma conta como dano físico.
- Só personagens criados pelo assistente têm estilos registrados.
