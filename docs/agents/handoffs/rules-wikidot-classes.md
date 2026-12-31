# Handoff — RULES / Wikidot classes

- Issue: [#51](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/51)
- Branch: \`work/rules/51-wikidot-classes\`
- PR: ainda não aberto
- Estado: EM ANDAMENTO
- Sessão: RULES-20261231-WIKIDOT / ativa
- Atualizado: 2026-12-31 (America/New_York)
- Base da main: \`0b4e83f1923d1179d3779a662e3d4b43dc4dcb58\`
- Arquivos: \`tools/wikidot_importer/**\`, \`.gitignore\`, \`docs/agents/handoffs/rules-wikidot-classes.md\`

## Feito e decisões
- Criada issue #51 e branch isolada a partir da main.
- Escopo limitado a classes, subclasses, progressão e características para 2014/2024.
- Importação é local; JSON e cache HTML ficam em diretório ignorado.
- Não incluir texto integral extraído no Git.

## Testes executados
- Ainda não executados nesta sessão remota. O parser inclui testes sintéticos; executar localmente antes de declarar a entrega validada.

## Pendências / riscos
- Validar descoberta de classes e subclasses contra HTML live das duas wikis.
- Confirmar páginas com layouts não padronizados; parser pode precisar de seletores adicionais.
- Revisar licença/termos e proveniência antes de qualquer redistribuição.
- A integração com ficha/personagem depende do contrato RULES/CHAR/CORE e não faz parte desta primeira entrega.

## Próximo passo exato
- Rodar os testes Python e executar o importador em ambiente com rede; comparar contagens com os índices e corrigir falsos positivos/negativos.
- Depois publicar PR draft e registrar resultados reais dos testes.
