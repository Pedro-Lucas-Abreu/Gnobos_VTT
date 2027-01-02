# Fontes e licenças — RULES

Verificadas em 24/12/2026. Não incorporamos código do Open5e, apenas interoperabilidade com a API. O catálogo online é conscientemente limitado ao documento `srd-2014`; não usar outros documentos sem análise da licença. A licença do código da API não abrange o conteúdo de terceiros.

- [Open5e API V2 — documentação](https://open5e.com/api-docs): filtro de documento pelo campo aninhado `document__key`, endpoint /v2/spells/.
- [Teste de resposta da API upstream](https://github.com/open5e/open5e-api/blob/staging/api_v2/tests/responses/TestObjects.test_spell_fireball.approved.json): confirmação de esquema (key, school, classes, gamesystem 5e-2014, resolution fields), não copiado para fixture.
- [Documento API upstream](https://github.com/open5e/open5e-api/blob/staging/api_v2/tests/responses/TestObjects.test_document_example.approved.json): confirma `srd-2014`, licenças CC BY 4.0 e OGL. Escolhemos CC BY 4.0.
- [Licença de código Open5e](https://github.com/open5e/open5e-api/blob/staging/LICENSE.md): MIT modificada, exclui imagens e SRD de terceiros.
- [SRD oficial](https://www.dndbeyond.com/srd): 5.1 sob CC BY 4.0, ver atribuição do preâmbulo. Resumos locais são traduções/adaptações próprias, não texto integral. O DTO expõe origem e não confunde com homebrew ou exemplos.
- API v1 depreciada. Não mesclar edição 2024 (SRD 5.2.x) na de 2014. Homebrew permite edição identificada, não valida regras específicas.
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Texto de crédito a exibir junto aos itens SRD:

> This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

Amostra offline: seis resumos escolhidos, não substitui o SRD; traduções dos nomes e descrições simplificadas. Quatro exemplos Gnobos são originais. Sem artes/efeitos externos distribuídos. A consulta à API live não foi testada no executor devido à rede restrita; o adaptador foi testado com registros sintéticos representativos do formato documentado.

## Benchmarks de experiência (não código/arte)

- [Roll20 — Compendiums](https://help.roll20.net/hc/en-us/articles/360049691313-Compendiums-and-Compendium-Expansions): catálogo separado de compêndios comerciais; no Gnobos, usar origem e edição explícitas e fontes livres, não copiar suas interfaces.
- [Alchemy — Creating Spells](https://help.alchemyrpg.com/en/articles/9821693-creating-spells): criação de magia com descrição de níveis superiores e busca, seleção posterior da ficha; no Gnobos, guardar o homebrew primeiro e só integrar conjuração depois de autorização do mestre.
- [Foundry dnd5e — Compendium Browser](https://github.com/foundryvtt/dnd5e/wiki/Compendium-Browser): segregação de fontes por versão e filtros; aplicar separação lógica de edição sem reproduzir interface.

## Catálogo local SRD 5.2 (27/12/2026)

`data/srd-5.2-options.ts` (talentos e classes) vem do mesmo repositório, por `scripts/import-srd-options.py`.

`data/srd-5.2-spells.ts` é gerado por `scripts/import-srd-spells.py` a partir de [5e-bits/5e-database](https://github.com/5e-bits/5e-database) (commit a6212be, código MIT, © Adrian Padua e Christopher Ward). O texto vem do SRD 5.2.1, CC BY 4.0, em inglês. Alguns nomes em português foram acrescentados como apelidos; área, resolução e efeito visual são derivados pelo script. Não conferido magia por magia contra o PDF oficial. Este catálogo substitui o Open5e na tela do grimório.

> This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

`data/srd-5.2-monsters.ts` vem do mesmo repositório, por `scripts/import-srd-monsters.py`.

`data/srd-5.2-progression.ts` (tabelas de nível, espécies, antecedentes, armas, armaduras e feras) vem do mesmo repositório e commit, por `scripts/import-srd-progression.py`. Correções feitas pelo script, onde a tabela contradiz o texto da própria fonte:
- Druida: as linhas 7 e 16 trazem um truque a mais que as seguintes; o texto dá truques extras só nos níveis 4 e 10.
- Feiticeiro: a lista estruturada do equipamento A diz armadura de couro; o texto diz lança.
- Bardo: a lista estruturada do equipamento A omite o instrumento musical que o texto traz.

`progression/features-pt.ts` e `progression/gear-pt.ts` são nomes e resumos em português escritos para este projeto a partir do SRD 5.2.1; não são tradução oficial.

O texto do SRD 5.2.1 foi consultado diretamente em duas transcrições públicas em Markdown (`springbov/dndsrd5.2_markdown` @ 6a3547c e `downfallx/dnd-5e-srd-markdown` @ 1b4b99d) para o que a base 5e-bits não traz ou traz diferente. Nada foi copiado delas além de números, nomes de regras e pré-requisitos:
- Conjunto padrão e sugestão por classe, custo da compra de pontos, bônus do antecedente (+2/+1 ou +1 em três) e idiomas iniciais.
- Listas de Metamagia e de Invocações Místicas, com nível e pré-requisito.
- Humano Médio ou Pequeno; lista de Mago no talento do Sábio; Voo Dracônico e Forma Grande no nível 5; ladino sem espada longa.

## Grimório e progressão de 2024

Conferência em 01/01/2027 com a aba *Spells Data* da [planilha Caster Template D&D 2024e v1](https://docs.google.com/spreadsheets/d/1NKEeWUdJvxsyUl0tHpN6WBYXGyGyrLlCFozfPcia76o/htmlview#gid=32781817). A planilha serve de índice para nomes, círculos, classes, escolas, tempos, alcance, duração e componentes. O catálogo local contém os 339 registros do SRD acima mais 72 fichas de referência com resumos próprios em português. Cada ficha identifica o livro de origem.

- 55 referências ao *Player’s Handbook* de 2024, 16 a *Forgotten Realms: Heroes of Faerûn* e uma a *Eberron: Forge of the Artificer*. Os nomes e os livros pertencem a seus respectivos titulares. Os dados adicionais estão em `data/supplemental-spells.ts`. O texto integral e a atribuição CC BY 4.0 são exibidos apenas nas entradas do SRD.
- Os 17 nomes alternativos estão em `spell-lists.ts`, junto da lista de Artífice para as entradas SRD. A edição de regras é 2024. A integração mantém as chaves que as fichas usam, inclusive para magias com nomes próprios nos livros. Só há uma ficha por chave. Magias da mesa têm identificadores independentes.
- Os materiais foram conferidos nas referências individuais indicadas pela coluna WIKIDOT da planilha. Custos compostos, proficiência em ferramentas e itens variáveis exigem conferência pela mesa. A cobrança usa apenas os itens cadastrados explicitamente em `spell-components.ts`.
- A descrição da planilha para a Tempestade de Radiância de Jallarzi remete a outro efeito. Resumo conferido em [D&D Beyond](https://www.dndbeyond.com/posts/1762-4-key-changes-to-spells-in-the-2024-players) e [Roll20](https://roll20.net/compendium/dnd5e/Spells%3AJallarzi%27s%20Storm%20of%20Radiance?expansion=32231). Proteção contra o Mal e o Bem usa concentração conforme a duração no SRD e a planilha. Localizar Animais ou Plantas aceita ritual conforme o campo de tempo de conjuração e o SRD.
