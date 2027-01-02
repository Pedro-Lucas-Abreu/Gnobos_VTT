# Dados globais — RULES #37

Motor independente de UI, combate e sistema de sala. `parseExpression`, `rollExpression` e `RollLedger` são compartilháveis por ataques, dano, cura, magias, iniciativa, perícias, salvamentos, puzzles e dados livres. Nenhum eval, API externa ou dependência nova.

## Expressões e RNG
- d4, d6, d8, d10, d12, d20, d100; até 64 dados, 12 termos, 120 caracteres, modificadores inteiros com soma absoluta até 10000. Soma de termos de dados e adição/subtração de inteiros; não aceita operações arbitrárias.
- Exemplos: `d20+3`, `2d6+1d4-2`, `4d6kh3`, `2d20kl1`. Vantagem/desvantagem transformam uma expressão com 1d20 e modificadores em 2d20 mantendo o maior/menor; não acumulam com keep explícito.
- RNG usa Web Crypto getRandomValues com rejeição da cauda enviesada de uint32; fonte injetável em teste. O lançamento visual não participa do cálculo. O resultado detalha faces, índices mantidos, subtotal, modificador e total.

## Contrato de integração (interno)
- `RollRequest`: ID único, identidade autenticada atribuída pelo servidor, expressão, vantagem, propósito enumerado e visibilidade. O servidor valida o contexto e deriva fórmula/modificadores da ficha/efeito validado quando a rolagem tem consequência (não aceitar fórmula arbitrária para ataque real).
- `RollLedger.resolve` é idempotente por ID e conteúdo canônico; repetição equivalente retorna cópia do resultado, alteração de conteúdo é rejeitada. Estado privado em memória, com limite; não é armazenamento persistente nem mutex distribuído. `get` e `history` filtram por viewer; papéis e identidade obrigatoriamente atribuídos pela camada autenticada. `resolve` retorna resultado privado bruto e nunca deve ser encaminhado diretamente ao cliente.
- Público = todos os membros autorizados da mesa; whisper = autor e GM; gm-only = GM. A resposta de uma rolagem cega do autor contém somente confirmação/ID, não faces nem total. A camada de sala deve validar associação à mesa antes de chamar os filtros.
- CORE: usar ledger/resultado em transação persistente com chave de idempotência por mesa/autor/solicitação. Guardar ID pendente no cliente até receber confirmação de sucesso ou falha definitiva; ao reconectar buscar o mesmo resultado, não gerar outro. Efeitos/custos de turno e itens também devem ser idempotentes e auditáveis. Limite/rate limit por sessão e expressão; não expor resultados privados por schema, chat, animação ou erro.
- A preferência instantânea/virtual é apresentação por usuário; não faz parte da autoridade da rolagem. O componente React recebe callback e histórico autorizados; não implemente outro RNG em combate, magias ou POI.

Teste: `node --test packages/rules/test/dice-*.test.ts`.
