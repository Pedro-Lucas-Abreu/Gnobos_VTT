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

## Segundo checkpoint: domínio de level-up e magias
- `packages/rules/src/progression/class-levels.ts`: modelo puro de histórico e escolha de classe, sem alterar Sheet. Aceita 20 classes distintas se o catálogo permitir, no máximo 20 níveis totais no perfil padrão. Pré-requisitos vêm de política declarativa fornecida pelo servidor; não estão cadastrados neste módulo.
- `packages/rules/src/spell-components.ts`: prévia de requisitos V/S/M, foco/bolsa, consumo de material conforme quantidade; material caro não se converte automaticamente em gasto de ouro. Foco só substitui componente sem custo especificado e não consumido. Fonte de referência: regras básicas de 2024, https://www.dndbeyond.com/sources/dnd/br-2024/spells (mecânica, sem cópia de texto).
- Falta de item, impossibilidade de falar/gesticular ou metadados incompletos geram avisos, sem veto na prévia; por opção de mesa o mestre/jogador confirma exceção. Só debitar inventário se a conjuração for confirmada e os itens escolhidos existirem, com transação no servidor; não conceder efeitos ou descontar recursos em duplicidade.
- Apresentação de alcance em pés e metros, conversão tática. Alcances especiais (pessoal, toque, ilimitado) e áreas precisam de tradução/formatador da UI.
- Prioridade do usuário: completar exclusivamente level-up, talentos e magias. PT-BR em toda a UI, descrições de magias autorizadas, alcance, componentes, seleção de classe e fontes. Não focar mapas/outros sistemas.
- Testes: `node --test packages/rules/test/class-levels.test.ts packages/rules/test/spell-components.test.ts` — 9/9 (Node v24.24.0), incluindo 20 classes hipotéticas, limite total, requisitos, foco e consumo. Não testa integração/servidor.
- PR #54 em rascunho. Próximo passo: integrar na candidata #19 com CORE, migrar Sheet e protocolo mantendo compatibilidade, conectar seleção da classe no LevelUp.tsx e planSpellComponents na conjuração. Usar descrições de fonte autorizada em português e registrar cobertura individual de efeitos por talento.
