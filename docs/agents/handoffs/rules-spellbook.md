# Handoff RULES #47 — Catálogo, grimório e conjuração

- Issue: https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/47
- Branch: work/rules/47-spellbook
- Sessão: RULES-20261225-CATALOG — LIBERADA após publicação.
- Estado: EM REVISÃO. Data: 2026-12-25 America/Sao_Paulo.
- Base #46: 3980d2f622531af4ff6abc17f9e2a21de4c6bc1f; sem alterar branches anteriores ou CORE/CHAR.
- Benchmark: https://github.com/simonzweers/obsidian-dnd-charactersheet (MIT, sem copiar código/UI/assets); fluxo de busca sob demanda e detalhes. Docs Open5e: https://open5e.com/api-docs. Fonte SRD 5.1 autorizada, sem expandir allowlist/edição.
- Escopo: packages/rules/src/spellbook.ts, open5e.ts, combat/actions.ts, packages/rules/test/spellbook.test.ts, SpellCatalog.tsx, spellbook UI/demo, integração local em combat e smoke, documentação #47.

## Entrega
Busca de nome explícita via Open5e V2 (document__key srd-2014, alias local conhecido, limite 50), aproveita adapter e não altera cache completo. Catálogo existente reutilizado em diálogo de grimório por ator com armazenamento local; snapshots validados, dedupe, manter magias aprendidas após refresh, consulta de detalhes e criação homebrew. Perfil de dano explícito somente truque de ação única e instantânea sem área/concentração/ritual; Raio de Fogo SRD 5.1 (escala) e Faísca Âmbar original; homebrew compatível configurável por GM, demais resolução manual. Conjuração segue #45 para ação, ataque/salvamento, dados, mitigação, confirmação/replay. Sem gasto de slots, cura, múltiplos alvos ou concentração nesta etapa. Classe e aprendizagem ainda manuais, sem ACL real. Busca parcial limitada a 50 e descartada na sessão; live não validada; API em inglês exceto aliases conhecidos.

## Testes
- node --test packages/rules/test/*.test.ts: 41/41 (5 novos: mock Open5e, snapshots e dedupe, perfil/escala, persistência/previsão GM e fluxo de conjuração/mitigação).
- pnpm test: 13/13; typecheck e builds geral/isolado aprovados (aviso de chunk preexistente).
- Smoke expandido (adicionar magia e conjurar Raio de Fogo crítico, persistência), Chromium wrapper sem binário; não iniciou. Busca real Open5e não testada neste ambiente; apenas mocks e documentação. Não publicar como completo.

## Próximo passo
1. QA: abrir prévia com Chromium funcional; testar fluxo e mobile, homebrew, consulta on-line real e paginação/limites. Ver README spellbook.
2. RULES: criar estado de conjuração com slots por edição/classe definidos pelo mestre, concentração/descansos, preparação e validação de componentes/custos. Depois ampliar perfis estruturados de SRD e homebrew (cura, efeitos em área, múltiplos alvos), sem inferir mecânica por descrição textual; integrar DTO de visual com MAP/CORE. Mantém modo manual como fallback.
3. CORE: integrar #39/#40/#42/#44/#46 e esta candidata na ordem coordenada; guardar snapshots/versionamento autorizados da magia e grimório/ficha por campanha, validar ownership, aprovação GM, edição/recursos e intenção no servidor, transação de custo/dados/efeito/idempotência e projeções. Cache/localStorage e alternância de papel não contam como segurança. Integrar suite RULES ao CI.

Confirmar head/issue antes de retomar; não force-push nem merge automático.
