# Fronteiras de código e contratos

Documento de coordenação, não uma API já implementada. A versão existente é o protótipo 0.1. Novos caminhos podem ser criados conforme as tarefas; nomes abaixo são reservas.

| Área | Caminhos reservados para features | Limite |
|---|---|---|
| CORE | `apps/server/**` (exceto novos testes QA), `packages/protocol/**`, `apps/web/src/main.tsx`, `apps/web/src/board.tsx`, `apps/web/src/style.css`, `apps/web/src/core/**`, configuração/entrypoints e manifestos compartilhados | Coordena a integração; não replica regras de domínio de outra área. |
| MAP | `packages/world/src/terrain.ts`, `navigation.ts`, `demo.ts`, `packages/world/src/maps/**`, `packages/world/test/{terrain,navigation,maps-*}.test.ts`, `apps/web/src/features/maps/**` | Alterações incompatíveis à grade/rota exigem coordenação CORE. |
| CHAR | `packages/world/src/characters/**`, `packages/world/test/characters-*.test.ts`, `apps/web/src/features/characters/**`, `apps/web/public/assets/characters/**` | Aparência não é regra da ficha; não editar o modelo de rede nem board. |
| RULES | `packages/rules/src/**`, `packages/rules/test/**`, `apps/web/src/features/rules/**`, `apps/web/public/assets/rules/**` | Package ainda futuro; pedir ao CORE manifestos/exports/run de testes, não alterar lockfile sozinho. |
| POI | `packages/world/src/interactions/**`, `packages/world/test/interactions-*.test.ts`, `apps/web/src/features/interactions/**` | Sem acesso direto a Colyseus; validação de regras puras aqui, autorização/estado real no CORE. |
| UX | `apps/web/src/features/ui/**`, `apps/web/src/features/ui/*.css` | CSS escopado; wiring e estilos globais CORE; componentes particulares de uma feature ficam com sua área. |
| QA | `tests/qa-*.spec.ts`, `apps/server/test/qa-*.test.ts`, `docs/agents/qa/**` | Novos testes black-box; alterações compartilhadas de CI/configuração via CORE. |

Cada frente edita apenas seu guia, handoff e fragmento de changelog; roadmap, AGENTS.md, README.md, CHANGELOG, docs/ARCHITECTURE.md, docs/ASSETS.md, package.json (incluindo manifests novos), pnpm-workspace.yaml, pnpm-lock.yaml, tsconfig, Vite, Playwright, .github/workflows e estas regras gerais são integrados pelo CORE. A contribuição de licenças pode ficar em `assets` da própria feature com créditos locais até a consolidação.

Se precisar de um caminho fora da reserva: crie subtask/issue com motivo e arquivos; anuncie dependência; CORE coordena mudança pequena e revisada. Não copie o código compartilhado para contornar esse processo.

## Contratos atuais que não podem quebrar sem migração

- `packages/world/src/terrain.ts`: grade retangular e máscara de movimento/visão separadas. Coordenadas inteiras; colisões autoritativas com `canWalk`.
- `packages/world/src/navigation.ts`: busca de caminho em quatro direções. Clique no destino; servidor verifica cada passo.
- `packages/protocol/src/index.ts`: tipos de avatar, direção e mesa. Antes de editar, verifique o código vigente e peça coordenação.
- `apps/server/src/table.ts`: Colyseus identifica jogador pela sessão; mestre atribuído pelo servidor. Jamais aceitar papel, identidade, recursos ou destino autoritativo vindos do cliente.
- Não há persistência, filtro de segredos ou mapas dinâmicos implementados ainda.

## Integração v1 — CORE-01

Consulte [INTEGRATION_V1](INTEGRATION_V1.md) para o contrato implementado na branch da issue #1 e os exemplos de composição, pontos de renderização e segurança. Projeções e referências não equivalem a features multiplayer prontas.

## Novas interfaces: proposta para trabalho isolado

Use DTOs serializáveis em JSON, IDs estáveis, `schemaVersion`, validação na fronteira e fixtures originais. Não introduza dependências em Phaser/React no domínio puro. Não exponha dados privados em view-models de jogador. Declare os tipos em sua área até a aprovação do contrato público pelo CORE.

- MAP → documento de mapa: imagem/referência, dimensões, escala e origem, grade, máscara movimento/visão por célula, pontos de entrada. O servidor valida, guarda o mapa ativo e calcula colisões a partir da versão autorizada. Não enviar todos os mapas ocultos.
- CHAR → aparência serializável: ID do pacote de arte e camadas/tintas, arquivo/manifesto de spritesheets, animações/direções. Separar cosmético de equipamento mecânico. CORE liga ao avatar após validação.
- RULES → ficha e magia: IDs/versão do catálogo, proveniência/licença, propriedades e efeitos mecânicos; efeitos visuais como descrição declarativa separada. Preservar resolução manual e homebrew. CORE valida autorização/recursos/turno.
- POI → entidade, visibilidade, gatilhos, ações enumeradas e projeção pública. Campos de segredo e lógica privada permanecem no servidor; clientes jogadores recebem apenas as informações autorizadas.
- UX → componentes recebem props explícitas; papéis vêm do view-model autorizado. Mostrar/ocultar botão não é controle de acesso.
- QA → testes usam processos independentes, mensagens reais e fixtures; verificam que dados proibidos não chegam ao cliente.

Integração posterior em PR do CORE para cada fronte: contratos versionados e testados antes de dependência entre módulos. Não marcar fixture local como multiplayer funcional. Mudanças de import/export de workspace ou dependências são analisadas em uma PR separada, sem sete alterações concorrentes no lockfile.
