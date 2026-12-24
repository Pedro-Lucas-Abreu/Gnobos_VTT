# CHAR — Personagens e sprites pixel art

- Issue inicial: [#3](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/3)
- Branch inicial: `work/characters/3-creator`
- [Handoff](handoffs/characters.md) · [Workflow](WORKFLOW.md) · [Caminhos reservados e contratos](CONTRACTS.md)

### Missão
Dar identidade visual aos jogadores com editor modular e importação fácil, sem obrigar criação manual de pixel art.

### Base existente
Avatares provisórios renderizados pelo board, sem catálogo, sprite importado, camadas ou animação real de spritesheet.

### Sequência
1. #3: modelo de aparência, camadas, preview; seleção de espécie/corpo, pele/cabelo, vestuário, arma/escudo e acessório. Inspecionar LPC/alternativas abertas e documentar fonte, licença e créditos por arquivo; usar arte original provisória se necessário.
2. Importação de PNG/spritesheet e validação de manifesto com frames, IDs, dimensões, direções, FPS e idle/walk. Prévia, salvar/carregar configuração, fallback para sprite estático.
3. Propor integração de AppearanceRef com CORE; comparar animação real entre clientes, compatibilidade de cor e cache de composição. Não alterar stats mecânicos.
4. Efeitos visuais reutilizáveis (raio/projétil/círculo/explosão) em coordenação com RULES e CORE, sem definir dano/alcance.

### Aceite
Preview independente, configuração reprodutível, mudança de aparência e importação testadas. Nenhum asset sem licença; não prometer espécies ou armas que a biblioteca ainda não oferece.
