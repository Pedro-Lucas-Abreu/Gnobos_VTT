# Central de desenvolvimento paralelo — Gnobos VTT

Este diretório é o ponto de entrada para qualquer agente, assistente ou desenvolvedor humano. Não é necessário ter acesso às conversas anteriores.

**Base inicial:** protótipo 0.1, commit `d38eff8d2b94d164a85a5e9be809c33160f06e74` (24/12/2026). Mapa demonstrativo, multiplayer, clique para mover, pausa e reconexão testados; não há editor de mapas, persistência, magias ou puzzles integrados. A referência de produto segue em [ROADMAP](../ROADMAP.md).

## Frentes de trabalho

| Código | Responsabilidade | Issue inicial | Branch inicial | Passagem de contexto |
|---|---|---|---|---|
| CORE | Arquitetura, multiplayer, servidor, integração, segurança e persistência | [#1](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/1) | `work/core/1-integration` | [CORE](handoffs/core.md) |
| MAP | Mapas, grade, importação, colisões e visão | [#2](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/2) | `work/maps/2-editor` | [MAP](handoffs/maps.md) |
| CHAR | Personagens visuais, sprites, equipamentos cosméticos e animações | [#3](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/3) | `work/characters/3-creator` | [CHAR](handoffs/characters.md) |
| RULES | Ficha, magias, homebrew, rolagens, regras e combate | [#4](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/4) | `work/rules/4-spells` | [RULES](handoffs/rules.md) |
| POI | Pontos de interesse, itens, NPCs, puzzles, eventos | [#5](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/5) | `work/interactions/5-poi` | [POI](handoffs/interactions.md) |
| UX | Design system, interface do mestre/jogador e usabilidade | [#6](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/6) | `work/ux/6-components` | [UX](handoffs/ux.md) |
| QA | Testes de integração, regressão, segurança e proposta de publicação | [#7](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/7) | `work/qa/7-regression` | [QA](handoffs/qa.md) |

Cada frente tem um [guia próprio](#guias) com limites de edição, sequência e aceite. As issues são a lista de tarefas e o status corrente; a tabela acima é o índice inicial, não uma duplicação do status. Leia também [WORKFLOW](WORKFLOW.md) e [CONTRACTS](CONTRACTS.md).

## Como começar

1. Escolha uma frente e verifique sua issue, comentários, PRs e branch remota em [Issues](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues) e [Pull requests](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pulls).
2. Leia o guia e o último handoff **na branch de trabalho**, não só na main. Se a issue inicial foi concluída, consulte a próxima issue da frente; não repita trabalho concluído.
3. Registre quem está trabalhando (um identificador de sessão não sensível), a branch e os arquivos reservados na issue ou no PR. Uma sessão ativa por tarefa. Se outra sessão estiver ativa, escolha outra tarefa ou faça transferência explícita.
4. Trabalhe em clone/worktree separado; faça commits pequenos e publique a branch remota a cada entrega parcial. Abra PR em rascunho; a main permanece integrável.
5. Antes de parar, atualize o handoff da frente, faça push e deixe o próximo passo executável. Se continuar em outra sessão, retome a mesma branch/PR.

## Textos de início para copiar

**Nova sessão:** “Trabalhe no repositório Pedro-Lucas-Abreu/Gnobos_VTT, na frente MAP (troque pelo código desejado). Leia AGENTS.md e docs/agents/README.md, a issue e o último handoff na branch. Respeite os limites dos arquivos, implemente a próxima tarefa, teste e publique checkpoints, PR e handoff. Não faça merge na main sem revisão.”

**Retomada:** “Retome a frente CHAR (troque pelo código desejado). Consulte a issue, PR, branch remota e handoff mais recente; confira o diff e os testes antes de continuar do último checkpoint. Não refaça o que já está pronto.”

## Paralelismo real

MAP, CHAR, RULES, POI e UX podem fazer suas primeiras entregas virtuais/locais com fixtures e contratos; não dependem de um editor de outra frente pronto. CORE estabelece pontos de integração enquanto QA testa a base. Features que envolvem sala/estado real, persistência, transporte, permissões e mudanças de contrato exigem coordenação e PR próprio com o CORE, depois de integrar as partes puras. Não avance uma integração parcialmente insegura só para cumprir a agenda.

Após as entregas locais: CORE + MAP integram mapa autoritativo e edição; CORE + CHAR ligam aparências aos avatares; CORE + POI ligam interações e sigilo; RULES + CHAR + CORE integram fichas/magias e efeitos visuais; QA valida o fluxo com clientes independentes. UX revisa os fluxos conforme forem integrados.

## Guias

- [CORE](core.md)
- [MAP](maps.md)
- [CHAR](characters.md)
- [RULES](rules.md)
- [POI](interactions.md)
- [UX](ux.md)
- [QA](qa.md)
