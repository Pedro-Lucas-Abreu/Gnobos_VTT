# Catálogo unificado — staging de candidatos (#53)

- Seleção de uma única versão por linhagem de subclasse a partir de agrupamento anterior, com precedência de publicação/edição, alias explícito e exclusão de entrada incorreta.
- Importador local de metadados de magias e talentos por CSV, com validação mínima, deduplicação e relatório de conflitos. Não importa descrições comerciais nem executa efeitos.
- Dez testes unitários locais passaram; nenhuma alteração de contrato, de ficha, de servidor ou de UI neste checkpoint.
- Próximo passo: validar exportações reais e integrar opções autorizadas ao sistema de progressão, incluindo escolha de classe em cada subida.

## Progressão e conjuração (base de domínio)

- Histórico ordenado de classes e nível total independente; migração de ficha monoclasse, pré-requisitos alternativos e cumulativos fornecidos pelo catálogo, controle de versão da prévia e nenhuma limitação artificial de duas classes.
- Planejamento dos componentes V/S/M, foco e bolsa elegíveis, material com custo, consumo explícito e aviso em português se faltar material ou houver impedimento. Inventário nunca é alterado pela prévia; confirmação e exceções serão integradas ao servidor.
- Alcance numérico apresentado em metros e pés (convenção tática de 5 pés = 1,5 m).
- Nove testes TypeScript passaram com Node 24. A ficha e UI existentes ainda não utilizam os novos módulos.
