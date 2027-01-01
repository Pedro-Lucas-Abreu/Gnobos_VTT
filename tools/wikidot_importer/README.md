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

O CI do GitHub Actions executa os testes Python e a verificação `--help` do CLI. A execução #95 passou em 2027-01-01, validando fixtures sintéticas e inicialização do CLI. O CI agora também executa `--live-smoke`, que consulta os índices e uma página de classe de cada edição para detectar mudanças de conectividade/layout. Esse smoke test não substitui a importação live completa de todas as classes e subclasses.

## Testes

\`\`\`bash
python3 -m unittest discover -s tools/wikidot_importer/tests -v
\`\`\`
