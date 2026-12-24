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
