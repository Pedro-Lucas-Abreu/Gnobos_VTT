# Handoff — RULES / Wikidot classes

- Issue: [#51](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/51)
- Branch: \`work/rules/51-wikidot-classes\`
- PR: [#52 — draft](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/52)
- Estado: EM REVISÃO
- Sessão: RULES-20261231-WIKIDOT / LIBERADA
- Atualizado: 2026-12-31 (America/New_York)
- Base da main: \`0b4e83f1923d1179d3779a662e3d4b43dc4dcb58\`
- Arquivos: \`tools/wikidot_importer/**\`, \`.gitignore\`, \`docs/agents/handoffs/rules-wikidot-classes.md\`

## Feito e decisões
- Criada issue #51 e branch isolada a partir da main.
- Escopo limitado a classes, subclasses, progressão e características para 2014/2024.
- Importação é local; JSON e cache HTML ficam em diretório ignorado.
- Não incluir texto integral extraído no Git.

## Testes executados
- Não executados: este ambiente não disponibiliza o checkout/interpretador Python do repositório para executar o conjunto local. O PR registra a validação como pendente; executar no clone do projeto antes do merge.

## Pendências / riscos
- Validar descoberta de classes e subclasses contra HTML live das duas wikis.
- Confirmar páginas com layouts não padronizados; parser pode precisar de seletores adicionais.
- Revisar licença/termos e proveniência antes de qualquer redistribuição.
- A integração com ficha/personagem depende do contrato RULES/CHAR/CORE e não faz parte desta primeira entrega.

## Próximo passo exato
- Rodar os testes Python e executar o importador em ambiente com rede; comparar contagens com os índices e corrigir falsos positivos/negativos.
- Depois publicar PR draft e registrar resultados reais dos testes.
