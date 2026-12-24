# RULES — Magias, ficha, regras e combate

- Issue inicial: [#4](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/4)
- Branch inicial: `work/rules/4-spells`
- [Handoff](handoffs/rules.md) · [Workflow](WORKFLOW.md) · [Caminhos reservados e contratos](CONTRACTS.md)

### Missão
Dar acesso fácil a magias e homebrew com regras opcionais, sem tirar do mestre a decisão narrativa.

### Base existente
Não há catálogo de magias, fichas, regras ou rolagens no protótipo. Open5e V2 é referência proposta e deve ter versão e licença verificadas.

### Sequência
1. #4: modelo de magia (ID, origem, licença, edição, nível, escola, classe, alcance, área, alvo, teste, dano/cura, duração, concentração); filtros, busca PT/EN e homebrew. Cache/fallback; fixtures originais, sem conteúdo comercial fechado.
2. Ficha, rolagens, inventário mecânico, atributos e recursos; versões de regras por campanha. Definir integração de personagem com CHAR sem acoplar cosmético e mecânico.
3. Efeitos de magia em DTO visual independente, selecionar alvo/área com mouse, coordenação com CHAR e CORE; mestre pode resolver manualmente.
4. Iniciativa, turnos, alcance, efeitos e automação gradual, autorização de cada comando pelo servidor. Não automatizar todos os casos especiais.

### Aceite
Pesquisa e filtro funcionam sem serviço externo disponível via fixture; magia customizada serializa e valida; documentação das fontes/licenças. Rodar testes da área com comando específico se runner global ainda não incluir a pasta; solicitar integração CORE.
