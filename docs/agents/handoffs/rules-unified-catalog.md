# Handoff — RULES / catálogo unificado

- Issue: #53
- Branch: work/rules/53-unified-catalog
- Estado: EM REVISÃO
- Sessão: RULES-20261231-CATALOG / LIBERADA
- Atualizado: 31/12/2026 (America/New_York)
- Base da main: 0b4e83f1923d1179d3779a662e3d4b43dc4dcb58
- Arquivos: tools/catalog_importer/**, docs/agents/changes/53-unified-catalog.md, este handoff.

## Feito
- Método de escolha de versão única e importação de metadados CSV independentes do motor.
- Auditoria inicial: 166 candidatos a partir do arquivo agrupado anterior; não são 166 subclasses oficiais confirmadas. 86 recentes, 80 legadas, incluindo playtest e fontes externas. O resultado privado não é incluído no Git.
- Quatro fontes do usuário acessíveis no navegador. Caster Template: aba Spells Data; Feats 5E 2024: índice de pré-requisitos; duas referências antigas para comparação de subclasses. Não publicar os dados brutos.

## Testes
- python -m unittest discover -s tools/catalog_importer/tests -v: 10/10.
- CLI de subclasses: 166 IDs distintos; sem duplicatas; uma adaptação externa homônima sinalizada.
- CSVs reais das planilhas não foram baixados; validação com fixtures sintéticas. Sem testes pnpm, UI ou E2E neste checkpoint: nenhuma mudança nesses caminhos.

## Próximo passo
- Validar exportações CSV autorizadas, detectar inconsistências e reconciliar metadados com SRD 5.2.1 ou outras licenças.
- Coordenar com CORE #19 e CHAR #3 (work/char/3-level-up) e RULES #47/#49. Hoje ClassTable.subclass é singular e Sheet tem classId e level, portanto a mudança de contrato exige integração coordenada.
- Multiclasse: manter total = soma dos níveis por classe, máximo de 20 no perfil padrão; não limitar o número de classes distintas arbitrariamente. No level-up, escolher qualquer classe elegível, inclusive a atual, com requisitos da classe de saída/entrada e progressão por nível daquela classe. Um personagem não pode receber benefícios de primeiro nível repetidamente. HP, proficiência por nível total, ASI/talentos por classe, conjuração por classe e espaços compartilhados conforme regras; Pact Magic à parte, evitar desbloquear magia de nível alto só por ter espaço alto. Testar até 20 níveis distribuídos por várias classes, rejeitar escolhas inválidas no servidor e atualizar a ficha atomicamente.
- Manter UI própria, com fluxo guiado inspirado na experiência de level-up: escolha de classe, ganhos, subclasse quando elegível, escolhas de talentos e magias, prévia e confirmação; sem copiar visual/recursos de BG3.
- Efeitos declarativos revisados por talento/contexto, contribuição visível na rolagem, distinguir manual e automatizado. Não conceder bônus a partir de texto livre, nem considerar todos os efeitos automatizados.
