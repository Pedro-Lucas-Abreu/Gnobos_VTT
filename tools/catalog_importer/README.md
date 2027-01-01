# Staging local de catálogo para progressão

Primeira etapa da issue #53. Ferramenta independente, sem rede ou dependências externas (Python 3.10+). Não instala conteúdo no jogo, não concede licença e não infere efeitos mecânicos de descrições.

## Entradas e uso

- Subclasses: JSON agrupado da auditoria anterior (classes -> subclasses -> records), cada registro com edição, nome, fonte, URL e categoria. O resultado contém apenas a variante selecionada, e não versões antigas dentro da opção.
- Magias: exportar **Spells Data** do Caster Template D&D 2024e v1 para CSV. Campos necessários: Name, Level, Classes. Campos opcionais: School, Casting Time, Duration, Range, Components, Ritual, Concentration, Source.
- Talentos: exportar índice autorizado com Feat, Category, Prerequisite, Repeatable; Ability Increase e Source são opcionais. A planilha Feats 5E 2024 serve como índice de validação, e a mecânica deve vir de referências com licença adequada. A entrada de feats não é um scraper do site.
- O CSV usa vírgula, UTF-8, primeira linha de cabeçalho. Colunas de texto integral, Details e Upcast não são copiadas pelo importador; não se tenta extrair efeitos de texto livre.

```sh
python tools/catalog_importer/catalog_candidates.py subclasses /caminho/agrupado.json /tmp/subclasses.json
python tools/catalog_importer/catalog_candidates.py spells /caminho/spells.csv /tmp/spells.json --edition 2024
python tools/catalog_importer/catalog_candidates.py feats /caminho/feats.csv /tmp/feats.json --edition 2024
python -m unittest discover -s tools/catalog_importer/tests -v
```

Não versionar arquivos de entrada e saída sem conferir direitos. Use diretório privado fora do Git. O programa não baixa folhas, não exporta dados diretamente do Drive, não valida regras por si só. As opções provenientes de arquivos particulares só podem ser utilizadas por quem está autorizado, e o catálogo publicado deve usar conteúdo com licença verificada e atribuição.

## Política de seleção e revisão

- Uma entrada por linhagem de subclasse dentro de uma classe; preferir material publicado à UA e a adaptações externas identificadas. Entre publicações equivalentes, a edição mais recente prevalece. Suplementos anteriores sem equivalente ficam.
- Alias explícito Totem Warrior -> Wild Heart; Blood Curse não é subclasse. Não presumir equivalência com base em semelhança temática.
- Fonte World of Warcraft/homebrew é separada como externa, não substitui uma publicação oficial homônima. Empates de mesma precedência vão para auditoria sem escolha arbitrária.
- Metadados faltantes, licenças, material de playtest/externo e efeitos não verificados precisam revisão. "check-license" não certifica publicação oficial.
- CSV: IDs baseados no nome normalizado, duplicatas idênticas colapsadas, conflitos no relatório; uma edição explicitamente selecionada por execução. Colunas de descrição não são importadas. Não combina ainda diferentes planilhas/edições.
- Saída é um staging de candidatos, não catálogo habilitado para ficha. O código posterior deve validar requisitos, procedência, licença, classes e efeitos.

## Validação

10 testes sintéticos passaram localmente. Com o agrupamento de 168 linhagens anterior, a seleção encontrou 166 opções candidatas (86 da edição 2024 e 80 legadas, inclui UA e fontes externas). Remoções: Blood Curse, alias Totem Warrior/Wild Heart. Swashbuckler publicado foi preservado em vez de adaptação externa mais nova. Contagem ainda não certifica a completude ou oficialidade. Não foi executada importação real dos CSVs neste checkpoint: apenas leitura das abas e testes com dados sintéticos.
