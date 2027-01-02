# RULES #41 — Dados e combate

- Branch candidata empilha #39 e #40 preservando as duas heads no histórico.
- Bandeja de dados existente dentro do combate; escolha instantânea/virtual por perfil, contexto, histórico e visibilidade da fixture. Atalhos para dano e cura.
- Mestre confirma efeito a partir de ID do ledger, alvo e tipo; sem rolagem duplicada ou recálculo. Mitigação, PV temporários e limite de cura usam o motor de combate.
- Proteção de reaplicação mantém IDs consumidos após undo; log público não inclui detalhes da rolagem reservada. Jogador não aplica efeitos nem altera PV de outros personagens.
- Testes determinísticos de efeito, permissões, invalidez, consumo de ID e correção. Smoke ampliado, execução bloqueada pelo binário Chromium ausente.
- Sem mudanças em CORE, sem deploy multiplayer; não automatiza CA/acerto, custos de ação, slots, efeitos em área, concentração ou ficha real.
