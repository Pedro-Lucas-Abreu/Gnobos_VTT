# Handoff — RULES / Wikidot classes

- Issue: [#51](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/51)
- Branch: \`work/rules/51-wikidot-classes\`
- PR: [#52 — draft](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/pull/52)
- Estado: EM REVISÃO
- Sessão: RULES-20261231-WIKIDOT / LIBERADA
- Atualizado: 2027-01-01
- Base da main: \`0b4e83f1923d1179d3779a662e3d4b43dc4dcb58\`
- Arquivos: \`tools/wikidot_importer/**\`, \`.gitignore\`, \`docs/agents/handoffs/rules-wikidot-classes.md\`

## Feito e decisões
- Criada issue #51 e branch isolada a partir da main.
- Escopo limitado a classes, subclasses, progressão e características para 2014/2024.
- Importação é local; JSON e cache HTML ficam em diretório ignorado.
- Não incluir texto integral extraído no Git.

## Testes executados
- CI GitHub Actions #95 (`c327d88434eeea029ed4cc824414305f15c6173f`): concluído com sucesso. Passaram `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`, os testes Python (`unittest discover`) e `--help` do CLI.
- A execução anterior encontrou falha no `source_label`; corrigida em `c327d88` e o CI subsequente ficou verde.

## Política de curadoria
- Desconsiderar Unearthed Arcana anterior a 2020; o arquivo oficial numera UA #1–66 em 2015–2019 e #67+ a partir de 2020.
- Manter UA #67+ quando não houver versão oficial posterior; versão oficial prevalece sobre UA.
- Ao encontrar versões duplicadas, escolher publicação oficial; entre versões UA, preferir o artigo mais recente quando a cronologia estiver disponível.
- UA sem ano/número identificável não é descartada automaticamente; precisa de auditoria manual para evitar falsos positivos.
- Progressão reconhece `Features` e `Class Features`, pois o formato 2024 usa este último.
- Subclasses 2014 usam frequentemente cabeçalhos simples: preservar cada característica e descrição, mantendo `level: null` quando não há nível explícito; nunca inferir por suposição.
- Extrator de proveniência reconhece `Source:` e `Sources:`.
- Auditoria corrigida para reconhecer corretamente `UA`/anos e números de artigo; testes cobrem UA #66 e páginas de subclasses sem nível.
- Mystic e Psion não são classes canônicas.

## Pendências / riscos
- Adicionado `--live-smoke`: consulta o índice e uma página de classe por edição; o CI executa esse teste live.
- A importação completa anterior encontrou 2014 = 14 classes/149 subclasses e 2024 = 13 classes/87 subclasses, sem falhas de download; a revisão identificou que subclasses 2014 não tinham características estruturadas e que a auditoria usava regex de UA escapadas incorretamente.
- Parser e auditoria foram corrigidos; falta repetir a importação completa após essas correções para confirmar cobertura real de características e a redução de fontes ausentes.
- Confirmar páginas com layouts não padronizados; parser pode precisar de seletores adicionais.
- Revisar licença/termos e proveniência antes de qualquer redistribuição.
- A integração com ficha/personagem depende do contrato RULES/CHAR/CORE e não faz parte desta primeira entrega.

## Próximo passo exato
- Acompanhar o CI com `--live-smoke` e corrigir falhas de conectividade/layout.
- Executar importação live completa 2014/2024 em ambiente com rede; comparar contagens, subclasses, progressões e falhas com os índices/páginas de origem.
- Corrigir falsos positivos/negativos encontrados e registrar os resultados antes de retirar o draft.
