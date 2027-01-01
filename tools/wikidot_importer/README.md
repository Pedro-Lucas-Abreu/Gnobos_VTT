# Importador local de classes e subclasses do Wikidot

Este utilitário baixa páginas do Wikidot sob demanda e gera JSON local para inspeção e futura integração com o catálogo de personagens do Gnobos VTT.

## Uso

Requer Python 3.10+ e não instala dependências externas.

\`\`\`bash
# Importar as duas edições
python3 tools/wikidot_importer/import_wikidot_classes.py --edition both

# Somente 2014, forçando novo download
python3 tools/wikidot_importer/import_wikidot_classes.py --edition 2014 --refresh

# Somente 2024
python3 tools/wikidot_importer/import_wikidot_classes.py --edition 2024

# Verificação live curta (índice + uma página de classe por edição)
python3 tools/wikidot_importer/import_wikidot_classes.py --edition both --live-smoke
\`\`\`

Saídas padrão:
- \`.cache/wikidot-classes/classes-2014.json\`
- \`.cache/wikidot-classes/classes-2024.json\`
- Cache HTML em subdiretórios locais para reduzir requisições repetidas.

## Dados incluídos

- Página e nome da classe/subclasse.
- Edição, URL de origem, identificador estável e categoria inferida quando explícita (UA, homebrew, cenário ou não classificada).
- Tabelas, títulos e texto da página.
- Características detectadas por cabeçalhos como \`Level 3: ...\`.
- Falhas de download/parsing registradas por URL.

## Limitações conhecidas

O Wikidot não oferece um esquema único para todas as páginas. O parser é conservador: não inventa associações quando não encontra uma seção de subclasses reconhecível. Compare as contagens e revise os avisos antes de usar os dados em fichas. Algumas páginas podem exigir ajustes no parser; os testes usam HTML sintético e não substituem uma execução live.

O importador não importa feats nem magias. Conteúdo integral permanece no computador de quem executa o comando e não deve ser commitado ou redistribuído sem verificar os direitos, termos do site e atribuição aplicáveis. O repositório guarda apenas o código do importador e fixtures sintéticas.

## Validação atual

O CI do GitHub Actions executa os testes Python, a verificação `--help` e o `--live-smoke` nas duas edições. O smoke test confirma conectividade/layout e valida uma página de classe por edição; não substitui a importação live completa. A política editorial do catálogo desconsidera material de Unearthed Arcana anterior a 2020. Como as fontes frequentemente identificam o material pelo número do artigo, o importador usa a cronologia oficial: UA #1–66 (2015–2019) é descartada; UA #67 em diante (2020+) permanece quando não há versão oficial posterior. Quando há publicação oficial, ela prevalece. Material sem ano/número identificável não é descartado automaticamente e deve ser auditado.

## Importação live completa e auditoria

A importação integral é executada sob demanda pelo workflow **Wikidot full import audit** (Actions → Wikidot full import audit → Run workflow). O workflow baixa as duas edições com intervalo de 1,25 s, executa `audit_import.py` e publica por sete dias os JSONs e `audit-summary.json` como artefato. A auditoria resume contagens, categorias, classes sem progressão/características, subclasses sem características ou fonte, características de subclasses sem nível explícito, duplicatas, UA antiga retida e falhas de download. O verificador de UA usa corretamente anos e números de artigo (#1–66). A progressão aceita tanto cabeçalhos `Features` (2014) quanto `Class Features` (2024). Ela aponta duplicatas; não escolhe silenciosamente uma versão sem evidência de qual é a mais recente.

Para executar localmente após a importação:

```bash
python3 tools/wikidot_importer/audit_import.py --input .cache/wikidot-classes
```

## Testes

\`\`\`bash
python3 -m unittest discover -s tools/wikidot_importer/tests -v
\`\`\`
